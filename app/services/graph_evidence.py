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
  only after primary evidence has passed the normal gate. A graph link can add
  context to an answer but can never unlock a refusal.
"""

from __future__ import annotations

import logging
import re
from collections.abc import Iterable
from typing import Any

logger = logging.getLogger(__name__)

PREREQUISITE_INTENT = re.compile(
    r"\b(?:prerequisites?|before|beforehand|foundation(?:al|s)?|background|"
    r"earlier|ahead\s+of|need\s+to\s+(?:know|learn|understand|study)|depends?\s+on)\b",
    re.IGNORECASE,
)
MAX_PREREQUISITE_CONCEPTS = 4
MAX_PASSAGES_PER_CONCEPT = 3


def wants_prerequisites(question: str) -> bool:
    return bool(PREREQUISITE_INTENT.search(question))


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
    by_concept: dict[str, list[dict[str, Any]]] = {}
    for chunk in prerequisite_chunks:
        name = str((chunk.get("graph_prerequisite") or {}).get("name") or "")
        if name:
            by_concept.setdefault(name, []).append(chunk)
    scored: list[dict[str, Any]] = []
    try:
        for name, chunks in by_concept.items():
            ranked = await reranker.rerank(name, chunks)
            for chunk in ranked:
                # Hosted reranking may append its own supporting windows; keep
                # one score per passage, measured against the concept itself.
                if chunk.get("supporting_evidence") is True:
                    continue
                scored.append({**chunk, "supporting_evidence": True})
    except Exception as exc:
        logger.warning("Optional graph prerequisite scoring unavailable (%s)", type(exc).__name__)
        return []
    return scored
