### p1-before-graphdep — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `3575d40` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 5 | — | — | 0.305s / 0.359s | 22 | 0 |
| one_hop | 13/18 | 11/18 | 12/18 | 0.75 | 0/0 | 2 | — | — | 0.434s / 0.506s | 33 | 12 |
| two_hop | 13/18 | 11/18 | 18/18 | 1.0 | 0/0 | 0 | — | — | 0.465s / 0.544s | 40 | 12 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 6/18 | 0.473 | 0.457 | 293.7 ms (282.0–305.0) | 354.3 ms (333.0–371.0) | 0.0 ms | 102.0 ms (101.0–102.9) | 102.1 ms (101.0–103.0) | 190.1 ms (181.2–199.3) | 0.2 ms |
| one_hop | 3 | 12/18 | 0.474 | 0.469 | 419.3 ms (403.0–434.0) | 521.0 ms (506.0–549.0) | 92.8 ms (92.3–93.2) | 141.7 ms (140.3–142.9) | 233.0 ms (231.5–234.2) | 181.2 ms (166.5–189.2) | 0.3 ms (0.3–0.4) |
| two_hop | 3 | 18/18 | 0.465 | 0.469 | 462.0 ms (439.0–482.0) | 542.0 ms (522.0–560.0) | 92.7 ms (92.2–93.2) | 141.9 ms (140.9–143.4) | 233.2 ms (232.0–234.0) | 188.4 ms (178.2–202.0) | 25.4 ms (22.0–28.9) |

First failing stage per question:

| Mode | candidate_pool | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 6 | 1 | 5 | 4 | 5 | 1 |
| one_hop | 1 | 12 | 0 | 3 | 4 | 2 | 0 |
| two_hop | 0 | 18 | 0 | 0 | 4 | 0 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate); `g10` (vector_only: refused_supported); `g11` (vector_only: refused_supported); `g12` (vector_only: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: candidate_pool); `g15` (vector_only: refused_supported, one_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5)


### p1-after-graphdep — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `3575d40` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 5 | — | — | 0.254s / 0.293s | 22 | 0 |
| one_hop | 13/18 | 11/18 | 12/18 | 0.75 | 0/0 | 2 | — | — | 0.336s / 0.409s | 33 | 12 |
| two_hop | 13/18 | 11/18 | 18/18 | 1.0 | 0/0 | 0 | — | — | 0.341s / 0.432s | 40 | 12 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 6/18 | 0.473 | 0.457 | 242.0 ms (235.0–254.0) | 291.7 ms (285.0–297.0) | 0.0 ms | 58.9 ms (58.0–60.7) | 59.2 ms (58.2–60.9) | 181.7 ms (177.9–187.7) | 0.2 ms |
| one_hop | 3 | 12/18 | 0.474 | 0.469 | 332.3 ms (325.0–336.0) | 420.3 ms (409.0–440.0) | 46.2 ms (45.5–46.5) | 101.3 ms (100.5–102.5) | 147.3 ms (145.6–149.5) | 177.8 ms (170.0–182.4) | 0.3 ms (0.3–0.4) |
| two_hop | 3 | 18/18 | 0.465 | 0.469 | 344.0 ms (331.0–360.0) | 425.0 ms (412.0–432.0) | 46.4 ms (46.0–46.7) | 102.0 ms (100.1–103.5) | 147.9 ms (145.4–149.9) | 175.8 ms (169.9–178.7) | 21.7 ms (18.7–24.4) |

First failing stage per question:

| Mode | candidate_pool | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 6 | 1 | 5 | 4 | 5 | 1 |
| one_hop | 1 | 12 | 0 | 3 | 4 | 2 | 0 |
| two_hop | 0 | 18 | 0 | 0 | 4 | 0 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate); `g10` (vector_only: refused_supported); `g11` (vector_only: refused_supported); `g12` (vector_only: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: candidate_pool); `g15` (vector_only: refused_supported, one_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5)
