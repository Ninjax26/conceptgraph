### p5-before-acmp — Held-out concept-matching questions, computing corpus v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `05e3e7bbb048`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.205s / 0.239s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.218s / 0.255s | 7 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.208s / 0.257s | 7 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 205.0 ms | 239.0 ms | 0.0 ms | 16.4 ms | 16.5 ms | 190.6 ms | 0.3 ms |
| one_hop | 1 | 6/6 | 1.0 | 1.0 | 218.0 ms | 255.0 ms | 6.5 ms | 17.3 ms | 26.0 ms | 192.1 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 208.0 ms | 257.0 ms | 6.1 ms | 16.8 ms | 23.4 ms | 185.8 ms | 0.2 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | 0/7 | 0 (0) |
| one_hop | 1 | 0.29 | 1 | 7/7 | 0 (0) |
| two_hop | 1 | 0.57 | 1 | 7/7 | 0 (0) |

First failing stage per question:

| Mode | admitted_unsupported | complete |
| --- | ---: | ---: |
| vector_only | 1 | 6 |
| one_hop | 1 | 6 |
| two_hop | 1 | 6 |

Cases not complete in at least one mode: `b07` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)


### p5-after-acmp — Held-out concept-matching questions, computing corpus v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `05e3e7bbb048`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.215s / 0.259s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.24s / 0.283s | 7 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | b07 | — | 0.23s / 0.306s | 7 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 215.0 ms | 259.0 ms | 0.0 ms | 19.0 ms | 19.0 ms | 196.8 ms | 0.2 ms |
| one_hop | 1 | 6/6 | 1.0 | 1.0 | 240.0 ms | 283.0 ms | 6.2 ms | 16.9 ms | 22.5 ms | 217.0 ms | 0.2 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 230.0 ms | 306.0 ms | 5.5 ms | 15.8 ms | 21.2 ms | 208.9 ms | 0.2 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | 0/7 | 0 (0) |
| one_hop | 1 | 0.29 | 1 | 7/7 | 0 (0) |
| two_hop | 1 | 0.57 | 1 | 7/7 | 0 (0) |

First failing stage per question:

| Mode | admitted_unsupported | complete |
| --- | ---: | ---: |
| vector_only | 1 | 6 |
| one_hop | 1 | 6 |
| two_hop | 1 | 6 |

Cases not complete in at least one mode: `b07` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)
