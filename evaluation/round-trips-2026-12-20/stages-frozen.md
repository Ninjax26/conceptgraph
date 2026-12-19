### p1-before-frozen — Frozen mixed-subject set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `3575d40` · dataset sha256 `166d69e5b4e2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/16 | 13/16 | 12/16 | 0.75 | 17/22 | 0 | — | — | 0.277s / 0.346s | 23 | 0 |
| one_hop | 15/16 | 13/16 | 14/16 | 0.906 | 20/22 | 0 | — | — | 0.387s / 0.476s | 26 | 4 |
| two_hop | 15/16 | 13/16 | 16/16 | 1.0 | 22/22 | 0 | — | — | 0.395s / 0.494s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 12/16 | 0.766 | 0.778 | 275.7 ms (266.0–284.0) | 378.3 ms (346.0–425.0) | 0.0 ms | 102.5 ms (101.8–103.0) | 102.6 ms (101.9–103.1) | 172.4 ms (164.1–182.3) | 0.2 ms |
| one_hop | 3 | 14/16 | 0.745 | 0.778 | 377.3 ms (371.0–387.0) | 502.7 ms (476.0–528.0) | 91.4 ms (90.4–93.1) | 104.2 ms (103.0–104.8) | 195.9 ms (195.3–197.1) | 169.2 ms (156.9–178.5) | 0.2 ms (0.2–0.3) |
| two_hop | 3 | 16/16 | 0.745 | 0.778 | 378.3 ms (365.0–395.0) | 513.0 ms (467.0–578.0) | 91.4 ms (90.8–91.9) | 105.2 ms (104.5–106.4) | 196.3 ms (195.0–197.4) | 171.4 ms (151.4–183.3) | 0.3 ms (0.2–0.3) |

First failing stage per question:

| Mode | complete | raw_top5 | refused_ok | rerank_top5 |
| --- | ---: | ---: | ---: | ---: |
| vector_only | 12 | 4 | 7 | 0 |
| one_hop | 14 | 1 | 7 | 1 |
| two_hop | 16 | 0 | 7 | 0 |

Cases not complete in at least one mode: `f10` (vector_only: raw_top5); `f11` (vector_only: raw_top5, one_hop: raw_top5); `f12` (vector_only: raw_top5, one_hop: rerank_top5); `f13` (vector_only: raw_top5)


### p1-after-frozen — Frozen mixed-subject set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `3575d40` · dataset sha256 `166d69e5b4e2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/16 | 13/16 | 12/16 | 0.75 | 17/22 | 0 | — | — | 0.22s / 0.284s | 23 | 0 |
| one_hop | 15/16 | 13/16 | 14/16 | 0.906 | 20/22 | 0 | — | — | 0.27s / 0.365s | 26 | 4 |
| two_hop | 15/16 | 13/16 | 16/16 | 1.0 | 22/22 | 0 | — | — | 0.264s / 0.392s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 12/16 | 0.766 | 0.778 | 212.3 ms (208.0–220.0) | 266.3 ms (255.0–284.0) | 0.0 ms | 57.7 ms (57.2–58.5) | 57.9 ms (57.4–58.7) | 151.4 ms (146.8–159.3) | 0.2 ms |
| one_hop | 3 | 14/16 | 0.745 | 0.778 | 261.7 ms (252.0–270.0) | 352.0 ms (343.0–365.0) | 46.0 ms (45.4–46.7) | 61.6 ms (60.4–63.0) | 107.5 ms (106.6–108.9) | 149.4 ms (143.3–154.6) | 0.2 ms |
| two_hop | 3 | 16/16 | 0.745 | 0.778 | 263.7 ms (257.0–270.0) | 371.7 ms (355.0–392.0) | 46.0 ms (45.8–46.6) | 62.4 ms (62.0–62.6) | 109.1 ms (108.0–109.9) | 147.9 ms (144.9–150.8) | 0.3 ms (0.2–0.3) |

First failing stage per question:

| Mode | complete | raw_top5 | refused_ok | rerank_top5 |
| --- | ---: | ---: | ---: | ---: |
| vector_only | 12 | 4 | 7 | 0 |
| one_hop | 14 | 1 | 7 | 1 |
| two_hop | 16 | 0 | 7 | 0 |

Cases not complete in at least one mode: `f10` (vector_only: raw_top5); `f11` (vector_only: raw_top5, one_hop: raw_top5); `f12` (vector_only: raw_top5, one_hop: rerank_top5); `f13` (vector_only: raw_top5)
