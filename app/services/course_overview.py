"""Answer whole-course questions from the concept map, in the PDFs' own words.

"Summarize this course" has no single passage that answers it, so the normal
evidence check correctly refuses it. This builds the answer instead: the
course's main concepts, in prerequisite order, each with one literal sentence
from the page it cites. No model writes or ranks anything here. A concept
without a quotable sentence that names it is left out, never paraphrased.
"""
from __future__ import annotations

import re
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import Any, Literal

from app.services.concept_matching import section_title, stems
from app.services.starter_questions import usable_name

Intent = Literal["summary", "order"]
STARTER = "What are the main topics in this course?"
MAX_TOPICS = 8
MIN_TOPICS = 2
# Below this many introduced topics, sentences that only mention a concept also count.
FEW_TOPICS = 3
FAILED = "The overview couldn't be loaded just now. Try again in a minute, or ask about one topic."
UNAVAILABLE = ("An overview needs at least two mapped concepts with a sentence to quote, and this course doesn't have them yet. "
               "Ask about one topic instead.")
QUOTE_LENGTHS = (20, 280)

_POLITE = r"(?:(?:please|can you|could you|would you)\s+)*"
_KEY = r"(?:the\s+)?(?:(?:most\s+)?(?:main|key|important|core|central|major)\s+)"
_ITEMS = r"(?:topics?|concepts?|ideas?|points?|takeaways?|themes?|things)"


def overview_intent(question: str, course_name: str = "") -> Intent | None:
    """Recognise a question about the whole course, and nothing narrower.

    The whole question must match. "Summarize chapter 3", "What is the main
    idea of TLS?" and "What should I learn first before HTTPS?" are questions
    about one subject and stay with normal retrieval.
    """
    text = " ".join(question.casefold().replace("’", "'").split()).strip(" .?!")
    course = (r"(?:(?:this|the|my|our|these|all(?: of)?(?: the| my| these)?)\s+(?:whole\s+|entire\s+)?"
              r"(?:course|class|subject|material|documents?|pdfs?|files?|notes|lectures?|syllabus)")
    if course_name.strip():
        course += "|" + re.escape(" ".join(course_name.casefold().split()))
    course += ")"
    within = rf"(?:\s+(?:in|of|from|covered in|covered by)\s+{course})"
    summary = (
        rf"{_POLITE}(?:summari[sz]e|outline|recap)\s+(?:{_KEY}?{_ITEMS}{within}|{course})",
        rf"{_POLITE}summari[sz]e\s+(?:everything|it all)",
        rf"{_POLITE}(?:give|show|write|provide)(?:\s+me)?\s+(?:an?\s+)?(?:short\s+|brief\s+|quick\s+)?(?:summary|overview|outline)(?:\s+of\s+{course})?",
        rf"(?:(?:course|class)\s+)?(?:summary|overview|outline)(?:\s+of\s+{course})?",
        rf"what(?:'s|\s+is|\s+are)\s+{course}\s+(?:all\s+)?about",
        rf"what\s+(?:does|do)\s+{course}\s+(?:cover|teach|contain)",
        rf"(?:what|which)\s+{_KEY}?{_ITEMS}\s+(?:does|do)\s+{course}\s+(?:cover|teach|contain)",
        rf"what\s+are\s+{_KEY}{_ITEMS}{within}?",
        rf"what\s+are\s+(?:the\s+)?{_ITEMS}{within}",
        rf"(?:list|explain|tell me)\s+{_KEY}?{_ITEMS}{within}",
    )
    why = r"(?:,?\s+and\s+why)?"
    order = (
        rf"(?:what|which\s+{_ITEMS})\s+(?:should|do|must)\s+i\s+(?:learn|study|read|start with|begin with)\s+first(?:\s+in\s+{course})?{why}",
        rf"what\s+should\s+i\s+(?:start|begin)\s+with(?:\s+in\s+{course})?{why}",
        rf"where\s+(?:should|do)\s+i\s+(?:start|begin)(?:\s+(?:in|with)\s+{course})?{why}",
        rf"(?:in\s+)?(?:what|which)\s+order\s+should\s+i\s+(?:learn|study|read)\s+(?:{course}|(?:these|the|its)\s+{_ITEMS}(?:{within})?|this|it)(?:\s+in)?{why}",
        rf"how\s+should\s+i\s+(?:study|learn|approach)\s+{course}",
        rf"{_POLITE}(?:(?:give|show|suggest)(?:\s+me)?\s+)?(?:an?\s+)?(?:learning|study)\s+(?:path|order|plan)(?:\s+(?:for|through)\s+{course})?",
    )
    if any(re.fullmatch(pattern, text) for pattern in summary):
        return "summary"
    if any(re.fullmatch(pattern, text) for pattern in order):
        return "order"
    return None


