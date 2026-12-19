### p5-before-frozen — Frozen mixed-subject set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `166d69e5b4e2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/16 | 13/16 | 12/16 | 0.75 | 17/22 | 0 | — | — | 0.233s / 0.31s | 23 | 0 |
| one_hop | 15/16 | 13/16 | 14/16 | 0.906 | 20/22 | 0 | — | — | 0.262s / 0.407s | 26 | 4 |
| two_hop | 15/16 | 13/16 | 16/16 | 1.0 | 22/22 | 0 | — | — | 0.265s / 0.429s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 12/16 | 0.766 | 0.778 | 210.0 ms (196.0–233.0) | 279.3 ms (246.0–310.0) | 0.0 ms | 58.8 ms (57.1–61.0) | 59.0 ms (57.3–61.2) | 148.1 ms (138.1–166.1) | 0.3 ms (0.2–0.3) |
| one_hop | 3 | 14/16 | 0.745 | 0.778 | 251.3 ms (243.0–262.0) | 368.3 ms (324.0–407.0) | 48.1 ms (47.4–48.8) | 61.9 ms (61.0–63.3) | 109.8 ms (108.6–110.7) | 149.1 ms (139.3–167.0) | 0.3 ms (0.2–0.3) |
| two_hop | 3 | 16/16 | 0.745 | 0.778 | 251.0 ms (235.0–265.0) | 384.7 ms (343.0–429.0) | 48.0 ms (47.6–48.5) | 61.3 ms (59.3–63.9) | 109.4 ms (107.0–111.4) | 148.6 ms (135.6–158.4) | 0.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 0.74 | 0.48 | 4 | — | — |
| two_hop | 0.74 | 0.7 | 4 | — | — |

First failing stage per question:

| Mode | complete | raw_top5 | refused_ok | rerank_top5 |
| --- | ---: | ---: | ---: | ---: |
| vector_only | 12 | 4 | 7 | 0 |
| one_hop | 14 | 1 | 7 | 1 |
| two_hop | 16 | 0 | 7 | 0 |

Cases not complete in at least one mode: `f10` (vector_only: raw_top5); `f11` (vector_only: raw_top5, one_hop: raw_top5); `f12` (vector_only: raw_top5, one_hop: rerank_top5); `f13` (vector_only: raw_top5)


### p5-after-frozen — Frozen mixed-subject set v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `166d69e5b4e2`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/16 | 13/16 | 12/16 | 0.75 | 17/22 | 0 | — | — | 0.202s / 0.291s | 23 | 0 |
| one_hop | 12/16 | 13/16 | 14/16 | 0.906 | 20/22 | 0 | — | — | 0.218s / 0.311s | 26 | 4 |
| two_hop | 12/16 | 13/16 | 16/16 | 1.0 | 22/22 | 0 | — | — | 0.214s / 0.28s | 28 | 4 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 12/16 | 0.766 | 0.778 | 211.3 ms (202.0–218.0) | 287.0 ms (268.0–302.0) | 0.0 ms | 58.1 ms (57.5–58.6) | 58.2 ms (57.6–58.7) | 150.7 ms (139.5–157.0) | 0.2 ms |
| one_hop | 3 | 14/16 | 0.766 | 0.778 | 215.0 ms (209.0–218.0) | 300.0 ms (291.0–311.0) | 46.1 ms (45.9–46.3) | 40.2 ms (16.5–53.1) | 60.0 ms (59.2–60.4) | 146.0 ms (139.4–153.2) | 0.2 ms (0.2–0.3) |
| two_hop | 3 | 16/16 | 0.766 | 0.778 | 217.0 ms (211.0–226.0) | 299.3 ms (280.0–326.0) | 46.0 ms (45.9–46.0) | 50.4 ms (50.1–50.6) | 58.7 ms (58.1–59.8) | 146.2 ms (144.5–148.6) | 0.3 ms |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 0.74 | 0.48 | 4 | — | — |
| two_hop | 0.74 | 0.7 | 4 | — | — |

First failing stage per question:

| Mode | complete | raw_top5 | refused_ok |
| --- | ---: | ---: | ---: |
| vector_only | 12 | 4 | 7 |
| one_hop | 14 | 2 | 7 |
| two_hop | 16 | 0 | 7 |

Cases not complete in at least one mode: `f10` (vector_only: raw_top5); `f11` (vector_only: raw_top5, one_hop: raw_top5); `f12` (vector_only: raw_top5, one_hop: raw_top5); `f13` (vector_only: raw_top5)
