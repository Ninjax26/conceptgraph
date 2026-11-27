# Evaluation artifacts

Each report has a `.md` summary and a `.json` record with methodology, versions and per-question results. Files ending in `-current` are the latest run of a check; dated or `-before`/`-after` files are kept so earlier results and misses stay auditable. The narrative is in [docs/EVALUATION.md](../docs/EVALUATION.md).

**Headline reports**

| Question | Report |
| --- | --- |
| When does the concept graph help retrieval? | [graph-dependent-findings.md](graph-dependent-findings.md) ([before](graph-dependent-before.md) / [after](graph-dependent-after.md)) |
| Does graph evidence change the original benchmark? | [ablation-reference-graph-evidence.md](ablation-reference-graph-evidence.md) |
| Vector vs one-hop vs two-hop with an LLM-extracted graph | [ablation-provider-current.md](ablation-provider-current.md) |
| Retrieval at 10/50/100 PDFs | [retrieval-scaling-current.md](retrieval-scaling-current.md) |
| Evidence selection improvements | [evidence-selection-phase1.md](evidence-selection-phase1.md), [phase1-integration.md](phase1-integration.md) |
| Answer and citation checks | [quality-evaluation.md](quality-evaluation.md), [answer-generation-assessment-current.md](answer-generation-assessment-current.md) |
| OCR | [ocr-quality-current.md](ocr-quality-current.md), [ocr-free-profile.md](ocr-free-profile.md) |
| Ingestion at 10/50/100 PDFs | [ingestion-scaling-current.md](ingestion-scaling-current.md) |
| Deployed smoke test | [production-smoke-current.json](production-smoke-current.json) |

**Datasets and fixtures**: `course.json` + `questions-multidoc.json` (Computing Foundations), `course-graph-dependent.json` + `questions-graph-dependent.json` (graph-dependent prerequisites), `technical-course.json` and `equipment-fact-corpus-v1.json` (equipment documentation).

The remaining files record infrastructure checks (graph jobs, fencing, rollback, worker lifecycle, vector cleanup). Their design records are indexed in [docs/README.md](../docs/README.md).
