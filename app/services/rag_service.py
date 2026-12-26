import asyncio
import json
import logging
import re
import time
from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum
from typing import Any

from groq import Groq
from neo4j import AsyncDriver
from pydantic import BaseModel, ConfigDict, Field
from qdrant_client import QdrantClient
from qdrant_client.http.exceptions import UnexpectedResponse
from qdrant_client.models import Document, FieldCondition, Filter, MatchAny, MatchValue

from app.core.blocking import run_blocking_safely
from app.core.config import settings
from app.core.database import neo4j_driver, qdrant_client
from app.core.probe_cache import SingleFlightCache
from app.services.query_profile import measure, record
from app.services.concept_matching import select_anchors
from app.services.course_overview import MAX_TOPICS, Intent, Topic, compose_overview, rank_topics
from app.services.starter_questions import StarterConcept, starter_questions
from app.services.graph_evidence import prerequisite_sources, wants_prerequisites
from app.services.course_service import ReadyCourseContext
from app.services.gemini_service import gemini_service
from app.services.retrieval_candidates import fuse_candidates, identifier_terms
from app.services.provider_budget_policy import estimated_reservation
from app.services.shared_provider_service import reserve_provider_request
from app.schemas.extraction import relationship_key

logger = logging.getLogger(__name__)


class RetrievalMode(StrEnum):
    """Controlled retrieval variants used by the product and ablation runner."""

    VECTOR_ONLY = "vector_only"
    ONE_HOP = "one_hop"
    TWO_HOP = "two_hop"

    @property
    def maximum_hops(self) -> int:
        return {
            RetrievalMode.VECTOR_ONLY: 0,
            RetrievalMode.ONE_HOP: 1,
            RetrievalMode.TWO_HOP: 2,
        }[self]


class CypherGenerationResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    cypher: str = Field(..., min_length=1)
    parameters: dict[str, str | int | float | bool | list[str]] = Field(default_factory=dict)


@dataclass(frozen=True, slots=True)
class GraphRetrievalResult:
    concepts: list[dict[str, Any]]
    one_hop_prerequisite_names: list[str]
    two_hop_prerequisite_names: list[str]
    cypher: str
    metadata: dict[str, Any]

    @property
    def prerequisite_names(self) -> list[str]:
        """Backward-compatible combined view, ordered by retrieval importance."""

        return [
            *self.one_hop_prerequisite_names,
            *self.two_hop_prerequisite_names,
        ]


