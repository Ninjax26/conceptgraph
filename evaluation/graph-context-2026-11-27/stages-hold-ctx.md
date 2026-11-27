### hold-ctx-before — Frozen corpus held-out graph-context questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.
Commit `7440130` · dataset sha256 `413ba8f906c2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 3/4 | 2/4 | 0/4 | 0 | 0/4 | 2 | n05 | — | 0.191s / 0.265s | 5 | 0 |
| one_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | n05 | — | 0.331s / 0.375s | 10 | 5 |
| two_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | n05 | n03, n04 | 0.287s / 0.397s | 13 | 5 |

First failing stage per question:

| Mode | admitted_unsupported | complete | evidence_gate | raw_top5 | refused_supported |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 0 | 1 | 1 | 2 |
| one_hop | 1 | 4 | 0 | 0 | 0 |
| two_hop | 1 | 4 | 0 | 0 | 0 |

Cases not complete in at least one mode: `n01` (vector_only: refused_supported); `n02` (vector_only: refused_supported); `n03` (vector_only: evidence_gate); `n04` (vector_only: raw_top5); `n05` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)


### hold-ctx-after6 — Frozen corpus held-out graph-context questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.
Commit `7440130` · dataset sha256 `413ba8f906c2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 3/4 | 2/4 | 0/4 | 0 | 0/4 | 2 | — | — | 0.197s / 0.269s | 5 | 0 |
| one_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.208s / 0.315s | 10 | 5 |
| two_hop | 4/4 | 2/4 | 4/4 | 1.0 | 4/4 | 0 | — | — | 0.222s / 0.283s | 10 | 5 |

First failing stage per question:

| Mode | complete | evidence_gate | raw_top5 | refused_ok | refused_supported |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 1 | 1 | 1 | 2 |
| one_hop | 4 | 0 | 0 | 1 | 0 |
| two_hop | 4 | 0 | 0 | 1 | 0 |

Cases not complete in at least one mode: `n01` (vector_only: refused_supported); `n02` (vector_only: refused_supported); `n03` (vector_only: evidence_gate); `n04` (vector_only: raw_top5)
