# Retrieval scaling check

Authored PDFs with synthetic distractors; warm local models and in-memory Qdrant brute-force search.

| PDFs | Chunks | Profile | Reranked all sources @5 | Accepted all sources @5 | Refusals | Reranked MRR@5 | p50 seconds | p95 seconds |
| ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 32 | dense_10 | 35/35 | 35/35 | 7/10 | 0.9857 | 0.187 | 0.383 |
| 10 | 32 | dense_20 | 35/35 | 35/35 | 7/10 | 0.9857 | 0.348 | 0.652 |
| 10 | 32 | identifier_20 | 35/35 | 35/35 | 7/10 | 0.9857 | 0.342 | 0.685 |
| 10 | 32 | identifier_10_verified | 35/35 | 35/35 | 10/10 | 0.9857 | 0.175 | 0.454 |
| 50 | 112 | dense_10 | 34/35 | 34/35 | 7/10 | 0.9857 | 0.172 | 0.432 |
| 50 | 112 | dense_20 | 34/35 | 34/35 | 7/10 | 0.9857 | 0.281 | 0.764 |
| 50 | 112 | identifier_20 | 35/35 | 35/35 | 7/10 | 0.9857 | 0.335 | 0.787 |
| 50 | 112 | identifier_10_verified | 35/35 | 35/35 | 10/10 | 0.9857 | 0.196 | 0.493 |
| 100 | 212 | dense_10 | 34/35 | 34/35 | 7/10 | 0.9857 | 0.165 | 0.37 |
| 100 | 212 | dense_20 | 34/35 | 34/35 | 7/10 | 0.9857 | 0.282 | 0.732 |
| 100 | 212 | identifier_20 | 35/35 | 35/35 | 7/10 | 0.9857 | 0.299 | 0.705 |
| 100 | 212 | identifier_10_verified | 35/35 | 35/35 | 10/10 | 0.9857 | 0.174 | 0.361 |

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
