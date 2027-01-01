"""Find which concept has to come first, from sentences that say so.

Section extraction rarely returns prerequisite links, because course text
seldom writes "A is a prerequisite of B". It does explain new ideas with
earlier ones: "Q-learning is a value-based method that uses TD learning".

The application collects sentences that name two extracted concepts. A model
only judges which of those sentences make one concept necessary for the other.
A link therefore always has a literal sentence naming both of its ends, and a
model cannot add a concept, a sentence or a pair of its own.
"""
from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, replace
from statistics import median
from typing import Any

from app.core.exceptions import GraphFailureReason, GraphStructureError
from app.schemas.extraction import ConceptNode, ConceptRelationship, concept_merge_key
from app.services.concept_matching import is_generic_name, stems

MAX_SENTENCES = 36
MAX_CHARACTERS = 5_500
MAX_LINKS = 40
# More than this before one concept stops being an order and becomes a list.
MAX_BEFORE = 3
SENTENCE_LENGTHS = (25, 320)
OUTPUT_TOKENS = 2_500

# Wording that often carries a dependency. It only decides which sentences are read first.
_CUES = re.compile(
    r"\b(?:prerequisites?|before|first|requires?|needs?|needed|depends?|relies|rely|based on|builds? on|built on|uses?|using|"
    r"with the help of|in terms of|derived|combin\w+|extends?|recall|remember|now that|in order to|to understand|once (?:we|you)|"
    r"assum\w+|defin\w+|comput\w+|calculat\w+|consists? of|made of|thanks to|by means of|is an?|are)\b", re.I)
_STRONG = re.compile(r"\b(?:prerequisites?|requires?|depends? on|relies on|based on|builds? on|built on|to understand|now that|recall)\b", re.I)

_STATED = re.compile(r"\b(?:prerequisites?|to understand|before (?:learning|studying|reading)|first|then)\b", re.I)
# Comparisons show no order, and pointers to other material teach nothing.
_ASIDE = re.compile(r"\b(?:unlike|similar to|different from|in contrast|compared (?:to|with)|check out|click|notebook|guide to learn|try it out|next (?:section|unit|chapter))\b|https?:", re.I)

# The model is asked what a sentence explains and with what. Asked for an order
# directly, models read "A uses B" as "A comes first" about one time in four.
PROMPT = (
    "Each numbered sentence is quoted from a course. The concepts it names follow in brackets. "
    "For each sentence, decide whether it explains one of those concepts by relying on another: it defines the concept as a "
    "kind of the other, builds or computes it from the other, says it uses, trains, improves or solves the other, or states that the other "
    "is a prerequisite or comes earlier. Then report `explained` (the concept the sentence teaches) and `relies_on` (the concept the "
    "reader must already know to follow it). Copy both names exactly from the brackets.\n"
    "Examples:\n"
    "\"Merge sort is a sorting algorithm that uses recursion.\" explained: Merge sort, relies_on: Recursion.\n"
    "\"An index is a structure that speeds up queries.\" explained: Index, relies_on: Query.\n"
    "\"Gradient is a prerequisite for Divergence.\" explained: Divergence, relies_on: Gradient.\n"
    "\"Bread and cake are both baked.\" nothing: they are only listed together.\n"
    "\"Osmosis differs from active transport.\" nothing: a comparison.\n"
    "\"Ovens can be used for bread, for example.\" nothing: an application or example.\n"
    "Judge only what the sentence says. Skip sentences that list, compare, give an example or an application, or point to other "
    "material. A sentence can give more than one pair. Return only the JSON object."
)
SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {"pairs": {"type": "array", "items": {
        "type": "object",
        "properties": {"sentence": {"type": "integer"}, "explained": {"type": "string"}, "relies_on": {"type": "string"}},
        "required": ["sentence", "explained", "relies_on"], "additionalProperties": False,
    }}},
    "required": ["pairs"], "additionalProperties": False,
}


@dataclass(frozen=True, slots=True)
class Evidence:
    text: str
    concepts: tuple[int, ...]  # Positions in the node list, in the order the sentence names them.
    common: tuple[int, ...] = ()  # In how many of the document's sentences each of them appears.
    place: tuple[float, ...] = ()  # Where in the document each of them is mostly discussed.


