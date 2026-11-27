# Graph context: hop discipline, heading-aware concept checks and prerequisite clauses (2026-11-27)

Follows [prerequisite-path-2026-11-27](../prerequisite-path-2026-11-27/README.md). Three changes in `app/services/graph_evidence.py`, wired into `/query` and the fixture ablation:

1. **Hop discipline.** "Immediately / right / directly / just before" only admits one-hop prerequisite pages as supporting context; "two steps before" only two-hop pages; other questions keep both. Previously two-hop mode cited the lesson two steps back for "immediately before" questions.
2. **Heading-aware concept check.** When a graph-linked page is checked against its concept name, the reranker sees the page's section heading with the text ("Routing. Routers forward packets…"). Citations keep the original text. Many lessons never repeat their own title (8 of the 13 concept pages on the fixtures' prerequisite chains).
3. **Prerequisite clause coverage.** For "before X, and what <attribute> does it …?" questions, some cited passage must mention the clause's content terms; framing words ("say", "describe", "main idea", "specify") are ignored. Primary evidence for these questions is often the learning-path or anchor page, which passes the gate on the first half of the question alone.

## Results (offline, `--repeats 1`)

| Set | Vector | One hop | Two hops | Notes |
| --- | --- | --- | --- | --- |
| Held-out graph context (4 supported / 1 unsupported), before | 0/4 | 4/4 | 4/4 | n05 admitted in all modes; wrong-hop page cited for n03, n04 (two hops) |
| Held-out graph context, after | 0/4 | 4/4 | 4/4 | **n05 refused in all modes; no wrong-hop citations** |
| Graph-dependent (18 / 4), before | 6/18 | 11/18 | 16/18 | |
| Graph-dependent, after | 6/18 | **12/18** | **18/18** | `g09` and `g18` now complete; false refusals two hops 0 → 0, one hop 2 → 2, vector only 4 → 5 |
| Held-out prerequisite, frozen v1, original, numeric held-out sets | unchanged | unchanged | unchanged | |
| 45-question scaling benchmark | identical | identical | identical | |

The added vector-only refusal is `g10`, which previously cited the wrong page (Gradient Descent and the learning path, without Derivatives); it is now refused because no cited passage mentions what the question asks it to measure. Rerank calls fall slightly (fewer graph pages are scored when the hop is specified).

## Known misses and limits

- Held-out set `questions-graph-context-holdout-v1.json` (sha256 `413ba8f906c2`) was committed before the change (`7440130`). Its baseline showed the hop and missing-attribute problems but **not** the heading problem: n01/n02 already passed. The heading-aware check is supported only by development cases (`g09`, `g18`).
- The framing-word list was extended after development case `g07` ("what is that lesson's main idea?") was falsely refused. Treat it as tuned on development data.
- Clause coverage is lexical: a paraphrased attribute ("pressure" vs "force per area") will be refused.
- Hop words outside the listed patterns ("the lesson just prior", "the one before that") are not recognised and fall back to both hops.
- Small, authored English fixtures; retrieval and evidence only.

## Reproduce

As in [missing-value-2026-11-27](../missing-value-2026-11-27/README.md), plus:

```bash
python scripts/run_fixture_ablation.py --reference-graph --repeats 1 --course evaluation/course-frozen-v1.json --dataset evaluation/questions-graph-context-holdout-v1.json --pdf-dir /tmp/pdf-frozen --output /tmp/hold-ctx
python -m unittest tests.test_prerequisite_path
```

## Release verification

Compared the candidate with the independently reviewed prerequisite change at `0999be0`. The seven fixture runs used one repeat per mode, cached MiniLM models, in-memory Qdrant, and an authored graph in an isolated local Neo4j 5.26 instance. Each run completed with zero request errors.

| Set | Vector | One hop | Two hops |
| --- | ---: | ---: | ---: |
| Graph-dependent, required pages complete | 6/18 → 6/18 | 11/18 → 12/18 | 16/18 → 18/18 |
| Graph-context, required pages complete | 0/4 → 0/4 | 4/4 → 4/4 | 4/4 → 4/4 |
| Prerequisite development holdout, required pages complete | 2/6 | 4/6 | 6/6 |

Both wrong-hop citations in the graph-context set disappeared and its unsupported case was refused in all three modes. The graph-dependent set retained 4/4 unsupported refusals in each mode and zero false refusals in two-hop mode. Its total two-hop reranker calls fell from 44 to 40. The original, frozen, and numeric holdout sets retained their previous coverage and refusals. The previously known unsupported duration question `h11` still passes. All 540 per-question comparisons in the vector scaling check matched on accepted pages, expected fragments, and refusals across 10, 50 and 100 PDFs and four profiles.

`python -m unittest discover -s tests -v` passed 873 tests. Replaying 44 saved answers with `python scripts/scan_saved_answers.py` confirmed the one fallback for unsupported example numbers. These checks exercised evidence selection and the numeric fallback without new hosted calls or human grading.
