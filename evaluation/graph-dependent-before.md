| Metric | Vector only | One hop | Two hop |
| --- | ---: | ---: | ---: |
| Correct document in top 5 | 42/54 | 42/54 | 42/54 |
| Primary expected page in top 5 (single-page label) | 18/54 | 18/54 | 18/54 |
| Supported questions with evidence | 42/54 | 42/54 | 42/54 |
| Unsupported questions refused | 9/12 | 9/12 | 9/12 |
| Average retrieval time | 0.18s | 0.19s | 0.19s |
| p95 retrieval time | 0.24s | 0.27s | 0.27s |
| raw vector/graph retrieval — page hits @5 | 45/54 | 48/54 | 48/54 |
| raw vector/graph retrieval — all required sources @5 | 36/54 | 39/54 | 39/54 |
| after cross-encoder reranking — page hits @5 | 39/54 | 42/54 | 42/54 |
| after cross-encoder reranking — all required sources @5 | 33/54 | 33/54 | 33/54 |
| after evidence gate — page hits @5 | 18/54 | 18/54 | 18/54 |
| after evidence gate — all required sources @5 | 18/54 | 18/54 | 18/54 |
| request errors | 0 | 0 | 0 |
| graph→vector fallbacks | 0 | 0 | 0 |
| queries with two-hop terms | 0 | 0 | 45 |
