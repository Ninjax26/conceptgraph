# Missing-value refusals: baseline, fix and release gate (2026-11-27)

**Change:** `app/services/quantity_support.py`, called from `citation_service._prepare_primary_evidence`. When a question asks for a count or value ("how many…", "how much…", "what percentage/temperature/number…", "at what temperature…"), at least one cited passage must contain a number and every specific term of the question; for "how many X" the number must sit within three tokens of X. Otherwise the evidence is refused with `requested_quantity_missing`. No retrieval, ranking, threshold or prompt changed.

**Why this miss:** the baseline showed retrieval was already complete on the frozen set in two-hop mode (16/16), while the gate admitted unsupported missing-value questions on every fixture that had them (`f17`, `f18`, `g21`). Admitting an answerable-looking passage for a value the documents never state is the error most likely to produce a fluent wrong answer, so it was fixed first.

## Baseline (commit `b44aa3f`, before any fix)

Required-source sets complete after the evidence gate.

| Set (questions) | Vector | One hop | Two hops | Unsupported admitted by gate |
| --- | ---: | ---: | ---: | --- |
| Original computing (17 supported / 5 unsupported) | 17/17 | 17/17 | 17/17 | none |
| Graph-dependent (18 / 4) | 6/18 | 9/18 | 12/18 | `g21` |
| Frozen mixed-subject v1 (16 / 7) | 12/16 | 14/16 | 16/16 | `f17`, `f18` |

First-loss stages, page recall, required phrases, homonym citations, p50/p95 latency, rerank calls and graph lookups are in the `stages-*.md` files.

## Before → after

| Set | Supported complete (vector / one hop / two hops) | Unsupported admitted | False refusals | Rerank calls (two hops) |
| --- | --- | --- | ---: | ---: |
| Original | 17/17/17 → 17/17/17 | 0 → 0 | 0 → 0 | 28 → 28 |
| Graph-dependent | 6/9/12 → 6/9/12 | 1 → 0 | 4 → 4 | 37 → 37 |
| Frozen v1 | 12/14/16 → 12/14/16 | 2 → 0 | 0 → 0 | 30 → 30 |
| Frozen held-out numerics (6 / 6) | 6/6/6 → 6/6/6 | 5 → 1 | 0 → 0 | 12 → 12 |
| Computing held-out numerics (2 / 2) | 2/2/2 → 2/2/2 | 2 → 0 | 0 → 0 | 4 → 4 |
| 45-question scaling benchmark (all profiles, 10/50/100 PDFs) | identical | identical | identical | — |

Latency differences are within run-to-run noise (single repeat). No extra model calls are made: the check is string matching over already-selected passages.

**Release gate:** measurable gain on the frozen and held-out sets (unsupported admissions 9 → 1), no regression on the original fixture, the graph-dependent fixture, the 45-question benchmark, or the backend suite (auth and scoping tests included).

## Known misses and limits

- `h11` ("how long…") is still admitted. Duration questions are excluded on purpose: "how long" is too often answered by a non-numeric span.
- Only explicit request forms are detected. "Give me the figure for…" or a value implied by a comparison is not checked.
- The check is lexical. A passage that paraphrases a specific term (e.g. "interval" for "can pass") is handled only for verbs after a modal; other paraphrases can cause false refusals. The main benchmark exposed this once (`t01`), fixed before the final run and now a unit test.
- The four graph-dependent false refusals (`g11`, `g12`, `g13`, `g15`) predate this change and remain: the primary evidence fails the 0.35 gate.
- **Independence caveat:** the held-out sets were authored and frozen (commit `741634b`) before the fix, but the generic-verb list and the modal rule were refined while those questions were visible to the developer. Treat the held-out gain as development evidence, not an untouched test. A fresh set authored by someone else is the next step.
- English only; sample sizes are small (83 labelled questions across the five fixture sets plus the 45-question benchmark).

## Reproduce

Configuration: local `all-MiniLM-L6-v2` embeddings, local cross-encoder reranker, in-memory Qdrant, Neo4j 5.26 with the authored reference graph, `--repeats 1`, evidence threshold 0.35, no hosted generation, embedding or rerank calls.

```bash
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 NEO4J_URI=bolt://localhost:7687
python scripts/run_fixture_ablation.py --reference-graph --repeats 1 --output /tmp/original
python scripts/run_fixture_ablation.py --reference-graph --repeats 1 --course evaluation/course-graph-dependent.json --dataset evaluation/questions-graph-dependent.json --pdf-dir /tmp/pdf-gd --output /tmp/graphdep
python scripts/run_fixture_ablation.py --reference-graph --repeats 1 --course evaluation/course-frozen-v1.json --dataset evaluation/questions-frozen-v1.json --pdf-dir /tmp/pdf-frozen --output /tmp/frozen
python scripts/run_fixture_ablation.py --reference-graph --repeats 1 --course evaluation/course-frozen-v1.json --dataset evaluation/questions-frozen-holdout-v1.json --pdf-dir /tmp/pdf-frozen --output /tmp/hold-frozen
python scripts/run_fixture_ablation.py --reference-graph --repeats 1 --dataset evaluation/questions-computing-holdout-v1.json --output /tmp/hold-comp
python scripts/evaluate_retrieval_scaling.py --output /tmp/scaling
python scripts/summarize_stage_failures.py /tmp/frozen-before /tmp/frozen --output stages-frozen
```

Dataset sha256 prefixes: `questions-multidoc.json` 302419b8cba4, `questions-graph-dependent.json` 0e8ff20b0501, `questions-frozen-v1.json` 166d69e5b4e2, `questions-frozen-holdout-v1.json` ee908d29cd4e, `questions-computing-holdout-v1.json` d86ed6d92e88, `course-frozen-v1.json` 190d196cf333. "Before" runs used commit `b44aa3f` (fixtures) and `741634b` (held-out sets, which did not exist earlier); the "after" runs used the working tree that became the commit adding this report (the stage files label it `741634b`, its parent). Scaling output before and after: `scaling-before.md`, `scaling-after.md`.
