### hold-comp-after — Computing corpus held-out numeric set v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.
Commit `741634b` · dataset sha256 `d86ed6d92e88`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 2/2 | 2/2 | 2/2 | 1.0 | 2/2 | 0 | — | — | 0.237s / 0.267s | 4 | 0 |
| one_hop | 2/2 | 2/2 | 2/2 | 1.0 | 2/2 | 0 | — | — | 0.232s / 0.235s | 4 | 0 |
| two_hop | 2/2 | 2/2 | 2/2 | 1.0 | 2/2 | 0 | — | — | 0.224s / 0.246s | 4 | 0 |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 2 | 2 |
| one_hop | 2 | 2 |
| two_hop | 2 | 2 |

### hold-comp-after3 — Computing corpus held-out numeric set v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.
Commit `18ef056` · dataset sha256 `d86ed6d92e88`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 2/2 | 2/2 | 2/2 | 1.0 | 2/2 | 0 | — | — | 0.246s / 0.263s | 4 | 0 |
| one_hop | 2/2 | 2/2 | 2/2 | 1.0 | 2/2 | 0 | — | — | 0.261s / 0.307s | 4 | 0 |
| two_hop | 2/2 | 2/2 | 2/2 | 1.0 | 2/2 | 0 | — | — | 0.214s / 0.22s | 4 | 0 |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 2 | 2 |
| one_hop | 2 | 2 |
| two_hop | 2 | 2 |
