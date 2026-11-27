# Evaluation

Every measurement in this project, with methodology and misses. The README shows only the headline numbers. Start with [when the concept graph helps](../evaluation/graph-dependent-findings.md); the [evaluation index](../evaluation/README.md) lists which reports are current.

## Retrieval, OCR and evidence selection

The dashboard distinguishes a graph timeout, an unavailable graph service, and recorded graph counts with no matching projection in the selected Neo4j database. Vector fallback preserves the actual retrieval mode and citations. Query diagnostics now split collection checks, local query embedding, dense search, identifier lookup, reranking, and generation; hosted embedding executes inside dense search and is labelled accordingly. These timings do not record prompts or document text.

The latest [provider-generated retrieval ablation](../evaluation/ablation-provider-current.md) ran **22 labelled questions across three authored PDFs**: 17 supported and 5 unsupported. It produced 61 validated concepts and 44 relationships and made 66 retrieval requests. Answer generation was deliberately excluded so the comparison measures retrieval rather than LLM wording.

| Measure | Vector only | One hop | Two hops |
| --- | ---: | ---: | ---: |
| All required sources in raw top five | 16/17 | 17/17 | 17/17 |
| All required sources after the evidence gate | 12/17 | 12/17 | 12/17 |
| Unsupported questions refused | 5/5 | 5/5 | 5/5 |
| Average retrieval latency | 0.06 s | 0.48 s | 0.41 s |

**Interpretation:** Graph expansion improved one raw multi-source retrieval case, but did **not** improve the final evidence-gated score in this small fixture. It added latency. Two-hop terms were used in only three questions, so this is not evidence that deeper traversal is generally better. The [15-question single-course baseline](../evaluation/baseline-2026-08-30.json), [multi-document labels](../evaluation/questions-multidoc.json), and [full ablation report](../evaluation/ablation-provider-current.md) preserve the misses and methodology.

A separate [authenticated production smoke result](../evaluation/production-smoke-current.json) checked health, dependency readiness, course discovery, one grounded query, and the matching provider-attempt increment on a deployed release. It exercised the healthy Groq route; **production failover was not forced** merely to burn through a quota. Graph and answer failover are covered by deterministic tests. A smoke test is not a load test or an answer-quality benchmark.

The [local OCR check](../evaluation/ocr-quality-current.md) compares the previous extractor with the updated pipeline on eight authored English fixtures using real Tesseract. Upside-down, mixed-content, and corrupted-hidden-text fixtures improved; native and other scanned fixtures retained their results. Timings vary with layout and runtime conditions; the report lists each fixture's measured cost, not a general speedup claim. This small synthetic check does not establish accuracy on customer scans, Japanese text, handwriting, tables, or drawings. Reproduce it with `python scripts/evaluate_ocr.py --baseline 5996dce03ec3d4e43b86b3afc1837dbbcf2f1870`.

The [retrieval scaling check](../evaluation/retrieval-scaling-current.md) runs 45 authored questions against 10, 50, and 100 PDF corpora with competing document identifiers. It measures retrieval, reranking, and evidence selection separately, including MRR@5, source recall, page-label precision, refusals, and stage latency. Development and diagnostic validation cases are distinguished from fresh authored held-out cases. It uses cached local models and in-memory Qdrant, with no LLM generation or production writes. These results do not establish hosted ANN performance, concurrent-user capacity, or an increased production upload limit. Reproduce it with `HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 python scripts/evaluate_retrieval_scaling.py`.

Increasing the dense shortlist from 10 to 20 did not improve evidence completeness in that fixture and increased local reranking time, so the default remains 10. Identifier enrichment recovered one multi-source miss in the larger corpora; identifier verification refused unsupported equipment queries that otherwise passed the evidence gate. Six supported questions still lacked all labelled sources after filtering. The evidence threshold remains unchanged; these small synthetic results do not calibrate hosted Cohere or prove answer correctness.

The subsequent [Phase 1 evidence-selection check](../evaluation/evidence-selection-phase1.md) recovers two of those six misses using bounded literal sentence windows and complementary evidence that need not repeat an identifier. At each tested corpus size, required-source completeness increases from **29/35 to 31/35**, while unsupported refusals remain **10/10**. Development improves from 12/17 to 14/17; diagnostic validation remains 9/10 and the separate authored held-out set remains 8/8. The threshold stays at 0.35. Extra windows add reranker work (up to three inputs per candidate, batched in one hosted request); these local results do not establish hosted quality, cost, or answer accuracy. Four misses remain. The implementation is included in the deployed Phase 1–2 release; these measurements remain offline.

The [Phase 1 continuation](../evaluation/evidence-selection-followup-notes.md) audits those four misses and fixes two citation-boundary cases: accepted evidence for a second requested identifier being crowded out of five citation slots, and a conflicting identifier inside the selected excerpt. Final local counts remain **31/35** and **10/10**; nine additional focused regressions pass. Original labels and earlier reports are preserved, and no additional aggregate accuracy gain or production deployment is claimed.

A further [context and challenge check](../evaluation/evidence-selection-context-notes.md) aligns scored and cited text at 900 characters and keeps preceding context in final-sentence windows. The original benchmark still reports 31/35 source completeness and 10/10 evidence-gate refusals, but a separate harder set reports **4/6 source completeness and 2/4 gate refusals**. Missing comparison evidence and absent equipment attributes remain limitations. These are retrieval-only checks, not generated-answer accuracy; Phase 1 is not fully closed on broader evidence quality.

