### frozen-before — Frozen mixed-subject set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.  
Commit `b44aa3f` · dataset sha256 `166d69e5b4e2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/16 | 13/16 | 12/16 | 0.75 | 17/22 | 0 | f17, f18 | — | 0.205s / 0.348s | 23 | 0 |
| one_hop | 15/16 | 13/16 | 14/16 | 0.906 | 20/22 | 0 | f17, f18 | — | 0.236s / 0.412s | 27 | 4 |
| two_hop | 15/16 | 13/16 | 16/16 | 1.0 | 22/22 | 0 | f17, f18 | — | 0.253s / 0.468s | 30 | 4 |

First failing stage per question:

| Mode | admitted_unsupported | complete | raw_top5 | refused_ok | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 2 | 12 | 4 | 5 | 0 |
| one_hop | 2 | 14 | 1 | 5 | 1 |
| two_hop | 2 | 16 | 0 | 5 | 0 |

Cases not complete in at least one mode: `f10` (vector_only: raw_top5); `f11` (vector_only: raw_top5, one_hop: raw_top5); `f12` (vector_only: raw_top5, one_hop: rerank_top5); `f13` (vector_only: raw_top5); `f17` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported); `f18` (vector_only: admitted_unsupported, one_hop: admitted_unsupported, two_hop: admitted_unsupported)


### frozen-after — Frozen mixed-subject set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.  
Commit `741634b` · dataset sha256 `166d69e5b4e2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/16 | 13/16 | 12/16 | 0.75 | 17/22 | 0 | — | — | 0.157s / 0.232s | 23 | 0 |
| one_hop | 15/16 | 13/16 | 14/16 | 0.906 | 20/22 | 0 | — | — | 0.186s / 0.29s | 27 | 4 |
| two_hop | 15/16 | 13/16 | 16/16 | 1.0 | 22/22 | 0 | — | — | 0.171s / 0.249s | 30 | 4 |

First failing stage per question:

| Mode | complete | raw_top5 | refused_ok | rerank_top5 |
| --- | ---: | ---: | ---: | ---: |
| vector_only | 12 | 4 | 7 | 0 |
| one_hop | 14 | 1 | 7 | 1 |
| two_hop | 16 | 0 | 7 | 0 |

Cases not complete in at least one mode: `f10` (vector_only: raw_top5); `f11` (vector_only: raw_top5, one_hop: raw_top5); `f12` (vector_only: raw_top5, one_hop: rerank_top5); `f13` (vector_only: raw_top5)

