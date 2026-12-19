"""Mechanical answer/reference checks, not claim support or semantic accuracy."""
import re
from typing import Any

from app.services.claim_polarity import contradicts_citations
from app.services.retrieval_candidates import DASHES


REFUSAL_TEXT = "I could not find enough reliable course content to answer this confidently."
_REFERENCE = re.compile(r"\[\s*Source\b[^\]\n]*(?:\]|(?=\n|$))|【\s*Source\b[^】\n]*(?:】|(?=\n|$))", re.I)
_LABEL = re.compile(r"\[Source\s+([0-9]{1,9})(?:,\s*p\.\s*([0-9]{1,9}))?\]", re.I)

_TYPOGRAPHIC_LABEL = re.compile(r"【Source[^】\n]*】", re.I)


def normalize_citation_labels(answer: str) -> str:
    """Canonicalize complete typographic labels, preserving prose and escapes."""
    def replace(token):
        prefix = answer[:token.start()]
        if (len(prefix) - len(prefix.rstrip('\\'))) % 2:
            return token.group()
        label = '[' + token.group()[1:-1] + ']'
        match = _LABEL.fullmatch(label)
        if match is None:
            return token.group()
        page = f", p. {match[2]}" if match[2] else ""
        return f"[Source {match[1]}{page}]"
    return _TYPOGRAPHIC_LABEL.sub(replace, answer)


