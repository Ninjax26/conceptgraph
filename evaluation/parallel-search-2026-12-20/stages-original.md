### p5-before-original — Authored multi-document computing retrieval v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `302419b8cba4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.266s / 0.477s | 22 | 0 |
| one_hop | 17/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.33s / 0.789s | 25 | 4 |
| two_hop | 17/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.327s / 0.695s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 17/17 | 0.941 | 0.971 | 274.3 ms (266.0–284.0) | 451.3 ms (426.0–477.0) | 0.0 ms | 57.1 ms (56.7–57.5) | 57.2 ms (56.9–57.6) | 209.1 ms (204.4–213.9) | 0.3 ms (0.2–0.3) |
| one_hop | 3 | 17/17 | 0.912 | 0.971 | 321.7 ms (309.0–330.0) | 609.3 ms (509.0–789.0) | 51.0 ms (50.3–52.3) | 59.2 ms (57.5–62.1) | 110.5 ms (107.3–115.2) | 197.9 ms (188.6–205.8) | 0.3 ms |
| two_hop | 3 | 17/17 | 0.912 | 0.971 | 322.0 ms (311.0–328.0) | 586.0 ms (525.0–695.0) | 50.5 ms (49.8–51.8) | 59.0 ms (57.0–60.8) | 109.9 ms (108.2–113.3) | 204.4 ms (203.3–205.2) | 0.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 1 | 0.5 | 0 | — | — |
| two_hop | 1 | 0.82 | 0 | — | — |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 17 | 5 |
| one_hop | 17 | 5 |
| two_hop | 17 | 5 |

### p5-after-original — Authored multi-document computing retrieval v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `302419b8cba4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.266s / 0.441s | 22 | 0 |
| one_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.263s / 0.482s | 25 | 4 |
| two_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.27s / 0.479s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 17/17 | 0.941 | 0.971 | 272.3 ms (256.0–295.0) | 456.3 ms (441.0–485.0) | 0.0 ms | 58.1 ms (56.2–61.0) | 58.2 ms (56.4–61.1) | 205.8 ms (181.7–238.7) | 0.3 ms |
| one_hop | 3 | 17/17 | 0.941 | 0.971 | 282.7 ms (263.0–311.0) | 500.7 ms (474.0–546.0) | 46.4 ms (46.2–46.6) | 37.4 ms (13.3–50.1) | 58.3 ms (57.5–59.7) | 210.6 ms (179.2–238.5) | 0.3 ms |
| two_hop | 3 | 17/17 | 0.941 | 0.971 | 268.7 ms (262.0–274.0) | 516.7 ms (479.0–587.0) | 46.6 ms (46.2–46.8) | 48.0 ms (46.7–49.5) | 60.1 ms (57.2–61.7) | 208.9 ms (199.4–215.7) | 0.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 1 | 0.5 | 0 | — | — |
| two_hop | 1 | 0.82 | 0 | — | — |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 17 | 5 |
| one_hop | 17 | 5 |
| two_hop | 17 | 5 |