@dataclass(frozen=True)
class Topic:
    id: str
    name: str
    upload_id: str
    page: int
    heading: str = ""
    links: int = 0
    prerequisites: tuple[str, ...] = field(default=())  # concept ids
    chunk_ids: tuple[str, ...] = field(default=())


def rank_topics(topics: Iterable[Topic], document_ids: list[str], limit: int) -> list[Topic]:
    """Best topics first, taking documents in turn so that one PDF cannot crowd out the rest."""
    best: dict[str, Topic] = {}
    for topic in topics:
        key = topic.name.casefold()
        if usable_name(topic.name) and topic.chunk_ids and (key not in best or topic.links > best[key].links):
            best[key] = topic
    # Concepts that take part in the learning order carry the course's structure.
    ordered_ids = {key for topic in best.values() if topic.prerequisites for key in (topic.id, *topic.prerequisites)}
    by_document: dict[str, list[Topic]] = defaultdict(list)
    for topic in sorted(best.values(), key=lambda item: (
            section_title(item.heading).casefold() != item.name.casefold(), item.id not in ordered_ids, -item.links, item.page, item.name.casefold())):
        by_document[topic.upload_id].append(topic)
    queues = [by_document[document] for document in document_ids if by_document.get(document)]
    ranked = []
    while queues and len(ranked) < limit:
        for queue in list(queues):
            # Finish a chain before starting another subject, so the order survives the limit.
            chosen = {topic.id for topic in ranked}
            needed = {key for topic in ranked for key in topic.prerequisites}
            linked = next((topic for topic in queue if topic.id in needed or chosen & set(topic.prerequisites)), queue[0])
            queue.remove(linked)
            ranked.append(linked)
            if not queue:
                queues.remove(queue)
    return ranked[:limit]


def learning_order(topics: list[Topic], document_ids: list[str]) -> list[Topic]:
    """Prerequisites first; otherwise the order in which the PDFs present them."""
    position = {document: index for index, document in enumerate(document_ids)}
    waiting = sorted(topics, key=lambda item: (position.get(item.upload_id, len(position)), item.page, item.name.casefold()))
    ordered: list[Topic] = []
    while waiting:
        names = {topic.id for topic in waiting}
        ready = next((topic for topic in waiting if not (set(topic.prerequisites) - {topic.id}) & names), None)
        ordered.append(ready or waiting[0])  # A cycle has no first concept; keep page order.
        waiting.remove(ordered[-1])
    return ordered


_ORDER_NOTE = re.compile(r"\b(?:prerequisite|comes? (?:before|after)|start with|begin with|this (?:lesson|chapter|section|page|module))\b", re.I)


_BROKEN = re.compile(r"[a-z]- [a-z]|[A-Za-z]{26,}")  # A word split across lines, or words run together.
_NEGATION = re.compile(r"\b(?:not|cannot|never|no longer|isn't|doesn't|can't)\b", re.I)
_DEFINES = ("is", "are", "means", "mean", "refers", "refer", "describes", "describe", "defines", "define")


def _starts_with(sentence: str, name: str) -> tuple[bool, str]:
    """Whether the concept is the sentence's subject, and the word that follows it."""
    words = re.findall(r"[A-Za-z0-9]+", sentence)
    if words and words[0].casefold() in {"a", "an", "the"}:
        words = words[1:]
    width = len(re.findall(r"[A-Za-z0-9]+", name))
    matches = 0 < width < len(words) and stems(" ".join(words[:width])) == stems(name)
    return matches, words[width].casefold() if matches else ""


def quotes_for(name: str, chunk: dict[str, Any], *, mentions: bool = False) -> list[str]:
    """Sentences in this passage that introduce the concept, unchanged, best first.

    The concept must be the sentence's subject, or the sentence must open the
    section the concept names. A passing mention can misdescribe a topic, so
    ``mentions`` accepts one only for documents too short to introduce anything.
    """
    text = " ".join(str(chunk.get("text") or "").split())
    heading = " ".join(str((chunk.get("metadata") or {}).get("section_heading") or "").split())
    # A repeated title is followed by a new sentence; "HTTP defines ..." is not one.
    if heading and re.match(re.escape(heading) + r"[\s:.-]+[A-Z]", text):
        text = text[len(heading):].lstrip(" :.-")
    found = []
    phrase = f" {' '.join(stems(name))} "
    for index, match in enumerate(re.finditer(r"\S.*?[.!?](?=\s|$)", text)):
        sentence = match.group()
        if (not QUOTE_LENGTHS[0] <= len(sentence) <= QUOTE_LENGTHS[1] or not sentence[0].isalnum()
                or sentence[0].islower() or _ORDER_NOTE.search(sentence)):
            continue
        subject, verb = _starts_with(sentence, name)
        opens = index == 0 and bool(stems(name)) and stems(section_title(heading)) == stems(name)
        if not subject and not opens and not (mentions and phrase.strip() and phrase in f" {' '.join(stems(sentence))} "):
            continue
        score = (2 * (verb in _DEFINES) + 2 * subject + opens - 3 * bool(_NEGATION.search(sentence)) - 3 * bool(_BROKEN.search(sentence)), -index)
        found.append((score, sentence))
    return [sentence for _, sentence in sorted(found, key=lambda item: item[0], reverse=True)]


