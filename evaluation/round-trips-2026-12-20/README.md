# Fewer round trips per question (2026-12-20)

Step 1 of the retrieval plan. Results must not change; only the number and order of network round trips does.

**Changes** (`app/services/rag_service.py`):

1. **Collection check cached.** Every question first asked Qdrant whether the collection exists. A positive answer is now reused for 60 s; a missing collection is never cached, and a "not found" during search clears it.
2. **Graph totals and fallback course graph cached.** Every question recounted all nodes and edges of the course graph for display, and questions with no matching concept also reloaded the course graph. Both are now cached per graph version for 120 s. The version includes each ready upload's task, node and edge counts and update time, so a new, retried or reprocessed upload uses fresh reads.
3. **Identifier lookup overlaps the graph lookup.** The exact-identifier search doesn't depend on the graph, so it starts before the graph query instead of after the dense search.

Running the main dense search alongside the graph was deferred to Step 4: 19–22 of 22 graph-mode questions append prerequisite names to the search query, so the search can't start before the graph answers without changing results.

## Results

Fixture ablation, reference graph, 3 repeats, with `--simulate-network-ms 40` (every retrieval-time Qdrant call and Neo4j query delayed 40 ms to approximate hosted services). Medians per repeat; mean with range.

| Set and mode | Graph lookup | Search | Retrieval total | Question total (excl. answer writing) |
| --- | --- | --- | --- | --- |
| Original, two hops | 92.6 → 46.3 ms | 101.7 → 62.0 ms | 195.9 → 109.8 ms | 417 → 347 ms |
| Graph-dependent, two hops | 92.7 → 46.4 ms | 141.9 → 102.0 ms | 233.2 → 147.9 ms | 462 → 344 ms |
| Frozen, two hops | 91.4 → 46.0 ms | 105.2 → 62.4 ms | 196.3 → 109.1 ms | 378 → 264 ms |
| Frozen, vector only | — | 102.5 → 57.7 ms | 102.6 → 57.9 ms | 276 → 212 ms |

**Identical results:** 603/603 question runs (all sets, modes and repeats) cite the same pages, keep the same reranked top five and refuse the same questions. Completeness, MRR and refusals are unchanged.

## Limits

- The 40 ms delay is an assumption, not a measurement of the hosted services; the real saving scales with the actual round-trip time between Render and Qdrant Cloud / Neo4j Aura.
- Reranking here is the local cross-encoder; production uses Cohere, whose time is unchanged by this step. Answer generation (about 1.5 s in production) is excluded.
- Cached graph totals can lag a change that alters the graph without touching any upload record for up to 120 s; this affects only the displayed counts.

## Reproduce

```bash
python scripts/run_fixture_ablation.py --reference-graph --repeats 3 --simulate-network-ms 40 --output /tmp/original
python scripts/run_fixture_ablation.py --reference-graph --repeats 3 --simulate-network-ms 40 --course evaluation/course-graph-dependent.json --dataset evaluation/questions-graph-dependent.json --pdf-dir /tmp/pdf-gd --output /tmp/graphdep
python scripts/run_fixture_ablation.py --reference-graph --repeats 3 --simulate-network-ms 40 --course evaluation/course-frozen-v1.json --dataset evaluation/questions-frozen-v1.json --pdf-dir /tmp/pdf-frozen --output /tmp/frozen
python scripts/summarize_stage_failures.py /tmp/frozen-before /tmp/frozen --output stages-frozen
python -m unittest tests.test_retrieval_round_trips
```

"Before" ran at `3575d40`, "after" from the working tree that became this commit.
