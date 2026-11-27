### hold-prereq-after4 — Frozen corpus held-out prerequisite questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.
Commit `18ef056` · dataset sha256 `f54ef2df2c0f`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 5/6 | 6/6 | 2/6 | 0.333 | 2/6 | 4 | — | — | 0.161s / 0.193s | 10 | 0 |
| one_hop | 6/6 | 6/6 | 4/6 | 0.667 | 4/6 | 2 | — | — | 0.243s / 0.303s | 20 | 8 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.224s / 0.304s | 25 | 8 |

First failing stage per question:

| Mode | complete | refused_ok | refused_supported |
| --- | ---: | ---: | ---: |
| vector_only | 2 | 4 | 4 |
| one_hop | 4 | 4 | 2 |
| two_hop | 6 | 4 | 0 |

Cases not complete in at least one mode: `p01` (vector_only: refused_supported); `p03` (vector_only: refused_supported); `p04` (vector_only: refused_supported, one_hop: refused_supported); `p06` (vector_only: refused_supported, one_hop: refused_supported)


### hold-prereq-after6 — Frozen corpus held-out prerequisite questions v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.
Commit `7440130` · dataset sha256 `f54ef2df2c0f`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 5/6 | 6/6 | 2/6 | 0.333 | 2/6 | 4 | — | — | 0.169s / 0.253s | 10 | 0 |
| one_hop | 6/6 | 6/6 | 4/6 | 0.667 | 4/6 | 2 | — | — | 0.213s / 0.301s | 19 | 8 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | — | — | 0.246s / 0.337s | 24 | 8 |

First failing stage per question:

| Mode | complete | refused_ok | refused_supported |
| --- | ---: | ---: | ---: |
| vector_only | 2 | 4 | 4 |
| one_hop | 4 | 4 | 2 |
| two_hop | 6 | 4 | 0 |

Cases not complete in at least one mode: `p01` (vector_only: refused_supported); `p03` (vector_only: refused_supported); `p04` (vector_only: refused_supported, one_hop: refused_supported); `p06` (vector_only: refused_supported, one_hop: refused_supported)
