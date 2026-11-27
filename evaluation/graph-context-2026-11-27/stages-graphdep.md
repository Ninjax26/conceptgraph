### graphdep-after4 — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.
Commit `18ef056` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 4 | — | — | 0.151s / 0.193s | 22 | 0 |
| one_hop | 13/18 | 11/18 | 11/18 | 0.667 | 0/0 | 2 | — | — | 0.185s / 0.329s | 34 | 12 |
| two_hop | 13/18 | 11/18 | 16/18 | 0.917 | 0/0 | 0 | — | — | 0.2s / 0.285s | 44 | 12 |

First failing stage per question:

| Mode | candidate_pool | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 6 | 2 | 5 | 4 | 4 | 1 |
| one_hop | 1 | 11 | 1 | 3 | 4 | 2 | 0 |
| two_hop | 0 | 16 | 1 | 1 | 4 | 0 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate, one_hop: evidence_gate, two_hop: evidence_gate); `g10` (vector_only: evidence_gate); `g11` (vector_only: refused_supported); `g12` (vector_only: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: candidate_pool); `g15` (vector_only: refused_supported, one_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5, two_hop: raw_top5)


### graphdep-after6 — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.
Commit `7440130` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 5 | — | — | 0.172s / 0.246s | 22 | 0 |
| one_hop | 13/18 | 11/18 | 12/18 | 0.75 | 0/0 | 2 | — | — | 0.216s / 0.304s | 33 | 12 |
| two_hop | 13/18 | 11/18 | 18/18 | 1.0 | 0/0 | 0 | — | — | 0.225s / 0.287s | 40 | 12 |

First failing stage per question:

| Mode | candidate_pool | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 6 | 1 | 5 | 4 | 5 | 1 |
| one_hop | 1 | 12 | 0 | 3 | 4 | 2 | 0 |
| two_hop | 0 | 18 | 0 | 0 | 4 | 0 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate); `g10` (vector_only: refused_supported); `g11` (vector_only: refused_supported); `g12` (vector_only: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: candidate_pool); `g15` (vector_only: refused_supported, one_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5)
