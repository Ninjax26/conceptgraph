# When does the concept graph help retrieval?

**Short answer:** when the evidence a student needs is in a *prerequisite* lesson that never names the concept they asked about. On a fixture built for that case, graph-linked prerequisite evidence raises the share of questions whose required sources survive the evidence gate from **18/54 (vector only) to 27/54 (one hop) and 36/54 (two hops)**. Refusals and the original benchmark are unchanged.

## Why the earlier ablation was flat

The [original ablation](ablation-provider-current.md) showed no gain from graph expansion. Two separate causes:

1. **The fixture could not show a gain.** Every page in `course.json` restates its own prerequisite chain ("HTTP is a prerequisite for TLS…"), so plain text similarity already finds the chain. With the current pipeline, vector-only retrieval scores 17/17, leaving nothing for the graph to add.
2. **The evidence gate threw graph evidence away.** Graph expansion appended prerequisite *names* to the query embedding, which sometimes pulled the prerequisite page into the candidates. The gate then scored every passage against the raw question only. A prerequisite lesson that never mentions the asked-about concept always scored below the threshold, so the graph's contribution was dropped in every mode.

## What changed

`app/services/graph_evidence.py` gives graph-linked passages their own check:

| Step | Rule |
| --- | --- |
| Eligibility | Only questions that ask about prerequisites ("before", "prerequisite", "foundational", "need to know"…). Other questions take the old path unchanged. |
| Anchor | Only concepts the question actually names are expanded. Graph anchors can also match a single description word; expanding those cited unrelated lessons in an earlier run (for example, database lessons for a CDN question). |
| Lookup | The source passage of each one-hop or two-hop prerequisite node is fetched from Qdrant by `chunk_id`, within the same course scope as normal retrieval. |
| Verification | Each passage is reranked against the prerequisite concept's **own name**, so it must actually teach that concept. |
| Admission | Passages are marked `supporting_evidence`. `prepare_evidence` adds them only after primary evidence passes the normal gate, using the same score guards. **A graph link can add context but can never unlock a refusal.** |

Cost: one optional Qdrant payload lookup on eligible prerequisite questions, plus up to four concept reranks when primary evidence passes and there is room for more citations. A `chunk_id` keyword index is added for the lookup.

## Fixture

[`course-graph-dependent.json`](course-graph-dependent.json) has three PDFs (ML foundations, database design, networking). Each has six pages: a **Learning Path** page that states the prerequisite order once, and five concept pages that are self-contained and never name their prerequisites, the way a syllabus and standalone lessons usually look. [`questions-graph-dependent.json`](questions-graph-dependent.json) has 22 questions:

| Category | Count | What answers it |
| --- | ---: | --- |
| Direct | 6 | The page that names the concept (control) |
| Prerequisite, one hop | 6 | The direct prerequisite's page |
| Prerequisite, two hops | 3 | The foundational page two steps back |
| Prerequisite chain | 3 | Both prerequisite pages |
| Unsupported | 4 | Must be refused |

The Learning Path page alone never satisfies a label: a student asking what to study first needs the content, not just the name.

## Results

Authored reference graph (`--reference-graph`, prerequisite edges from the fixture), real PDF parser, MiniLM embeddings, local Qdrant, Neo4j 5.26, `ms-marco-MiniLM-L-6-v2` cross-encoder, evidence threshold 0.35, 3 repeats (identical across repeats). Retrieval only; no answer generation.

**Questions with all required sources after the evidence gate**

| | Vector only | One hop | Two hops |
| --- | ---: | ---: | ---: |
| Before: graph evidence off ([report](graph-dependent-before.md)) | 18/54 | 18/54 | 18/54 |
| **After: graph evidence on** ([report](graph-dependent-after.md)) | **18/54** | **27/54** | **36/54** |
| Unsupported refused (both) | 9/12 | 9/12 | 9/12 |

**By category, after (two hops):** direct 18/18 (unchanged), one hop 9/18 (was 0/18), two hops 3/9 (was 0/9), chain 6/9 (was 0/9). Citation precision on direct questions is unchanged.

**Original benchmark with graph evidence on** ([report](ablation-reference-graph-evidence.md)): 51/51 required sources and 15/15 refusals in every mode, identical to graph evidence off.

## Limitations and what is still missing

- **Built to favour the graph.** This shows the mechanism works when text similarity cannot find the evidence. It does not show how often real course material looks like this.
- **Reference graph, not LLM extraction.** The edges are authored, so this measures retrieval given a correct graph, not extraction quality. Real gains depend on the extractor finding the same edges.
- **Small corpus.** 18 pages in total, and the 10-candidate shortlist covers over half of it. Results at larger corpus sizes are unmeasured.
- **Refusals still block some prerequisite questions.** Four prerequisite questions (g11–g13, g15) have no primary passage that passes the gate, so by design the graph cannot rescue them. One unsupported question (g21, CDN edge-location count) is answered in every mode. This is an existing gate weakness unrelated to the graph.
- **Two misses remain in graph mode.** g09 and g18 do not cite the Routing page: its rerank score against the bare name "Routing" stays below the threshold.
- **Hosted path unmeasured.** These benchmark runs did not exercise Cohere reranking, Qdrant Cloud, or a deployed system.

## Reproduce

```bash
# Needs Neo4j (NEO4J_URI/USERNAME/PASSWORD) and requirements-local-models.txt
python scripts/run_fixture_ablation.py --reference-graph \
  --course evaluation/course-graph-dependent.json \
  --dataset evaluation/questions-graph-dependent.json \
  --pdf-dir /tmp/graph-dependent-pdfs \
  --output evaluation/graph-dependent-after.json
# Add --no-graph-evidence for the "before" pipeline.
```
