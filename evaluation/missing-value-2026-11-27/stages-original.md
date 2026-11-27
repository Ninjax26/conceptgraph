### original-before — Authored multi-document computing retrieval v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.  
Commit `b44aa3f` · dataset sha256 `302419b8cba4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.26s / 0.484s | 22 | 0 |
| one_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.299s / 0.533s | 25 | 4 |
| two_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.3s / 0.598s | 28 | 4 |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 17 | 5 |
| one_hop | 17 | 5 |
| two_hop | 17 | 5 |

### original-after — Authored multi-document computing retrieval v1

Graph: Authored reference graph (first three lessons in each PDF form a prerequisite chain). Controls extraction quality; does not measure LLM extraction.  
Commit `741634b` · dataset sha256 `302419b8cba4`

| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| vector_only | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.241s / 0.504s | 22 | 0 |
| one_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.27s / 0.515s | 25 | 4 |
| two_hop | 16/17 | 17/17 | 17/17 | 1.0 | 0/0 | 0 | — | — | 0.265s / 0.598s | 28 | 4 |

First failing stage per question:

| Mode | complete | refused_ok |
| --- | ---: | ---: |
| vector_only | 17 | 5 |
| one_hop | 17 | 5 |
| two_hop | 17 | 5 |
