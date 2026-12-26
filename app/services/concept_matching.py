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
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass

MAX_ANCHORS = 5
MAX_PARTIAL_ANCHORS = 2
_PROTOCOLS = frozenset({"http", "https", "dns", "tls", "ftp", "ftps"})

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


def stems(text: str, acronyms: frozenset[str] = frozenset()) -> list[str]:
    """Lower-case word stems; acronyms ("HTTPS", "TLS") are kept whole."""
    result = []
    for token in re.findall(r"[A-Za-z0-9]+", text):
        lower = token.casefold()
        if lower in _PROTOCOLS or lower in acronyms or (len(token) >= 2 and token.isupper()):
            result.append(lower)
        else:
            result.append(_stem(lower))
    return result


def section_title(heading: str) -> str:
    """A heading without its section number: "3.2.1 Routing" -> "Routing"."""
    return re.sub(r"^(?:chapter|section|lecture|unit|module)?\s*\d+(?:\.\d+)*[.:)]?\s+(?=\S)", "", " ".join(heading.split()), flags=re.I)


def is_generic_name(name: str) -> bool:
    """True for names such as "Learning Path" that describe a lesson, not a subject."""
    words = [word for word in re.findall(r"[a-z0-9]+", name.casefold()) if word not in _NAME_STOP]
    return all(word in _GENERIC for word in words)


@dataclass(frozen=True)
class Anchor:
    concept_id: str
    name: str
    score: float
    span: tuple[int, int] | None  # token span in the question for phrase matches


def select_anchors(question: str, concepts: Iterable[tuple[str, str]]) -> list[Anchor]:
    """Return the concepts the question is about, strongest first."""
    concepts = [(key, name) for key, name in concepts if key and name]
    # Preserve graph acronyms even when the reader types them in lowercase.
    # Otherwise the plural rule silently changes "https" to "http".
    acronyms = frozenset(token.casefold() for _, name in concepts
                         for token in re.findall(r"[A-Za-z0-9]+", name)
                         if len(token) >= 2 and token.isupper())
    question_stems = stems(question, acronyms)
    positions = defaultdict(list)
    for index, token in enumerate(question_stems):
        positions[token].append(index)
    phrases = {}
    longest_at = [0] * len(question_stems)
    present = set(question_stems)
    full: list[Anchor] = []
    partial: list[Anchor] = []
    for concept_id, name in concepts:
        words = stems(name, acronyms)
        name_stems = [token for token in words if token not in _NAME_STOP]
        if not name_stems:
            continue
        width = len(words)
        spans = [(i, i + width) for i in positions.get(words[0], ())
                 if question_stems[i:i + width] == words]
        if spans:
            phrases[concept_id, name] = spans
            for start, end in spans:
                longest_at[start] = max(longest_at[start], end)
        elif all(token in present for token in name_stems):
            full.append(Anchor(concept_id, name, 50 + len(name_stems), None))
        else:
            distinctive = [token for token in name_stems if token not in _GENERIC and len(token) >= 3]
            matched = present.intersection(distinctive)
            # A single shared word ("cell", "rate") is not enough to anchor.
            if len(matched) >= 2 and len(matched) / len(name_stems) >= 0.5:
                partial.append(Anchor(concept_id, name, 10 * len(matched) / len(name_stems), None))
    # Suppress a shorter name only when *all* its occurrences are contained
    # in longer matches. Equal spans in separate documents remain eligible.
    previous_end = 0
    visible = set()
    for start, end in enumerate(longest_at):
        if end > previous_end:
            visible.add((start, end))
            previous_end = end
    for (concept_id, name), spans in phrases.items():
        span = next((pair for pair in spans if pair in visible), None)
        if span is not None:
            full.append(Anchor(concept_id, name, 100 + span[1] - span[0], span))
    if full:
        full.sort(key=lambda anchor: (-anchor.score, anchor.name.casefold(), anchor.concept_id))
        return full[:MAX_ANCHORS]
    # Names that are generic on their own ("Learning Path") never anchor partially.
    partial.sort(key=lambda anchor: (-anchor.score, anchor.name.casefold(), anchor.concept_id))
    return partial[:MAX_PARTIAL_ANCHORS]