def _literal(text: str) -> str:
    """Show source text as text, never as Markdown or citation labels."""
    text = re.sub(r"([\\`*_\[\]<>~&])", r"\\\1", text)
    return text.replace("【", "&#12304;").replace("】", "&#12305;")


def compose_overview(intent: Intent, ranked: list[Topic], chunks: list[dict[str, Any]], document_ids: list[str],
                     *, document_count: int, concept_count: int, partial: bool = False) -> tuple[str, list[dict[str, Any]]] | None:
    """Return the answer and its sources, or None when too little can be quoted."""
    by_id = {str(chunk["metadata"].get("chunk_id", "")): chunk for chunk in chunks}
    quoted: dict[str, tuple[dict[str, Any], str]] = {}
    used: set[str] = set()

    def collect(mentions: bool) -> None:
        for topic in ranked:
            if len(quoted) == MAX_TOPICS:
                return
            passages = [by_id[key] for key in topic.chunk_ids if key in by_id
                        and str(by_id[key]["metadata"].get("upload_id")) in document_ids]
            choice = next(((chunk, quote) for chunk in passages for quote in quotes_for(topic.name, chunk, mentions=mentions)
                           if quote not in used), None)
            if topic.id not in quoted and choice:
                quoted[topic.id] = choice
                used.add(choice[1])

    collect(mentions=False)
    if len(quoted) < FEW_TOPICS:
        collect(mentions=True)
    topics = learning_order([topic for topic in ranked if topic.id in quoted], document_ids)
    if len(topics) < MIN_TOPICS:
        return None

    sources, lines = [], []
    names = {topic.id: topic.name for topic in topics}
    seen: set[str] = set()
    has_order = False
    for index, topic in enumerate(topics, 1):
        chunk, quote = quoted[topic.id]
        metadata = chunk["metadata"]
        page = metadata.get("page_number") if type(metadata.get("page_number")) is int else None
        document_id = str(metadata.get("upload_id") or "")
        sources.append({
            "source_id": f"source-{index}", "document_id": document_id,
            "document_name": str(metadata.get("document_name") or "Course PDF"), "page_number": page,
            "section_heading": str(metadata.get("section_heading") or "") or None,
            "supporting_passage": quote, "source_type": "pdf",
            "preview_url": f"/ingest/uploads/{document_id}/preview" + (f"#page={page}" if page else ""),
            "metadata": {"upload_id": document_id, "page_number": page, "concept": topic.name},
        })
        before = [names[key] for key in dict.fromkeys(topic.prerequisites) if key in seen]
        has_order = has_order or bool(before)
        after = f" *After {_literal(' and '.join(before[:2]))}.*" if before else ""
        lines.append(f"{index}. **{_literal(topic.name)}**: {_literal(quote)} [Source {index}{f', p. {page}' if page else ''}]{after}")
        seen.add(topic.id)

    pdfs = "Your PDF covers" if document_count == 1 else f"Your {document_count} PDFs cover"
    listed = "in the order to learn them" if has_order else "in the order your PDFs present them"
    if partial:
        # Say so: two topics from one mapped corner are not what the course is about.
        missing = "Only part of your PDF is mapped so far" if document_count == 1 else "Only part of your PDFs is mapped so far"
        missing += ", so other topics are missing. Use Continue graph in the library to map more.\n\n"
    else:
        missing = ""
    if intent == "order":
        first = _literal(topics[0].name)
        later = [topic.name for topic in topics[1:] if topics[0].id in topic.prerequisites]
        reason = (f" Your concept map lists it as a prerequisite for {_literal(' and '.join(later[:2]))}." if later
                  else "" if has_order else " Your concept map links no prerequisites between these topics, so they follow the order of your PDFs.")
        opening = f"Start with **{first}** [Source 1].{reason} Here are the main topics, {listed}:"
    else:
        opening = f"{pdfs} {concept_count} mapped concepts. These are {len(topics)} main topics, {listed}:"
    return missing + opening + "\n\n" + "\n".join(lines), sources
