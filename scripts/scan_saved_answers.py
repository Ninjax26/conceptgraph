"""Re-check saved model answers with the current unverified-detail guard.

Reads existing capture files only; makes no provider calls. For each saved
answer the guard flags, prints the check that fired and whether adding a
missing figure citation (as production now does) keeps the answer.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app.services.answer_contract import (  # noqa: E402
    answer_contract_error, repair_figure_citations, unverified_detail_reason,
)

FILES = ["answer-comparison-fresh-current", "answer-comparison-known-current",
         "answer-generation-current", "quality-offline-current"]


def questions(name: str) -> dict[str, str]:
    path = ROOT / "evaluation" / f"{name}.review.json"
    context = json.loads(path.read_text()).get("answer_context") if path.exists() else None
    if isinstance(context, list):
        return {row.get("id"): row.get("question") or "" for row in context}
    if isinstance(context, dict):
        return {key: (row or {}).get("question") or "" for key, row in context.items() if isinstance(row, dict)}
    return {}


def main() -> None:
    total = flagged = kept = 0
    for name in FILES:
        asked = questions(name)
        for capture in json.loads((ROOT / "evaluation" / f"{name}.responses.json").read_text())["captures"]:
            response, question = capture["response"], asked.get(capture["id"], "")
            answer, sources = response.get("answer", ""), response.get("sources", [])
            total += 1
            reason = unverified_detail_reason(answer, question, sources)
            if reason is None:
                continue
            flagged += 1
            repaired = repair_figure_citations(answer, question, sources)
            ok = (unverified_detail_reason(repaired, question, sources) is None
                  and answer_contract_error(repaired, question, sources) is None)
            kept += ok
            print(f"{name} {capture['id']}: {reason} -> {'kept with added citation' if ok else 'falls back to cited excerpts'}")
    print(f"{total} saved answers, {flagged} flagged, {kept} kept after citation repair, {flagged - kept} fall back")


if __name__ == "__main__":
    main()
