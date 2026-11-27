# Retrieval scaling check

Authored PDFs with synthetic distractors; warm local models and in-memory Qdrant brute-force search.

| PDFs | Chunks | Profile | Reranked all sources @5 | Accepted all sources @5 | Refusals | Reranked MRR@5 | p50 seconds | p95 seconds |
| ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 32 | dense_10 | 35/35 | 35/35 | 7/10 | 0.9857 | 0.171 | 0.405 |
| 10 | 32 | dense_20 | 35/35 | 35/35 | 7/10 | 0.9857 | 0.365 | 0.713 |
| 10 | 32 | identifier_20 | 35/35 | 35/35 | 7/10 | 0.9857 | 0.375 | 0.731 |
| 10 | 32 | identifier_10_verified | 35/35 | 35/35 | 10/10 | 0.9857 | 0.175 | 0.453 |
| 50 | 112 | dense_10 | 34/35 | 34/35 | 7/10 | 0.9857 | 0.143 | 0.431 |
| 50 | 112 | dense_20 | 34/35 | 34/35 | 7/10 | 0.9857 | 0.278 | 0.676 |
| 50 | 112 | identifier_20 | 35/35 | 35/35 | 7/10 | 0.9857 | 0.326 | 0.64 |
| 50 | 112 | identifier_10_verified | 35/35 | 35/35 | 10/10 | 0.9857 | 0.161 | 0.388 |
| 100 | 212 | dense_10 | 34/35 | 34/35 | 7/10 | 0.9857 | 0.168 | 0.378 |
| 100 | 212 | dense_20 | 34/35 | 34/35 | 7/10 | 0.9857 | 0.317 | 0.741 |
| 100 | 212 | identifier_20 | 35/35 | 35/35 | 7/10 | 0.9857 | 0.266 | 0.751 |
| 100 | 212 | identifier_10_verified | 35/35 | 35/35 | 10/10 | 0.9857 | 0.166 | 0.388 |

## Separate dataset splits

| PDFs | Profile | Split | Accepted all required sources | Unsupported refusals |
| ---: | --- | --- | ---: | ---: |
| 10 | dense_10 | development | 17/17 | 5/5 |
| 10 | dense_10 | validation | 10/10 | 1/3 |
| 10 | dense_10 | held_out | 8/8 | 1/2 |
| 10 | dense_20 | development | 17/17 | 5/5 |
| 10 | dense_20 | validation | 10/10 | 1/3 |
| 10 | dense_20 | held_out | 8/8 | 1/2 |
| 10 | identifier_20 | development | 17/17 | 5/5 |
| 10 | identifier_20 | validation | 10/10 | 1/3 |
| 10 | identifier_20 | held_out | 8/8 | 1/2 |
| 10 | identifier_10_verified | development | 17/17 | 5/5 |
| 10 | identifier_10_verified | validation | 10/10 | 3/3 |
| 10 | identifier_10_verified | held_out | 8/8 | 2/2 |
| 50 | dense_10 | development | 17/17 | 5/5 |
| 50 | dense_10 | validation | 9/10 | 1/3 |
| 50 | dense_10 | held_out | 8/8 | 1/2 |
| 50 | dense_20 | development | 17/17 | 5/5 |
| 50 | dense_20 | validation | 9/10 | 1/3 |
| 50 | dense_20 | held_out | 8/8 | 1/2 |
| 50 | identifier_20 | development | 17/17 | 5/5 |
| 50 | identifier_20 | validation | 10/10 | 1/3 |
| 50 | identifier_20 | held_out | 8/8 | 1/2 |
| 50 | identifier_10_verified | development | 17/17 | 5/5 |
| 50 | identifier_10_verified | validation | 10/10 | 3/3 |
| 50 | identifier_10_verified | held_out | 8/8 | 2/2 |
| 100 | dense_10 | development | 17/17 | 5/5 |
| 100 | dense_10 | validation | 9/10 | 1/3 |
| 100 | dense_10 | held_out | 8/8 | 1/2 |
| 100 | dense_20 | development | 17/17 | 5/5 |
| 100 | dense_20 | validation | 9/10 | 1/3 |
| 100 | dense_20 | held_out | 8/8 | 1/2 |
| 100 | identifier_20 | development | 17/17 | 5/5 |
| 100 | identifier_20 | validation | 10/10 | 1/3 |
| 100 | identifier_20 | held_out | 8/8 | 1/2 |
| 100 | identifier_10_verified | development | 17/17 | 5/5 |
| 100 | identifier_10_verified | validation | 10/10 | 3/3 |
| 100 | identifier_10_verified | held_out | 8/8 | 2/2 |

## Limits

- No hosted ANN, HTTP, concurrency, PostgreSQL, or LLM generation benchmark.
- Page-label precision is not human-verified passage relevance or generated-answer accuracy.
- Source fragments are checked by exact text presence, not semantic correctness.
- Validation cases were used to diagnose identifier failures; fresh held-out authored cases are separate and not independently annotated.
- One warm sequential run per case; not a concurrency, uptime, or production-scale guarantee.
