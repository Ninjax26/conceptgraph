# ConceptGraph

**Source-grounded GraphRAG for course PDFs.** Upload lecture notes, get an evidence-linked concept map, and ask questions that are answered with page-level citations, or refused when the material doesn't support an answer.

[Live app](https://conceptgraph-frontend.onrender.com/) · [No-login preview](https://conceptgraph-frontend.onrender.com/sample) · [API readiness](https://conceptgraph-api.onrender.com/api/v1/ready) · [CI](https://github.com/Ninjax26/conceptgraph/actions/workflows/ci.yml) · [Docs](docs/README.md)

## Workspace demo

Follow an answer about Transformer encoders back to page 3 of the paper, then compare the sources retrieved by vector search, one-hop expansion, and two-hop expansion.

<!-- torinao:workspace -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/shots/workspace-dark.webp">
  <img src="docs/shots/workspace-light.webp" alt="ConceptGraph opens a cited PDF page, shows the encoder concept map, and compares sources across three retrieval modes." width="900">
</picture>
<!-- /torinao -->

*26 seconds · Recorded with [Torinao](https://github.com/Ninjax26/torinao) · [Light film](docs/shots/workspace-light.webp) · [Dark film](docs/shots/workspace-dark.webp)*

> The [public sample](https://conceptgraph-frontend.onrender.com/sample) works without login or AI quota. [Configure Google sign-in](docs/WORKSPACES.md) to give each account a private library and individual usage limits. The free-tier API can take about 30 seconds to wake.

## What it does

- **Ingests PDFs:** page-level text, bounded OCR for scanned pages, layout-aware headings, overlapping chunks.
- **Builds an explainable graph:** concepts and six typed relationships, each linked back to its PDF, page and section. LLM output is schema- and source-validated before it is stored.
- **Answers with evidence:** course-scoped vector search, optional one- or two-hop prerequisite expansion, reranking, an evidence gate, and cited answers, or a refusal.
- **Survives failure:** PostgreSQL-backed jobs with leases and retries, provider failover (Groq → Gemini), and documents that stay searchable even when graph extraction fails.

## Results

Offline, on small authored fixtures. Each row links to its methodology and misses.

| Question | Result |
| --- | --- |
| [Does the graph find evidence that text search misses?](evaluation/graph-dependent-findings.md) | On an authored prerequisite-focused test set including direct-question controls: **18/54 → 36/54** questions with all required sources (vector only → two hops). Refusals unchanged. |
| [Does it hurt ordinary questions?](evaluation/ablation-reference-graph-evidence.md) | No: 17/17 required sources and 5/5 refusals in every mode on the original benchmark. |
| [Does evidence selection hold up as the corpus grows?](evaluation/evidence-selection-phase1.md) | 31/35 required-source sets and 10/10 refusals at 10, 50 and 100 PDFs. |
| [Does OCR recover scanned pages?](evaluation/public-samples-verification.json) | All authored reference paragraphs recovered on 24/24 sample pages, including an image-only page. |

What's not measured yet: answer accuracy against human review, graph-extraction quality on real course material, and hosted latency under load. See [docs/EVALUATION.md](docs/EVALUATION.md).

## Architecture

~~~mermaid
flowchart LR
  Browser[React / Vite / Cytoscape] --> API[FastAPI]
  API --> PG[(PostgreSQL: jobs, leases, state)]
  API --> Store[(S3 storage: PDFs)]
  API --> V[(Qdrant: passages)]
  API --> G[(Neo4j: concepts and edges)]
  API --> AI[Groq / Gemini · Cohere rerank]
~~~

PostgreSQL is the single source of truth. Qdrant, Neo4j and object storage hold derived, upload-scoped data that can be rebuilt or cleaned up independently. The LLM never writes Cypher: graph traversal uses bounded, parameterized, read-only queries. More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

**Why the graph matters for answers:** for prerequisite questions, the graph links a concept to lessons that text similarity would not surface. Those passages are fetched by identity, checked against their own concept, and cited only as supporting evidence. A graph link can add context but can never turn a refusal into an answer. See [findings](evaluation/graph-dependent-findings.md).

## Run locally

Requires Python 3.12, Node 22, Docker, and one LLM key (Groq or Gemini).

~~~bash
cp .env.example .env               # add a provider key
docker compose up -d               # PostgreSQL, Qdrant, Neo4j, MinIO
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements-local-models.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
npm ci && npm run dev -- --host 127.0.0.1   # in another terminal → http://127.0.0.1:5173
~~~

Tests: `python -m unittest discover -s tests` and `npm run test:frontend && npm run build`. Deployment, the split API/worker profile and security boundaries are in [docs/OPERATIONS.md](docs/OPERATIONS.md).

## Limitations

Legacy reviewer mode shares a library. Enable Google authentication before accepting personal uploads. Rate limits and provider metrics are per-process and reset on restart. OCR does not handle tables, diagrams, handwriting or equations well. Concept-name matching cannot merge synonyms or tell homonyms apart. All evaluation sets are small and authored by the developer. Next steps: an independently labelled multi-subject benchmark and graph-quality checks on real course material.

## Maintenance and contributions

Maintained by [Apoorv Pal](https://github.com/Ninjax26). Report bugs and suggest improvements through [GitHub Issues](https://github.com/Ninjax26/conceptgraph/issues). For bug reports, include steps to reproduce, the expected and actual behavior, and a public sample or minimal fixture where possible.

For pull requests, describe the change and include the relevant test results. See the [engineering handbook](ENGINEERING_HANDBOOK.md) for project conventions and runtime guarantees.
