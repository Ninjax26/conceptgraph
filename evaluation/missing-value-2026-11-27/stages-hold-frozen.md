### hold-frozen-before — Frozen corpus held-out numeric set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.  
Commit `741634b` · dataset sha256 `ee908d29cd4e`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h07, h09, h10, h11, h12 | — | 0.254s / 0.279s | 12 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h07, h09, h10, h11, h12 | — | 0.274s / 0.338s | 12 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h07, h09, h10, h11, h12 | — | 0.258s / 0.299s | 12 | 0 |

First failing stage per question:

| Mode | admitted_unsupported | complete | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 5 | 6 | 1 |
| one_hop | 5 | 6 | 1 |
| two_hop | 5 | 6 | 1 |

Cases not complete in at least one mode: `h07` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported); `h09` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported); `h10` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported); `h11` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported); `h12` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)


### hold-frozen-after — Frozen corpus held-out numeric set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.  
Commit `741634b` · dataset sha256 `ee908d29cd4e`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.16s / 0.272s | 12 | 0 |
| one_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.175s / 0.211s | 12 | 0 |
| two_hop | 6/6 | 6/6 | 6/6 | 1.0 | 6/6 | 0 | h11 | — | 0.17s / 0.226s | 12 | 0 |

First failing stage per question:

| Mode | admitted_unsupported | complete | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 1 | 6 | 5 |
| one_hop | 1 | 6 | 5 |
| two_hop | 1 | 6 | 5 |

Cases not complete in at least one mode: `h11` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)

