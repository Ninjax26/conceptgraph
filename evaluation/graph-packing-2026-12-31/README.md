# Sharing graph requests between sections (2026-12-31)

**Problem:** each section of a PDF used one AI request and a run may make six, so a 51-section paper had 6 sections mapped.

**Change:** a PDF with more section requests than the budget shares them between neighbouring sections, up to eight per request and only as tightly as needed. Smaller PDFs are untouched. Reference lists and acknowledgements no longer take a request from a long PDF.

## Coverage of the first run (no AI needed)

| Document | Sections | Before | After | Requests for the whole PDF |
| --- | ---: | ---: | ---: | ---: |
| Reinforcement learning course, 16 pages | 52 | 6 | 32 | 52 → 10 |
| Transformers course, 16 pages | 64 | 6 | 31 | 64 → 13 |

## Live check (30 requests, one attempt each)

| | Before (5 requests) | After, first run | After, second run |
| --- | ---: | ---: | ---: |
| RL course, Groq `gpt-oss-20b`: concepts | 20 | 34 | 50 |
| … relationships | 23 | 32 | 66 |
| … topics in the course overview | 4 | 6 | 8 |
| Transformers course, Gemini `3.5-flash-lite`: concepts | – | 37 | – |

The relationship pass is included in the second run and the Transformers row, not in the RL first run. The "before" column lacks that pass and its sixth request, so it is slightly low.

**Found while testing, and fixed:**
- At the default effort Groq spent 550–1,290 of its 2,000 output tokens reasoning. 4 of 5 packed requests, and 1 of 5 old ones, ran out before finishing the graph. Requests now ask for low effort. Successful packed requests then used about 2,300 tokens instead of 3,600.
- 4 of 12 low-effort answers were refused for one extra concept or one relationship type that is not allowed. The valid part is now kept without asking again. Two of those answers were saved in full and both kept 8 concepts; the other two were cut off in the log and could not be replayed.
- "Q-table" and "q table" became two concepts. Spelling variants are now merged.
- A resumed document could repeat its relationship pass. It no longer does.

**Known limits:** two documents, one attempt, one model per document, and concepts were read by the developer, not scored against labels. Prerequisite links are rare with either method (0 of 23 before, 2 of 66 after), so learning order stays weak on prose courses. A long PDF that was already partly mapped is mapped again from the start, because its old requests no longer match.

The documents are Hugging Face's [LLM course](https://github.com/huggingface/course) chapter 1 and [Deep RL course](https://github.com/huggingface/deep-rl-class) units 1–2 (Apache 2.0), converted to PDF (sha256 f3d7009147d3…, 0c71ca8371a9…). Answers are in `responses.json`: `old` is the previous request, `new-rl` packed at default effort, `low` and `fix` packed at low effort, `link` the relationship pass. Base commit `016747e`, `GRAPH_MAX_BATCHES=6`, `GRAPH_BATCH_SIZE=4`.
