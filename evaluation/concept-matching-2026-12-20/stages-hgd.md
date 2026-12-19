### p3-before-hgd — Held-out heading-named questions, graph-dependent corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `eaadbcbfd314`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.216s / 0.276s | 12 | 0 |
| one_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.227s / 0.279s | 12 | 0 |
| two_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.219s / 0.269s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 9/9 | 1.0 | 1.0 | 216.0 ms | 276.0 ms | 0.0 ms | 21.7 ms | 21.8 ms | 197.2 ms | 0.3 ms |
| one_hop | 1 | 9/9 | 0.889 | 1.0 | 227.0 ms | 279.0 ms | 6.8 ms | 24.3 ms | 31.6 ms | 186.8 ms | 0.3 ms |
| two_hop | 1 | 9/9 | 0.944 | 1.0 | 219.0 ms | 269.0 ms | 8.2 ms | 23.0 ms | 30.4 ms | 188.6 ms | 0.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 3.58 | 0.83 | 3 | — | — |
| two_hop | 3.58 | 1.08 | 3 | — | — |

First failing stage per question:

| Mode | admitted_unsupported | complete | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 1 | 9 | 2 |
| one_hop | 1 | 9 | 2 |
| two_hop | 1 | 9 | 2 |

Cases not complete in at least one mode: `e11` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)


### p3-after-hgd — Held-out heading-named questions, graph-dependent corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `eaadbcbfd314`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.151s / 0.164s | 12 | 0 |
| one_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.157s / 0.179s | 12 | 0 |
| two_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.155s / 0.173s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 9/9 | 1.0 | 1.0 | 151.0 ms | 164.0 ms | 0.0 ms | 15.3 ms | 15.4 ms | 136.0 ms | 0.2 ms |
| one_hop | 1 | 9/9 | 0.944 | 1.0 | 157.0 ms | 179.0 ms | 4.4 ms | 15.5 ms | 19.8 ms | 134.8 ms | 0.2 ms |
| two_hop | 1 | 9/9 | 0.944 | 1.0 | 155.0 ms | 173.0 ms | 4.6 ms | 16.1 ms | 21.1 ms | 134.4 ms | 0.2 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 1 | 0.25 | 3 | — | — |
| two_hop | 1 | 0.33 | 3 | — | — |

First failing stage per question:

| Mode | admitted_unsupported | complete | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 1 | 9 | 2 |
| one_hop | 1 | 9 | 2 |
| two_hop | 1 | 9 | 2 |

Cases not complete in at least one mode: `e11` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)
