"""Admit prerequisite passages that the concept graph links to a question.

Dense search and the evidence gate both score passages against the question
text. A prerequisite lesson that never names the concept being asked about
therefore scores poorly even when the graph explicitly links it, and the gate
discards it. This module gives graph-linked passages their own check:

* only questions that ask about prerequisites are eligible;
* only passages that are the source of a prerequisite node reached from a
  question anchor are considered;
* each passage is reranked against the prerequisite concept's own name, so it
  must actually teach that concept;
* results are marked ``supporting_evidence`` so ``prepare_evidence`` adds them
  only after primary evidence has passed the normal gate. A graph link alone can
  add context to an answer but can never unlock a refusal.

``verified_prerequisite_evidence`` (below) handles questions about the
prerequisite page itself; it requires the documents to state the path.
"""

from __future__ import annotations

import logging
import re
from collections.abc import Iterable
from typing import Any

from app.services.query_profile import record
from app.services.retrieval_candidates import EVIDENCE_PASSAGE_LIMIT

logger = logging.getLogger(__name__)

PREREQUISITE_INTENT = re.compile(
    r"\b(?:prerequisites?|before|beforehand|foundation(?:al|s)?|background|"
    r"earlier|ahead\s+of|need\s+to\s+(?:know|learn|understand|study)|depends?\s+on)\b",
    re.IGNORECASE,
)
_ONE_HOP = re.compile(
    r"\b(?:immediately|right|directly|just|one\s+step)\s+(?:before|ahead\s+of|prior\s+to)\b", re.IGNORECASE)
_TWO_HOP_REQUEST = re.compile(
    r"\btwo\s+(?:steps?|lessons?|topics?|levels?|hops?)\s+(?:before|ahead|earlier|back)\b", re.IGNORECASE)
MAX_PREREQUISITE_CONCEPTS = 4
MAX_PASSAGES_PER_CONCEPT = 3


def wants_prerequisites(question: str) -> bool:
    return bool(PREREQUISITE_INTENT.search(question)) or requested_hop(question) is not None


def requested_hop(question: str) -> int | None:
    """1 for "immediately before", 2 for "two steps before", None when unspecified."""
    if _TWO_HOP_REQUEST.search(question):
        return 2
    if _ONE_HOP.search(question):
        return 1
    return None


