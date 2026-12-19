"""Choose which graph concepts a question is about ("anchors").

Graph expansion starts from these concepts, so a wrong anchor adds unrelated
prerequisites to the search and unrelated concepts to the graph context. The
previous Cypher matcher scored every word of the question against concept
names *and descriptions*, so most questions matched five concepts, usually
including several unrelated ones ("rate" matched both Reaction Rate and
Interest Rates; a word in a description was enough).

Rules here, on concept names only:

* a name that appears as a phrase in the question is a strong match;
* a name whose words all appear, in any order, is a good match;
* a longer matched name absorbs a shorter one inside it ("HTTP Caching" over "HTTP");
* only when nothing matches fully, at most two names that share at least two
  distinctive words (and half their words) with the question are used;
* otherwise there is no anchor, and retrieval runs without graph expansion.
"""
from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass

MAX_ANCHORS = 5
MAX_PARTIAL_ANCHORS = 2

_NAME_STOP = frozenset({"a", "an", "and", "of", "the", "in", "for", "to", "on", "with", "vs", "or"})
# Words that name a kind of lesson rather than its subject; they never anchor alone.
_GENERIC = frozenset({
    "lesson", "lessons", "topic", "topics", "learn", "learning", "path", "course", "chapter", "section",
    "part", "unit", "module", "introduction", "intro", "overview", "summary", "basic", "basics", "concept",
    "concepts", "type", "types", "example", "examples", "use", "using", "work", "data",
})


def _stem(token: str) -> str:
    """Light, symmetric stemming: plurals first, then one common suffix."""
    if len(token) > 4 and token.endswith("ies"):
        token = token[:-3] + "y"
    elif len(token) > 4 and token.endswith(("sses", "xes", "zes", "ches", "shes")):
        token = token[:-2]
    elif len(token) > 3 and token.endswith("s") and not token.endswith(("ss", "us", "is")):
        token = token[:-1]
    for suffix in ("ing", "ed", "er"):
        if len(token) > len(suffix) + 3 and token.endswith(suffix):
            token = token[: -len(suffix)]
            break
    if len(token) > 4 and token.endswith("e"):
        token = token[:-1]
    return token


def stems(text: str) -> list[str]:
    """Lower-case word stems; acronyms ("HTTPS", "TLS") are kept whole."""
    return [token.casefold() if len(token) >= 2 and token.isupper() else _stem(token.casefold())
            for token in re.findall(r"[A-Za-z0-9]+", text)]


@dataclass(frozen=True)
class Anchor:
    concept_id: str
    name: str
    score: float
    span: tuple[int, int] | None  # token span in the question for phrase matches


def _phrase_span(question: list[str], name: list[str]) -> tuple[int, int] | None:
    width = len(name)
    for start in range(len(question) - width + 1):
        if question[start:start + width] == name:
            return start, start + width
    return None


def select_anchors(question: str, concepts: Iterable[tuple[str, str]]) -> list[Anchor]:
    """Return the concepts the question is about, strongest first."""
    question_stems = stems(question)
    present = set(question_stems)
    full: list[Anchor] = []
    partial: list[Anchor] = []
    for concept_id, name in concepts:
        if not concept_id or not name:
            continue
        name_stems = [token for token in stems(name) if token not in _NAME_STOP]
        if not name_stems:
            continue
        span = _phrase_span(question_stems, name_stems)
        if span is not None:
            full.append(Anchor(concept_id, name, 100 + len(name_stems), span))
        elif all(token in present for token in name_stems):
            full.append(Anchor(concept_id, name, 50 + len(name_stems), None))
        else:
            distinctive = [token for token in name_stems if token not in _GENERIC and len(token) >= 3]
            matched = [token for token in distinctive if token in present]
            # A single shared word ("cell", "rate") is not enough to anchor.
            if len(matched) >= 2 and len(matched) / len(name_stems) >= 0.5:
                partial.append(Anchor(concept_id, name, 10 * len(matched) / len(name_stems), None))
    if full:
        # Drop a phrase match lying inside a longer phrase match ("HTTP" in "HTTP Caching").
        spans = [anchor.span for anchor in full if anchor.span is not None]
        kept = [anchor for anchor in full if anchor.span is None or not any(
            other != anchor.span and other[0] <= anchor.span[0] and anchor.span[1] <= other[1] for other in spans)]
        kept.sort(key=lambda anchor: (-anchor.score, anchor.name.casefold(), anchor.concept_id))
        return kept[:MAX_ANCHORS]
    # Names that are generic on their own ("Learning Path") never anchor partially.
    partial.sort(key=lambda anchor: (-anchor.score, anchor.name.casefold(), anchor.concept_id))
    return partial[:MAX_PARTIAL_ANCHORS]
