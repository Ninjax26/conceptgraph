### graphdep-before — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.  
Commit `b44aa3f` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 4 | g21 | — | 0.178s / 0.252s | 22 | 0 |
| one_hop | 13/18 | 11/18 | 9/18 | 0.556 | 0/0 | 4 | g21 | — | 0.206s / 0.301s | 30 | 12 |
| two_hop | 13/18 | 11/18 | 12/18 | 0.694 | 0/0 | 4 | g21 | — | 0.232s / 0.395s | 37 | 12 |

First failing stage per question:

| Mode | admitted_unsupported | candidate_pool | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 1 | 0 | 6 | 2 | 5 | 3 | 4 | 1 |
| one_hop | 1 | 1 | 9 | 1 | 3 | 3 | 4 | 0 |
| two_hop | 1 | 0 | 12 | 1 | 1 | 3 | 4 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate, one_hop: evidence_gate, two_hop: evidence_gate); `g10` (vector_only: evidence_gate); `g11` (vector_only: refused_supported, one_hop: refused_supported, two_hop: refused_supported); `g12` (vector_only: refused_supported, one_hop: refused_supported, two_hop: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported, two_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: candidate_pool); `g15` (vector_only: refused_supported, one_hop: refused_supported, two_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5, two_hop: raw_top5); `g21` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)


### graphdep-after — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.  
Commit `741634b` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 4 | — | — | 0.182s / 0.255s | 22 | 0 |
| one_hop | 13/18 | 11/18 | 9/18 | 0.556 | 0/0 | 4 | — | — | 0.188s / 0.322s | 30 | 12 |
| two_hop | 13/18 | 11/18 | 12/18 | 0.694 | 0/0 | 4 | — | — | 0.237s / 0.331s | 37 | 12 |

First failing stage per question:

| Mode | candidate_pool | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 6 | 2 | 5 | 4 | 4 | 1 |
| one_hop | 1 | 9 | 1 | 3 | 4 | 4 | 0 |
| two_hop | 0 | 12 | 1 | 1 | 4 | 4 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate, one_hop: evidence_gate, two_hop: evidence_gate); `g10` (vector_only: evidence_gate); `g11` (vector_only: refused_supported, one_hop: refused_supported, two_hop: refused_supported); `g12` (vector_only: refused_supported, one_hop: refused_supported, two_hop: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported, two_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: candidate_pool); `g15` (vector_only: refused_supported, one_hop: refused_supported, two_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5, two_hop: raw_top5)

