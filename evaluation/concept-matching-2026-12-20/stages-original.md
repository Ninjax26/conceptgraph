### p3-before-original — Authored multi-document computing retrieval v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `302419b8cba4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.23s / 0.495s | 22 | 0 |
| one_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.269s / 0.424s | 25 | 4 |
| two_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.261s / 0.486s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 17/17 | 0.941 | 0.971 | 230.0 ms | 495.0 ms | 0.0 ms | 17.1 ms | 17.3 ms | 215.0 ms | 0.3 ms |
| one_hop | 1 | 17/17 | 0.897 | 0.971 | 269.0 ms | 424.0 ms | 9.0 ms | 20.5 ms | 30.1 ms | 236.2 ms | 0.3 ms |
| two_hop | 1 | 17/17 | 0.868 | 0.971 | 261.0 ms | 486.0 ms | 9.6 ms | 21.3 ms | 31.3 ms | 230.1 ms | 0.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 4.27 | 1.91 | 3 | — | — |
| two_hop | 4.27 | 2.64 | 3 | — | — |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 17 | 5 |
| one_hop | 17 | 5 |
| two_hop | 17 | 5 |

### p3-after-original — Authored multi-document computing retrieval v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `302419b8cba4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.226s / 0.434s | 22 | 0 |
| one_hop | 17/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.241s / 0.515s | 25 | 4 |
| two_hop | 17/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.241s / 0.608s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 17/17 | 0.941 | 0.971 | 226.0 ms | 434.0 ms | 0.0 ms | 16.9 ms | 17.1 ms | 206.1 ms | 0.3 ms |
| one_hop | 1 | 17/17 | 0.912 | 0.971 | 241.0 ms | 515.0 ms | 5.8 ms | 18.2 ms | 24.3 ms | 217.0 ms | 0.3 ms |
| two_hop | 1 | 17/17 | 0.912 | 0.971 | 241.0 ms | 608.0 ms | 5.7 ms | 19.4 ms | 25.8 ms | 208.0 ms | 0.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 1 | 0.5 | 0 | — | — |
| two_hop | 1 | 0.82 | 0 | — | — |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 17 | 5 |
| one_hop | 17 | 5 |
| two_hop | 17 | 5 |
