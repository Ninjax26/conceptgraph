"""Conservative check that cited passages state a requested quantity.

A question such as "How many ATP molecules does glycolysis alone produce?" can
retrieve closely related text ("about 30 to 32 ATP per glucose molecule") that
passes the evidence gate without answering it. Before generation, a question
that explicitly asks for a number or value is answered only when some cited
passage

* contains a quantity (digits, number words, %, half/double/twice), and for
  "how many X" questions that quantity sits right before X, and
* mentions every specific term of the question (stem match), so qualifiers
  such as "glycolysis" or "in bacteria" are not silently dropped.

This is lexical, not semantic entailment: common, paraphrase-prone verbs are
ignored, synonyms are not recognised, and a number bound to the wrong attribute
in the same passage can still pass. "How long" and "how often" questions are
excluded because their answers are often qualitative ("until the TTL expires").
"""
from __future__ import annotations

import re
from collections.abc import Iterable
from typing import Any

_HOW_MANY = re.compile(r"\b(?:exactly\s+)?how\s+many\b", re.I)
_VALUE_REQUEST = re.compile(
    r"\bhow\s+much\b"
    r"|\b(?:what|which)\s+(?:(?:is|was|are|were)\s+the\s+)?(?:[a-z0-9-]+\s+){0,2}"
    r"(?:number|percentage|percent|proportion|value|temperature|amount|figure|yield|count)\b"
    r"|\bat\s+what\s+(?:temperature|point|level|age)\b",
    re.I,
)
_NUMBER_WORDS = {
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
    "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "thirty",
    "forty", "fifty", "sixty", "seventy", "eighty", "ninety", "hundred", "hundreds", "thousand", "thousands",
    "million", "millions", "billion", "billions", "dozen", "dozens", "half", "halves", "halved", "double",
    "doubles", "doubled", "twice", "triple", "triples", "tripled",
}
_STOP = {
    "a", "an", "the", "of", "in", "on", "at", "to", "for", "per", "by", "with", "from", "into", "and", "or", "is", "are",
    "was", "were", "be", "been", "do", "does", "did", "done", "can", "could", "will", "would", "should", "may", "might",
    "how", "many", "much", "what", "which", "who", "when", "where", "why", "exact", "exactly", "specific", "precise",
    "number", "percentage", "proportion", "value", "amount", "count", "figure", "roughly", "approximately", "about",
    "around", "course", "lesson", "document", "documents", "pdf", "report", "reports", "reported", "state", "states",
    "stated", "say", "says", "said", "list", "lists", "listed", "typical", "typically", "each", "every", "it", "its",
    "this", "that", "these", "those", "there", "their", "they", "them", "than", "then", "alone", "only", "also",
    "after", "before", "under", "over", "between", "during", "s",
}
# Paraphrase-prone verbs: an answer may say "moves ... into" for "enter".
_GENERIC_VERBS = {
    "enter", "enters", "leave", "leaves", "use", "uses", "used", "make", "makes", "made", "produce", "produces",
    "produced", "move", "moves", "moved", "take", "takes", "took", "have", "has", "had", "contain", "contains",
    "change", "changes", "give", "gives", "get", "gets", "need", "needs", "require", "requires", "cause", "causes",
    "happen", "happens", "mean", "means", "work", "works", "working", "stop", "stops", "start", "starts", "become",
    "becomes", "keep", "keeps", "show", "shows", "run", "runs", "allow", "allows", "allowed", "operate", "operates",
    "cost", "costs", "last", "lasts", "reach", "reaches", "go", "goes", "come", "comes", "tell", "tells", "recommend",
    "recommends", "yield", "yields",
}
_TOKEN = re.compile(r"[a-z0-9][a-z0-9']*")
_SENTENCE = re.compile(r"[^.!?;]+[.!?;]?")
# Mask identifiers such as PMP-102 and ISO-9001 before looking for quantities.
# Keep their alphabetic portions available for the separate topic check.
_IDENTIFIER = re.compile(r"\b[A-Z]+(?:-[A-Z]+)*-\d+[A-Z0-9-]*\b", re.I)


def _quantity_text(passage: str) -> str:
    return _IDENTIFIER.sub(lambda match: re.sub(r"\d", " ", match[0]), passage)


def _tokens(text: str) -> list[str]:
    return _TOKEN.findall(text.casefold().replace("-", " "))


def _stem(token: str) -> str:
    token = token.strip("'")
    if len(token) > 5:
        return token[:-2]
    return token[:-1] if len(token) > 3 and token.endswith("s") else token


def _is_quantity(token: str) -> bool:
    return token.isdigit() or token in _NUMBER_WORDS


def quantity_request(question: str) -> str | None:
    """Return "count" for "how many X", "value" for other explicit value requests."""
    if _HOW_MANY.search(question):
        return "count"
    if _VALUE_REQUEST.search(re.sub(r"\bserial\s+number\b", "serial identifier", question, flags=re.I)):
        return "value"
    return None


_MODALS = {"can", "could", "may", "might", "will", "would", "should", "must"}


