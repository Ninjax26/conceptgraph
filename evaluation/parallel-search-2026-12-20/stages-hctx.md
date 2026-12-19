### p4-before-hctx — Frozen corpus held-out graph-context questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `413ba8f906c2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 3/4 | 2/4 | 0/4 | 0 | 0/4 | 2 | — | — | 0.252s / 0.274s | 5 | 0 |
| one_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.323s / 0.374s | 10 | 5 |
| two_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.324s / 0.345s | 10 | 5 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 0/4 | 0.229 | 0.146 | 252.0 ms | 274.0 ms | 0.0 ms | 21.6 ms | 21.8 ms | 230.5 ms | 0.2 ms |
| one_hop | 1 | 4/4 | 0.279 | 0.146 | 323.0 ms | 374.0 ms | 6.8 ms | 23.2 ms | 30.1 ms | 230.4 ms | 58.6 ms |
| two_hop | 1 | 4/4 | 0.279 | 0.146 | 324.0 ms | 345.0 ms | 7.2 ms | 25.1 ms | 33.0 ms | 230.8 ms | 59.8 ms |

First failing stage per question:

| Mode | complete | evidence_gate | raw_top5 | refused_ok | refused_supported |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 1 | 1 | 1 | 2 |
| one_hop | 4 | 0 | 0 | 1 | 0 |
| two_hop | 4 | 0 | 0 | 1 | 0 |

Cases not complete in at least one mode: `n01` (vector_only: refused_supported); `n02` (vector_only: refused_supported); `n03` (vector_only: evidence_gate); `n04` (vector_only: raw_top5)


### p4-after-hctx — Frozen corpus held-out graph-context questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `413ba8f906c2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 3/4 | 2/4 | 0/4 | 0 | 0/4 | 2 | — | — | 0.201s / 0.237s | 5 | 0 |
| one_hop | 3/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.227s / 0.263s | 10 | 5 |
| two_hop | 3/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.225s / 0.246s | 10 | 5 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 0/4 | 0.229 | 0.146 | 201.0 ms | 237.0 ms | 0.0 ms | 16.7 ms | 16.8 ms | 184.5 ms | 0.2 ms |
| one_hop | 1 | 4/4 | 0.229 | 0.146 | 227.0 ms | 263.0 ms | 6.7 ms | 16.5 ms | 26.1 ms | 161.2 ms | 45.0 ms |
| two_hop | 1 | 4/4 | 0.229 | 0.146 | 225.0 ms | 246.0 ms | 8.0 ms | 17.2 ms | 25.3 ms | 161.9 ms | 38.6 ms |

First failing stage per question:

| Mode | complete | evidence_gate | raw_top5 | refused_ok | refused_supported |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 1 | 1 | 1 | 2 |
| one_hop | 4 | 0 | 0 | 1 | 0 |
| two_hop | 4 | 0 | 0 | 1 | 0 |

Cases not complete in at least one mode: `n01` (vector_only: refused_supported); `n02` (vector_only: refused_supported); `n03` (vector_only: evidence_gate); `n04` (vector_only: raw_top5)
