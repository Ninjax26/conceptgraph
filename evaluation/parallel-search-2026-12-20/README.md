# Step 4: keyword search (not added) and search alongside the graph (2026-12-20)

## Keyword (BM25) search: no headroom, not added

Before writing code, a held-out set of short exact-term questions was frozen (`questions-keyword-holdout-v1.json`, commit `934ac6a`: BGP/OSPF, Anycast, ETag, HttpOnly, B-tree, Dropout, plus 3 unsupported) and run on the scaling benchmark with the graph-dependent course added, at 12, 50 and 100 PDFs.

Current search already ranks the right page **first for every question at every size**: raw MRR@5 1.0, 12/12 complete, 3/3 refused, in all four profiles ([baseline](keyword-holdout-baseline.md)). The benchmark's extra documents are near-identical equipment sheets, unlike the lessons, so rare terms never compete. The remaining misses on other sets need the graph, which keyword search can't supply. Adding BM25 would also require re-indexing production into a new collection with sparse vectors. Revisit with real course PDFs.

## Search alongside the graph lookup: enabled

**Change:** `RETRIEVAL_GRAPH_QUERY_EXPANSION` (now **off** by default). Previously the dense query had graph prerequisite names appended, so it could start only after graph retrieval finished. With it off, the dense search (with its identifier lookup) runs on the plain question at the same time as graph retrieval. Prerequisite passages are still fetched directly by their graph link, as before. Setting it to `true` restores the old behaviour.

### Results (offline, reference graph; main sets 3 repeats with 40 ms simulated per Qdrant/Neo4j call; held-out sets 1 repeat)

Measured on `227b0f6` based on `5c1babf` (with concept matching), comparing `RETRIEVAL_GRAPH_QUERY_EXPANSION=true` (before) with `false` (after).

| Set | Final complete (vector / one hop / two hops) | Refusals / unsupported admitted | Raw retrieval complete, two hops |
| --- | --- | --- | --- |
| Original | 17/17/17 → unchanged | unchanged | 17 → 16 |
| Graph-dependent | 6/12/18 → unchanged | unchanged | 15 → 12 |
| Frozen | 12/14/16 → unchanged | unchanged | 15 → 12 |
| Held-out concept (frozen, computing) | 5/6/6 and 6/6/6 → unchanged | unchanged | 6 → 6, 6 → 6 |
| Held-out prerequisite | 2/4/6 → unchanged | unchanged | 6 → 5 |
| Held-out graph context | 0/4/4 → unchanged | unchanged | 4 → 3 |
| Held-out heading, numeric | unchanged | unchanged | unchanged |

**Citation lists:** 736 of 762 question runs cite exactly the same pages in the same order. Of the other 26, 18 cite the same pages in a different order (q14, f07, f09) and 8 drop one extra, unrequired citation: the HTTPS page for "What does a browser verify in a TLS certificate?" (q02) and the Osmosis page for an "immediately before osmosis" question (n04). Required pages are still cited in every case.

Retrieval stage (median, mean of 3 repeats, two hops, 40 ms per call):

| Set | Before | After | Question total before → after |
| --- | --- | --- | --- |
| Original | 109.9 ms | 60.1 ms | 322 → 269 ms |
| Graph-dependent | 148.0 ms | 96.0 ms | 325 → 272 ms |
| Frozen | 109.4 ms | 58.7 ms | 251 → 217 ms |

In production, where the profile measured graph retrieval at 361 ms before vector retrieval at 1,198 ms, overlapping them should save roughly the graph time on uncached questions; this is an estimate from the request structure, not a production measurement.

### Trade-off

Appending prerequisite names helped raw search reach prerequisite pages (graph-dependent and frozen two-hop 15 → 12, prerequisite held-out 6 → 5). Final evidence is unchanged because those pages are fetched by graph link and reranked anyway, but that path now carries the prerequisite cases alone. If an AI-built graph lacks source-chunk provenance for a concept, the old expansion was a fallback; re-check on AI-extracted graphs.

## Reproduce

```bash
python scripts/evaluate_retrieval_scaling.py --questions evaluation/questions-keyword-holdout-v1.json --fixture-corpus evaluation/course-graph-dependent.json --documents 12 50 100 --output /tmp/kw
RETRIEVAL_GRAPH_QUERY_EXPANSION=true  python scripts/run_fixture_ablation.py --reference-graph --repeats 3 --simulate-network-ms 40 --course evaluation/course-frozen-v1.json --dataset evaluation/questions-frozen-v1.json --pdf-dir /tmp/pdf-frozen --output /tmp/frozen-before
RETRIEVAL_GRAPH_QUERY_EXPANSION=false python scripts/run_fixture_ablation.py --reference-graph --repeats 3 --simulate-network-ms 40 --course evaluation/course-frozen-v1.json --dataset evaluation/questions-frozen-v1.json --pdf-dir /tmp/pdf-frozen --output /tmp/frozen-after
python -m unittest tests.test_retrieval_round_trips
```

The heading held-out sets live on branch `perf-step1` (Step 2, not enabled) and were run from there.

## Release checks

The nine saved pairs of reports cover 762 question runs per configuration.
Final complete counts, false refusals, unsupported admissions and wrong-subject
citations matched across all 27 mode comparisons. This includes existing
unsupported admissions (b07, h11 and e11). The graph reports use an authored
graph. They were audited from saved results because Docker was unavailable for
an independent Neo4j replay.

Release verification used `python -m unittest discover -s tests` (933 passed),
`npm run test:frontend` (17 passed) and `npm run build`. The local
`identifier_10_verified` profile found all required sources on 35/35 questions
and refused 10/10 unsupported questions at 10 PDFs. The same profile on the
keyword holdout achieved 12/12 and 3/3 respectively at 12, 50 and 100 PDFs.
These scaling checks are vector-only.

The original parallel timing reports counted only the vector work still
outstanding after the graph finished in `vector_ms`. The release measures
the full vector stage and exposes `graph_vector_overlap_ms` separately.
Use total retrieval time to compare elapsed time across configurations.
