### p1-before-original — Authored multi-document computing retrieval v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `3575d40` · dataset sha256 `302419b8cba4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.312s / 0.492s | 22 | 0 |
| one_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.403s / 0.612s | 25 | 4 |
| two_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.407s / 0.608s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 17/17 | 0.941 | 0.971 | 322.3 ms (312.0–332.0) | 511.0 ms (492.0–524.0) | 0.0 ms | 99.0 ms (98.1–99.6) | 99.1 ms (98.2–99.7) | 220.9 ms (207.0–229.0) | 0.3 ms |
| one_hop | 3 | 17/17 | 0.897 | 0.971 | 416.3 ms (403.0–431.0) | 632.0 ms (612.0–650.0) | 92.0 ms (91.5–92.3) | 101.2 ms (99.7–102.1) | 194.1 ms (193.5–195.2) | 214.8 ms (194.8–230.7) | 0.3 ms |
| two_hop | 3 | 17/17 | 0.868 | 0.971 | 417.0 ms (407.0–428.0) | 638.3 ms (608.0–672.0) | 92.6 ms (91.9–93.0) | 101.7 ms (100.9–102.2) | 195.9 ms (194.2–197.0) | 215.4 ms (201.1–222.8) | 0.3 ms |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 17 | 5 |
| one_hop | 17 | 5 |
| two_hop | 17 | 5 |

### p1-after-original — Authored multi-document computing retrieval v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `3575d40` · dataset sha256 `302419b8cba4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.315s / 0.485s | 22 | 0 |
| one_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.343s / 0.612s | 25 | 4 |
| two_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.359s / 0.605s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 17/17 | 0.941 | 0.971 | 308.3 ms (299.0–315.0) | 497.0 ms (474.0–532.0) | 0.0 ms | 58.8 ms (58.5–59.3) | 59.0 ms (58.7–59.5) | 241.6 ms (226.5–251.8) | 0.3 ms (0.2–0.3) |
| one_hop | 3 | 17/17 | 0.897 | 0.971 | 349.0 ms (343.0–359.0) | 566.0 ms (518.0–612.0) | 46.1 ms (45.9–46.4) | 62.3 ms (61.5–62.9) | 109.7 ms (108.3–110.6) | 241.1 ms (236.2–250.3) | 0.3 ms |
| two_hop | 3 | 17/17 | 0.868 | 0.971 | 347.0 ms (339.0–359.0) | 576.0 ms (556.0–605.0) | 46.3 ms (46.0–46.8) | 62.0 ms (61.1–62.7) | 109.8 ms (107.9–111.0) | 233.1 ms (225.8–240.9) | 0.3 ms |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 17 | 5 |
| one_hop | 17 | 5 |
| two_hop | 17 | 5 |
