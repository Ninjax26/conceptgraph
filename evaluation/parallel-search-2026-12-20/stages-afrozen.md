### p5-before-afrozen — Held-out concept-matching questions, frozen corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `dfec015821b4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 5/6 | 0.833 | 5/6 | 0 | — | — | 0.179s / 0.192s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.197s / 0.223s | 8 | 1 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.181s / 0.211s | 8 | 1 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 5/6 | 0.889 | 0.889 | 179.0 ms | 192.0 ms | 0.0 ms | 17.3 ms | 17.5 ms | 162.7 ms | 0.2 ms |
| one_hop | 1 | 6/6 | 0.889 | 0.889 | 197.0 ms | 223.0 ms | 7.6 ms | 18.4 ms | 28.2 ms | 155.0 ms | 0.2 ms |
| two_hop | 1 | 6/6 | 0.889 | 0.889 | 181.0 ms | 211.0 ms | 7.5 ms | 19.7 ms | 27.5 ms | 153.6 ms | 0.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | 0/7 | 0 (0) |
| one_hop | 1 | 0.57 | 1 | 7/7 | 0 (0) |
| two_hop | 1 | 0.86 | 1 | 7/7 | 0 (0) |

First failing stage per question:

| Mode | complete | evidence_gate | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 5 | 1 | 1 |
| one_hop | 6 | 0 | 1 |
| two_hop | 6 | 0 | 1 |

Cases not complete in at least one mode: `a05` (vector_only: evidence_gate)


### p5-after-afrozen — Held-out concept-matching questions, frozen corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `dfec015821b4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 5/6 | 0.833 | 5/6 | 0 | — | — | 0.148s / 0.18s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.169s / 0.202s | 8 | 1 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.162s / 0.182s | 8 | 1 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 5/6 | 0.889 | 0.889 | 148.0 ms | 180.0 ms | 0.0 ms | 17.1 ms | 17.1 ms | 130.4 ms | 0.2 ms |
| one_hop | 1 | 6/6 | 0.889 | 0.889 | 169.0 ms | 202.0 ms | 4.9 ms | 15.0 ms | 20.9 ms | 135.7 ms | 0.2 ms |
| two_hop | 1 | 6/6 | 0.889 | 0.889 | 162.0 ms | 182.0 ms | 4.9 ms | 14.8 ms | 19.5 ms | 128.7 ms | 0.2 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | 0/7 | 0 (0) |
| one_hop | 1 | 0.57 | 1 | 7/7 | 0 (0) |
| two_hop | 1 | 0.86 | 1 | 7/7 | 0 (0) |

First failing stage per question:

| Mode | complete | evidence_gate | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 5 | 1 | 1 |
| one_hop | 6 | 0 | 1 |
| two_hop | 6 | 0 | 1 |

Cases not complete in at least one mode: `a05` (vector_only: evidence_gate)
