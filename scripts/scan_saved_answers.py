"""Re-check saved model answers with the current unverified-detail guard.

Reads existing capture files only; makes no provider calls. Prints which saved
answers would now fall back to cited excerpts and the figures responsible.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app.services.answer_contract import citation_references, has_unverified_detail, unverified_figures  # noqa: E402

FILES = ["answer-comparison-fresh-current", "answer-comparison-known-current",
         "answer-generation-current", "quality-offline-current"]


def main() -> None:
    total = flagged = 0
    for name in FILES:
        captures = json.loads((ROOT / "evaluation" / f"{name}.responses.json").read_text())["captures"]
        for capture in captures:
            response = capture["response"]
            answer, sources = response.get("answer", ""), response.get("sources", [])
            question = (capture.get("capture_metadata") or {}).get("question") or ""
            total += 1
            if has_unverified_detail(answer, question, sources):
                flagged += 1
                cited = [sources[ref["index"] - 1].get("supporting_passage", "")
                         for ref in citation_references(answer, sources) if ref["page_valid"]]
                print(f"{name} {capture['id']}: {sorted(unverified_figures(answer, question, cited))}")
    print(f"{total} saved answers, {flagged} would fall back to cited excerpts")


if __name__ == "__main__":
    main()
