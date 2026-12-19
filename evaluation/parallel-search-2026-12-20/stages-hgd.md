### p4-before-hgd — Held-out heading-named questions, graph-dependent corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `eaadbcbfd314`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.281s / 0.291s | 12 | 0 |
| one_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.28s / 0.3s | 12 | 0 |
| two_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.279s / 0.293s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 9/9 | 1.0 | 1.0 | 281.0 ms | 291.0 ms | 0.0 ms | 21.9 ms | 22.1 ms | 258.0 ms | 0.3 ms |
| one_hop | 1 | 9/9 | 0.889 | 1.0 | 280.0 ms | 300.0 ms | 6.8 ms | 23.2 ms | 30.7 ms | 246.5 ms | 0.2 ms |
| two_hop | 1 | 9/9 | 0.944 | 1.0 | 279.0 ms | 293.0 ms | 6.5 ms | 22.3 ms | 28.7 ms | 248.0 ms | 0.3 ms |

First failing stage per question:

| Mode | admitted_unsupported | complete | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 1 | 9 | 2 |
| one_hop | 1 | 9 | 2 |
| two_hop | 1 | 9 | 2 |

Cases not complete in at least one mode: `e11` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)


### p4-after-hgd — Held-out heading-named questions, graph-dependent corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `eaadbcbfd314`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.181s / 0.203s | 12 | 0 |
| one_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.184s / 0.206s | 12 | 0 |
| two_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.185s / 0.211s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 9/9 | 1.0 | 1.0 | 181.0 ms | 203.0 ms | 0.0 ms | 18.4 ms | 18.4 ms | 157.8 ms | 0.2 ms |
| one_hop | 1 | 9/9 | 1.0 | 1.0 | 184.0 ms | 206.0 ms | 5.8 ms | 15.9 ms | 21.6 ms | 157.2 ms | 0.2 ms |
| two_hop | 1 | 9/9 | 1.0 | 1.0 | 185.0 ms | 211.0 ms | 6.5 ms | 15.1 ms | 23.0 ms | 160.1 ms | 0.2 ms |

First failing stage per question:

| Mode | admitted_unsupported | complete | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 1 | 9 | 2 |
| one_hop | 1 | 9 | 2 |
| two_hop | 1 | 9 | 2 |

Cases not complete in at least one mode: `e11` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)
