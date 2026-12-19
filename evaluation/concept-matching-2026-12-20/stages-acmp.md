### p3-before-acmp — Held-out concept-matching questions, computing corpus v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `05e3e7bbb048`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.245s / 0.291s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.217s / 0.301s | 7 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.229s / 0.3s | 7 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 245.0 ms | 291.0 ms | 0.0 ms | 17.9 ms | 18.0 ms | 226.3 ms | 0.3 ms |
| one_hop | 1 | 6/6 | 1.0 | 1.0 | 217.0 ms | 301.0 ms | 6.5 ms | 19.8 ms | 28.9 ms | 190.4 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 229.0 ms | 300.0 ms | 6.6 ms | 18.6 ms | 24.9 ms | 208.1 ms | 0.2 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | 0/7 | 0 (0) |
| one_hop | 5 | 1 | 1 | 7/7 | 28 (7) |
| two_hop | 5 | 1.29 | 1 | 7/7 | 28 (7) |

First failing stage per question:

| Mode | admitted_unsupported | complete |
| --- | ---: | ---: |
| vector_only | 1 | 6 |
| one_hop | 1 | 6 |
| two_hop | 1 | 6 |

Cases not complete in at least one mode: `b07` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)


### p3-after-acmp — Held-out concept-matching questions, computing corpus v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `05e3e7bbb048`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.203s / 0.232s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.2s / 0.217s | 7 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.203s / 0.293s | 7 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 203.0 ms | 232.0 ms | 0.0 ms | 16.8 ms | 17.0 ms | 184.6 ms | 0.3 ms |
| one_hop | 1 | 6/6 | 1.0 | 1.0 | 200.0 ms | 217.0 ms | 5.8 ms | 17.5 ms | 22.9 ms | 179.4 ms | 0.2 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 203.0 ms | 293.0 ms | 5.0 ms | 16.2 ms | 21.8 ms | 180.6 ms | 0.2 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | 0/7 | 0 (0) |
| one_hop | 1 | 0.29 | 1 | 7/7 | 0 (0) |
| two_hop | 1 | 0.57 | 1 | 7/7 | 0 (0) |

First failing stage per question:

| Mode | admitted_unsupported | complete |
| --- | ---: | ---: |
| vector_only | 1 | 6 |
| one_hop | 1 | 6 |
| two_hop | 1 | 6 |

Cases not complete in at least one mode: `b07` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)
