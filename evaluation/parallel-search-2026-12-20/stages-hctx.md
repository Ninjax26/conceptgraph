### p5-before-hctx — Frozen corpus held-out graph-context questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `413ba8f906c2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 3/4 | 2/4 | 0/4 | 0 | 0/4 | 2 | — | — | 0.147s / 0.216s | 5 | 0 |
| one_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.207s / 0.23s | 10 | 5 |
| two_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.205s / 0.223s | 10 | 5 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 0/4 | 0.229 | 0.146 | 147.0 ms | 216.0 ms | 0.0 ms | 16.3 ms | 16.4 ms | 131.9 ms | 0.2 ms |
| one_hop | 1 | 4/4 | 0.375 | 0.146 | 207.0 ms | 230.0 ms | 6.4 ms | 21.2 ms | 27.2 ms | 145.4 ms | 39.2 ms |
| two_hop | 1 | 4/4 | 0.375 | 0.146 | 205.0 ms | 223.0 ms | 6.5 ms | 20.3 ms | 26.1 ms | 135.1 ms | 39.5 ms |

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


### p5-after-hctx — Frozen corpus held-out graph-context questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `413ba8f906c2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 3/4 | 2/4 | 0/4 | 0 | 0/4 | 2 | — | — | 0.223s / 0.243s | 5 | 0 |
| one_hop | 3/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.273s / 0.303s | 10 | 5 |
| two_hop | 3/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.229s / 0.277s | 10 | 5 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 0/4 | 0.229 | 0.146 | 223.0 ms | 243.0 ms | 0.0 ms | 21.1 ms | 21.2 ms | 201.5 ms | 0.3 ms |
| one_hop | 1 | 4/4 | 0.229 | 0.146 | 273.0 ms | 303.0 ms | 7.2 ms | 18.1 ms | 27.5 ms | 178.5 ms | 50.7 ms |
| two_hop | 1 | 4/4 | 0.229 | 0.146 | 229.0 ms | 277.0 ms | 7.4 ms | 17.1 ms | 24.2 ms | 164.8 ms | 40.3 ms |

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
