### p4-before-acmp — Held-out concept-matching questions, computing corpus v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `05e3e7bbb048`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.365s / 0.454s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.369s / 0.505s | 7 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.365s / 0.512s | 7 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 365.0 ms | 454.0 ms | 0.0 ms | 22.7 ms | 22.9 ms | 340.5 ms | 0.3 ms |
| one_hop | 1 | 6/6 | 1.0 | 1.0 | 369.0 ms | 505.0 ms | 7.6 ms | 23.4 ms | 30.9 ms | 330.2 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 365.0 ms | 512.0 ms | 7.1 ms | 25.1 ms | 32.0 ms | 331.9 ms | 0.3 ms |

First failing stage per question:

| Mode | admitted_unsupported | complete |
| --- | ---: | ---: |
| vector_only | 1 | 6 |
| one_hop | 1 | 6 |
| two_hop | 1 | 6 |

Cases not complete in at least one mode: `b07` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)


### p4-after-acmp — Held-out concept-matching questions, computing corpus v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `05e3e7bbb048`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.322s / 0.335s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.317s / 0.349s | 7 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.33s / 0.421s | 7 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 322.0 ms | 335.0 ms | 0.0 ms | 19.1 ms | 19.1 ms | 300.1 ms | 0.2 ms |
| one_hop | 1 | 6/6 | 1.0 | 1.0 | 317.0 ms | 349.0 ms | 6.3 ms | 17.2 ms | 23.3 ms | 283.9 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 330.0 ms | 421.0 ms | 7.7 ms | 17.1 ms | 25.0 ms | 307.2 ms | 0.3 ms |

First failing stage per question:

| Mode | admitted_unsupported | complete |
| --- | ---: | ---: |
| vector_only | 1 | 6 |
| one_hop | 1 | 6 |
| two_hop | 1 | 6 |

Cases not complete in at least one mode: `b07` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)