class RetrievalService:
    QUERY_STOP_WORDS = frozenset(
        {
            "and",
            "about",
            "are",
            "can",
            "define",
            "describe",
            "does",
            "explain",
            "for",
            "from",
            "how",
            "into",
            "is",
            "learn",
            "most",
            "should",
            "tell",
            "that",
            "the",
            "their",
            "they",
            "these",
            "this",
            "types",
            "what",
            "when",
            "where",
            "which",
            "why",
            "with",
            "work",
        }
    )

    def __init__(
        self,
        graph_driver: AsyncDriver = neo4j_driver,
        vector_client: QdrantClient = qdrant_client,
    ) -> None:
        self.graph_driver = graph_driver
        self.vector_client = vector_client
        self.collection_name = settings.qdrant_collection_name
        self._embedding_model = None
        # Per-question round trips that don't change between questions: whether
        # the collection exists, and the course graph's totals/visualisation.
        self._collection_confirmed_at: float | None = None
        self._graph_cache = SingleFlightCache(max_entries=64)

    COLLECTION_CHECK_TTL_SECONDS = 60.0
    # Keys change whenever an upload's task, counts or update time change, so
    # the expiry only bounds staleness from changes outside upload records.
    GRAPH_CACHE_TTL_SECONDS = 900.0

    @staticmethod
    def _graph_version(course_ids: list[str], document_ids: list[str], documents: Any = ()) -> str:
        """Identify the graph a course currently serves.

        A new, retried or reprocessed upload changes its task, counts or update
        time, so the key changes and cached graph reads are not reused.
        """
        parts = [",".join(sorted(course_ids)), ",".join(sorted(document_ids))]
        for document in sorted(documents or (), key=lambda item: str(getattr(item, "upload_id", ""))):
            parts.append(":".join(str(getattr(document, field, "")) for field in
                                  ("upload_id", "task_id", "graph_node_count", "graph_edge_count", "updated_at")))
        return "|".join(parts)

    def _cached_graph_read(self, kind: str, version: str, compute):
        return self._graph_cache.get(f"{kind}:{version}", self.GRAPH_CACHE_TTL_SECONDS, compute)

    async def retrieve(
        self,
        question: str,
        context: ReadyCourseContext,
        top_k: int | None = None,
        retrieval_mode: RetrievalMode | str = RetrievalMode.TWO_HOP,
    ) -> dict[str, Any]:
        top_k = settings.retrieval_candidate_limit if top_k is None else top_k
        if not 1 <= top_k <= 100:
            raise ValueError("The retrieval candidate count must be between 1 and 100.")
        vector_scope = {}
        if settings.graph_projection_fencing_enabled:
            document_tasks = {document.upload_id: document.task_id for document in context.documents}
            self._vector_scope_filter(context.document_ids, document_tasks)
            vector_scope["document_tasks"] = document_tasks
        mode = RetrievalMode(retrieval_mode)
        retrieval_metadata: dict[str, Any] = {"candidate_limit": top_k}

        async def search(one_hop, two_hop, identifier_lookup=None):
            started = time.perf_counter()
            if settings.embedding_provider == "qdrant_cloud" and context.document_ids:
                expanded = self._build_expanded_query(question, one_hop, two_hop)
                await reserve_provider_request(
                    "qdrant_cloud", operation="query_embedding",
                    estimated_tokens=estimated_reservation(len(expanded), "query_embedding"),
                )
            search_started = time.perf_counter()
            chunks = await run_blocking_safely(
                self.search_qdrant, question, one_hop, two_hop, context.document_ids, top_k,
                metadata=retrieval_metadata, identifier_lookup=identifier_lookup, **vector_scope,
            )
            return chunks, started, search_started, time.perf_counter()

        # The expanded query depends on graph output. In that mode only the
        # identifier lookup can start early. Never issue two dense searches.
        identifier_task = search_task = None
        if getattr(context, "document_ids", None):
            if settings.retrieval_graph_query_expansion:
                identifier_task = asyncio.create_task(run_blocking_safely(
                    self.lookup_identifiers, question,
                    self._vector_scope_filter(context.document_ids, vector_scope.get("document_tasks")), top_k))
            else:
                search_task = asyncio.create_task(search([], []))
        graph_started = time.perf_counter()
        fallback_reason = None
        if mode is not RetrievalMode.VECTOR_ONLY:
            try:
                graph_result = await asyncio.wait_for(
                    self.execute_graph_retrieval(
                        question=question, context=context,
                        max_hops=mode.maximum_hops, retrieval_mode=mode,
                    ), timeout=5.0,
                )
            except asyncio.CancelledError:
                pending = [t for t in (identifier_task, search_task) if t is not None]
                for task in pending:
                    task.cancel()
                await asyncio.gather(*pending, return_exceptions=True)
                raise
            except Exception as exc:
                logger.warning("Graph retrieval unavailable; using vector retrieval", exc_info=True)
                fallback_reason = "graph_timeout" if isinstance(exc, TimeoutError) else "graph_unavailable"
        if mode is RetrievalMode.VECTOR_ONLY or fallback_reason:
            graph_result = GraphRetrievalResult(
                concepts=[],
                one_hop_prerequisite_names=[],
                two_hop_prerequisite_names=[],
                cypher="vector_only_ablation",
                metadata={
                    "total_nodes": 0,
                    "total_edges": 0,
                    "displayed_nodes": 0,
                    "displayed_edges": 0,
                    "filter_reason": "vector_only_ablation",
                    "graph_status": context.graph_status,
                    "retrieval_mode": RetrievalMode.VECTOR_ONLY.value,
                    "graph_expansion": {
                        "anchor_match_found": False,
                        "maximum_hops": 0,
                        "one_hop_count": 0,
                        "two_hop_count": 0,
                    },
                },
            )
            if fallback_reason:
                graph_result.metadata.update({
                    "requested_mode": mode.value,
                    "fallback_reason": fallback_reason,
                    "filter_reason": "graph_unavailable",
                })
        graph_finished = time.perf_counter()
        graph_ms = round((graph_finished - graph_started) * 1000, 2)
        identifier_wait_ms = 0.0
        if search_task is not None:
            chunks, vector_started, search_started, search_finished = await search_task
        else:
            lookup = await identifier_task if identifier_task is not None else None
            identifier_wait_ms = round((time.perf_counter() - graph_finished) * 1000, 2)
            chunks, vector_started, search_started, search_finished = await search(
                graph_result.one_hop_prerequisite_names, graph_result.two_hop_prerequisite_names, lookup)
        overlap = max(0.0, min(graph_finished, search_finished) - max(graph_started, vector_started))
        search_wall_ms = round((search_finished - search_started) * 1000, 2)
        prerequisite_started = time.perf_counter()
        prerequisite_chunks: list[dict[str, Any]] = []
        prerequisites = (prerequisite_sources(graph_result.concepts, question)
                         if wants_prerequisites(question) else [])
        if prerequisites:
            # Graph-linked passages are fetched by identity, not similarity, so
            # a prerequisite lesson that never names the asked-about concept can
            # still be checked by the evidence stage. The lookup is optional.
            try:
                prerequisite_chunks = await asyncio.to_thread(
                    self.fetch_prerequisite_chunks, prerequisites, context.document_ids,
                    vector_scope.get("document_tasks"),
                )
            except Exception:
                record("graph_passage_failed")
                logger.warning("Optional prerequisite passage lookup failed; continuing without it")
        prerequisite_ms = (time.perf_counter() - prerequisite_started) * 1000
        graph_result.metadata.setdefault("graph_expansion", {})["prerequisite_passages"] = len(prerequisite_chunks)
        graph_result.metadata.update({
            "candidates": retrieval_metadata,
            "timings": {"graph_ms": graph_ms, "vector_ms": round((search_finished - vector_started) * 1000 + identifier_wait_ms + prerequisite_ms, 2),
                        "graph_vector_overlap_ms": round(overlap * 1000, 2),
                        "identifier_wait_ms": identifier_wait_ms, "search_wall_ms": search_wall_ms,
                        "prerequisite_lookup_ms": round(prerequisite_ms, 2),
                        **retrieval_metadata.get("timings", {})},
        })
        return {
            "graph_context": graph_result.concepts,
            "graph_cypher": graph_result.cypher,
            "chunks": chunks,
            "graph_prerequisite_chunks": prerequisite_chunks,
            "graph_metadata": graph_result.metadata,
        }

    def fetch_prerequisite_chunks(
        self,
        prerequisites: list[dict[str, Any]],
        document_ids: list[str],
        document_tasks: Mapping[str, str] | None = None,
    ) -> list[dict[str, Any]]:
        """Load the source passages of graph prerequisites within course scope."""
        wanted = {chunk_id: item for item in prerequisites for chunk_id in item["chunk_ids"]}
        if not wanted or not document_ids:
            return []
        scope = self._vector_scope_filter(document_ids, document_tasks)
        points, _ = self.vector_client.scroll(
            collection_name=self.collection_name,
            scroll_filter=Filter(must=[
                *scope.must,
                FieldCondition(key="chunk_id", match=MatchAny(any=list(wanted))),
            ]),
            limit=len(wanted),
            with_payload=True,
            with_vectors=False,
        )
        chunks = []
        for point in points:
            chunk = self._point_to_chunk(point)
            source = wanted.get(str(chunk["metadata"].get("chunk_id", "")))
            if source is None:
                continue
            chunk["graph_prerequisite"] = {"name": source["name"], "hop": source["hop"]}
            chunks.append(chunk)
        return chunks

    async def execute_graph_retrieval(
        self,
        question: str,
        context: ReadyCourseContext,
        *,
        max_hops: int = 2,
        retrieval_mode: RetrievalMode | str = RetrievalMode.TWO_HOP,
    ) -> GraphRetrievalResult:
        if max_hops not in {1, 2}:
            raise ValueError("Graph retrieval supports only one-hop or two-hop expansion.")
        mode = RetrievalMode(retrieval_mode)
        if mode.maximum_hops != max_hops:
            raise ValueError("Retrieval mode and graph expansion depth do not match.")
        cypher = self._validate_read_only_cypher(self._anchored_cypher(max_hops))
        version = self._graph_version(context.graph_course_ids, context.document_ids,
                                      getattr(context, "documents", ()))

        # Totals don't depend on the question: read them on their own session,
        # alongside anchor selection and expansion, instead of after them.
        async def read_totals() -> dict[str, int]:
            async def fetch() -> dict[str, int]:
                record("graph_totals_miss")
                with measure("graph_totals"):
                    async with self.graph_driver.session() as totals_session:
                        return await self._fetch_graph_totals(
                            totals_session, context.graph_course_ids, context.document_ids)
            return await self._cached_graph_read("totals", version, fetch)
        totals_task = asyncio.create_task(read_totals())
        try:
            # Opening a session is local; the first read below pays for the connection.
            session_cm = self.graph_driver.session()
            session = await session_cm.__aenter__()
            try:
                async def fetch_names():
                    record("graph_names_miss")
                    with measure("graph_concept_names"):
                        return await self._fetch_concept_names(session, context.graph_course_ids, context.document_ids)
                # Concept names change only with the graph, so they are read once per
                # graph version; anchors are chosen from names, not descriptions.
                names = await self._cached_graph_read("concept_names", version, fetch_names)
                anchors = select_anchors(question, names)
                records = []
                if anchors:
                    with measure("graph_expansion"):
                        result = await session.run(cypher, {
                            "course_ids": context.graph_course_ids,
                            "document_ids": context.document_ids,
                            "anchor_ids": [anchor.concept_id for anchor in anchors],
                            "anchor_scores": {anchor.concept_id: anchor.score for anchor in anchors},
                        })
                        # `Result.data()` converts relationships into lossy tuples. Keep
                        # native Record values so relationship endpoints and properties survive.
                        records = [record async for record in result]

                matched_query_anchor = bool(records)
                if not matched_query_anchor:
                    async def fetch_course_graph():
                        record("graph_course_graph_miss")
                        with measure("graph_course_graph"):
                            return await self._fetch_course_graph(
                                session, context.graph_course_ids, context.document_ids)
                    records = await self._cached_graph_read("course_graph", version, fetch_course_graph)
            finally:
                await session_cm.__aexit__(None, None, None)
            totals = await totals_task
        except BaseException:
            totals_task.cancel()
            raise

        graph_result = self._build_graph_result(
            records,
            totals,
            cypher=cypher,
            graph_status=context.graph_status,
            filter_reason=(
                "query_subgraph"
                if matched_query_anchor
                else "course_graph_visualization_fallback"
            ),
            expand_prerequisites=matched_query_anchor,
            max_hops=max_hops,
            retrieval_mode=mode.value,
        )
        # Tracking counts describe the ingestion result, not the selected Neo4j
        # instance. Do not present a missing projection as a waiting-to-load graph.
        if totals["total_nodes"] == 0 and any(getattr(document, "graph_node_count", 0) > 0 for document in getattr(context, "documents", ())):
            graph_result.metadata["projection_missing"] = True
        return graph_result

    async def starter_questions(self, context: ReadyCourseContext) -> list[str]:
        """Suggested questions for a course, cached until its graph changes."""
        version = self._graph_version(context.graph_course_ids, context.document_ids,
                                      getattr(context, "documents", ()))

        async def fetch() -> list[str]:
            async with self.graph_driver.session() as session:
                result = await session.run(
                    """
                    MATCH (course:Course)-[:CONTAINS]->(concept:Concept)
                    WHERE course.id IN $course_ids AND concept.upload_id IN $document_ids
                    WITH course, concept ORDER BY concept.name, concept.id LIMIT 500
                    RETURN concept.name AS name, concept.section_heading AS heading,
                           COUNT { (concept)--(:Concept) } AS links,
                           COLLECT {
                             MATCH (before:Concept)-[:PREREQUISITE_OF]->(concept)
                             WHERE (course)-[:CONTAINS]->(before) AND before.upload_id IN $document_ids
                             RETURN before.name ORDER BY before.name LIMIT 5
                           } AS prerequisites
                    """,
                    course_ids=context.graph_course_ids, document_ids=context.document_ids,
                )
                return starter_questions([
                    StarterConcept(str(record["name"] or "").strip(), str(record["heading"] or "").strip(),
                                   int(record["links"]), tuple(str(name) for name in record["prerequisites"] if name))
                    async for record in result])
        return await self._cached_graph_read("starters", version, fetch)

    async def course_overview(self, context: ReadyCourseContext, intent: Intent) -> tuple[str, list[dict[str, Any]]] | None:
        """A cited overview quoted from the PDFs, or None. Calls no AI provider."""
        version = self._graph_version(context.graph_course_ids, context.document_ids,
                                      getattr(context, "documents", ()))
        document_ids = list(context.document_ids)

        async def fetch():
            async with self.graph_driver.session() as session:
                result = await session.run(
                    """
                    MATCH (course:Course)-[:CONTAINS]->(concept:Concept)
                    WHERE course.id IN $course_ids AND concept.upload_id IN $document_ids
                    WITH course, concept ORDER BY concept.name, concept.id LIMIT 500
                    RETURN concept, COUNT { (concept)--(:Concept) } AS links,
                           COLLECT {
                             MATCH (before:Concept)-[:PREREQUISITE_OF]->(concept)
                             WHERE (course)-[:CONTAINS]->(before) AND before.upload_id IN $document_ids
                             RETURN before.id ORDER BY before.name LIMIT 10
                           } AS prerequisites
                    """,
                    course_ids=context.graph_course_ids, document_ids=document_ids,
                )
                topics = []
                async for record in result:
                    node = self._node_to_dict(record["concept"])
                    chunk_ids = [str(value) for value in (node.get("source_chunk_id"), *(node.get("source_chunk_ids") or ())) if value]
                    topics.append(Topic(
                        id=str(node.get("id")), name=str(node.get("name") or "").strip(), upload_id=str(node.get("upload_id")),
                        page=node["page_number"] if isinstance(node.get("page_number"), int) else 0,
                        heading=str(node.get("section_heading") or "").strip(), links=int(record["links"]),
                        prerequisites=tuple(str(key) for key in record["prerequisites"]),
                        chunk_ids=tuple(dict.fromkeys(chunk_ids))[:5]))
            # Spare topics, because some will have no quotable sentence.
            ranked = rank_topics(topics, document_ids, MAX_TOPICS * 3)
            wanted = [{"name": topic.name, "hop": 0, "chunk_ids": topic.chunk_ids} for topic in ranked]
            tasks = ({document.upload_id: document.task_id for document in context.documents}
                     if settings.graph_projection_fencing_enabled else None)
            chunks = await run_blocking_safely(self.fetch_prerequisite_chunks, wanted, document_ids, tasks) if wanted else []
            return ranked, chunks, len({topic.name.casefold() for topic in topics})

        ranked, chunks, concept_count = await self._cached_graph_read("overview", version, fetch)
        return compose_overview(intent, ranked, chunks, document_ids,
                                document_count=len(document_ids), concept_count=concept_count,
                                partial=getattr(context, "graph_status", None) == "GRAPH_PARTIAL")

    async def fetch_course_graph(
        self,
        context: ReadyCourseContext,
    ) -> GraphRetrievalResult:
        """Return a bounded, read-only graph for the configured public sample."""

        version = self._graph_version(context.graph_course_ids, context.document_ids,
                                      getattr(context, "documents", ()))
        async with self.graph_driver.session() as session:
            records = await self._cached_graph_read("course_graph", version, lambda: self._fetch_course_graph(
                session, context.graph_course_ids, context.document_ids))
            totals = await self._cached_graph_read("totals", version, lambda: self._fetch_graph_totals(
                session, context.graph_course_ids, context.document_ids))
        return self._build_graph_result(
            records,
            totals,
            cypher="public_sample_course_graph",
            graph_status=context.graph_status,
            filter_reason="public_sample",
            expand_prerequisites=False,
            max_hops=0,
            retrieval_mode="visualization_only",
        )

    def _build_graph_result(
        self,
        records: list[Any],
        totals: dict[str, int],
        *,
        cypher: str,
        graph_status: str,
        filter_reason: str,
        expand_prerequisites: bool,
        max_hops: int = 2,
        retrieval_mode: str = RetrievalMode.TWO_HOP.value,
    ) -> GraphRetrievalResult:
        concepts: list[dict[str, Any]] = []
        one_hop_names: set[str] = set()
        two_hop_names: set[str] = set()
        for record in records:
            concept = self._node_to_dict(record.get("concept"))
            raw_related_concepts = [
                self._node_to_dict(node)
                for node in record.get("related_concepts", [])
                if node is not None
            ]
            relationships = self._dedupe_relationships([
                self._relationship_to_dict(rel)
                for rel in record.get("relationships", [])
                if rel is not None
            ])
            related_concepts = self._dedupe_nodes(raw_related_concepts)
            prerequisite_hops = (
                self._prerequisite_hops(
                    str(concept.get("id", "")),
                    relationships,
                    max_hops=max_hops,
                )
                if expand_prerequisites
                else {}
            )
            if expand_prerequisites:
                concept = {**concept, "retrieval_hop": 0}
                related_concepts = [
                    {
                        **node,
                        **(
                            {"retrieval_hop": prerequisite_hops[str(node.get("id"))]}
                            if str(node.get("id")) in prerequisite_hops
                            else {}
                        ),
                    }
                    for node in related_concepts
                ]
            one_hop_prerequisites = [
                node
                for node in related_concepts
                if prerequisite_hops.get(str(node.get("id"))) == 1
            ]
            two_hop_prerequisites = [
                node
                for node in related_concepts
                if prerequisite_hops.get(str(node.get("id"))) == 2
            ]
            concepts.append({
                "concept": concept,
                "related_concepts": related_concepts,
                # Keep `prerequisites` as the direct-hop field for existing clients.
                "prerequisites": one_hop_prerequisites,
                "one_hop_prerequisites": one_hop_prerequisites,
                "two_hop_prerequisites": two_hop_prerequisites,
                "relationships": relationships,
            })
            one_hop_names.update(
                str(node["name"])
                for node in one_hop_prerequisites
                if node.get("name")
            )
            two_hop_names.update(
                str(node["name"])
                for node in two_hop_prerequisites
                if node.get("name")
            )

        # A concept reachable at both distances is kept in the stronger direct set.
        two_hop_names.difference_update(one_hop_names)

        from app.services.graph_display_service import bound_graph_context
        concepts, display_limited, display_nodes, display_edges = bound_graph_context(
            concepts, max_nodes=settings.graph_display_max_nodes, max_edges=settings.graph_display_max_edges)

        return GraphRetrievalResult(
            concepts=concepts,
            one_hop_prerequisite_names=sorted(one_hop_names),
            two_hop_prerequisite_names=sorted(two_hop_names),
            cypher=cypher,
            metadata={
                "display_budget_applied": display_limited or any(r.get("traversal_limited") for r in records),
                "display_node_limit": settings.graph_display_max_nodes,
                "display_edge_limit": settings.graph_display_max_edges,
                **totals,
                "displayed_nodes": display_nodes,
                "displayed_edges": display_edges,
                "filter_reason": filter_reason,
                "graph_status": graph_status,
                "retrieval_mode": retrieval_mode,
                "graph_expansion": {
                    "anchor_match_found": expand_prerequisites,
                    "maximum_hops": max_hops,
                    "one_hop_count": len(one_hop_names),
                    "two_hop_count": len(two_hop_names),
                },
            },
        )

    async def generate_cypher(self, question: str) -> CypherGenerationResponse:
        provider = settings.llm_provider.lower()
        if provider == "gemini":
            return await asyncio.to_thread(
                self._generate_cypher_with_gemini,
                question,
            )
        if provider == "groq":
            return await asyncio.to_thread(
                self._generate_cypher_with_groq,
                question,
            )
        raise ValueError(f"Unsupported LLM_PROVIDER: {settings.llm_provider}")

    def search_qdrant(
        self,
        question: str,
        one_hop_prerequisite_names: list[str],
        two_hop_prerequisite_names: list[str],
        document_ids: list[str],
        top_k: int | None = None,
        *,
        metadata: dict[str, Any] | None = None,
        document_tasks: Mapping[str, str] | None = None,
        identifier_lookup: tuple[list[dict[str, Any]], list[str], str | None, float] | None = None,
    ) -> list[Any]:
        top_k = settings.retrieval_candidate_limit if top_k is None else top_k
        if not 1 <= top_k <= 100:
            raise ValueError("The retrieval candidate count must be between 1 and 100.")
        if not document_ids:
            return []
        query_filter = self._vector_scope_filter(document_ids, document_tasks)
        stage_timings: dict[str, float] = {}
        if metadata is not None:
            metadata["timings"] = stage_timings
        stage_started = time.perf_counter()
        collection_exists = self._collection_exists()
        stage_timings["collection_check_ms"] = round((time.perf_counter() - stage_started) * 1000, 2)
        if not collection_exists:
            logger.info("Qdrant collection %s does not exist yet.", self.collection_name)
            return []

        expanded_query = self._build_expanded_query(
            question,
            one_hop_prerequisite_names,
            two_hop_prerequisite_names,
        )
        stage_started = time.perf_counter()
        if settings.embedding_provider == "qdrant_cloud":
            query_vector = Document(
                text=expanded_query,
                model=settings.embedding_model_name,
            )
        else:
            query_vector = self.embedding_model.encode(
                expanded_query,
                convert_to_numpy=True,
                normalize_embeddings=True,
                show_progress_bar=False,
            ).tolist()
        # Hosted inference is executed inside query_points, not Document construction.
        stage_timings["query_embedding_ms"] = round((time.perf_counter() - stage_started) * 1000, 2)
        if metadata is not None:
            metadata["embedding_execution"] = "hosted_in_dense_search" if settings.embedding_provider == "qdrant_cloud" else "local"
        stage_started = time.perf_counter()
        try:
            results = self.vector_client.query_points(
                collection_name=self.collection_name,
                query=query_vector,
                query_filter=query_filter,
                limit=top_k,
                with_payload=True,
            ).points
        except UnexpectedResponse as exc:
            if self._is_qdrant_not_found_error(exc):
                self._collection_confirmed_at = None
                logger.info("Qdrant collection %s does not exist yet.", self.collection_name)
                return []
            raise
        except AttributeError:
            try:
                results = self.vector_client.search(
                    collection_name=self.collection_name,
                    query_vector=query_vector,
                    query_filter=query_filter,
                    limit=top_k,
                    with_payload=True,
                )
            except UnexpectedResponse as exc:
                if self._is_qdrant_not_found_error(exc):
                    self._collection_confirmed_at = None
                    logger.info("Qdrant collection %s does not exist yet.", self.collection_name)
                    return []
                raise

        stage_timings["dense_search_ms"] = round((time.perf_counter() - stage_started) * 1000, 2)

        chunks = [self._point_to_chunk(point) for point in results]
        if identifier_lookup is None:
            identifier_lookup = self.lookup_identifiers(question, query_filter, top_k)
        lexical, terms, fallback_reason, lookup_ms = identifier_lookup
        stage_timings["identifier_lookup_ms"] = lookup_ms
        merged = fuse_candidates(chunks, lexical, top_k) if lexical else chunks
        if metadata is not None:
            metadata.update({"dense_count": len(chunks), "identifier_count": len(lexical),
                             "merged_count": len(merged), "identifier_terms_count": len(terms),
                             "identifier_lookup_used": bool(lexical), "fallback_reason": fallback_reason})
        return merged

    def lookup_identifiers(
        self, question: str, query_filter: Filter, top_k: int,
    ) -> tuple[list[dict[str, Any]], list[str], str | None, float]:
        """Exact identifier lookup; independent of the graph, so it can run alongside it."""
        terms = (identifier_terms(question, limit=8, named_only=True) or identifier_terms(question, limit=8)) if settings.retrieval_identifier_lookup else []
        lexical: list[dict[str, Any]] = []
        fallback_reason = None
        started = time.perf_counter()
        if terms:
            identifier_filter = Filter(must=[
                *query_filter.must,
                FieldCondition(key="identifier_terms", match=MatchAny(any=terms)),
            ])
            try:
                # Indexed payload lookup needs neither another embedding nor an LLM call.
                points, _ = self.vector_client.scroll(
                    collection_name=self.collection_name, scroll_filter=identifier_filter,
                    limit=min(settings.retrieval_identifier_limit, top_k),
                    with_payload=True, with_vectors=False,
                )
                lexical = [self._point_to_chunk(point) for point in points]
            except Exception:
                logger.warning("Optional identifier lookup failed; preserving dense candidates")
                fallback_reason = "identifier_lookup_unavailable"
        return lexical, terms, fallback_reason, round((time.perf_counter() - started) * 1000, 2)

    @staticmethod
    def _vector_scope_filter(document_ids: list[str], document_tasks: Mapping[str, str] | None) -> Filter:
        if document_tasks is None and not settings.graph_projection_fencing_enabled:
            return Filter(must=[FieldCondition(key="upload_id", match=MatchAny(any=document_ids))])
        if (not isinstance(document_tasks, Mapping) or set(document_tasks) != set(document_ids)
            or not all(isinstance(value, str) and value.strip()
                       for pair in document_tasks.items() for value in pair)):
            raise ValueError("Vector search requires each eligible document's current execution identity.")
        # Pair each task with its own document. Independent MatchAny sets would
        # admit cross-paired or stale payloads. Keep this inside must so lexical
        # lookup inherits the same scope before applying its candidate limit.
        return Filter(must=[Filter(should=[Filter(must=[
            FieldCondition(key="upload_id", match=MatchValue(value=upload_id)),
            FieldCondition(key="execution_token", match=MatchValue(value=task_id)),
        ]) for upload_id, task_id in document_tasks.items()])])

    @staticmethod
    def _point_to_chunk(point: Any) -> dict[str, Any]:
        payload = point.payload or {}
        score = getattr(point, "score", None)
        return {"id": str(point.id), "score": float(score) if score is not None else None,
                "text": str(payload.get("text", "")),
                "metadata": {key: value for key, value in payload.items()
                             if key not in {"text", "identifier_terms"}}}

    @property
    def embedding_model(self):
        if self._embedding_model is None:
            try:
                from sentence_transformers import SentenceTransformer
            except ImportError as exc:
                raise RuntimeError(
                    "Local embeddings require requirements-local-models.txt."
                ) from exc

            self._embedding_model = SentenceTransformer(
                settings.embedding_model_name,
                device=self._resolve_embedding_device(),
            )
        return self._embedding_model

    def _collection_exists(self) -> bool:
        confirmed = self._collection_confirmed_at
        if confirmed is not None and time.monotonic() - confirmed < self.COLLECTION_CHECK_TTL_SECONDS:
            return True
        exists = self._check_collection_exists()
        self._collection_confirmed_at = time.monotonic() if exists else None
        return exists

    def _check_collection_exists(self) -> bool:
        try:
            return bool(
                self.vector_client.collection_exists(
                    collection_name=self.collection_name,
                )
            )
        except UnexpectedResponse as exc:
            if self._is_qdrant_not_found_error(exc):
                return False
            raise
        except AttributeError:
            try:
                self.vector_client.get_collection(collection_name=self.collection_name)
            except Exception as exc:
                if "not found" in str(exc).lower() or "404" in str(exc):
                    return False
                raise
            return True

    @staticmethod
    def _is_qdrant_not_found_error(exc: UnexpectedResponse) -> bool:
        return exc.status_code == 404 and b"Collection" in exc.content

    def _generate_cypher_with_groq(
        self,
        question: str,
    ) -> CypherGenerationResponse:
        if not settings.groq_api_key:
            return self._fallback_cypher(question)

        client = Groq(
            api_key=settings.groq_api_key,
            timeout=settings.provider_timeout_seconds,
        )
        completion = client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {"role": "system", "content": self._cypher_system_prompt()},
                {"role": "user", "content": question},
            ],
            temperature=0,
            response_format={"type": "json_object"},
        )
        content = completion.choices[0].message.content or "{}"
        return CypherGenerationResponse.model_validate_json(content)

    def _generate_cypher_with_gemini(
        self,
        question: str,
    ) -> CypherGenerationResponse:
        if not settings.gemini_api_key:
            return self._fallback_cypher(question)

        content = gemini_service.generate(
            [self._cypher_system_prompt(), question],
            json_mode=True,
            max_output_tokens=800,
        )
        return CypherGenerationResponse.model_validate_json(content)

    @staticmethod
    def _cypher_system_prompt() -> str:
        schema = json.dumps(CypherGenerationResponse.model_json_schema(), indent=2)
        return (
            "Generate a single read-only Neo4j Cypher query for an academic concept graph. "
            "The graph uses (:Course {id}) nodes connected to "
            "(:Concept {id, name, type, description}) nodes by [:CONTAINS]. "
            "Always scope the query to MATCH (course:Course {id: $course_id}) and only "
            "return only concepts contained by that course. "
            "The query must return a variable named concept and a variable named related_concepts. "
            "related_concepts must contain adjacent Concept nodes with relationship direction preserved. "
            "Use parameters instead of interpolating user text. Do not write, merge, delete, "
            "create, set, call procedures, or use APOC. Return only JSON matching this schema:\n\n"
            f"{schema}"
        )

    @staticmethod
    def _expansion_cypher(max_hops: int) -> str:
        """Expand chosen anchor concepts (bound as course, concept, match_score)."""
        return f"""
            WITH course, concept, match_score, COLLECT {{
              MATCH prerequisite_path =
                (prerequisite:Concept)-[:PREREQUISITE_OF*1..{max_hops}]->(concept)
              WHERE all(path_node IN nodes(prerequisite_path)
                WHERE path_node.upload_id IN $document_ids AND (course)-[:CONTAINS]->(path_node))
              RETURN prerequisite_path LIMIT {settings.graph_display_max_edges + 1}
            }} AS prerequisite_paths
            WITH concept, prerequisite_paths, match_score, COLLECT {{
              MATCH (concept)-[adjacent_relationship]-(adjacent:Concept)
              WHERE adjacent.upload_id IN $document_ids AND (course)-[:CONTAINS]->(adjacent)
              RETURN [adjacent, adjacent_relationship] AS pair LIMIT {settings.graph_display_max_edges + 1}
            }} AS pairs
            WITH concept, prerequisite_paths[..{settings.graph_display_max_edges}] AS prerequisite_paths, match_score,
                 size(prerequisite_paths) > {settings.graph_display_max_edges} OR size(pairs) > {settings.graph_display_max_edges} AS traversal_limited,
                 [pair IN pairs[..{settings.graph_display_max_edges}] | pair[0]] AS adjacent_nodes,
                 [pair IN pairs[..{settings.graph_display_max_edges}] | pair[1]] AS adjacent_edges
            RETURN concept,
                   adjacent_nodes +
                     reduce(node_acc = [], path IN prerequisite_paths |
                       node_acc + nodes(path)[0..-1]) AS related_concepts,
                   adjacent_edges +
                     reduce(edge_acc = [], path IN prerequisite_paths |
                       edge_acc + relationships(path)) AS relationships,
                   match_score, traversal_limited
            ORDER BY match_score DESC, concept.name
            LIMIT 5
            """

    @staticmethod
    def _anchored_cypher(max_hops: int) -> str:
        """Expand anchors chosen by concept_matching.select_anchors."""
        if max_hops not in {1, 2}:
            raise ValueError("Graph retrieval supports only one-hop or two-hop expansion.")
        return f"""
            MATCH (course:Course)-[:CONTAINS]->(concept:Concept)
            WHERE course.id IN $course_ids
              AND concept.upload_id IN $document_ids
              AND concept.id IN $anchor_ids
            WITH course, concept, $anchor_scores[concept.id] AS match_score
            ORDER BY match_score DESC, concept.name, concept.id
            LIMIT 5
{RetrievalService._expansion_cypher(max_hops)}"""

    @staticmethod
    async def _fetch_concept_names(session, course_ids: list[str], document_ids: list[str]) -> list[tuple[str, str]]:
        result = await session.run(
            """
            MATCH (course:Course)-[:CONTAINS]->(concept:Concept)
            WHERE course.id IN $course_ids
              AND concept.upload_id IN $document_ids
            RETURN DISTINCT concept.id AS id, concept.name AS name
            """,
            course_ids=course_ids,
            document_ids=document_ids,
        )
        return [(str(record["id"]), str(record["name"] or "")) async for record in result]

    @staticmethod
    def _fallback_cypher(
        question: str,
        *,
        max_hops: int = 2,
    ) -> CypherGenerationResponse:
        if max_hops not in {1, 2}:
            raise ValueError("Graph retrieval supports only one-hop or two-hop expansion.")
        terms = [
            term
            for term in dict.fromkeys(
                match.casefold()
                for match in re.findall(r"[A-Za-z][A-Za-z0-9_+-]{2,}", question)
            )
            if term not in RetrievalService.QUERY_STOP_WORDS
        ][:12]
        return CypherGenerationResponse(
            cypher=f"""
            MATCH (course:Course)-[:CONTAINS]->(concept:Concept)
            WHERE course.id IN $course_ids
              AND concept.upload_id IN $document_ids
            WITH course, concept,
                 reduce(match_score = 0, term IN $terms |
                   match_score + CASE
                     WHEN toLower(concept.name) = term THEN 6
                     WHEN toLower(concept.name) CONTAINS term THEN 3
                     WHEN toLower(coalesce(concept.description, '')) CONTAINS term THEN 1
                     ELSE 0
                   END) AS match_score
            WHERE match_score > 0
            ORDER BY match_score DESC, concept.name, concept.id
            LIMIT 5
{RetrievalService._expansion_cypher(max_hops)}""",
            parameters={"terms": terms or [question.lower()]},
        )

    @staticmethod
    def _validate_read_only_cypher(cypher: str) -> str:
        stripped = cypher.strip()
        forbidden = re.compile(
            r"\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|CALL|LOAD|FOREACH)\b",
            re.IGNORECASE,
        )
        if forbidden.search(stripped):
            raise ValueError("Generated Cypher contains a forbidden write operation.")
        if "concept" not in stripped or "related_concepts" not in stripped:
            raise ValueError("Generated Cypher must return concept and related_concepts.")
        return stripped

    @staticmethod
    def _node_to_dict(node: Any) -> dict[str, Any]:
        if node is None:
            return {}
        return dict(node)

    @staticmethod
    def _relationship_to_dict(relationship: Any) -> dict[str, Any]:
        properties = dict(relationship.items())
        return {
            **properties,
            "type": relationship.type,
            "source": relationship.start_node.get("id"),
            "target": relationship.end_node.get("id"),
            "direction": "outgoing",
        }

    @staticmethod
    def _build_expanded_query(
        question: str,
        one_hop_prerequisite_names: list[str],
        two_hop_prerequisite_names: list[str],
    ) -> str:
        one_hop = list(dict.fromkeys(one_hop_prerequisite_names))[:6]
        one_hop_set = set(one_hop)
        two_hop = [
            name
            for name in dict.fromkeys(two_hop_prerequisite_names)
            if name not in one_hop_set
        ][:6]
        if not one_hop and not two_hop:
            return question
        parts = [question]
        if one_hop:
            parts.append("Direct prerequisite concepts: " + ", ".join(one_hop))
        if two_hop:
            parts.append("Foundational background concepts: " + ", ".join(two_hop))
        return "\n".join(parts)

    @staticmethod
    def _dedupe_nodes(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
        unique: dict[str, dict[str, Any]] = {}
        for node in nodes:
            node_id = str(node.get("id", ""))
            if node_id:
                unique.setdefault(node_id, node)
        return list(unique.values())

    @staticmethod
    def _dedupe_relationships(
        relationships: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        unique: dict[tuple[str, str, str], dict[str, Any]] = {}
        for relationship in relationships:
            key = relationship_key(
                str(relationship.get("source", "")),
                str(relationship.get("target", "")),
                str(relationship.get("type", "")),
            )
            if all(key):
                unique.setdefault(key, relationship)
        return list(unique.values())

    @staticmethod
    def _prerequisite_hops(
        anchor_id: str,
        relationships: list[dict[str, Any]],
        *,
        max_hops: int,
    ) -> dict[str, int]:
        """Return shortest inbound prerequisite distance from an anchor concept."""

        if not anchor_id or max_hops < 1:
            return {}
        inbound: dict[str, set[str]] = {}
        for relationship in relationships:
            if relationship.get("type") != "PREREQUISITE_OF":
                continue
            source = str(relationship.get("source", ""))
            target = str(relationship.get("target", ""))
            if source and target and source != target:
                inbound.setdefault(target, set()).add(source)

        distances: dict[str, int] = {}
        frontier = {anchor_id}
        for distance in range(1, max_hops + 1):
            next_frontier: set[str] = set()
            for target in frontier:
                for source in inbound.get(target, set()):
                    if source == anchor_id or source in distances:
                        continue
                    distances[source] = distance
                    next_frontier.add(source)
            frontier = next_frontier
            if not frontier:
                break
        return distances

    async def _fetch_course_graph(
        self,
        session,
        course_ids: list[str],
        document_ids: list[str],
    ) -> list[dict[str, Any]]:
        result = await session.run(
            """
            MATCH (course:Course)-[:CONTAINS]->(concept:Concept)
            WHERE course.id IN $course_ids
              AND concept.upload_id IN $document_ids
            WITH course, concept ORDER BY concept.name, concept.id LIMIT 50
            WITH concept, COLLECT {
              MATCH (concept)-[relationship]-(related:Concept)
              WHERE (course)-[:CONTAINS]->(related) AND related.upload_id IN $document_ids
              RETURN [related, relationship] AS pair LIMIT $probe_limit
            } AS pairs
            RETURN concept, [pair IN pairs[..$edge_limit] | pair[0]] AS related_concepts,
                   [pair IN pairs[..$edge_limit] | pair[1]] AS relationships,
                   size(pairs) > $edge_limit AS traversal_limited
            ORDER BY concept.name, concept.id
            """,
            probe_limit=settings.graph_display_max_edges + 1,
            edge_limit=settings.graph_display_max_edges,
            course_ids=course_ids,
            document_ids=document_ids,
        )
        return [record async for record in result]

    async def _fetch_graph_totals(
        self, session, course_ids: list[str], document_ids: list[str]
    ) -> dict[str, int]:
        result = await session.run(
            """
            MATCH (course:Course)-[:CONTAINS]->(concept:Concept)
            WHERE course.id IN $course_ids
              AND concept.upload_id IN $document_ids
            OPTIONAL MATCH (concept)-[relationship]->(target:Concept)
            WHERE target.upload_id IN $document_ids
              AND (course)-[:CONTAINS]->(target)
            RETURN count(DISTINCT concept) AS total_nodes,
                   count(DISTINCT relationship) AS total_edges
            """,
            course_ids=course_ids,
            document_ids=document_ids,
        )
        record = await result.single()
        return {
            "total_nodes": int(record["total_nodes"] if record else 0),
            "total_edges": int(record["total_edges"] if record else 0),
        }

    @staticmethod
    def _resolve_embedding_device() -> str:
        from app.core.model_runtime import local_model_device
        return local_model_device()
