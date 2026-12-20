# Evaluation artifacts

Each report has a `.md` summary and a `.json` record with methodology, versions and per-question results. Files ending in `-current` are the latest run of a check; dated or `-before`/`-after` files are kept so earlier results and misses stay auditable. The narrative is in [docs/EVALUATION.md](../docs/EVALUATION.md).

**Headline reports**

| Question | Report |
| --- | --- |
| When does the concept graph help retrieval? | [graph-dependent-findings.md](graph-dependent-findings.md) ([before](graph-dependent-before.md) / [after](graph-dependent-after.md)) |
| Does graph evidence change the original benchmark? | [ablation-reference-graph-evidence.md](ablation-reference-graph-evidence.md) |
| Vector vs one-hop vs two-hop with an LLM-extracted graph | [ablation-provider-current.md](ablation-provider-current.md) |
| Missing-value refusals, frozen mixed-subject set and stage losses | [missing-value-2026-11-27/README.md](missing-value-2026-11-27/README.md) |
| Questions about a prerequisite page (graph-dependent false refusals) | [prerequisite-path-2026-11-27/README.md](prerequisite-path-2026-11-27/README.md) |
| Hop discipline, heading-aware concept checks, prerequisite clauses | [graph-context-2026-11-27/README.md](graph-context-2026-11-27/README.md) |
| Shared provider limits and concurrent reservations | [budget-reservation-check.md](budget-reservation-check.md) |
| Fewer network round trips per question | [round-trips-2026-12-20/README.md](round-trips-2026-12-20/README.md) |
| Concept matching by name and phrase | [concept-matching-2026-12-20/README.md](concept-matching-2026-12-20/README.md) |
| Keyword search (not added) and search alongside the graph | [parallel-search-2026-12-20/README.md](parallel-search-2026-12-20/README.md) |
| Retrieval at 10/50/100 PDFs | [retrieval-scaling-current.md](retrieval-scaling-current.md) |
| Evidence selection improvements | [evidence-selection-phase1.md](evidence-selection-phase1.md), [phase1-integration.md](phase1-integration.md) |
| Generated answers may not add figures | [answer-figures-2026-11-27/README.md](answer-figures-2026-11-27/README.md) |
| Why correct answers fell back to excerpts (citation repair) | [figure-citation-repair-2026-12-20/README.md](figure-citation-repair-2026-12-20/README.md) |
| Answer and citation checks | [quality-evaluation.md](quality-evaluation.md), [answer-generation-assessment-current.md](answer-generation-assessment-current.md) |
| OCR | [ocr-quality-current.md](ocr-quality-current.md), [ocr-free-profile.md](ocr-free-profile.md) |
| Ingestion at 10/50/100 PDFs | [ingestion-scaling-current.md](ingestion-scaling-current.md) |
| Deployed smoke test | [production-smoke-current.json](production-smoke-current.json) |

**Datasets and fixtures**: `course.json` + `questions-multidoc.json` (Computing Foundations), `course-graph-dependent.json` + `questions-graph-dependent.json` (graph-dependent prerequisites), `technical-course.json` and `equipment-fact-corpus-v1.json` (equipment documentation), `course-frozen-v1.json` + `questions-frozen-v1.json` (frozen mixed-subject set, labelled before any run) with held-out numeric sets `questions-frozen-holdout-v1.json` and `questions-computing-holdout-v1.json`, held-out prerequisite questions `questions-prerequisite-holdout-v1.json` and held-out graph-context questions `questions-graph-context-holdout-v1.json`.

The remaining files record infrastructure checks (graph jobs, fencing, rollback, worker lifecycle, vector cleanup). Their design records are indexed in [docs/README.md](../docs/README.md).
