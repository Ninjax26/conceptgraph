### p5-before-hnum — Frozen corpus held-out numeric set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `ee908d29cd4e`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.167s / 0.187s | 12 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.172s / 0.193s | 12 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.17s / 0.19s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 167.0 ms | 187.0 ms | 0.0 ms | 16.6 ms | 16.8 ms | 149.6 ms | 0.3 ms |
| one_hop | 1 | 6/6 | 1.0 | 1.0 | 172.0 ms | 193.0 ms | 4.9 ms | 18.0 ms | 22.0 ms | 147.5 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 170.0 ms | 190.0 ms | 0.7 ms | 16.6 ms | 19.4 ms | 152.0 ms | 0.3 ms |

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


### p5-after-hnum — Frozen corpus held-out numeric set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `ee908d29cd4e`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.166s / 0.201s | 12 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.169s / 0.234s | 12 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.156s / 0.217s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 166.0 ms | 201.0 ms | 0.0 ms | 16.9 ms | 17.0 ms | 148.2 ms | 0.3 ms |
| one_hop | 1 | 6/6 | 1.0 | 1.0 | 169.0 ms | 234.0 ms | 4.4 ms | 15.6 ms | 18.5 ms | 149.5 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 156.0 ms | 217.0 ms | 0.7 ms | 15.9 ms | 18.4 ms | 138.1 ms | 0.3 ms |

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
