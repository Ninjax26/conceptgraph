### p3-before-hnum — Frozen corpus held-out numeric set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `ee908d29cd4e`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.204s / 0.222s | 12 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.205s / 0.238s | 12 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.209s / 0.255s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 204.0 ms | 222.0 ms | 0.0 ms | 22.8 ms | 23.0 ms | 181.4 ms | 0.3 ms |
| one_hop | 1 | 6/6 | 0.917 | 1.0 | 205.0 ms | 238.0 ms | 7.0 ms | 22.5 ms | 29.9 ms | 179.6 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 209.0 ms | 255.0 ms | 7.3 ms | 21.6 ms | 29.1 ms | 181.2 ms | 0.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 4.75 | 1.58 | 6 | — | — |
| two_hop | 4.75 | 1.75 | 6 | — | — |

First failing stage per question:

| Mode | admitted_unsupported | complete | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 1 | 6 | 5 |
| one_hop | 1 | 6 | 5 |
| two_hop | 1 | 6 | 5 |

Cases not complete in at least one mode: `h11` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)


### p3-after-hnum — Frozen corpus held-out numeric set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `ee908d29cd4e`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.15s / 0.202s | 12 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.159s / 0.207s | 12 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.157s / 0.176s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 150.0 ms | 202.0 ms | 0.0 ms | 15.1 ms | 15.2 ms | 134.4 ms | 0.3 ms |
| one_hop | 1 | 6/6 | 1.0 | 1.0 | 159.0 ms | 207.0 ms | 4.1 ms | 16.4 ms | 19.9 ms | 138.1 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 157.0 ms | 176.0 ms | 0.7 ms | 15.9 ms | 18.4 ms | 139.7 ms | 0.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 0.42 | 0.08 | 3 | — | — |
| two_hop | 0.42 | 0.08 | 3 | — | — |

First failing stage per question:

| Mode | admitted_unsupported | complete | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 1 | 6 | 5 |
| one_hop | 1 | 6 | 5 |
| two_hop | 1 | 6 | 5 |

Cases not complete in at least one mode: `h11` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)
