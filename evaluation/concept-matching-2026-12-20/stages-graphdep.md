### p3-before-graphdep — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 5 | — | — | 0.166s / 0.228s | 22 | 0 |
| one_hop | 13/18 | 11/18 | 12/18 | 0.75 | 0/0 | 2 | — | — | 0.209s / 0.255s | 33 | 12 |
| two_hop | 13/18 | 11/18 | 18/18 | 1.0 | 0/0 | 0 | — | — | 0.221s / 0.262s | 40 | 12 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/18 | 0.473 | 0.457 | 166.0 ms | 228.0 ms | 0.0 ms | 17.5 ms | 17.7 ms | 148.0 ms | 0.2 ms |
| one_hop | 1 | 12/18 | 0.474 | 0.469 | 209.0 ms | 255.0 ms | 8.8 ms | 20.8 ms | 29.8 ms | 156.3 ms | 0.3 ms |
| two_hop | 1 | 18/18 | 0.465 | 0.469 | 221.0 ms | 262.0 ms | 8.7 ms | 22.0 ms | 32.0 ms | 149.8 ms | 22.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 4.27 | 1.86 | 4 | — | — |
| two_hop | 4.27 | 2.77 | 4 | — | — |

First failing stage per question:

| Mode | candidate_pool | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 6 | 1 | 5 | 4 | 5 | 1 |
| one_hop | 1 | 12 | 0 | 3 | 4 | 2 | 0 |
| two_hop | 0 | 18 | 0 | 0 | 4 | 0 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate); `g10` (vector_only: refused_supported); `g11` (vector_only: refused_supported); `g12` (vector_only: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: candidate_pool); `g15` (vector_only: refused_supported, one_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5)


### p3-after-graphdep — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 5 | — | — | 0.174s / 0.217s | 22 | 0 |
| one_hop | 13/18 | 12/18 | 12/18 | 0.75 | 0/0 | 2 | — | — | 0.191s / 0.282s | 33 | 12 |
| two_hop | 15/18 | 12/18 | 18/18 | 1.0 | 0/0 | 0 | — | — | 0.218s / 0.283s | 40 | 12 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/18 | 0.473 | 0.457 | 174.0 ms | 217.0 ms | 0.0 ms | 17.1 ms | 17.3 ms | 155.7 ms | 0.2 ms |
| one_hop | 1 | 12/18 | 0.474 | 0.48 | 191.0 ms | 282.0 ms | 5.7 ms | 20.3 ms | 26.4 ms | 149.1 ms | 0.2 ms |
| two_hop | 1 | 18/18 | 0.497 | 0.48 | 218.0 ms | 283.0 ms | 5.3 ms | 19.2 ms | 24.8 ms | 150.3 ms | 22.4 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 0.86 | 0.82 | 1 | — | — |
| two_hop | 0.86 | 1.36 | 1 | — | — |

First failing stage per question:

| Mode | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 6 | 1 | 5 | 4 | 5 | 1 |
| one_hop | 12 | 0 | 4 | 4 | 2 | 0 |
| two_hop | 18 | 0 | 0 | 4 | 0 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate); `g10` (vector_only: refused_supported); `g11` (vector_only: refused_supported); `g12` (vector_only: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: raw_top5); `g15` (vector_only: refused_supported, one_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5)
