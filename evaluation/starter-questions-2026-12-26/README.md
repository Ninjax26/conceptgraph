# Suggested questions, 26 December 2026

Base commit a77a860 plus the starter-question change. Offline: local MiniLM, local cross-encoder, authored PDFs. No provider calls. "Accepted" means the evidence check passed, not that a generated answer was judged.

The previous fixed suggestions ("Summarize the most important concepts…", "What should I learn first, and why?", "Explain the hardest concept…") were refused in 18 of 18 runs (two courses, three modes). The first was also refused once in production.

| Template, asked of every concept (two hops) | Accepted |
| --- | ---: |
| What should I learn before X? | 18/18 |
| How are X and Y related? (prerequisite pairs) | 18/18 |
| What is X? | 104/115 |
| Explain X. | 102/115 |
| How does X work? | 105/115 |
| What does the course say about X? | 89/115 |

78 of the 115 names come from a saved model-extracted graph (repeated names are counted each time). Most "What is" misses were lesson labels ("Learning Path") and plurals ("What is Status Codes?"), which selection now handles.

The questions actually selected, for each document and each whole course: 39 of 39 accepted in all three modes. These sets were written after seeing the template results, so they confirm the implementation and are not a holdout.

Limits: production ranks with Cohere, not the local model. The PDFs are short and authored by the developer. Real uploads have messier names.

Run with `scripts/run_fixture_ablation.py --reference-graph --repeats 1 --dataset <file>` and the matching `--course`. SHA-256:

```
47588fab08b71272e6795834cb52829b526194446991816a2a10b77b97e93027  questions-fz.json
69a49501a4d62f108ad30eac45cdd404d32b571881d8e63e73a03fd18e32348f  questions-gd.json
8f016c8eee5cde912770b8a1bb6b39b51ce50c759c6177b3074994280b36701b  questions-orig.json
```
