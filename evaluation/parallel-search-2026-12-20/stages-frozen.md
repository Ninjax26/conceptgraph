### p4-before-frozen — Frozen mixed-subject set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `166d69e5b4e2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/16 | 13/16 | 12/16 | 0.75 | 17/22 | 0 | — | — | 0.276s / 0.387s | 23 | 0 |
| one_hop | 15/16 | 13/16 | 14/16 | 0.906 | 20/22 | 0 | — | — | 0.334s / 0.421s | 26 | 4 |
| two_hop | 15/16 | 13/16 | 16/16 | 1.0 | 22/22 | 0 | — | — | 0.333s / 0.46s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 12/16 | 0.766 | 0.778 | 273.3 ms (264.0–280.0) | 379.0 ms (370.0–387.0) | 0.0 ms | 61.4 ms (60.6–62.6) | 61.6 ms (60.8–62.8) | 210.2 ms (198.7–218.0) | 0.2 ms |
| one_hop | 3 | 14/16 | 0.745 | 0.778 | 321.7 ms (311.0–334.0) | 427.7 ms (421.0–439.0) | 50.5 ms (49.5–51.2) | 66.5 ms (64.5–68.2) | 118.6 ms (116.3–120.8) | 196.6 ms (189.3–201.7) | 0.2 ms |
| two_hop | 3 | 16/16 | 0.745 | 0.778 | 336.3 ms (321.0–355.0) | 444.7 ms (426.0–460.0) | 50.5 ms (49.8–51.0) | 65.7 ms (64.1–66.8) | 117.5 ms (116.4–118.8) | 196.2 ms (187.3–209.0) | 0.3 ms (0.2–0.3) |

First failing stage per question:

| Mode | complete | raw_top5 | refused_ok | rerank_top5 |
| --- | ---: | ---: | ---: | ---: |
| vector_only | 12 | 4 | 7 | 0 |
| one_hop | 14 | 1 | 7 | 1 |
| two_hop | 16 | 0 | 7 | 0 |

Cases not complete in at least one mode: `f10` (vector_only: raw_top5); `f11` (vector_only: raw_top5, one_hop: raw_top5); `f12` (vector_only: raw_top5, one_hop: rerank_top5); `f13` (vector_only: raw_top5)


### p4-after-frozen — Frozen mixed-subject set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `c93a457` · dataset sha256 `166d69e5b4e2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/16 | 13/16 | 12/16 | 0.75 | 17/22 | 0 | — | — | 0.212s / 0.352s | 23 | 0 |
| one_hop | 12/16 | 13/16 | 14/16 | 0.906 | 20/22 | 0 | — | — | 0.259s / 0.352s | 26 | 4 |
| two_hop | 12/16 | 13/16 | 16/16 | 1.0 | 22/22 | 0 | — | — | 0.255s / 0.395s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 12/16 | 0.766 | 0.778 | 212.0 ms (210.0–214.0) | 331.7 ms (305.0–352.0) | 0.0 ms | 59.2 ms (57.8–61.2) | 59.3 ms (57.9–61.2) | 153.6 ms (152.4–155.1) | 0.2 ms |
| one_hop | 3 | 14/16 | 0.766 | 0.778 | 247.0 ms (230.0–259.0) | 350.3 ms (339.0–360.0) | 47.8 ms (47.5–48.0) | 11.2 ms (10.9–11.8) | 59.3 ms (58.8–59.9) | 169.6 ms (160.6–180.9) | 0.2 ms (0.2–0.3) |
| two_hop | 3 | 16/16 | 0.766 | 0.778 | 240.3 ms (232.0–255.0) | 373.7 ms (345.0–395.0) | 47.6 ms (47.3–47.8) | 12.2 ms (11.2–13.6) | 60.3 ms (59.7–60.9) | 164.2 ms (153.5–170.5) | 0.2 ms (0.2–0.3) |

First failing stage per question:

| Mode | complete | raw_top5 | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 12 | 4 | 7 |
| one_hop | 14 | 2 | 7 |
| two_hop | 16 | 0 | 7 |

Cases not complete in at least one mode: `f10` (vector_only: raw_top5); `f11` (vector_only: raw_top5, one_hop: raw_top5); `f12` (vector_only: raw_top5, one_hop: raw_top5); `f13` (vector_only: raw_top5)
