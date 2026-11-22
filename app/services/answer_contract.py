"""Mechanical answer/reference checks, not claim support or semantic accuracy."""
import re
from typing import Any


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


def has_unverified_detail(answer: str, question: str, sources: list[dict[str, Any]]) -> bool:
    """Check two explicit claim forms; ordinary semantic support needs review."""
    refs = citation_references(answer, sources)
    indices = {ref["index"] - 1 for ref in refs if ref["page_valid"]}
    if not indices:
        return False
    passages = [" ".join(str(sources[index].get("supporting_passage") or "").split())
                for index in sorted(indices)]
    body = " ".join(_REFERENCE.sub("", answer).split())
    # A transport or protocol named by the reader may be discussed as missing.
    for term in _PROTOCOL_DETAIL.findall(body):
        literal = re.compile(rf"(?<!\w){re.escape(term)}(?!\w)", re.IGNORECASE)
        if not literal.search(question) and not any(literal.search(passage) for passage in passages):
            return True
    return bool(_EVIDENCE_ASSURANCE.search(body) and not any(
        _EVIDENCE_ASSURANCE.search(passage) for passage in passages
    ))