The [Phase 1 integration](../evaluation/phase1-integration.md) now checks both sides of simple `Compare/Contrast A with B` questions before synthesis. Development source completeness improves from **2/3 to 3/3**; a fresh authored holdout retains **4/4** required source sets and rejects **2/2** unsupported comparisons across 10/50/100 PDFs. Ordinary questions remain single-query; matched hosted comparisons require two Cohere rerank requests. The original 31/35 and 10/10 results are unchanged, and missing-attribute checks remain a limitation. This integration is included in the deployed Phase 1–2 release; hosted answer accuracy remains unmeasured. See the [implementation ledger](../docs/IMPLEMENTATION_PROGRESS.md) for release verification and the remaining roadmap.

### Missing-value refusals (2026-11-27)

A [frozen mixed-subject set](../evaluation/questions-frozen-v1.json) (cell biology, market economics, chemical reactions; 23 questions labelled before any run) showed retrieval already complete in two-hop mode (**16/16**, vector 12/16, one hop 14/16), but the evidence gate admitted questions asking for values the documents never state. A [quantity coverage check](../evaluation/missing-value-2026-11-27/README.md) now refuses count/value questions when no cited passage states a number for every specific term. Unsupported admissions fall from **9 to 1** across the frozen and two held-out numeric sets, with supported completeness, rerank calls and the 45-question scaling benchmark unchanged. The held-out rules were refined with those questions visible, so the gain is development evidence; duration ("how long") questions are not checked.

### Questions about a prerequisite page (2026-11-27)

Questions like "What must I learn before normalization, and what does it say about the rows a table can reference?" were refused in every mode: no passage scores well against the whole question, and graph links could only add context. A [verified prerequisite path](../evaluation/prerequisite-path-2026-11-27/README.md) now admits the prerequisite page only when a retrieved passage states the prerequisite order in words (and is cited), the page passes the normal gate for the concept and the resolved clause, and the clause's terms appear in it. Two-hop completeness on the graph-dependent fixture rises from **12/18 to 16/18** with false refusals **4 → 0**; a held-out prerequisite set goes from **2/6 to 6/6** while still refusing **4/4** unsupported variants. Other fixtures and the scaling benchmark are unchanged. Two rules were refined with the held-out set visible, and learning material that never states the order in one sentence still gets a refusal.

### Graph context: hops, headings and clauses (2026-11-27)

A [follow-up](../evaluation/graph-context-2026-11-27/README.md) stops "immediately before" questions from citing the lesson two steps back, lets the concept check see a page's section heading (many lessons never repeat their title), and refuses "before X, and what <attribute> does it …?" when no cited passage names the attribute. On a held-out set the wrongly answered missing-attribute question is now refused in every mode and wrong-hop citations disappear; graph-dependent two-hop completeness reaches **18/18** with no false refusals. The heading change is supported only by development cases, and one framing-word rule was tuned on a development case.

### Generated figures (2026-11-27)

The [answer guard](../evaluation/answer-figures-2026-11-27/README.md) now treats a number that appears in neither the cited passages nor the question as an unverified detail, which returns the cited excerpts instead of the generated text. Of 44 saved answers it flags one, a live Groq answer that invented example status codes; authored contract results are unchanged. Spelled-out numbers and invented non-numeric examples are not caught, and no new provider calls were made.

### Answer and graph quality (offline)

[Phase 2 quality checks](../evaluation/quality-evaluation.md) add twelve claim-review cases, citation index/page/excerpt validation and graph type/direction/provenance audits. The deterministic fallback baseline has **20/20 valid citation indices** and **21/21 literal excerpts**; an older saved graph contains **6/6 known prerequisite links**. These are not LLM accuracy metrics. Groundedness, semantic citation correctness, completeness and refusal accuracy remain **unmeasured pending captured answers and explicit reviews**. The checks make no provider calls or production-data changes.

```bash
.venv/bin/python scripts/evaluate_quality.py --fallback
```


## Public sample fixtures

The `/sample` page offers two courses without authentication or live AI requests:

- **Computing Foundations:** the original three-PDF course covering web protocols, identity/security, and data reliability.
- **Equipment Documentation:** three fictional PDFs (specification, maintenance guide, inspection record), four saved questions, and explicit source-linked `PART_OF` / `APPLIES_TO` illustrations. Three questions require evidence from different documents; one demonstrates an unsupported motor-power refusal. One inspection page is image-only to exercise OCR. Document revisions and page/paragraph references are visible, but this is not automatic revision reconciliation or equipment operating advice.

Select a course, open its cited pages, or download the source PDFs to try the actual ingestion pipeline in the protected reviewer workspace. `?course=technical` selects the equipment sample directly. Saved answer text and graph edges are **manually authored references**, not cached live retrieval results, measured LLM performance, or a claim that every upload will produce the illustrated graph.

Regenerate and check fixtures locally:

~~~bash
python scripts/build_sample_course.py
python scripts/verify_public_samples.py
~~~

Use `--technical-only` when rebuilding only the equipment files. Verification requires local Tesseract English data and checks actual native/OCR extraction plus source references. The [recorded check](../evaluation/public-samples-verification.json) recovered all authored reference paragraphs on **24/24 pages**, including the image-only page. That page's 95.7/100 engine confidence is not an accuracy percentage. This small authored-English check does not measure retrieval, answer correctness, graph extraction, or real-world scanned documents.
