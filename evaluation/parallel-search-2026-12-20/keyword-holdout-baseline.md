# Retrieval scaling check

Authored PDFs with synthetic distractors; warm local models and in-memory Qdrant brute-force search.

| PDFs | Chunks | Profile | Reranked all sources @5 | Accepted all sources @5 | Refusals | Reranked MRR@5 | p50 seconds | p95 seconds |
| ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 12 | 48 | dense_10 | 12/12 | 12/12 | 3/3 | 1.0 | 0.262 | 0.293 |
| 12 | 48 | dense_20 | 12/12 | 12/12 | 3/3 | 1.0 | 0.47 | 0.563 |
| 12 | 48 | identifier_20 | 12/12 | 12/12 | 3/3 | 1.0 | 0.48 | 0.554 |
| 12 | 48 | identifier_10_verified | 12/12 | 12/12 | 3/3 | 1.0 | 0.268 | 0.312 |
| 50 | 124 | dense_10 | 12/12 | 12/12 | 3/3 | 1.0 | 0.238 | 0.292 |
| 50 | 124 | dense_20 | 12/12 | 12/12 | 3/3 | 1.0 | 0.461 | 0.528 |
| 50 | 124 | identifier_20 | 12/12 | 12/12 | 3/3 | 1.0 | 0.469 | 0.499 |
| 50 | 124 | identifier_10_verified | 12/12 | 12/12 | 3/3 | 1.0 | 0.259 | 0.304 |
| 100 | 224 | dense_10 | 12/12 | 12/12 | 3/3 | 1.0 | 0.254 | 0.291 |
| 100 | 224 | dense_20 | 12/12 | 12/12 | 3/3 | 1.0 | 0.456 | 0.523 |
| 100 | 224 | identifier_20 | 12/12 | 12/12 | 3/3 | 1.0 | 0.47 | 0.527 |
| 100 | 224 | identifier_10_verified | 12/12 | 12/12 | 3/3 | 1.0 | 0.255 | 0.294 |

## Separate dataset splits

| PDFs | Profile | Split | Accepted all required sources | Unsupported refusals |
| ---: | --- | --- | ---: | ---: |
| 12 | dense_10 | held_out | 12/12 | 3/3 |
| 12 | dense_20 | held_out | 12/12 | 3/3 |
| 12 | identifier_20 | held_out | 12/12 | 3/3 |
| 12 | identifier_10_verified | held_out | 12/12 | 3/3 |
| 50 | dense_10 | held_out | 12/12 | 3/3 |
| 50 | dense_20 | held_out | 12/12 | 3/3 |
| 50 | identifier_20 | held_out | 12/12 | 3/3 |
| 50 | identifier_10_verified | held_out | 12/12 | 3/3 |
| 100 | dense_10 | held_out | 12/12 | 3/3 |
| 100 | dense_20 | held_out | 12/12 | 3/3 |
| 100 | identifier_20 | held_out | 12/12 | 3/3 |
| 100 | identifier_10_verified | held_out | 12/12 | 3/3 |

## Limits

- No hosted ANN, HTTP, concurrency, PostgreSQL, or LLM generation benchmark.
- Page-label precision is not human-verified passage relevance or generated-answer accuracy.
- Source fragments are checked by exact text presence, not semantic correctness.
- Validation cases were used to diagnose identifier failures; fresh held-out authored cases are separate and not independently annotated.
- One warm sequential run per case; not a concurrency, uptime, or production-scale guarantee.