def citation_references(answer: str, sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    answer = normalize_citation_labels(answer)
    refs = []
    for token in _REFERENCE.finditer(answer):
        # Escaped labels in quoted evidence are literal source text. An even
        # number of backslashes still leaves an active Markdown label.
        prefix = answer[:token.start()]
        if (len(prefix) - len(prefix.rstrip('\\'))) % 2:
            continue
        tag = token.group()
        line_start = answer.rfind("\n", 0, token.start()) + 1
        line_prefix = answer[line_start:token.start()]
        # A Markdown definition has no visible label/body; it can also turn
        # matching labels elsewhere into links to an unverified destination.
        definition = (re.fullmatch(r"[\t >*+\-0-9.)]*", line_prefix) is not None
                      and re.match(r"[ \t]*:", answer[token.end():]) is not None)
        match = None if definition else _LABEL.fullmatch(tag)
        index, page = (int(match[1]), int(match[2]) if match[2] else None) if match else (None, None)
        in_range = index is not None and 1 <= index <= len(sources)
        actual_page = sources[index - 1].get("page_number") if in_range else None
        page_ok = in_range and (page is None or (type(actual_page) is int and actual_page > 0 and page == actual_page))
        refs.append({"label": tag, "index": index, "index_valid": in_range, "page_valid": page_ok})
    return refs


def answer_contract_error(answer: str, question: str, sources: list[dict[str, Any]] | None = None) -> str | None:
    if not isinstance(answer, str) or not answer.strip():
        return "The provider returned an empty answer."
    normalize = lambda value: re.sub(r"\W+", "", value.casefold())
    if normalize(answer) == normalize(question):
        return "The provider returned only the question."
    # Preserve private two-argument callers. All provider routes supply sources.
    if sources is None:
        return None
    if " ".join(answer.split()).casefold() == REFUSAL_TEXT.casefold():
        return None
    answer = normalize_citation_labels(answer)
    refs = citation_references(answer, sources)
    if not refs:
        return "The provider returned an answer without source citations."
    if any(not ref["index_valid"] or not ref["page_valid"] for ref in refs):
        return "The provider returned an invalid source or page citation."
    if any(not str(sources[ref["index"] - 1].get("supporting_passage") or "").strip() for ref in refs):
        return "The provider cited a source without a supporting passage."
    body = normalize(_REFERENCE.sub("", answer))
    if not body:
        return "The provider returned only citations."
    if body == normalize(question):
        return "The provider returned only the question with citations."
    return None


# Constrain literal interface/transport identifiers in prose. Matching the
# reference label alone cannot establish that a named detail occurs on the page.
_PROTOCOL_DETAIL = re.compile(r"\b([A-Z][A-Z0-9]{1,7}) (?:connections?|protocols?)\b")
_EVIDENCE_ASSURANCE = re.compile(
    r"\b(?:evidence |similarity )?(?:threshold|score)\b[^.!?;]*,\s*"
    r"ensuring (?:that )?only passages that (?:actually )?support the answer are returned\b",
    re.IGNORECASE,
)


# Figures in an answer must come from the cited passages or the question. List
# enumerators ("1.", "(2)", "**(1)**") are formatting, not figures.
_FIGURE = re.compile(r"(?<![\w.])[+\-−]?(?:\d+(?:[.,]\d+)*|\.\d+)")
_LINE_ENUMERATOR = re.compile(
    r"(?m)^[ \t>]*(?:[-*+][ \t]+)?(?:\*\*)?(?:\(\d{1,2}\)|\d{1,2}[.)])(?:\*\*)?(?=[ \t])"
)
_INLINE_ENUMERATOR = re.compile(r"(?:\*\*)?\(([1-9]\d?)\)(?:\*\*)?(?=[ \t]+[A-Za-z])")


def _canonical_figure(value: str) -> str:
    value = value.lstrip("+").replace("−", "-")
    sign = "-" if value.startswith("-") else ""
    value = value.removeprefix("-")
    if value.startswith("."):
        value = "0" + value
    value = value.replace(",", "") if re.fullmatch(r"\d{1,3}(?:,\d{3})+", value) else value
    return sign + (value.rstrip("0").rstrip(".") if "." in value else value)


def _figures(text: str) -> set[str]:
    return {_canonical_figure(value) for value in _FIGURE.findall(text)}


def unverified_figures(answer: str, question: str, passages: list[str]) -> set[str]:
    body = _LINE_ENUMERATOR.sub(" ", _REFERENCE.sub("", answer))
    paragraphs = []
    for paragraph in body.split("\n"):
        markers = [int(match[1]) for match in _INLINE_ENUMERATOR.finditer(paragraph)]
        if len(markers) >= 2 and markers == list(range(1, len(markers) + 1)):
            paragraph = _INLINE_ENUMERATOR.sub(" ", paragraph)
        paragraphs.append(paragraph)
    body = "\n".join(paragraphs)
    return _figures(body) - _figures(question) - _figures(" ".join(passages))


_UNIT_NAMES = r"milliseconds?|seconds?|minutes?|hours?|days?|weeks?|months?|years?|kPa|MPa|Pa|psi|bar|L/min|m3/h|kg|km|mg|mL|°C|%"
_UNIT = re.compile(rf"(?P<amount>{_FIGURE.pattern})\s*(?P<unit>{_UNIT_NAMES})(?!\w)", re.I)


def _measurements(text: str) -> set[tuple[str, str]]:
    return {(_canonical_figure(match["amount"]),
             match["unit"].casefold().removesuffix("s"))
            for match in _UNIT.finditer(text)}


# Limit comparison checks to explicit equipment labels or part numbers and one
# requested measurement type. Free-form explanations keep the existing policy.
_EQUIPMENT = re.compile(
    r"\b(?:pump|tank|valve|motor|sensor|unit|device|model|compressor|filter)\s+(?:[a-z]|\d+)\b"
    r"|\b[a-z]{2,10}-\d+[a-z]?\b", re.I,
)
_DIMENSIONS = (
    (r"\bpressure\b", {"kpa", "mpa", "pa", "psi", "bar"}),
    (r"\bflow\b", {"l/min", "m3/h"}),
    (r"\b(?:intervals?|frequency|how often)\b", {"millisecond", "second", "minute", "hour", "day", "week", "month", "year"}),
    (r"\btemperatures?\b", {"°c"}),
)


def _comparison_request(question: str) -> tuple[set[str], set[str]]:
    text = question.translate(DASHES).casefold()
    if not re.search(r"\b(?:what|which|list|state|give|compare|contrast|how often|show)\b", text):
        return set(), set()
    subjects = set(_EQUIPMENT.findall(text))
    dimensions = [units for pattern, units in _DIMENSIONS if re.search(pattern, text)]
    if len(subjects) != 2 or len(dimensions) != 1 or not re.search(r"\b(and|with|versus|vs)\b", text):
        return set(), set()
    return subjects, dimensions[0]


_ORDERED_PAIR = re.compile(
    rf"(?P<first>{_FIGURE.pattern})\s*(?P<first_unit>{_UNIT_NAMES})?"
    rf"\s*(?:and|,)\s*(?P<second>{_FIGURE.pattern})\s*(?P<second_unit>{_UNIT_NAMES})(?!\w)",
    re.I,
)


def _assigned_values(text: str, units: set[str]) -> set[tuple[str, str, str]]:
    """Associate a measurement with its explicit subject within a sentence."""
    values = set()
    plain = text.translate(DASHES).replace("**", "").casefold()
    for sentence in re.split(r"[;!?\n]|\.(?=\s|$)", plain):
        labels = list(_EQUIPMENT.finditer(sentence))
        if len(labels) == 2 and "respectively" in sentence:
            pair = _ORDERED_PAIR.search(sentence)
            if (pair and (pair.end() <= labels[0].start() or pair.start() >= labels[1].end())
                    and not re.search(r"\b(?:not|never|unknown|unconfirmed)\b", sentence)):
                for label, key in zip(labels, ("first", "second")):
                    unit = pair[key + "_unit"] or pair["second_unit"]
                    if unit.removesuffix("s") in units:
                        values.add((label.group(), _canonical_figure(pair[key]), unit.removesuffix("s")))
            continue
        # A single shared value may describe two coordinated subjects.
        if len(labels) == 2 and sentence[labels[0].end():labels[1].start()].strip() == "and":
            shared = sentence[labels[1].end():]
            measures = _measurements(shared)
            if len(measures) == 1 and not re.search(r"\b(?:not|never|unknown|unconfirmed|respectively)\b", shared):
                amount, unit = next(iter(measures))
                if unit in units:
                    values.update((label.group(), amount, unit) for label in labels)
            continue
        for i, label in enumerate(labels):
            end = labels[i + 1].start() if i + 1 < len(labels) else len(sentence)
            clause = sentence[label.end():end]
            if re.search(r"\b(?:not|never|unknown|unconfirmed)\b", clause):
                continue
            for amount, unit in _measurements(clause):
                if unit in units:
                    values.add((label.group(), amount, unit))
    return values


def has_unverified_detail(answer: str, question: str, sources: list[dict[str, Any]]) -> bool:
    """Check explicit claim forms; ordinary semantic support needs review."""
    refs = citation_references(answer, sources)
    indices = {ref["index"] - 1 for ref in refs if ref["page_valid"]}
    if not indices:
        return False
    passages = [" ".join(str(sources[index].get("supporting_passage") or "").split())
                for index in sorted(indices)]
    # Keep adjacent citations together. Bind each preceding block of claims to
    # its own citations so values cannot migrate between independently cited blocks.
    normalized = normalize_citation_labels(answer)
    requested, units = _comparison_request(question)
    covered = set()
    end = 0
    for group in re.finditer(r"(?:\[Source\s+\d+(?:,\s*p\.\s*\d+)?\][ \t]*)+", normalized, re.I):
        claim = normalized[end:group.start()]
        end = group.end()
        cited = [sources[int(label[1]) - 1]["supporting_passage"] for label in _LABEL.finditer(group[0])
                 if 1 <= int(label[1]) <= len(sources)]
        if contradicts_citations(claim, cited):
            return True
        # The reader's number may be repeated to explain that it is undocumented.
        unsupported = re.fullmatch(r"\W*(?:error\s+)?\d+\s+is\s+not\s+(?:covered|documented|specified)\W*", claim, re.I)
        if unverified_figures(claim, question if unsupported else "", cited):
            return True
        if _measurements(claim) - set().union(*(_measurements(text) for text in cited)):
            return True
        if requested:
            assignments = _assigned_values(claim, units)
            supported = set().union(*(_assigned_values(text, units) for text in cited))
            if assignments - supported:
                return True
            covered.update(subject for subject, _, _ in assignments)
    if requested - covered:
        return True
    if unverified_figures(normalized[end:], "", []):
        return True
    body = " ".join(_REFERENCE.sub("", answer).split())
    # A transport or protocol named by the reader may be discussed as missing.
    for term in _PROTOCOL_DETAIL.findall(body):
        literal = re.compile(rf"(?<!\w){re.escape(term)}(?!\w)", re.IGNORECASE)
        if not literal.search(question) and not any(literal.search(passage) for passage in passages):
            return True
    return bool(_EVIDENCE_ASSURANCE.search(body) and not any(
        _EVIDENCE_ASSURANCE.search(passage) for passage in passages
    ))
