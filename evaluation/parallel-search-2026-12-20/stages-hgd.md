### p5-before-hgd — Held-out heading-named questions, graph-dependent corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `eaadbcbfd314`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.16s / 0.164s | 12 | 0 |
| one_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.165s / 0.181s | 12 | 0 |
| two_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.172s / 0.181s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 9/9 | 1.0 | 1.0 | 160.0 ms | 164.0 ms | 0.0 ms | 16.3 ms | 16.4 ms | 143.6 ms | 0.3 ms |
| one_hop | 1 | 9/9 | 0.944 | 1.0 | 165.0 ms | 181.0 ms | 6.0 ms | 16.4 ms | 22.4 ms | 142.5 ms | 0.3 ms |
| two_hop | 1 | 9/9 | 0.944 | 1.0 | 172.0 ms | 181.0 ms | 5.8 ms | 16.6 ms | 22.1 ms | 143.5 ms | 0.2 ms |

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


### p5-after-hgd — Held-out heading-named questions, graph-dependent corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `eaadbcbfd314`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.18s / 0.217s | 12 | 0 |
| one_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.189s / 0.213s | 12 | 0 |
| two_hop | 9/9 | 9/9 | 9/9 | 1.0 | 9/9 | 0 | e11 | — | 0.182s / 0.207s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 9/9 | 1.0 | 1.0 | 180.0 ms | 217.0 ms | 0.0 ms | 21.2 ms | 21.3 ms | 156.5 ms | 0.3 ms |
| one_hop | 1 | 9/9 | 1.0 | 1.0 | 189.0 ms | 213.0 ms | 6.4 ms | 14.9 ms | 22.3 ms | 163.4 ms | 0.3 ms |
| two_hop | 1 | 9/9 | 1.0 | 1.0 | 182.0 ms | 207.0 ms | 5.6 ms | 17.3 ms | 24.3 ms | 159.8 ms | 0.3 ms |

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
