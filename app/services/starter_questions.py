"""Suggest questions a course can answer, from its own concept graph.

Generic prompts ("Summarize this course") never pass the evidence check: no
single passage answers them. These templates name a concept the documents
define, or a prerequisite they state. Acceptance per template is recorded in
evaluation/starter-questions-2026-12-26/README.md. Remeasure before adding one.
"""
from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass, field

from app.services.concept_matching import is_generic_name, section_title

LIMIT = 3


@dataclass(frozen=True)
class StarterConcept:
    name: str
    heading: str = ""
    links: int = 0
    prerequisites: tuple[str, ...] = field(default=())


def usable_name(name: str) -> bool:
    return (2 <= len(name) <= 60 and len(name.split()) <= 6 and re.search(r"[A-Za-z]", name) is not None
            and not re.search(r"[?\n\r]", name) and not is_generic_name(name))


def _plural(name: str) -> bool:
    last = name.split()[-1]
    return (last.endswith("s") and not last.isupper()
            and not last.casefold().endswith(("ss", "us", "is", "ics")))


def starter_questions(concepts: Iterable[StarterConcept], limit: int = LIMIT) -> list[str]:
    """Return up to ``limit`` questions: a definition, a prerequisite, then a relationship."""
    known: dict[str, StarterConcept] = {}
    for concept in concepts:
        key = concept.name.casefold()
        # The same name can occur in several documents; keep the best connected.
        if usable_name(concept.name) and (key not in known or concept.links > known[key].links):
            known[key] = concept

    # A concept that titles a section is one the document sets out to explain.
    ranked = sorted(known.values(), key=lambda item: (
        section_title(item.heading).casefold() != item.name.casefold(), -item.links, len(item.name), item.name.casefold()))
    pairs = []
    for concept in ranked:
        for before in concept.prerequisites:
            source = known.get(before.casefold())
            if source is None or source is concept:
                continue
            if concept.name.casefold() in {name.casefold() for name in source.prerequisites}:
                continue  # The graph contradicts itself about the order.
            pairs.append((source, concept))

    questions, asked = [], set()
    if pairs:
        dependent = pairs[0][1]
        questions.append(f"What should I learn before {dependent.name}?")
        asked.add(dependent.name)
        for source, target in pairs[1:]:
            if target.name not in asked and " and " not in f"{source.name} {target.name}".casefold():
                questions.append(f"How are {source.name} and {target.name} related?")
                asked.update((source.name, target.name))
                break
    definitions = [f"What {'are' if _plural(item.name) else 'is'} {item.name}?"
                   for item in ranked if item.name not in asked]
    room = max(1, limit - len(questions))
    return [*definitions[:room], *questions][:limit]
