### p3-before-afrozen — Held-out concept-matching questions, frozen corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `dfec015821b4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 5/6 | 0.833 | 5/6 | 0 | — | — | 0.155s / 0.207s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.168s / 0.224s | 8 | 1 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.183s / 0.219s | 8 | 1 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 5/6 | 0.889 | 0.889 | 155.0 ms | 207.0 ms | 0.0 ms | 16.1 ms | 16.2 ms | 138.7 ms | 0.2 ms |
| one_hop | 1 | 6/6 | 0.889 | 0.889 | 168.0 ms | 224.0 ms | 8.1 ms | 19.1 ms | 29.4 ms | 139.4 ms | 0.2 ms |
| two_hop | 1 | 6/6 | 0.806 | 0.889 | 183.0 ms | 219.0 ms | 8.1 ms | 21.5 ms | 30.0 ms | 131.5 ms | 0.2 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | 0/7 | 0 (0) |
| one_hop | 4.86 | 2.29 | 1 | 7/7 | 27 (7) |
| two_hop | 4.86 | 2.71 | 1 | 7/7 | 27 (7) |

First failing stage per question:

| Mode | complete | evidence_gate | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 5 | 1 | 1 |
| one_hop | 6 | 0 | 1 |
| two_hop | 6 | 0 | 1 |

Cases not complete in at least one mode: `a05` (vector_only: evidence_gate)


### p3-after-afrozen — Held-out concept-matching questions, frozen corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `9934624` · dataset sha256 `dfec015821b4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 5/6 | 0.833 | 5/6 | 0 | — | — | 0.154s / 0.188s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.177s / 0.203s | 8 | 1 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.167s / 0.196s | 8 | 1 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 5/6 | 0.889 | 0.889 | 154.0 ms | 188.0 ms | 0.0 ms | 16.9 ms | 17.1 ms | 136.7 ms | 0.2 ms |
| one_hop | 1 | 6/6 | 0.889 | 0.889 | 177.0 ms | 203.0 ms | 5.5 ms | 17.5 ms | 23.3 ms | 129.0 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 0.889 | 0.889 | 167.0 ms | 196.0 ms | 5.7 ms | 18.2 ms | 24.3 ms | 138.5 ms | 0.2 ms |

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
