### p3-before-hctx — Frozen corpus held-out graph-context questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `413ba8f906c2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 3/4 | 2/4 | 0/4 | 0 | 0/4 | 2 | — | — | 0.178s / 0.282s | 5 | 0 |
| one_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.254s / 0.457s | 10 | 5 |
| two_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.252s / 0.277s | 10 | 5 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 0/4 | 0.229 | 0.146 | 178.0 ms | 282.0 ms | 0.0 ms | 17.6 ms | 17.8 ms | 161.0 ms | 0.3 ms |
| one_hop | 1 | 4/4 | 0.279 | 0.146 | 254.0 ms | 457.0 ms | 8.8 ms | 23.6 ms | 31.1 ms | 186.2 ms | 37.8 ms |
| two_hop | 1 | 4/4 | 0.279 | 0.146 | 252.0 ms | 277.0 ms | 9.6 ms | 26.3 ms | 33.4 ms | 165.0 ms | 43.8 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 4.6 | 2 | 1 | — | — |
| two_hop | 4.6 | 2.8 | 1 | — | — |

First failing stage per question:

| Mode | complete | evidence_gate | raw_top5 | refused_ok | refused_supported |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 1 | 1 | 1 | 2 |
| one_hop | 4 | 0 | 0 | 1 | 0 |
| two_hop | 4 | 0 | 0 | 1 | 0 |

Cases not complete in at least one mode: `n01` (vector_only: refused_supported); `n02` (vector_only: refused_supported); `n03` (vector_only: evidence_gate); `n04` (vector_only: raw_top5)


### p3-after-hctx — Frozen corpus held-out graph-context questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `413ba8f906c2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 3/4 | 2/4 | 0/4 | 0 | 0/4 | 2 | — | — | 0.151s / 0.156s | 5 | 0 |
| one_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.196s / 0.214s | 10 | 5 |
| two_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.192s / 0.207s | 10 | 5 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 0/4 | 0.229 | 0.146 | 151.0 ms | 156.0 ms | 0.0 ms | 16.0 ms | 16.2 ms | 135.0 ms | 0.3 ms |
| one_hop | 1 | 4/4 | 0.375 | 0.146 | 196.0 ms | 214.0 ms | 5.4 ms | 18.1 ms | 23.5 ms | 132.5 ms | 39.2 ms |
| two_hop | 1 | 4/4 | 0.375 | 0.146 | 192.0 ms | 207.0 ms | 5.3 ms | 19.1 ms | 24.5 ms | 128.6 ms | 34.6 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 1 | 1 | 1 | — | — |
| two_hop | 1 | 1.8 | 1 | — | — |

First failing stage per question:

| Mode | complete | evidence_gate | raw_top5 | refused_ok | refused_supported |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 1 | 1 | 1 | 2 |
| one_hop | 4 | 0 | 0 | 1 | 0 |
| two_hop | 4 | 0 | 0 | 1 | 0 |

Cases not complete in at least one mode: `n01` (vector_only: refused_supported); `n02` (vector_only: refused_supported); `n03` (vector_only: evidence_gate); `n04` (vector_only: raw_top5)
