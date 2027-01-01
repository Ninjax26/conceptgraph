# Operations

Security boundaries, local setup, deployment, the split API/worker scaling profile, and verification. Moved from the README.

## Reliability and security boundaries

OCR uses a bounded child-process thread count (`OCR_THREADS=1` by default). The free Render profile gives the existing per-page OCR/retry deadline 60 seconds without lowering confidence/text-quality thresholds. A live smoke test exposed an OCR timeout despite healthy readiness; the [constrained profile check](../evaluation/ocr-free-profile.md) records the failure and measurement limits explicitly.

- **Durable processing:** a bounded one-worker default, PostgreSQL leases/heartbeats, task-token fencing, restart recovery, retries, and idempotent cleanup protect against lost or stale work.
- **Data lifecycle:** deletion removes upload-scoped data from PostgreSQL, Qdrant, Neo4j, and object storage. Reviewer uploads expire after the configured retention period; the public sample is excluded.
- **Personal accounts** follow the [workspace setup guide](WORKSPACES.md). The shared reviewer instructions below apply only to legacy deployments without Supabase.
- **Legacy protected operations:** a reviewer code is exchanged for an expiring, signed HttpOnly cookie and verified before the dashboard unlocks. Upload, query, retry, deletion, and provider metrics require authorization. The static sample needs none.
- **Per-client rate limits:** login, public-preview and reviewer limits are keyed on the client IP, not the shared access code. Behind Render, `CLIENT_IP_HEADER=CF-Connecting-IP` reads Cloudflare's header; `X-Forwarded-For` is never trusted because Render's proxy appends to a client-supplied value. Leave the setting empty when the API is reached directly.
- **Unauthenticated endpoints stay cheap under floods:** `/health` and `/ready` cache their dependency checks for `READINESS_CACHE_SECONDS` (10 s) with one in-flight check, and allow 60 requests/minute per client. The public sample graph and PDF previews are cached for `PUBLIC_SAMPLE_CACHE_SECONDS` (60 s), allow 60 requests/minute per client and 1,200/minute in total. Access-code attempts are limited to 10/minute per client and 60/minute in total, so guessing spread across many addresses is bounded; signed-in sessions are unaffected. Everything else under `/api/v1` requires the access code before any work is done.
- **Explicit limits:** the hosted blueprint caps PDFs at 10 MiB, defaults to one processor, and uses rate limits and bounded graph/OCR work. Secrets belong only in the API environment, never in frontend Vite variables or Git.
- **Backup ranking:** when Cohere fails or its quota runs out, questions are ranked by a small model on the API server (`BACKUP_RANKER_DIR`, installed by `scripts/fetch_backup_ranker.py` at image build and checked by hash). It loads on first use and adds about 80 MB. Cohere is tried again after `LLM_FAILOVER_COOLDOWN_SECONDS`. On 83 authored questions it made the same evidence decision as the full-size model on 81, with equal totals. See the [comparison](../evaluation/backup-ranker-2026-12-31/README.md).
- **Keeping Neo4j awake:** a free Neo4j database pauses after three idle days. The API writes one `ServiceHeartbeat` marker at startup and every cleanup interval, and `.github/workflows/keep-awake.yml` wakes the API once a day. A failed run means the database needs **Resume** at console.neo4j.io. GitHub switches scheduled workflows off after 60 days without a commit; the Actions tab turns them on again.
- **Learning order:** one request per map looks for prerequisites in the document's own sentences (`GRAPH_PREREQUISITE_PASS_ENABLED`). See the [measurement](../evaluation/prerequisite-links-2027-01-01/README.md).
- **Honest scope:** reviewers share data and a code. Process-local rate limits, cooldowns, and metrics reset on restart. This is suitable for a controlled portfolio demo, **not** private per-user storage, horizontal scaling, or an unrestricted public upload service.

## Run locally

Requirements: **Python 3.12, Node.js 22, Docker**, and at least one configured LLM key for live graph generation/answers. The local profile uses local embedding and reranking models; first-time model downloads require network access and more memory than the hosted profile.

