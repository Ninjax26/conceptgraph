### p4-before-hnum — Frozen corpus held-out numeric set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `ee908d29cd4e`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.273s / 0.282s | 12 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.264s / 0.309s | 12 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.27s / 0.293s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 273.0 ms | 282.0 ms | 0.0 ms | 20.5 ms | 20.7 ms | 246.8 ms | 0.3 ms |
| one_hop | 1 | 6/6 | 0.917 | 1.0 | 264.0 ms | 309.0 ms | 7.1 ms | 22.7 ms | 29.4 ms | 234.7 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 270.0 ms | 293.0 ms | 7.2 ms | 22.1 ms | 29.4 ms | 236.0 ms | 0.3 ms |

First failing stage per question:

| Mode | admitted_unsupported | complete | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 1 | 6 | 5 |
| one_hop | 1 | 6 | 5 |
| two_hop | 1 | 6 | 5 |

Cases not complete in at least one mode: `h11` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)


### p4-after-hnum — Frozen corpus held-out numeric set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `ee908d29cd4e`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.167s / 0.197s | 12 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.172s / 0.208s | 12 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.169s / 0.184s | 12 | 0 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 6/6 | 1.0 | 1.0 | 167.0 ms | 197.0 ms | 0.0 ms | 17.1 ms | 17.2 ms | 147.8 ms | 0.3 ms |
| one_hop | 1 | 6/6 | 1.0 | 1.0 | 172.0 ms | 208.0 ms | 6.2 ms | 14.3 ms | 21.0 ms | 143.3 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 1.0 | 1.0 | 169.0 ms | 184.0 ms | 6.0 ms | 14.5 ms | 21.2 ms | 143.2 ms | 0.3 ms |

First failing stage per question:

| Mode | admitted_unsupported | complete | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 1 | 6 | 5 |
| one_hop | 1 | 6 | 5 |
| two_hop | 1 | 6 | 5 |

Cases not complete in at least one mode: `h11` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)
