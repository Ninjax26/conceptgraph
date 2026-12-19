### p5-before-graphdep — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 5 | — | — | 0.209s / 0.24s | 22 | 0 |
| one_hop | 13/18 | 12/18 | 12/18 | 0.75 | 0/0 | 2 | — | — | 0.316s / 0.405s | 33 | 12 |
| two_hop | 15/18 | 12/18 | 18/18 | 1.0 | 0/0 | 0 | — | — | 0.321s / 0.375s | 40 | 12 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 6/18 | 0.473 | 0.457 | 216.7 ms (206.0–235.0) | 266.3 ms (240.0–312.0) | 0.0 ms | 57.0 ms (55.8–58.5) | 57.1 ms (55.9–58.6) | 158.2 ms (148.4–174.8) | 0.2 ms |
| one_hop | 3 | 12/18 | 0.474 | 0.48 | 319.3 ms (302.0–340.0) | 391.0 ms (350.0–418.0) | 49.2 ms (48.5–49.6) | 98.5 ms (98.0–99.3) | 148.4 ms (146.8–150.1) | 158.6 ms (148.5–176.3) | 0.3 ms (0.2–0.3) |
| two_hop | 3 | 18/18 | 0.497 | 0.48 | 325.3 ms (316.0–339.0) | 390.7 ms (362.0–435.0) | 49.3 ms (48.6–50.2) | 99.7 ms (98.3–100.8) | 148.0 ms (146.3–149.1) | 154.0 ms (146.5–167.4) | 20.6 ms (19.6–21.3) |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 0.86 | 0.82 | 1 | — | — |
| two_hop | 0.86 | 1.36 | 1 | — | — |

First failing stage per question:

| Mode | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 6 | 1 | 5 | 4 | 5 | 1 |
| one_hop | 12 | 0 | 4 | 4 | 2 | 0 |
| two_hop | 18 | 0 | 0 | 4 | 0 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate); `g10` (vector_only: refused_supported); `g11` (vector_only: refused_supported); `g12` (vector_only: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: raw_top5); `g15` (vector_only: refused_supported, one_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5)


### p5-after-graphdep — Graph-dependent prerequisite fixture v1

Graph: Authored reference graph (reference_edges in the course fixture). Controls extraction quality; does not measure LLM extraction.

Commit `227b0f6` · dataset sha256 `0e8ff20b0501`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 12/18 | 11/18 | 6/18 | 0.333 | 0/0 | 5 | — | — | 0.207s / 0.253s | 22 | 0 |
| one_hop | 12/18 | 11/18 | 12/18 | 0.75 | 0/0 | 2 | — | — | 0.259s / 0.329s | 33 | 12 |
| two_hop | 12/18 | 11/18 | 18/18 | 1.0 | 0/0 | 0 | — | — | 0.264s / 0.331s | 40 | 12 |

Ranking quality and timings (p50 per repeat; mean with range across repeats):

| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 3 | 6/18 | 0.473 | 0.457 | 205.7 ms (200.0–210.0) | 252.0 ms (228.0–275.0) | 0.0 ms | 56.8 ms (56.2–57.2) | 56.9 ms (56.2–57.3) | 147.9 ms (142.7–151.7) | 0.2 ms |
| one_hop | 3 | 12/18 | 0.473 | 0.457 | 256.0 ms (247.0–262.0) | 334.7 ms (329.0–344.0) | 46.4 ms (46.2–46.6) | 51.4 ms (51.1–51.7) | 97.2 ms (96.5–97.6) | 151.9 ms (144.9–158.5) | 0.3 ms (0.2–0.3) |
| two_hop | 3 | 18/18 | 0.473 | 0.457 | 271.7 ms (264.0–284.0) | 336.3 ms (331.0–340.0) | 46.7 ms (46.5–46.8) | 51.1 ms (51.1–51.3) | 96.0 ms (95.5–96.7) | 151.6 ms (148.4–157.8) | 21.9 ms (21.0–23.1) |

Concept matching (query subgraph):

| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |
| --- | ---: | ---: | ---: | ---: | ---: |
| vector_only | 0 | 0 | 0 | — | — |
| one_hop | 0.86 | 0.82 | 1 | — | — |
| two_hop | 0.86 | 1.36 | 1 | — | — |

First failing stage per question:

| Mode | complete | evidence_gate | raw_top5 | refused_ok | refused_supported | rerank_top5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| vector_only | 6 | 1 | 5 | 4 | 5 | 1 |
| one_hop | 12 | 0 | 4 | 4 | 2 | 0 |
| two_hop | 18 | 0 | 0 | 4 | 0 | 0 |

Cases not complete in at least one mode: `g07` (vector_only: rerank_top5); `g08` (vector_only: raw_top5); `g09` (vector_only: evidence_gate); `g10` (vector_only: refused_supported); `g11` (vector_only: refused_supported); `g12` (vector_only: refused_supported); `g13` (vector_only: refused_supported, one_hop: refused_supported); `g14` (vector_only: raw_top5, one_hop: raw_top5); `g15` (vector_only: refused_supported, one_hop: refused_supported); `g16` (vector_only: raw_top5, one_hop: raw_top5); `g17` (vector_only: raw_top5, one_hop: raw_top5); `g18` (vector_only: raw_top5, one_hop: raw_top5)