async def rerank_by_concept(reranker: Any, name: str, chunks: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Score passages against a concept name with their section heading in view.

    A lesson often never repeats its own title ("Routers forward packets…" under
    "Routing"). The heading is part of the document, so it is shown to the
    reranker for this concept check only; citations keep the original text.
    """
    def framed(chunk: dict[str, Any]) -> dict[str, Any]:
        heading = str((chunk.get("metadata") or {}).get("section_heading") or "").strip()
        text = str(chunk.get("text") or "")
        if not heading or text.casefold().startswith(heading.casefold()):
            return chunk
        return {**chunk, "text": f"{heading}. {text}"}

    copies = [framed(chunk) for chunk in chunks]
    by_id = {chunk["id"]: chunk for chunk in chunks}
    ranked = await reranker.rerank(name, copies)
    restored = []
    for chunk in ranked:
        original = by_id[chunk["id"]]
        restored.append({**chunk, "text": original["text"]})
    return restored


_NAME_STOP_WORDS = frozenset({"and", "the", "for", "with", "from", "into", "its"})


def _words(text: str) -> set[str]:
    return {word[:-1] if len(word) > 4 and word.endswith("s") else word
            for word in re.findall(r"[a-z0-9]+", text.casefold())
            if len(word) >= 3 and word not in _NAME_STOP_WORDS}


def names_concept(question: str, concept_name: str) -> bool:
    """True when every significant word of the concept name appears in the question."""
    required = _words(concept_name)
    return bool(required) and required <= _words(question)


def prerequisite_sources(
    concepts: Iterable[dict[str, Any]], question: str | None = None,
) -> list[dict[str, Any]]:
    """Collect prerequisite nodes (hop 1 or 2) and their source chunk IDs.

    With a question, only anchors that the question names are expanded: graph
    anchors can also match on a single word of a description, and expanding
    those would cite unrelated lessons. Nearer prerequisites come first; a
    concept reached at several depths keeps its shortest hop.
    """
    found: dict[str, dict[str, Any]] = {}
    for entry in concepts:
        anchor = str((entry.get("concept") or {}).get("name") or "")
        if question is not None and not names_concept(question, anchor):
            continue
        for key, hop in (("one_hop_prerequisites", 1), ("two_hop_prerequisites", 2)):
            for node in entry.get(key) or ():
                node_id = str(node.get("id") or "")
                name = str(node.get("name") or "").strip()
                chunk_ids = [str(value) for value in (
                    node.get("source_chunk_id"), *(node.get("source_chunk_ids") or ()),
                ) if value]
                if not node_id or not name or not chunk_ids:
                    continue
                current = found.get(node_id)
                if current is None or hop < current["hop"]:
                    found[node_id] = {
                        "name": name,
                        "hop": hop,
                        "chunk_ids": list(dict.fromkeys(chunk_ids))[:MAX_PASSAGES_PER_CONCEPT],
                    }
    ordered = sorted(found.values(), key=lambda item: (item["hop"], item["name"].casefold()))
    return ordered[:MAX_PREREQUISITE_CONCEPTS]


async def score_graph_prerequisites(
    reranker: Any,
    question: str,
    prerequisite_chunks: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Return graph-linked passages scored against their own concept name.

    Optional: any failure returns no extra context rather than failing the query.
    """
    if not prerequisite_chunks or not wants_prerequisites(question):
        return []
    hop = requested_hop(question)
    by_concept: dict[str, list[dict[str, Any]]] = {}
    for chunk in prerequisite_chunks:
        prerequisite = chunk.get("graph_prerequisite") or {}
        name = str(prerequisite.get("name") or "")
        # "Immediately before" must not cite the lesson two steps back, and vice versa.
        if name and (hop is None or prerequisite.get("hop") == hop):
            by_concept.setdefault(name, []).append(chunk)
    scored: list[dict[str, Any]] = []
    try:
        for name, chunks in by_concept.items():
            ranked = await rerank_by_concept(reranker, name, chunks)
            for chunk in ranked:
                # Hosted reranking may append its own supporting windows; keep
                # one score per passage, measured against the concept itself.
                if chunk.get("supporting_evidence") is True:
                    continue
                scored.append({**chunk, "supporting_evidence": True})
    except Exception as exc:
        record("graph_scoring_failed")
        logger.warning("Optional graph prerequisite scoring unavailable (%s)", type(exc).__name__)
        return []
    return scored


# ---------------------------------------------------------------------------
# Questions about the prerequisite itself
#
# "What must I learn before normalization, and what does it say about the rows a
# table can reference?" asks about the *prerequisite* page. Every passage scores
# poorly against the whole question, so primary evidence is refused. The graph
# may propose the prerequisite, but it is admitted only when:
#
# * the question names an anchor concept and adds a clause about the prerequisite;
# * a retrieved passage states the prerequisite order in words (each edge of the
#   path, in the right direction), so the path is verified by the documents and
#   cited, not taken from the graph alone;
# * the prerequisite page passes the normal evidence checks for its concept name
#   and for the clause with the pronoun resolved to that concept.
# ---------------------------------------------------------------------------

_CLAUSE_SPLIT = re.compile(
    r",?\s+and\s+(?=(?:what|how|which|why|when|where|who|does|do|is|are|can)\b)", re.IGNORECASE)
_PRONOUN = re.compile(
    r"\b(?:it|(?:that|this|the)\s+(?:earlier\s+|foundational\s+)?(?:lesson|topic|concept))\b", re.IGNORECASE)


def split_prerequisite_question(question: str) -> tuple[str, str, int] | None:
    """Return (request, clause, hop) for "before X, and what does it say about Y?"."""
    if not wants_prerequisites(question):
        return None
    parts = _CLAUSE_SPLIT.split(question, maxsplit=1)
    if len(parts) != 2 or not parts[1].strip():
        return None
    request, clause = parts[0].strip(), parts[1].strip()
    return request, clause, 2 if requested_hop(request) == 2 else 1


def resolve_clause(clause: str, concept_name: str) -> str:
    resolved, count = _PRONOUN.subn(concept_name, clause, count=1)
    return resolved if count else f"{concept_name}: {clause}"


def states_order(text: str, first: str, second: str) -> str | None:
    """Find a quotable statement of the order in a declaration or course sequence."""
    earlier, later = (r"(?:the\s+)?\b" + re.escape(name) + r"s?\b" for name in (first, second))
    declaration = re.compile(
        rf"{earlier}\s+(?:is\s+a\s+prerequisite\s+for|comes\s+before)\s+{later}[.!]?",
        re.IGNORECASE,
    )
    sequence = re.compile(
        r"^(?:start with|begin with|(?:follow this sequence|work through this module in sequence):)\s+"
        r"(?P<steps>.+?)[.!]?$", re.IGNORECASE,
    )
    transition = r",\s+(?:and\s+)?(?:then\s+(?:study\s+)?|(?:continue|finish)\s+with\s+)"
    sentences = [sentence for sentence in re.split(r"(?<=[.!?])\s+", " ".join(text.split()))
                 if len(sentence) <= EVIDENCE_PASSAGE_LIMIT]
    reverse = re.compile(rf"{later}\s+requires\s+prior\s+knowledge\s+of\s+{earlier}[.!]?", re.I)
    direct = next((sentence for sentence in sentences
                   if declaration.fullmatch(re.sub(r"\s+in this course(?=[.!]?$)", "", sentence, flags=re.I))
                   or reverse.fullmatch(sentence)), None)
    if direct:
        return direct
    for sentence in sentences:
        step_list = sequence.fullmatch(sentence)
        if step_list:
            steps = re.split(transition, step_list["steps"], flags=re.IGNORECASE)
            if any(re.fullmatch(earlier, start, re.IGNORECASE) and re.fullmatch(later, end, re.IGNORECASE)
                   for start, end in zip(steps, steps[1:])):
                return sentence
    return None


def _verified_path(passages: list[dict[str, Any]], path: list[str]) -> list[tuple[dict[str, Any], str]] | None:
    """Each consecutive pair of ``path`` must be stated in order by some passage."""
    found: list[tuple[dict[str, Any], str]] = []
    for first, second in zip(path, path[1:]):
        for chunk in passages:
            sentence = states_order(str(chunk.get("text") or ""), first, second)
            if sentence:
                found.append((chunk, sentence))
                break
        else:
            return None
    return found


async def verified_prerequisite_evidence(
    reranker: Any,
    question: str,
    prerequisite_chunks: list[dict[str, Any]],
    graph_concepts: Iterable[dict[str, Any]],
    candidate_chunks: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], dict[str, Any]] | None:
    """Answer a question about a prerequisite once the documents confirm the path.

    Called only after primary evidence is refused. Returns None when any check
    fails; optional, so failures never raise.
    """
    from app.services.citation_service import assess_evidence, build_sources, prepare_evidence
    from app.services.quantity_support import clause_terms, uncovered_terms

    split = split_prerequisite_question(question)
    if split is None or not prerequisite_chunks:
        return None
    request, clause, hop = split
    try:
        for entry in graph_concepts:
            anchor = str((entry.get("concept") or {}).get("name") or "")
            if not anchor or not names_concept(request, anchor):
                continue
            one_hop = [str(node.get("name") or "") for node in entry.get("one_hop_prerequisites") or ()]
            targets = one_hop if hop == 1 else [str(node.get("name") or "") for node in entry.get("two_hop_prerequisites") or ()]
            for name in [value for value in targets if value]:
                chunks = [chunk for chunk in prerequisite_chunks
                          if (chunk.get("graph_prerequisite") or {}).get("name") == name
                          and chunk.get("supporting_evidence") is not True]
                if not chunks:
                    continue
                paths = [[name, anchor]] if hop == 1 else [[name, middle, anchor] for middle in one_hop if middle]
                pool = [*candidate_chunks, *prerequisite_chunks]
                statements = next((found for path in paths if (found := _verified_path(pool, path))), None)
                if statements is None:
                    continue
                # The page must teach the prerequisite concept ...
                by_name = await rerank_by_concept(reranker, name, chunks)
                accepted, _ = assess_evidence(by_name)
                if not accepted:
                    continue
                # ... and answer the clause about it, under the normal checks. A
                # clause with no terms of its own ("what does it cover?") asks for
                # the concept page itself, so it is checked against the name.
                sub_question = resolve_clause(clause, name)
                if clause_terms(clause):
                    relevant_ids = {chunk["id"] for chunk in accepted}
                    relevant_chunks = [chunk for chunk in chunks if chunk["id"] in relevant_ids]
                    content, confidence = prepare_evidence(
                        sub_question, await reranker.rerank(sub_question, relevant_chunks),
                    )
                else:
                    content, confidence = prepare_evidence(name, by_name)
                # A resolved sub-question names the concept, which the reranker
                # rewards on its own; require the clause's own terms literally.
                if not content or uncovered_terms(sub_question, [source["supporting_passage"] for source in content]):
                    continue
                order_sources = []
                for chunk, sentence in statements:
                    order_sources.extend(build_sources(
                        [{**chunk, "rerank_passage": sentence, "evidence_score": None}], limit=1,
                    ))
                sources, seen = [], set()
                for source in [*order_sources, *content]:
                    key = (source["document_id"], source["page_number"], source["supporting_passage"])
                    if key in seen:
                        continue
                    seen.add(key)
                    source["metadata"] = {**source["metadata"], "prerequisite_path_verified": True}
                    sources.append(source)
                sources = sources[:5]
                for index, source in enumerate(sources, 1):
                    source["source_id"] = f"source-{index}"
                return sources, {**confidence, "basis": "verified_prerequisite_path", "prerequisite": name, "hop": hop}
    except Exception as exc:
        record("graph_path_failed")
        logger.warning("Optional prerequisite path verification unavailable (%s)", type(exc).__name__)
    return None


def prerequisite_clause_refusal(question: str, sources: list[dict[str, Any]]) -> str | None:
    """Refuse "before X, and what <attribute> does it …?" when no cited passage names the attribute.

    Primary evidence for such questions is often the anchor or learning-path page,
    which passes the gate on the first half of the question alone.
    """
    from app.services.quantity_support import clause_terms, uncovered_terms

    split = split_prerequisite_question(question)
    if split is None or not sources or not clause_terms(split[1]):
        return None
    missing = uncovered_terms(split[1], [str(source.get("supporting_passage") or "") for source in sources])
    if not missing:
        return None
    return f"The cited passages don't mention “{' '.join(missing)}”, so that part of the question isn't supported."
