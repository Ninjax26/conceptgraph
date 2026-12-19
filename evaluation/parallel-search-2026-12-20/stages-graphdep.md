### p4-before-graphdep — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 5 | — | — | 0.26s / 0.347s | 22 | 0 |
| one_hop | 13/18 | 11/18 | 12/18 | 0.75 | 0/0 | 2 | — | — | 0.376s / 0.514s | 33 | 12 |
| two_hop | 13/18 | 11/18 | 18/18 | 1.0 | 0/0 | 0 | — | — | 0.394s / 0.511s | 40 | 12 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 6/18 | 0.473 | 0.457 | 265.7 ms (257.0–280.0) | 336.0 ms (327.0–347.0) | 0.0 ms | 60.4 ms (60.0–60.8) | 60.6 ms (60.2–61.0) | 206.2 ms (198.9–219.9) | 0.2 ms |
| one_hop | 3 | 12/18 | 0.474 | 0.469 | 372.7 ms (365.0–377.0) | 489.0 ms (470.0–514.0) | 49.8 ms (49.2–50.3) | 100.0 ms (99.1–101.0) | 150.4 ms (146.8–154.2) | 212.0 ms (200.3–219.7) | 0.3 ms |
| two_hop | 3 | 18/18 | 0.465 | 0.469 | 387.0 ms (378.0–394.0) | 490.0 ms (466.0–511.0) | 51.5 ms (51.3–51.6) | 102.3 ms (100.2–104.3) | 151.3 ms (148.7–154.8) | 207.7 ms (195.1–219.8) | 28.3 ms (27.2–29.2) |

First failing stage per question:

| Mode | candidate_pool | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 6 | 1 | 5 | 4 | 5 | 1 |
| one_hop | 1 | 12 | 0 | 3 | 4 | 2 | 0 |
| two_hop | 0 | 18 | 0 | 0 | 4 | 0 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate); `g10` (vector_only: refused_supported); `g11` (vector_only: refused_supported); `g12` (vector_only: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: candidate_pool); `g15` (vector_only: refused_supported, one_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5)


### p4-after-graphdep — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 5 | — | — | 0.246s / 0.364s | 22 | 0 |
| one_hop | 12/18 | 11/18 | 12/18 | 0.75 | 0/0 | 2 | — | — | 0.291s / 0.374s | 33 | 12 |
| two_hop | 12/18 | 11/18 | 18/18 | 1.0 | 0/0 | 0 | — | — | 0.304s / 0.378s | 40 | 12 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 6/18 | 0.473 | 0.457 | 250.3 ms (246.0–255.0) | 325.3 ms (296.0–364.0) | 0.0 ms | 60.1 ms (59.7–60.6) | 60.1 ms (59.7–60.7) | 187.1 ms (181.8–192.6) | 0.2 ms |
| one_hop | 3 | 12/18 | 0.473 | 0.457 | 294.7 ms (289.0–304.0) | 369.3 ms (340.0–394.0) | 47.8 ms (47.6–47.9) | 47.1 ms (41.5–50.6) | 98.9 ms (97.9–100.6) | 195.1 ms (186.2–202.5) | 0.3 ms (0.2–0.3) |
| two_hop | 3 | 18/18 | 0.473 | 0.457 | 307.0 ms (290.0–327.0) | 414.3 ms (378.0–438.0) | 47.8 ms (47.5–48.0) | 49.4 ms (46.3–52.2) | 98.5 ms (96.8–100.0) | 197.5 ms (183.4–210.9) | 21.7 ms (19.2–25.0) |

First failing stage per question:

| Mode | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 6 | 1 | 5 | 4 | 5 | 1 |
| one_hop | 12 | 0 | 4 | 4 | 2 | 0 |
| two_hop | 18 | 0 | 0 | 4 | 0 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate); `g10` (vector_only: refused_supported); `g11` (vector_only: refused_supported); `g12` (vector_only: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: raw_top5); `g15` (vector_only: refused_supported, one_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5)
