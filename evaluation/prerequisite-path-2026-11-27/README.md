# Questions about the prerequisite itself: graph-dependent false refusals (2026-11-27)

**Change:** `verified_prerequisite_evidence` in `app/services/graph_evidence.py`, called by `/query` and the fixture ablation only after primary evidence is refused. No threshold, ranking, prompt or retrieval change.

**Miss:** questions such as "What must I learn before normalization, and what does it say about the rows a table can reference?" ask about the *prerequisite* page. Every passage scores below the 0.35 gate against the whole question, and graph-linked passages could only add context after primary evidence passed, so all four (`g11`, `g12`, `g13`, `g15`) were refused in every mode.

**Admission rule.** The graph proposes the prerequisite; the documents must confirm it:

1. The question names an anchor concept and adds a clause ("…, and what does it say about …?"); "two steps before" selects the two-hop prerequisite.
2. A retrieved passage states each edge of the path in words and in the right order (for example "Primary and Foreign Keys is a prerequisite for Normalization"). That sentence is cited.
3. The prerequisite page passes the normal gate against the concept's name, and against the clause with "it" resolved to that name. A clause with no terms of its own ("what does it cover?") is checked against the name.
4. Every content term of the resolved clause must appear in the cited page. The cross-encoder alone accepted "what voltage does Diffusion require?" because the page says "requires no energy".

A graph edge alone still cannot unlock a refusal.

## Results (offline, `--repeats 1`)

Required-source sets complete after evidence selection; false refusals in brackets.

| Set | Vector | One hop | Two hops | Unsupported admitted |
| --- | --- | --- | --- | --- |
| Graph-dependent (18 supported / 4 unsupported), before | 6/18 (4) | 9/18 (4) | 12/18 (4) | 0 |
| Graph-dependent, after | 6/18 (4) | 11/18 (2) | **16/18 (0)** | 0 |
| Held-out prerequisite (6 / 4), before | 2/6 (4) | 2/6 (4) | 2/6 (4) | 0 |
| Held-out prerequisite, after | 2/6 (4) | 4/6 (2) | **6/6 (0)**, phrases 6/6 | 0 |
| Original computing, frozen v1, frozen and computing held-out numerics | unchanged | unchanged | unchanged | unchanged |
| 45-question scaling benchmark (10/50/100 PDFs, all profiles) | identical | identical | identical | identical |

Vector-only mode has no graph, so it keeps refusing these questions; one-hop mode cannot recover two-hop questions. Extra reranker calls occur only when the rule runs (graph-dependent two hops: 37 → 44 calls for 22 questions; held-out: 13 → 25 for 10). Latency differences are within run-to-run noise.

## Known misses and limits

- The held-out set (`questions-prerequisite-holdout-v1.json`, sha256 `f54ef2df2c0f`) was committed before the fix (`18ef056`). After its first run, two refinements were made with it visible: the literal clause-term check (prompted by `p07`) and the content-free-clause rule (prompted by development case `g15`). Treat the held-out result as development evidence.
- The path must be stated in a sentence that names both concepts with an order cue (prerequisite, then, before, continue, followed, next, finish, finally) between them, first concept first. Reverse phrasing ("Before Y, study X") or a path spread across sentences without both names is not recognised, so real course material without a learning-path page will usually fall back to a refusal.
- The sentence must be among the retrieved candidates or prerequisite passages; it is not fetched separately.
- Only "…, and what/how/which …" clauses are split. Other phrasings are not handled.
- Remaining graph-dependent misses are retrieval misses, not refusals: `g09` (the expected page is dropped at the evidence gate) and `g18` (not in the raw top five).
- Small, authored English fixtures; retrieval and evidence only, no generated-answer review.

## Reproduce

Same configuration and commands as [missing-value-2026-11-27](../missing-value-2026-11-27/README.md), plus:

```bash
python scripts/run_fixture_ablation.py --reference-graph --repeats 1 --course evaluation/course-frozen-v1.json --dataset evaluation/questions-prerequisite-holdout-v1.json --pdf-dir /tmp/pdf-frozen --output /tmp/hold-prereq
python -m unittest tests.test_prerequisite_path
```

"Before" runs used `c3bf14a` (held-out prerequisite: `18ef056`, same retrieval code); the stage files label "after" runs with their parent commit `18ef056` because they ran from the working tree that became this commit.

## Independent rerun on the release candidate

The cue-based matcher admitted negated, reversed and qualified claims. The reviewed version requires an affirmative declaration or a supported syllabus sequence, quotes the verifying sentence, and reranks the resolved question against passages that passed the concept-name check. Four additional regression tests cover these checks and articles in syllabus sequences.

Compared deployed revision `086f56798170277c4103c32151a4e56cc56bc3cf` with candidate `35a14be760c5bacd21ee5f7ef497d612fde9b086`. The six ablations used the commands above and in the [missing-value report](../missing-value-2026-11-27/README.md), with local Neo4j 5.26, in-memory Qdrant, cached MiniLM models, and one repeat per mode.

| Set | Vector | One hop | Two hops | Unsupported refused in every mode |
| --- | ---: | ---: | ---: | ---: |
| Graph-dependent | 6/18 → 6/18 | 9/18 → 11/18 | 12/18 → 16/18 | 4/4 |
| Prerequisite development holdout | 2/6 → 2/6 | 2/6 → 4/6 | 2/6 → 6/6 | 4/4 |

The graph-dependent two-hop run had zero false refusals. `g09` and `g18` still missed one or more required sources. The original computing, frozen v1, and two numeric holdout sets reproduced their prior coverage and refusals. The previously known `h11` duration question remains admitted. Two-hop reranker calls were 37 → 44 for the graph-dependent set and 13 → 25 for the prerequisite development holdout.

The 45-question vector scaling check used `python scripts/evaluate_retrieval_scaling.py --baseline-revision 086f567 --output /tmp/scaling-baseline` and the same command without `--baseline-revision` for the candidate. All 540 comparisons matched on accepted source pages, expected fragments and refusals across four profiles and corpora of 10, 50 and 100 PDFs. The verified profile found all sources for 35/35 supported questions and refused 10/10 unsupported questions at each size.

`python -m unittest discover -s tests -v` passed 863 tests. The prerequisite sets are authored development evidence, and these runs evaluated retrieval and evidence selection using no hosted models or answer generation.
