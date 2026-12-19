### p3-before-hprereq — Frozen corpus held-out prerequisite questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `f54ef2df2c0f`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 5/6 | 6/6 | 2/6 | 0.333 | 2/6 | 4 | — | — | 0.211s / 0.311s | 10 | 0 |
| one_hop | 6/6 | 6/6 | 4/6 | 0.667 | 4/6 | 2 | — | — | 0.288s / 0.355s | 19 | 8 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.326s / 0.398s | 24 | 8 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 2/6 | 0.472 | 0.889 | 211.0 ms | 311.0 ms | 0.0 ms | 22.2 ms | 22.5 ms | 188.7 ms | 0.2 ms |
| one_hop | 1 | 4/6 | 0.414 | 0.889 | 288.0 ms | 355.0 ms | 8.2 ms | 24.4 ms | 33.0 ms | 216.5 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 0.353 | 0.889 | 326.0 ms | 398.0 ms | 7.7 ms | 26.6 ms | 34.5 ms | 215.7 ms | 50.4 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 4.8 | 1.9 | 4 | — | — |
| two_hop | 4.8 | 2.2 | 4 | — | — |

First failing stage per question:

| Mode | complete | refused_ok | refused_supported |
| --- | ---: | ---: | ---: |
| vector_only | 2 | 4 | 4 |
| one_hop | 4 | 4 | 2 |
| two_hop | 6 | 4 | 0 |

Cases not complete in at least one mode: `p01` (vector_only: refused_supported); `p03` (vector_only: refused_supported); `p04` (vector_only: refused_supported, one_hop: refused_supported); `p06` (vector_only: refused_supported, one_hop: refused_supported)


### p3-after-hprereq — Frozen corpus held-out prerequisite questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `f54ef2df2c0f`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 5/6 | 6/6 | 2/6 | 0.333 | 2/6 | 4 | — | — | 0.154s / 0.212s | 10 | 0 |
| one_hop | 6/6 | 6/6 | 4/6 | 0.667 | 4/6 | 2 | — | — | 0.178s / 0.259s | 19 | 8 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.223s / 0.28s | 24 | 8 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 2/6 | 0.472 | 0.889 | 154.0 ms | 212.0 ms | 0.0 ms | 16.4 ms | 16.5 ms | 136.8 ms | 0.2 ms |
| one_hop | 1 | 4/6 | 0.506 | 0.889 | 178.0 ms | 259.0 ms | 5.1 ms | 18.6 ms | 23.6 ms | 131.5 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 0.444 | 0.889 | 223.0 ms | 280.0 ms | 5.2 ms | 18.1 ms | 23.8 ms | 136.3 ms | 42.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 1 | 0.8 | 4 | — | — |
| two_hop | 1 | 1.4 | 4 | — | — |

First failing stage per question:

| Mode | complete | refused_ok | refused_supported |
| --- | ---: | ---: | ---: |
| vector_only | 2 | 4 | 4 |
| one_hop | 4 | 4 | 2 |
| two_hop | 6 | 4 | 0 |

Cases not complete in at least one mode: `p01` (vector_only: refused_supported); `p03` (vector_only: refused_supported); `p04` (vector_only: refused_supported, one_hop: refused_supported); `p06` (vector_only: refused_supported, one_hop: refused_supported)
