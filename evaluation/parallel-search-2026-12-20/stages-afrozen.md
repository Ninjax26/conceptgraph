### p4-before-afrozen — Held-out concept-matching questions, frozen corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `dfec015821b4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 5/6 | 0.833 | 5/6 | 0 | — | — | 0.235s / 0.315s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.285s / 0.381s | 8 | 1 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.254s / 0.314s | 8 | 1 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 5/6 | 0.889 | 0.889 | 235.0 ms | 315.0 ms | 0.0 ms | 21.5 ms | 21.7 ms | 210.1 ms | 0.3 ms |
| one_hop | 1 | 6/6 | 0.889 | 0.889 | 285.0 ms | 381.0 ms | 6.6 ms | 23.7 ms | 31.2 ms | 222.4 ms | 0.2 ms |
| two_hop | 1 | 6/6 | 0.806 | 0.889 | 254.0 ms | 314.0 ms | 7.0 ms | 23.5 ms | 31.1 ms | 221.0 ms | 0.3 ms |

First failing stage per question:

| Mode | complete | evidence_gate | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 5 | 1 | 1 |
| one_hop | 6 | 0 | 1 |
| two_hop | 6 | 0 | 1 |

Cases not complete in at least one mode: `a05` (vector_only: evidence_gate)


### p4-after-afrozen — Held-out concept-matching questions, frozen corpus v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `dfec015821b4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 5/6 | 0.833 | 5/6 | 0 | — | — | 0.259s / 0.305s | 7 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.271s / 0.327s | 8 | 1 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.281s / 0.329s | 8 | 1 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 5/6 | 0.889 | 0.889 | 259.0 ms | 305.0 ms | 0.0 ms | 20.4 ms | 20.5 ms | 236.2 ms | 0.2 ms |
| one_hop | 1 | 6/6 | 0.889 | 0.889 | 271.0 ms | 327.0 ms | 7.0 ms | 17.3 ms | 25.9 ms | 243.2 ms | 0.3 ms |
| two_hop | 1 | 6/6 | 0.889 | 0.889 | 281.0 ms | 329.0 ms | 7.2 ms | 18.1 ms | 25.3 ms | 249.8 ms | 0.2 ms |

First failing stage per question:

| Mode | complete | evidence_gate | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 5 | 1 | 1 |
| one_hop | 6 | 0 | 1 |
| two_hop | 6 | 0 | 1 |

Cases not complete in at least one mode: `a05` (vector_only: evidence_gate)