def _sentences(text: str) -> list[str]:
    # A paragraph break or heading ends a sentence even without a full stop.
    joined = re.sub(r"(?<![.!?:])\n(?=[a-z(])", " ", text)
    return [" ".join(part.split()) for line in re.split(r"\n\s*\n", joined)
            for part in re.split(r"(?<=[.!?])\s+(?=[\"'“(]?[A-Z0-9])", " ".join(line.split()))]


def _mentions(words: Sequence[str], names: dict[str, list[tuple[tuple[str, ...], int]]]) -> tuple[int, ...]:
    """Concepts named in a sentence. A longer name hides a shorter one inside it."""
    found, at = [], 0
    while at < len(words):
        match = next(((phrase, index) for phrase, index in names.get(words[at], ())
                      if tuple(words[at:at + len(phrase)]) == phrase), None)
        if match:
            if match[1] not in found:
                found.append(match[1])
            at += len(match[0])
        else:
            at += 1
    return tuple(found)


def collect_evidence(texts: Iterable[str], nodes: Sequence[ConceptNode]) -> list[Evidence]:
    """The sentences most likely to show an order, in reading order."""
    acronyms = frozenset(token.casefold() for node in nodes for token in re.findall(r"[A-Za-z0-9]+", node.name)
                         if len(token) >= 2 and token.isupper())
    names: dict[str, list[tuple[tuple[str, ...], int]]] = defaultdict(list)
    for index, node in enumerate(nodes):
        phrase = tuple(stems(node.name, acronyms))
        if phrase and not is_generic_name(node.name) and any(len(word) > 2 or word in acronyms for word in phrase):
            names[phrase[0]].append((phrase, index))
    for options in names.values():
        options.sort(key=lambda option: -len(option[0]))

    seen: set[str] = set()
    places: dict[int, list[int]] = defaultdict(list)
    read = 0
    found: list[tuple[int, Evidence]] = []
    for text in texts:
        for sentence in _sentences(text):
            concepts = _mentions(stems(sentence, acronyms), names)
            read += 1
            for index in concepts:
                places[index].append(read)
            if not SENTENCE_LENGTHS[0] <= len(sentence) <= SENTENCE_LENGTHS[1] or sentence.endswith(("?", ":")) or _ASIDE.search(sentence) or sentence.casefold() in seen:
                continue
            # A sentence naming many concepts is usually a list or a table row.
            if 2 <= len(concepts) <= 5:
                seen.add(sentence.casefold())
                found.append((len(found), Evidence(sentence, concepts)))

    common = Counter(index for _, item in found for index in item.concepts)

    def strength(item: Evidence) -> float:
        # Basics such as "agent" appear everywhere; prefer sentences about something rarer.
        rarity = 1 / min(common[index] for index in item.concepts)
        opening = tuple(word for word in stems(item.text, acronyms)[:12] if word not in {"the", "a", "an", "our"})
        introduces = any(opening[:len(phrase)] == phrase for phrase, _ in names.get(opening[0], ()))
        return (2 * bool(_STRONG.search(item.text)) + bool(_CUES.search(item.text)) + introduces + rarity
                - 0.3 * (len(item.concepts) - 2) - len(item.text) / 1000)

    # Strong sentences first, but a pair that has been covered twice makes room for another.
    chosen: list[tuple[int, Evidence]] = []
    covered: Counter[frozenset[int]] = Counter()
    characters = 0
    for wanted in (2, 4):
        for position, item in sorted(found, key=lambda entry: (-strength(entry[1]), entry[0])):
            pairs = [frozenset(pair) for pair in zip(item.concepts, item.concepts[1:])]
            if (len(chosen) >= MAX_SENTENCES or characters + len(item.text) > MAX_CHARACTERS
                    or (position, item) in chosen or all(covered[pair] >= wanted for pair in pairs)):
                continue
            chosen.append((position, item))
            characters += len(item.text)
            covered.update(pairs)
    return [replace(item, common=tuple(common[index] for index in item.concepts), place=tuple(median(places[index]) for index in item.concepts))
            for _, item in sorted(chosen, key=lambda entry: entry[0])]


