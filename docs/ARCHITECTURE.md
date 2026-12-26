# Architecture

Detailed design notes moved from the README. See the [engineering handbook](../ENGINEERING_HANDBOOK.md) for runtime invariants.


~~~mermaid
flowchart LR
  Browser[React / Vite / Cytoscape] --> API[FastAPI]
  API --> PG[(PostgreSQL: courses, jobs, leases)]
  API --> Store[(Private object storage: PDFs)]
  API --> V[(Qdrant: passage vectors)]
  API --> G[(Neo4j: concepts and edges)]
  API --> Rank[Cohere or local reranker]
  API --> AI[Groq primary / Gemini fallback]
  API -. combined mode .-> Worker[Ingestion worker: combined or separate]
  Worker --> PG
  Worker --> Store
  Worker --> V
  Worker --> G
  Worker --> AI
~~~

PostgreSQL is the **source of truth** for uploads, stages, attempts, and leases. The in-memory queue only accelerates dispatch: an accepted upload is persisted before processing, and an expired lease can be recovered after a restart. Qdrant, Neo4j, and object storage have separate roles rather than storing the same state four times. The hosted profile uses Qdrant Cloud inference and Cohere reranking so the API does not have to keep local ML models in memory.

| Component | Responsibility |
| --- | --- |
| React, TypeScript, Vite, Cytoscape.js | Dashboard, retrieval-mode comparison, and interactive concept map |
| FastAPI and PostgreSQL | HTTP API, durable workflow, attempts, leases, and recovery |
| PyMuPDF and Tesseract | Native PDF extraction, layout-aware headings, and scanned-page OCR fallback |
| Qdrant | Metadata-filtered semantic passage search |
| Neo4j | Typed, provenance-linked concept relationships and bounded traversal |
| Private S3-compatible storage | Source PDFs; Cloudflare R2 on the hosted deployment, MinIO locally |
| Groq, Gemini, Cohere | Graph/answer generation with failover; passage reranking |

### Document lifecycle

~~~text
Upload → validate/deduplicate → store PDF → extract text/OCR
       → detect sections and chunk → embed in Qdrant
       → extract/validate/checkpoint graph batches → project to Neo4j
       → READY + GRAPH_READY / GRAPH_PARTIAL / READY_WITHOUT_GRAPH
~~~

Native text is preferred. OCR can recover sparse or corrupted text layers and supplement readable pages containing scanned text in large image regions. Output must pass text-quality and engine-confidence checks; more characters alone are insufficient. Orientation-aware OCR and one optional alternate pass share a page deadline and rendering budget. The dashboard flags pages needing review. Native heading detection uses font size, weight, numbering, length, and spacing; scanned text uses a text-only fallback. Graph extraction samples across sections, preserves completed batches, and stops at a configured budget.

A document can be **READY** for vector search even when no valid graph was produced. The graph status is displayed separately; an empty graph is not presented as a successful extraction.

Processing details distinguish malformed output, invalid relationships, unverified sources, truncated responses, quota, and timeouts. Explicit empty responses are checkpointed and reported separately from failures. Structural failures may use one additional bounded repair call after provider failover (`GRAPH_JSON_REPAIR_ENABLED`, enabled by default); that call still passes source and schema validation. Repair attempts appear in provider metrics.

### Query path

~~~text
Question + READY course
  → optional scoped Neo4j prerequisite traversal (0, 1, or 2 hops)
  → Qdrant passage search + optional scoped identifier lookup
  → bounded rerank windows → evidence/identifier checks
  → grounded refusal OR answer with page-level citations
~~~

For questions about prerequisites, the source passages of graph-linked prerequisite concepts are fetched by identity, reranked against their own concept name, and admitted only as supporting evidence after primary evidence passes the gate ([findings](../evaluation/graph-dependent-findings.md)). Graph traversal is bounded and uses parameterized, read-only queries; the LLM does not write Cypher. If Neo4j is unavailable, graph-assisted modes fall back to vector retrieval. Provider quota errors and timeouts trigger a cooldown and a Groq-to-Gemini attempt where configured. If generation is unavailable but usable evidence exists, the answer path can return the retrieved passages rather than fabricate prose. Provider status records attempt counts, outcomes, latency, and estimated tokens **without storing prompts, answers, document names, or keys**.

Retrieval keeps a configurable, bounded shortlist (10 by default). Questions containing identifiers can supplement dense search with a READY-scoped keyword lookup and rank fusion, without another embedding or LLM call. Named identifiers must be verified in the cited passages before generation; high similarity alone cannot justify answering about nonexistent equipment. Question-focused windows avoid always cutting citations and rerank input at the start of a long chunk. Legacy uploads remain vector-searchable and gain identifier payload data when reprocessed.


## Repository guide

| Path | Start here for |
| --- | --- |
| [Dashboard](../src/pages/Dashboard.tsx) and [graph canvas](../src/components/ConceptGraphCanvas.tsx) | Reviewer workflow, answers, citations, and visualization |
| [API endpoints](../app/api/endpoints/) | HTTP authorization and request boundaries |
| [Processing coordinator](../app/core/processing_coordinator.py) and [document processor](../app/services/document_processing_service.py) | Durable jobs, retries, and stage transitions |
| [Parser](../app/services/parser_service.py) and [ingestion](../app/services/ingestion_service.py) | PDF/OCR/chunking and validated graph construction |
| [Retrieval](../app/services/rag_service.py) and [synthesis](../app/services/synthesis_service.py) | Vector/graph search, evidence gating, and answers |
| [Evaluation](../evaluation/) and [scripts](../scripts/) | Labelled datasets, ablation, production smoke, and repeatable checks |
| [Engineering handbook](../ENGINEERING_HANDBOOK.md) | Deeper design decisions, operational invariants, and safe changes |

## Whole-course questions

"Summarize this course" and "What should I learn first?" have no single answering passage, so the evidence check refuses them. `course_overview.py` recognises such questions only when the whole question matches, then lists up to eight concepts in prerequisite order. Each comes with one literal sentence from its cited page. A concept with no sentence that has it as subject, or that opens its own section, is left out. No embedding, ranking or answer provider is called, so a personal question is not spent. With fewer than two quotable topics, or no graph, the question takes the normal path. The order comes from model-extracted relationships and can be wrong; the interface says so.
