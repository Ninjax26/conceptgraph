"""Conservative contradiction checks on matching, self-contained statements."""
import re
from collections.abc import Iterable

_BOUNDARY = re.compile(r"[;\n]+|(?<=[.!?])\s+")
_NEGATION = re.compile(r"\b(can|must|should|is|are|was|were|has|have|will|do|does|did) (?:not|never) (?!only\b)")
_REQUIREMENT = re.compile(r"\b(is|are) (optional|required|mandatory)$")
_ORDER = re.compile(r"([\w -]+?) (is a prerequisite for|comes before|requires prior knowledge of) ([\w -]+)")
_CONDITIONAL = re.compile(r"\b(if|unless|except|until|when|provided|assuming|hypothetically)\b")


def _statements(text: str) -> set[str]:
    plain = text.casefold().replace("’", "'").replace("**", "").replace("`", "")
    plain = re.sub(r"\b(?:cannot|can't)\b", "can not", plain)
    plain = re.sub(r"\bwon't\b", "will not", plain)
    plain = re.sub(r"\b(is|are|was|were|has|have|do|does|did|should|must)n't\b", r"\1 not", plain)
    plain = re.sub(r"\bitself (?=(?:does|can|must|should|is|was)\b)", "", plain)
    statements = set()
    for sentence in _BOUNDARY.split(plain):
        sentence = " ".join(sentence.strip(" \t.!-*•").split())
        if not sentence or sentence.endswith("?") or _CONDITIONAL.search(sentence):
            continue
        statements.add(re.sub(r"^(?:yes|no),\s+", "", sentence))
    return statements


def _third_person(verb: str) -> str:
    if verb == "have":
        return "has"
    if re.search(r"[^aeiou]y$", verb):
        return verb[:-1] + "ies"
    return verb + ("es" if verb.endswith(("s", "x", "z", "ch", "sh", "o")) else "s")


def _opposites(statement: str) -> Iterable[str]:
    # Preserve subject, objects and qualifiers. Changing a single operator is
    # only useful if the rest of the proposition matches the other statement.
    for match in _NEGATION.finditer(statement):
        before, after = statement[:match.start()], statement[match.end():]
        yield before + match[1] + " " + after
        if match[1] in {"does", "do"}:
            verb, space, remaining = after.partition(" ")
            yield before + (_third_person(verb) if match[1] == "does" else verb) + space + remaining

    requirement = _REQUIREMENT.search(statement)
    if requirement:
        alternatives = ("required", "mandatory") if requirement[2] == "optional" else ("optional",)
        for word in alternatives:
            yield statement[:requirement.start(2)] + word

    order = _ORDER.fullmatch(statement)
    if order and order[1] != order[3]:
        yield f"{order[3]} {order[2]} {order[1]}"


def contradicts_citations(claim: str, passages: Iterable[str]) -> bool:
    """Check both reversal directions within this citation group only."""
    claims = _statements(claim)
    evidence = {sentence for passage in passages for sentence in _statements(passage)}
    return any(opposite in evidence for sentence in claims for opposite in _opposites(sentence)) or any(
        opposite in claims for sentence in evidence for opposite in _opposites(sentence)
    )
