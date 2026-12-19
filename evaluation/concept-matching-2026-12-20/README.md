# Concept matching on names, by phrase (2026-12-20)

Step 3 of the retrieval plan. Graph expansion starts from the concepts a question is about ("anchors"); their prerequisites are added to the search and to the graph context shown in the workspace and given to answer generation.

**Before:** a Cypher query scored every question word against concept names *and descriptions* and kept the top five. Most questions matched 4–5 concepts, usually including unrelated ones: "What guarantee does a foreign key provide?" matched Content Delivery Networks and expanded IP Addressing and Routing; "Who won the 2018 FIFA World Cup?" matched Supply and Demand.

**After** (`app/services/concept_matching.py`, used by `RetrievalService.execute_graph_retrieval`):

- Only concept **names** are used, never descriptions.
- A name appearing as a phrase in the question is a strong match; all of its words in any order is a good match. A longer matched name absorbs a shorter one inside it ("HTTP Caching" over "HTTP").
- Only when nothing matches fully, up to two names sharing at least two distinctive words (and half their words) with the question are used ("foreign key" → Primary and Foreign Keys). A single shared word ("rate", "cell") never anchors.
- Light stemming meets inflections (router/routing, rates/rate, retries/retry); acronyms stay whole (HTTPS ≠ HTTP).
- With no anchor, the expansion query is skipped. Concept names are read once per graph version (cached like Step 1).

**Held-out sets first:** `questions-anchor-holdout-frozen-v1.json` (7) and `questions-anchor-holdout-cmp-v1.json` (7), committed in `3a7e425` before the change, each labelled with the concept it is about; most share a word with a different concept.

## Results (offline, reference graph, 1 repeat)

Concept matching, two-hop mode:

| Set | Matched concepts per question | Expanded prerequisites per question | Labelled: right concept / wrong matches |
| --- | --- | --- | --- |
| Held-out concept, frozen corpus | 4.86 → **1.0** | 2.71 → 0.86 | 7/7 → 7/7 · 27 → **0** |
| Held-out concept, computing corpus | 5.0 → **1.0** | 1.29 → 0.57 | 7/7 → 7/7 · 28 → **0** |
| Original computing | 4.27 → 1.0 | 2.64 → 0.82 | — |
| Graph-dependent | 4.27 → 0.86 | 2.77 → 1.36 | — |
| Frozen mixed-subject | 4.39 → 0.74 | 2.04 → 0.70 | — |
| Held-out numeric | 4.75 → 0.42 | 1.75 → 0.08 | — |

Unsupported questions that still matched some concept: original 3 → 0, graph-dependent 4 → 1, frozen 7 → 4, numeric 6 → 3, prerequisite 4 → 4.

Evidence:

| Set | Final complete (vector / one hop / two hops) | Raw retrieval complete, two hops |
| --- | --- | --- |
| Original | 17/17/17 → unchanged | 16 → **17**/17 |
| Graph-dependent | 6/12/18 → unchanged | 13 → **15**/18 (reranked 11 → 12) |
| Frozen, all held-out sets | unchanged | unchanged |

Refusals and wrong-subject citations are unchanged on every set; the 45-question scaling benchmark runs vector-only and is unaffected.

## Limits

- Matching is lexical. A question that describes a concept without naming it ("red blood cell in pure water" for Osmosis) now gets no anchor, where the old description match sometimes found it; on these sets that never cost a citation, because those questions retrieve their pages directly. Matching by meaning is the deferred Step 7b.
- The stemmer is deliberately small and English-only.
- The held-out sets were written to contain shared-word traps, so they show the effect clearly; real questions will have fewer.

## Reproduce

```bash
python scripts/run_fixture_ablation.py --reference-graph --repeats 1 --course evaluation/course-frozen-v1.json --dataset evaluation/questions-anchor-holdout-frozen-v1.json --pdf-dir /tmp/pdf-frozen --output /tmp/afrozen
python scripts/run_fixture_ablation.py --reference-graph --repeats 1 --dataset evaluation/questions-anchor-holdout-cmp-v1.json --output /tmp/acmp
python scripts/summarize_stage_failures.py /tmp/afrozen-before /tmp/afrozen --output stages-afrozen
python -m unittest tests.test_concept_matching
```

"Before" ran at `9934624`; "after" from the working tree that became this commit.

## Release verification on top of b483288

The release integrates the matching changes from 8453de2 without the separate
heading experiment. The review added lowercase protocol handling, independent
mentions inside comparisons and a distinct-word requirement for partial matches.
For example, “compare HTTP caching with HTTP” now retains both concepts.

- `python -m unittest discover -s tests` passed 923 tests. The matcher tests
  check all 14 labelled cases directly against the authored page titles and
  verify name cache invalidation on task and document changes.
- Comparing the ordered names returned by `select_anchors` against 8453de2
  gave identical results on 81 questions (22 multidoc, 22 graph-dependent,
  23 frozen, and both seven-question anchor sets).
- `python scripts/evaluate_retrieval_scaling.py --documents 10 --profiles identifier_10_verified --trace-evidence --output /private/tmp/cg-anchor-release`
  used cached local models and in-memory Qdrant. Required sources passed 35/35,
  refusals 10/10 and reranked MRR@5 was 0.9857. This check is vector-only.
- `npm run test:frontend` passed 17 tests and `npm run build` succeeded.

The graph benchmark tables above are from the submitted experiment. The
release check used mocked graph sessions because local Docker was unavailable.
No hosted inference or human answer review was performed.

**Step 13 remains open.** On b07, the matcher finds Rate Limits, but
`quantity_request` misses “exact requests-per-minute limit”. The passage
mentions HTTP 429 without stating a numerical request limit. The quantity
guard returns no refusal. A status code must not count as a supported rate.
