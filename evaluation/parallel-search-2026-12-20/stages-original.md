### p4-before-original — Authored multi-document computing retrieval v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `302419b8cba4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.389s / 0.633s | 22 | 0 |
| one_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.382s / 0.87s | 25 | 4 |
| two_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.468s / 0.771s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 17/17 | 0.941 | 0.971 | 345.0 ms (321.0–389.0) | 668.0 ms (633.0–704.0) | 0.0 ms | 60.9 ms (59.9–61.6) | 61.0 ms (60.0–61.8) | 274.2 ms (257.1–300.9) | 0.3 ms |
| one_hop | 3 | 17/17 | 0.897 | 0.971 | 394.3 ms (382.0–415.0) | 773.3 ms (700.0–870.0) | 54.7 ms (51.3–59.3) | 66.1 ms (64.0–69.5) | 121.0 ms (114.8–128.7) | 275.6 ms (262.4–294.8) | 0.3 ms |
| two_hop | 3 | 17/17 | 0.868 | 0.971 | 417.0 ms (391.0–468.0) | 741.7 ms (719.0–771.0) | 55.6 ms (52.6–59.3) | 65.0 ms (63.5–65.8) | 121.6 ms (118.4–126.8) | 274.7 ms (262.7–289.1) | 0.3 ms (0.2–0.3) |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 17 | 5 |
| one_hop | 17 | 5 |
| two_hop | 17 | 5 |

### p4-after-original — Authored multi-document computing retrieval v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `302419b8cba4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.362s / 0.65s | 22 | 0 |
| one_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.372s / 0.74s | 25 | 4 |
| two_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.36s / 0.611s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 17/17 | 0.941 | 0.971 | 377.7 ms (362.0–386.0) | 644.7 ms (576.0–708.0) | 0.0 ms | 60.4 ms (60.0–61.2) | 60.5 ms (60.1–61.3) | 303.9 ms (292.7–316.2) | 0.3 ms |
| one_hop | 3 | 17/17 | 0.941 | 0.971 | 362.0 ms (335.0–379.0) | 692.7 ms (659.0–740.0) | 48.3 ms (47.5–48.8) | 13.8 ms (13.3–14.1) | 63.4 ms (62.0–64.6) | 298.0 ms (273.0–312.6) | 0.3 ms |
| two_hop | 3 | 17/17 | 0.941 | 0.971 | 363.7 ms (330.0–401.0) | 681.0 ms (611.0–728.0) | 48.7 ms (48.3–49.4) | 13.9 ms (13.2–14.4) | 62.9 ms (61.9–63.7) | 295.9 ms (262.7–338.0) | 0.3 ms (0.2–0.3) |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 17 | 5 |
| one_hop | 17 | 5 |
| two_hop | 17 | 5 |
