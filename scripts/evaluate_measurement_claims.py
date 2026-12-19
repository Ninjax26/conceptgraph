"""Offline, authored comparisons. Run from the checkout with python scripts/evaluate_measurement_claims.py."""
from collections import Counter
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.services.answer_contract import answer_contract_error, has_unverified_detail


def cases():
    # Different values, shared units, and both single-passage and separate citations.
    for attribute, left, right, low, high in [
        ("pressure ratings", "Pump A", "Pump B", "20 kPa", "30 kPa"),
        ("flow rates", "Valve X", "Valve Y", "2.50 L/min", "4 L/min"),
        ("inspection intervals", "PMP-104", "PMP-105", "30 days", "60 days"),
        ("temperatures", "Tank 1", "Tank 2", "-5 °C", "10 °C"),
    ]:
        question = f"What are the {attribute} of {left} and {right}?"
        a, b = f"{left} is rated at {low}.", f"{right} is rated at {high}."
        combined = [f"{a} {b}"]
        yield question, combined, f"{left}: {low}, {right}: {high} [Source 1].", "valid"
        yield question, combined, f"{b} {a} [Source 1].", "valid"
        yield question, [a, b], f"{a} [Source 1] {b} [Source 2]", "valid"
        yield question, combined, f"{left}: {high}, {right}: {low} [Source 1].", "swapped"
        yield question, [a, b], f"{left}: {high}, {right}: {low} [Source 1] [Source 2].", "swapped"
        yield question, combined, f"{a} [Source 1]", "incomplete"
        yield question, combined, f"{left} and {right}: {low} [Source 1]", "wrong shared value"
        yield question, combined, f"{left}: {low}, {right}: {low} [Source 1]", "duplicated"


if __name__ == "__main__":
    totals, passed = Counter(), Counter()
    for question, excerpts, answer, kind in cases():
        sources = [{"supporting_passage": excerpt} for excerpt in excerpts]
        assert answer_contract_error(answer, question, sources) is None
        totals[kind] += 1
        if has_unverified_detail(answer, question, sources) == (kind != "valid"):
            passed[kind] += 1
        else:
            print("Mismatch:", kind, answer)
    for kind, count in totals.items():
        print(f"{kind}: {passed[kind]}/{count}")
    sys.exit(int(totals != passed))