~~~bash
cp .env.example .env
# Edit .env: supply a Groq key or another supported provider key.
docker compose up -d

python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements-local-models.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
~~~

In another terminal:

~~~bash
npm ci
npm run dev -- --host 127.0.0.1
~~~

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Docker Compose starts PostgreSQL, Qdrant, Neo4j, and MinIO; the API includes the background processor. There is no Redis or separate Celery worker. For direct local OCR, install Tesseract and its English language data. The [API Dockerfile](../Dockerfile.api) includes them for the deployed container.

Do not commit .env or paste credentials into an issue, screenshot, README, or VITE_* variable. See [.env.example](../.env.example) for the complete configuration reference.

## Deploy

[render.yaml](../render.yaml) defines one Docker API service and one static frontend. It expects **external PostgreSQL, Qdrant, Neo4j, private S3-compatible storage, and provider credentials**; the Blueprint does not create these accounts or a database for you.

1. Provision the backing services and private PDF bucket. Set the Blueprint's secret values in Render, including DATABASE_URL, QDRANT_*, NEO4J_*, S3_*, GROQ_API_KEY, optional GEMINI_API_KEY, COHERE_API_KEY, and either the two Supabase settings or a long legacy DEMO_ACCESS_TOKEN.
2. Set ALLOWED_ORIGINS to the exact frontend origin and VITE_API_BASE_URL to the deployed API base. Never expose a backend secret as a frontend environment variable.
3. The public preview uses only bundled Computing Foundations files. Keep PUBLIC_SAMPLE_COURSE_ID unchanged for existing retention exemptions. It no longer publishes a course. Confirm [readiness](https://conceptgraph-api.onrender.com/api/v1/ready), the public preview, one protected upload, citations, and deletion.
4. Back up PostgreSQL before a rollout. The API applies additive, idempotent schema changes at startup; roll back the image first, without deleting stored PDFs, vectors, or graph data.

The Render API uses a low-memory hosted inference profile. Free plans and provider quotas can change or pause; this deployment is not an uptime or cost SLA. See the [engineering handbook](../ENGINEERING_HANDBOOK.md) for implementation invariants and the [Blueprint](../render.yaml) for exact service settings.

## Scaling profile — local implementation

The scalable profile keeps the existing PostgreSQL jobs, leases, task-token fencing, and graph checkpoints. It introduces no Redis or Celery dependency. `PROCESSING_ROLE=combined` preserves the original single-process deployment; `api` accepts durable uploads without processing them, and `worker` runs ingestion separately. Multiple workers use independent instance IDs and PostgreSQL row locks to claim work safely. All updates to a current attempt hold its row lock through the transaction, and concurrent schema initialization is serialized.

Upload admission checks pages, reserved chunks, source PDF bytes, and pending jobs under the existing installation advisory lock. Actual chunks reconcile the reservation **before** vector indexing. Chunk generation streams through word boundaries and stops at the document limit instead of building an unbounded chunk list. Ordinary pipeline stages, eligibility of READY documents, retry checkpoints, and compensating deletion remain unchanged.

| Setting | Default | Meaning |
| --- | ---: | --- |
| `MAX_PAGES_PER_DOCUMENT` / `MAX_PAGES_PER_INSTALLATION` | 500 / 10,000 | Per-PDF and retained-corpus page budgets |
| `MAX_CHUNKS_PER_DOCUMENT` / `MAX_CHUNKS_PER_INSTALLATION` | 2,000 / 50,000 | Per-PDF and installation chunk reservations |
| `CHUNK_RESERVATION_PER_PAGE` | 32 | Initial estimate, reconciled before indexing |
| `MAX_STORAGE_MB` | 1,024 | Source PDF byte budget; not total database/vector/graph storage |
| `MAX_PENDING_DOCUMENTS` | 32 | Durable accepted jobs waiting or processing |
| `PROCESSING_CONCURRENCY` / `PROCESSING_QUEUE_CAPACITY` | 1 / 8 | Per-worker execution and dispatch bounds |
| `GRAPH_DISPLAY_MAX_NODES` / `GRAPH_DISPLAY_MAX_EDGES` | 100 / 200 | Unique nodes/edges in the returned visual subset |

The legacy `MAX_PDFS_PER_INSTALLATION=50` remains an optional compatibility guard. Set it to **0** to rely on resource budgets; the local launcher does so without editing `.env`. OCR/rendering and graph-batch budgets still apply. These are application admission/work bounds, not a hard operating-system memory sandbox or a guarantee of a hosting plan's capacity.

Split operation requires `SHARED_PROVIDER_LIMITS_ENABLED=true` on API and workers. Active graph and answer calls reserve application-wide per-provider request capacity in PostgreSQL using database time: defaults are **10/minute and 300/UTC day** for each generation provider. Use the same database, `SHARED_PROVIDER_SCOPE`, provider configuration, and budget settings across processes. Failed or cancelled reservations consume capacity conservatively. A shared-application limit is distinguished from an actual vendor-quota error in processing details. These guards do **not** meter provider tokens/billing, Cohere/Qdrant inference, or usage of the same keys in another project/database. Existing HTTP/login rate limits remain process-local: this profile supports one protected API with additional workers, not unrestricted public API replication.

The [Phase 3 admission increment](../docs/PROVIDER_ADMISSION.md) adds persisted **estimated-token reservations** and opt-in interactive request/token holdbacks. Zero defaults preserve existing request-limit enforcement. Application-budget denials no longer open vendor circuit breakers. [Ten isolated PostgreSQL checks](../evaluation/provider-admission-current.md) cover additive migration, old-release SQL, three-process contention, cancellation, rollback and resets. These are admission-contract tests, not a separate ingestion-worker or provider-capacity benchmark. Actual vendor tokens, hosted embedding/reranking admission, automatic graph deferral and cross-upload caching remain unfinished.

The [retry-eligibility increment](../docs/GRAPH_RETRY_ELIGIBILITY.md) stores quota reset times and rejects premature manual graph retries without spending attempts or disturbing READY evidence/checkpoints. It also fixes stale ORM state bypassing concurrent retry/claim/deletion decisions despite row locking. [Ten isolated PostgreSQL/API checks](../evaluation/graph-retry-current.md) pass. Automatic graph continuation and a graph-only processing path remain pending; accepted retries still run the original pipeline and reuse completed graph batches.

[Versioned per-upload graph checkpoints](../docs/GRAPH_CHECKPOINT_COMPATIBILITY.md) include the source, configured model route, prompt and schema in their identities, revalidate saved relationships before normalization, and rebind provenance to current chunks. [Twenty offline checks](../evaluation/graph-checkpoint-compatibility-current.md) verify compatibility, invalidation and quota resume without provider calls. Old unversioned rows are retained but may require fresh bounded extraction on a requested rebuild. This is not yet a cross-upload cache or automatic graph-only continuation.

The [durable graph-job foundation](../docs/GRAPH_CONTINUATION_JOBS.md) adds independent PostgreSQL leases, source-bound snapshots, bounded attempts/due times and section-checkpoint fencing without changing READY evidence identity. [Sixteen isolated database checks](../evaluation/graph-continuation-jobs-current.md) cover concurrent claim processes, a killed metadata claimant, retention and SQL deletion cascade. **It is not yet connected to a scheduler or graph-only processor; automatic production continuation remains disabled.** These checks do not establish full ingestion-worker recovery or cross-store consistency.

[Atomic READY/snapshot staging](../docs/GRAPH_SNAPSHOT_STAGING.md) now saves the optional continuation job in the same completion transaction; [nine database checks](../evaluation/graph-snapshot-staging-current.md) verify visibility and rollback. The staging option defaults off, and production settings were not changed. It does not yet run or publish a continued graph.

[Recovery-pass checkpoints](../docs/GRAPH_RECOVERY_CHECKPOINTS.md) enforce the graph-job fence and exact source/concept-derived identity. A qualified reader reloads from the persisted snapshot, filters incompatible results and releases locks before extraction; valid explicit empty recovery results remain reusable. This does not activate automatic continuation or establish semantic accuracy.

An internal [transactional graph-replacement primitive](../docs/GRAPH_PROJECTION_REPLACEMENT.md) groups an upload's deletion and replacement in one Neo4j transaction and drains cancellation before returning. Ten offline tests and [seven isolated Neo4j checks](../evaluation/graph-projection-current.md) cover rollback, replay, scope preservation and cancellation. Fenced cross-system completion and hard-kill recovery remain unverified. It is not yet connected to processing or scheduling and does not activate automatic continuation.

The dashboard loads 25 documents per page, with Previous/Next controls and page-local filters/counts. The original array-returning upload endpoint remains compatible. The new keyset endpoint deduplicates canonical records in SQL; it bounds client memory but its ranking step can still scan the corpus. Graph display limits do not make every Neo4j traversal constant-time.

Run separate local processes, using the existing local PostgreSQL and Neo4j containers:

~~~bash
python scripts/start_local.py --role api --local-neo4j --port 8001
# In another terminal:
python scripts/start_local.py --role worker --local-neo4j
# Frontend terminal:
VITE_API_BASE_URL=http://127.0.0.1:8001/api/v1 npm run dev -- --host 127.0.0.1 --port 5174
~~~

The launcher binds the API to loopback, refuses a remote PostgreSQL database, uses the existing local Neo4j credential only in process memory, and leaves `.env` unchanged. Other backing services still use `.env`; this is not automatically a fully offline stack. For a conventional deployment, set the same role/shared-budget variables and run `python -m uvicorn app.main:app` or `python -m app.worker`. No hosting resources or production configuration have been changed for this profile.

Changing the Neo4j target does not copy previously stored graphs. Existing READY rows may still describe a graph in another Neo4j instance; verify the projection in the selected instance before treating those counts as a local graph check. Rebuilds are explicit operations, not an automatic migration performed by the launcher.

`GET /api/v1/ready` reports worker availability. An offline worker degrades ingestion while existing READY queries remain usable; accepted jobs remain durable. Protected `GET /api/v1/ingest/resources` reports usage/limits. Unknown legacy page/byte metadata is counted conservatively. Inspect it without AI/index writes using `python scripts/refresh_resource_inventory.py`; `--apply` fills metadata only in local PostgreSQL. Review the dry run first.

The [ingestion scaling report](../evaluation/ingestion-scaling-current.md) measures 10/50/100 authored PDFs, including pages, chunks, source bytes, queue wait, indexing, retrieval, admission backpressure, pagination, restart/checkpoint recovery, stale-attempt fencing, shared request reservations, and deletion cleanup. Reproduce it with:

| Fixture PDFs | Pages / chunks | Ingestion wall time | Queue wait p95 | Warm vector retrieval p95 |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 20 / 20 | 30.333 s | 17.748 s | 350.9 ms |
| 50 | 100 / 100 | 101.913 s | 62.141 s | 121.7 ms |
| 100 | 200 / 200 | 204.029 s | 87.813 s | 592.8 ms |

All fixture uploads eventually became READY, with zero duplicate executions. Admission backpressure produced retryable HTTP 429 responses (274 at 50 PDFs and 1,175 at 100 PDFs); the runner retried those admissions. These are deliberately small two-page PDFs, not arbitrary large documents. Five warm retrieval samples are too few to infer a latency improvement as the corpus grows. The longer queue wait is the main measured ingestion bottleneck in this run. This latest run was slower than an earlier local run; host contention and cold-start conditions are not controlled, so the timings are observations rather than a speed or capacity guarantee.

~~~bash
HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 python scripts/evaluate_ingestion_scaling.py --documents 10 50 100 --workers 2
~~~

The benchmark uses isolated local PostgreSQL, the real ASGI upload/delete handlers, cached CPU embeddings, and in-memory Qdrant. Worker coordinators share a Python process; storage and graph generation/projection are test doubles. Graph-provider calls are **zero because generation is disabled**, not because graphs are free. It does not establish real Neo4j/R2 consistency under hard kills, hosted ANN performance, actual OS-process memory use, live AI throughput, or production capacity. These historical results cover the shared reviewer configuration.

The [local verification record](../evaluation/scaling-validation.md) lists the backend tests passing at that time (831 as of the current branch), eight frontend status tests, build checks, browser checks, and unverified production boundaries. Private workspaces are deliberately deferred; the reviewer demo remains shared.

## Verify

The local launcher selects CPU inference with bounded CPU threading for reproducibility. Manual starts keep `LOCAL_MODEL_DEVICE=auto` by default; select `cpu` or `mps` explicitly if needed. Hosted Qdrant/Cohere inference is unaffected. Device selection is configuration, not an assertion that a specific accelerator caused an observed stall.

~~~bash
python -m compileall -q app tests
python -m unittest discover -s tests -v
npm ci
npm run test:frontend
npm run build
docker compose config -q
~~~

[GitHub Actions](../.github/workflows/ci.yml) runs the backend and frontend checks on repository changes. The tests concentrate on failure boundaries: OCR, graph validation, empty/partial graphs, provider errors and failover, durable processing, auth/session verification, citation links, and deletion.

### Query latency and delivery

The reviewer workspace requests `application/x-ndjson` from the existing authenticated
`POST /api/v1/query`. JSON clients keep the original response. A stream reports
progress, then sends result metadata (including sources), verified answer chunks and
a final `done` event. The client discards an interrupted answer. A failure after
headers arrive is an error event. Never retry a failed stream automatically since
the request may already have consumed provider quota. Generation and citation
checks finish before the first text chunk is released.

Inspect `graph_metadata.timings` in a reviewer response. Durations overlap.
The provider budget includes connection acquisition, advisory locking, admission
and commit. The `*_reservation_statement_ms` timer includes checkout, transaction
start, the advisory lock, clock read and atomic counter update. It excludes
the subsequent policy decision and commit or rollback. A refusal rolls back
the increment. A disconnect before commit can retry once. An uncertain commit
fails closed with no replay and no vendor call. The shared pool recycles
connections after 15 minutes and probes idle connections after 60 seconds.
Vector time includes
the remaining identifier wait, Qdrant embedding budget, search wall time and
prerequisite lookup. Hosted embedding runs inside dense search. Compare
`cohere_call_ms` with `cohere_budget_ms`, attempt count and window count.
Groq vendor 429s include numeric retry and remaining budget hints when supplied.
Missing hints do not identify which vendor limit was reached.

Each API process keeps up to 32 accepted evidence sets for 60 seconds (256 KiB
maximum each). Check `graph_metadata.evidence_cache_hit`. Every request resolves
the current READY scope and keys on the exact question, mode, course and upload
versions. Changed tasks or document updates invalidate reuse. Refusals and
degraded retrieval are skipped. No generated answer is reused. A cache hit still
consumes generation quota. Changes made directly to external indexes without a
document update can take up to the cache lifetime to appear.

### Parallel retrieval

By default dense search uses the question alone and runs alongside Neo4j.
Graph-linked prerequisite passages are still retrieved by chunk ID. If
documents without prerequisite provenance lose useful context, set
`RETRIEVAL_GRAPH_QUERY_EXPANSION=true` and restart to restore the sequential
expanded query. The evidence cache separates these two settings. Graph and
vector times overlap. Read `retrieval_total_ms` for elapsed retrieval time
and `graph_vector_overlap_ms` for the shared interval. Overlap includes
budget admission and waiting, so it does not measure time saved directly.

### Graph retrieval timings

The query profile splits graph retrieval into `graph_concept_names_ms`, `graph_expansion_ms`, `graph_course_graph_ms` and `graph_totals_ms`; `graph_names_miss`, `graph_totals_miss` and `graph_course_graph_miss` count cache misses. Concept names, course-graph totals and the fallback course graph are cached for 15 minutes per graph version (each ready upload's task, counts and update time), and totals are read on their own session alongside anchor selection and expansion. A slow first question with misses points to Neo4j round trips. The first reads also pay for connecting after idle, because the driver connects on the first query, not when a session opens.
