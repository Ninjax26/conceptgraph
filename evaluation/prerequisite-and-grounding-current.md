# Prerequisite retrieval and answer detail checks

Baseline commit 3bc0a00. For the existing HTTPS learning order regression, search found the correct page, but its best original evidence score was 0.319, below the 0.35 gate. A focused rerank pass initially recovered the page but its winning excerpt missed one step. The released path recognizes explicit two-step predecessor questions, keeps the original topic and its modifier, and uses the full bounded excerpt so the two steps stay together. It requires the target and nearby learning-order language. The unrelated access control passage that merely mentioned HTTPS no longer appears on this case. The gate threshold is still 0.35. This shape uses at most one rerank request.

| Local retrieval fixture | All required pages before | All required pages after | Unsupported refusals |
| --- | ---: | ---: | ---: |
| Previous answer-selection questions | 4/5 | 5/5 | 3/3 both runs |
| Additional prerequisite questions | 1/2 | 2/2 | 2/2 both runs |
| Main benchmark after query normalization | 35/35 | 35/35 | 10/10 both runs |

Both positive additional prerequisite questions retain the expected phrases. The original HTTPS regression now retains the exact TLS and HTTP sequence from page 3. The additional questions were written before the first change and replayed during refinement, so they are now development regressions. The final filter cannot run on any of the 45 main benchmark questions. The offline fixtures used 10 PDFs and 32 chunks, in-memory Qdrant and cached MiniLM models. No claim about hosted model ranking or production load follows from these results.

The prior eleven-answer capture showed valid citation labels even when a response introduced an unsupported transport detail or claimed weak-match rejection guaranteed support. Replaying the stored outputs identifies both observed examples and leaves the other nine untouched. The runtime checks these explicit patterns against cited passages. On a match it returns the source excerpts with an explanation and makes no additional provider call. This preserves factual source text while trading away the generated explanation on those responses. It does not check every paraphrase or determine whether an answer is complete. No new generated-output comparison or human review was run.

Verification used 808 backend tests, nine frontend tests, TypeScript/Vite build, and an offline replay of the saved responses. The four additional fixture questions are in [questions-prerequisite-recovery.json](questions-prerequisite-recovery.json).
