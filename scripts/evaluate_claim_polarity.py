"""Paired offline probes for reversals, omissions of negation, and control cases."""
from collections import Counter

from app.services.answer_contract import answer_contract_error, has_unverified_detail


def cases():
    # Each pair is checked in both directions to avoid rewarding blanket refusals.
    pairs = [
        ("ability", "A PostgreSQL rollback cannot erase points already written to Qdrant.",
         "A PostgreSQL rollback can erase points already written to Qdrant."),
        ("ability", "The client can't modify the record.", "The client can modify the record."),
        ("obligation", "Credentials must never appear in logs.", "Credentials must appear in logs."),
        ("obligation", "The gateway must not cache private responses.", "The gateway must cache private responses."),
        ("negation", "HTTP itself does not encrypt the message.", "HTTP encrypts the message."),
        ("negation", "A similarity score does not prove that a passage supports the answer.",
         "A similarity score proves that a passage supports the answer."),
        ("negation", "Retries do not guarantee success.", "Retries guarantee success."),
        ("negation", "The archive is not searchable.", "The archive is searchable."),
        ("negation", "The results were not published.", "The results were published."),
        ("requirement", "The second approval is optional.", "The second approval is mandatory."),
        ("order", "Authentication is a prerequisite for authorization.",
         "Authorization is a prerequisite for authentication."),
        ("order", "HTTP comes before TLS.", "TLS comes before HTTP."),
    ]
    for kind, first, second in pairs:
        for source, wrong in ((first, second), (second, first)):
            yield kind, source, wrong, True
            yield "literal", source, source, False
    for source, answer in [
        ("The gateway cannot cache records.", "The gateway can't cache records."),
        ("HTTP does not encrypt messages.", "HTTP doesn't encrypt messages."),
        ("TLS is a prerequisite for HTTPS.", "HTTPS requires prior knowledge of TLS."),
        ("The check is not optional.", "The check is mandatory."),
        ("A cache must not store secrets.", "Secrets must never be stored by a cache."),
    ]:
        yield "paraphrase", source, answer, False


if __name__ == "__main__":
    totals, passed = Counter(), Counter()
    for kind, source, claim, expected in cases():
        sources = [{"supporting_passage": source}]
        answer = claim + " [Source 1]"
        question = "What does the document state?"
        assert answer_contract_error(answer, question, sources) is None
        totals[kind] += 1
        if has_unverified_detail(answer, question, sources) == expected:
            passed[kind] += 1
        else:
            print("Mismatch:", source, "=>", claim)
    for kind, count in totals.items():
        print(f"{kind}: {passed[kind]}/{count}")
    raise SystemExit(int(totals != passed))