def _same_thing(text: str, one: str, other: str) -> bool:
    """Whether the sentence gives two names to one concept: "adenosine triphosphate (ATP)"."""
    pair = rf"(?:{re.escape(one)}\W*\(\s*{re.escape(other)}|{re.escape(other)}\W*\(\s*{re.escape(one)})\s*\)"
    also = rf"(?:{re.escape(one)}, (?:or|also called|also known as) {re.escape(other)}|{re.escape(other)}, (?:or|also called|also known as) {re.escape(one)})\b"
    return bool(re.search(f"{pair}|{also}", text, re.I))


def request_text(evidence: Sequence[Evidence], nodes: Sequence[ConceptNode]) -> str:
    return "\n".join(
        f"{number}. {item.text} [{'; '.join(nodes[index].name for index in item.concepts)}]"
        for number, item in enumerate(evidence, 1))


def read_links(content: str, evidence: Sequence[Evidence], nodes: Sequence[ConceptNode],
               existing: Sequence[ConceptRelationship]) -> list[ConceptRelationship]:
    """Turn a model's judgements into links, dropping any the sentences cannot carry."""
    try:
        pairs = json.loads(content)["pairs"]
        votes: Counter[tuple[int, int]] = Counter()
        stated: set[tuple[int, int]] = set()
        for number, explained, relies_on in {(pair["sentence"], pair["explained"], pair["relies_on"]) for pair in pairs}:
            if type(number) is int and 1 <= number <= len(evidence):
                # Only names this very sentence contains.
                named = {concept_merge_key(nodes[index].name): index for index in evidence[number - 1].concepts}
                before, after = named.get(concept_merge_key(relies_on)), named.get(concept_merge_key(explained))
                if before is not None and after is not None and before != after and not _same_thing(
                        evidence[number - 1].text, nodes[before].name, nodes[after].name):
                    votes[before, after] += 1
                    if _STATED.search(evidence[number - 1].text):
                        stated.add((before, after))
    except (ValueError, KeyError, TypeError, AttributeError) as exc:
        raise GraphStructureError("The prerequisite answer is not valid.", reason=GraphFailureReason.MALFORMED_JSON) from exc

    position = {node.id: index for index, node in enumerate(nodes)}
    after_of: dict[int, set[int]] = defaultdict(set)
    before_count: Counter[int] = Counter()
    for link in existing:
        if link.relation_type == "PREREQUISITE_OF":
            after_of[position[link.source_node_id]].add(position[link.target_node_id])
            before_count[position[link.target_node_id]] += 1

    def leads_to(start: int, goal: int) -> bool:
        waiting, visited = [start], set()
        while waiting:
            here = waiting.pop()
            if here == goal:
                return True
            if here not in visited:
                visited.add(here)
                waiting.extend(after_of[here])
        return False

    common = {index: count for item in evidence for index, count in zip(item.concepts, item.common)}
    place = {index: where for item in evidence for index, where in zip(item.concepts, item.place)}
    links = []
    # Each concept has room for few links, so specific ones go before "agent" or "data".
    for (before, after), count in sorted(votes.items(), key=lambda entry: (-entry[1], common.get(entry[0][0], 0), entry[0])):
        # A course teaches what comes first before it builds on it. Only a sentence that
        # states the order outright may contradict the order of the document.
        if (before, after) not in stated and place.get(before, 0) > place.get(after, 0):
            continue
        # A word the whole course uses is not built on one it seldom mentions.
        if count < 2 and common.get(after, 0) > 2 * common.get(before, 0) > 0:
            continue
        # Sentences that disagree about the direction settle nothing.
        if (votes[after, before] >= count or after in after_of[before] or before_count[after] >= MAX_BEFORE
                or len(links) >= MAX_LINKS or leads_to(after, before)):
            continue
        after_of[before].add(after)
        before_count[after] += 1
        links.append(ConceptRelationship(source_node_id=nodes[before].id, target_node_id=nodes[after].id, relation_type="PREREQUISITE_OF"))
    return links
