### p3-before-frozen — Frozen mixed-subject set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `166d69e5b4e2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/16 | 13/16 | 12/16 | 0.75 | 17/22 | 0 | — | — | 0.17s / 0.222s | 23 | 0 |
| one_hop | 15/16 | 13/16 | 14/16 | 0.906 | 20/22 | 0 | — | — | 0.195s / 0.245s | 26 | 4 |
| two_hop | 15/16 | 13/16 | 16/16 | 1.0 | 22/22 | 0 | — | — | 0.191s / 0.251s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 12/16 | 0.766 | 0.778 | 170.0 ms | 222.0 ms | 0.0 ms | 16.9 ms | 17.1 ms | 151.0 ms | 0.2 ms |
| one_hop | 1 | 14/16 | 0.745 | 0.778 | 195.0 ms | 245.0 ms | 7.3 ms | 21.2 ms | 29.4 ms | 148.1 ms | 0.3 ms |
| two_hop | 1 | 16/16 | 0.745 | 0.778 | 191.0 ms | 251.0 ms | 7.9 ms | 21.4 ms | 32.0 ms | 146.7 ms | 0.2 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 4.39 | 1.7 | 7 | — | — |
| two_hop | 4.39 | 2.04 | 7 | — | — |

First failing stage per question:

| Mode | complete | raw_top5 | refused_ok | rerank_top5 |
| --- | ---: | ---: | ---: | ---: |
| vector_only | 12 | 4 | 7 | 0 |
| one_hop | 14 | 1 | 7 | 1 |
| two_hop | 16 | 0 | 7 | 0 |

Cases not complete in at least one mode: `f10` (vector_only: raw_top5); `f11` (vector_only: raw_top5, one_hop: raw_top5); `f12` (vector_only: raw_top5, one_hop: rerank_top5); `f13` (vector_only: raw_top5)


### p3-after-frozen — Frozen mixed-subject set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `166d69e5b4e2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/16 | 13/16 | 12/16 | 0.75 | 17/22 | 0 | — | — | 0.153s / 0.21s | 23 | 0 |
| one_hop | 15/16 | 13/16 | 14/16 | 0.906 | 20/22 | 0 | — | — | 0.163s / 0.202s | 26 | 4 |
| two_hop | 15/16 | 13/16 | 16/16 | 1.0 | 22/22 | 0 | — | — | 0.159s / 0.22s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 12/16 | 0.766 | 0.778 | 153.0 ms | 210.0 ms | 0.0 ms | 16.0 ms | 16.1 ms | 136.4 ms | 0.2 ms |
| one_hop | 1 | 14/16 | 0.745 | 0.778 | 163.0 ms | 202.0 ms | 5.0 ms | 16.9 ms | 21.6 ms | 131.5 ms | 0.3 ms |
| two_hop | 1 | 16/16 | 0.745 | 0.778 | 159.0 ms | 220.0 ms | 5.0 ms | 17.5 ms | 22.4 ms | 134.8 ms | 0.2 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 0.74 | 0.48 | 4 | — | — |
| two_hop | 0.74 | 0.7 | 4 | — | — |

First failing stage per question:

| Mode | complete | raw_top5 | refused_ok | rerank_top5 |
| --- | ---: | ---: | ---: | ---: |
| vector_only | 12 | 4 | 7 | 0 |
| one_hop | 14 | 1 | 7 | 1 |
| two_hop | 16 | 0 | 7 | 0 |

Cases not complete in at least one mode: `f10` (vector_only: raw_top5); `f11` (vector_only: raw_top5, one_hop: raw_top5); `f12` (vector_only: raw_top5, one_hop: rerank_top5); `f13` (vector_only: raw_top5)
