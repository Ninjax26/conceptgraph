# Learning order from the course's own sentences (2027-01-01)

**Problem:** section extraction returned almost no prerequisite links on ordinary course text: 2 of 66 links on a reinforcement learning course, 0 of 43 on a biology chapter (first run, without its relationship pass). Learning order and two-step retrieval depend on them.

**Change:** one extra AI request per map. The application collects up to 36 sentences that name two mapped concepts. The model says only what each sentence explains and what that relies on. The order is then worked out in code, and a link is dropped when

- the sentence does not name both concepts, or gives two names to one;
- the document mostly discusses the later idea first, unless the sentence states the order;
- a basic term would be built on a rare one on the strength of a single sentence;
- it would close a circle, or give one concept more than three prerequisites.

No failure of this request can change or lose the rest of the map.

## Result on unseen subjects

Rules and prompt were frozen in a commit before these six requests were sent. Concepts are the textbook's own glossary terms. Bar set beforehand for the first-choice provider: at least 80% of links hold up, at most one backwards.

| Links that hold up when read against their sentence | Gemini 3.5 Flash-Lite (used first) | Groq gpt-oss-20b (backup) |
| --- | ---: | ---: |
| Economics: demand and supply | 11 / 11 | 16 / 16 |
| Physics: work and energy | 6 / 9 | 7 / 10 |
| Psychology: learning and memory | 11 / 11 | 14 / 14 |
| **Total** | **28 / 31** | **37 / 40** |

One Gemini link is arguably backwards (friction before nonconservative force). Explicitly stated prerequisites in six authored PDFs, tried during development, were all found and none was reversed. On the RL course prerequisite links went from 2 to 18.

## What was tried first and rejected

1. Asking the model which concept comes first. It read "GPT-2 uses masked self-attention" as "GPT-2 first".
2. The same rules without document order failed on a then-unseen biology chapter: 16 of 22 for Gemini, several backwards. That chapter became tuning data, which is why three more subjects were used above.
3. Order of first mention removed those errors but also good links, because introductions name everything. Where a concept is mostly discussed works better.

## Limits

- **One judge, the developer, reading each link against its sentence.** No independent labels and no measure of missed links.
- Small: 71 links, one attempt per request. Physics, with worked problems in the text, is the weakest.
- Glossary terms are cleaner than AI-extracted names, so real uploads may do somewhat worse.
- Its effect on retrieval was not measured. Maps made earlier get no new links until they are built again.

30 requests in total. Sources: OpenStax *Principles of Economics 3e*, *College Physics 2e*, *Psychology 2e*, *Concepts of Biology*, and Hugging Face's LLM and Deep RL courses. OpenStax text is not copied here. Links and verdicts for the unseen test: `unseen.json`.