def specific_terms(question: str) -> list[str]:
    tokens = _tokens(question)
    # The word right after a modal is a verb ("can pass", "should last"); verbs
    # are paraphrase-prone, so they are not required in the cited passage.
    after_modal = {tokens[index + 1] for index, token in enumerate(tokens[:-1]) if token in _MODALS}
    terms = [token for token in tokens
             if token not in _STOP and token not in _GENERIC_VERBS and token not in after_modal
             and not _is_quantity(token) and len(token) >= 3]
    return list(dict.fromkeys(terms))


def _count_head(question: str) -> str | None:
    match = _HOW_MANY.search(question)
    if not match:
        return None
    for token in _tokens(question[match.end():]):
        if token not in _STOP and token not in _GENERIC_VERBS and not _is_quantity(token):
            return token
    return None


# Questions with "did" name the plain verb. Reports use the past tense.
_PAST = {"pay": "paid", "spend": "spent", "sell": "sold", "buy": "bought", "lose": "lost", "win": "won", "earn": "earned",
         "grow": "grew", "rise": "rose", "fall": "fell", "lend": "lent", "send": "sent", "hold": "held", "eat": "ate",
         "drink": "drank", "write": "wrote", "teach": "taught", "build": "built", "break": "broke", "find": "found"}


def _mentions(stems: set[str], term: str) -> bool:
    if term in _PAST and _stem(_PAST[term]) in stems:
        return True
    if term.endswith("ing") and len(term) > 5:
        # "losing" is "loses" or "lose" on the page, "running" is "runs".
        root = term[:-3]
        if {root, root + "e"} & stems or root[-1] == root[-2] and root[:-1] in stems:
            return True
    target = _stem(term)
    return any(stem.startswith(target) or target.startswith(stem) and len(stem) >= 4 for stem in stems)


def _counts_head(passage: str, head: str) -> bool:
    for sentence in _SENTENCE.findall(passage):
        tokens = _tokens(sentence)
        for index, token in enumerate(tokens):
            if _stem(token).startswith(_stem(head)):
                tail = tokens[index + 1:]
                for prefix in (["are", "limited", "to"], ["is", "limited", "to"], ["are", "capped", "at"], ["is", "capped", "at"]):
                    if tail[:len(prefix)] == prefix and len(tail) > len(prefix) and _is_quantity(tail[len(prefix)]):
                        return True
            if _stem(token).startswith(_stem(head)) and any(_is_quantity(t) for t in tokens[max(0, index - 3):index]):
                return True
    return False


def missing_requested_quantity(question: str, passages: Iterable[str]) -> str | None:
    """Return a refusal reason when no cited passage states the requested quantity."""
    kind = quantity_request(question)
    if kind is None:
        return None
    terms = specific_terms(question)
    head = _count_head(question) if kind == "count" else None
    missing_best: list[str] | None = None
    for passage in passages:
        quantity_text = _quantity_text(passage)
        if not any(_is_quantity(token) for token in _tokens(quantity_text)):
            continue
        if head is not None and not _counts_head(quantity_text, head):
            continue
        stems = {_stem(token) for token in _tokens(passage)}
        missing = [term for term in terms if not _mentions(stems, term)]
        if not missing:
            return None
        if missing_best is None or len(missing) < len(missing_best):
            missing_best = missing
    if missing_best:
        listed = ", ".join(f"“{term}”" for term in missing_best[:3])
        return f"The cited passages give a related figure but don't mention {listed}, so the requested value isn't supported."
    return "The cited passages don't state the requested number or value."


def quantity_refusal(question: str, sources: list[dict[str, Any]]) -> str | None:
    return missing_requested_quantity(question, (str(source.get("supporting_passage") or "") for source in sources))


# Verbs that frame a request about a passage rather than name its content.
_FRAMING = frozenset({"say", "says", "describe", "describes", "explain", "explains", "cover", "covers",
                      "define", "defines", "mention", "mentions", "discuss", "discusses", "state", "states",
                      "teach", "teaches", "happen", "happens", "lesson", "topic", "concept",
                      "specify", "specifies", "give", "gives", "list", "lists", "recommend", "recommends",
                      "main", "idea", "ideas", "point", "points", "key", "summary", "overview", "purpose", "about"})


def clause_terms(question: str) -> list[str]:
    """Specific terms of a request, ignoring words that only frame it."""
    terms = (term[:-2] if term.endswith("'s") else term for term in specific_terms(question))
    return [term for term in terms if term not in _FRAMING]


def uncovered_terms(question: str, passages: Iterable[str]) -> list[str]:
    """Specific terms of ``question`` that no single passage mentions in full.

    Returns [] when one passage covers every term, otherwise the terms missing
    from the best-covering passage.
    """
    terms = clause_terms(question)
    best: list[str] | None = None
    for passage in passages:
        stems = {_stem(token) for token in _tokens(passage)}
        missing = [term for term in terms if not _mentions(stems, term)]
        if best is None or len(missing) < len(best):
            best = missing
    return terms if best is None else best
