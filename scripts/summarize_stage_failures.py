"""Summarise fixture-ablation reports into a stage-by-stage failure table.

Reads JSON written by scripts/run_fixture_ablation.py (no services needed) and
reports, per retrieval mode and question category: complete required-source
sets at raw retrieval, reranking and final evidence; the first stage at which a
required page is lost; mechanical required-phrase coverage; homonym citations;
gate admissions on questions that should be refused; and latency/rerank/graph
lookup cost. Phrase and homonym checks are substring/label checks, not
semantic claim support.
"""
from __future__ import annotations

import argparse
import json
import statistics
from collections import Counter, defaultdict
from pathlib import Path

STAGES = ("raw_retrieval", "reranked_retrieval", "accepted_evidence")


def first_loss(result: dict) -> str:
    if result.get("should_refuse"):
        return "admitted_unsupported" if result.get("evidence_found") else "refused_ok"
    if result.get("refused"):
        return "refused_supported"
    if result["accepted_evidence"]["all_sources_hit"]:
        # Final evidence is complete, even if graph support recovered a page
        # that raw retrieval or reranking had missed.
        complete = result.get("required_phrases_found", 0) >= result.get("required_phrases_total", 0)
        return "complete" if complete else "qualifier_clipped"
    if not result.get("candidate_pool_all_sources_hit"):
        return "candidate_pool"
    for stage in STAGES:
        if not result[stage]["all_sources_hit"]:
            return {"raw_retrieval": "raw_top5", "reranked_retrieval": "rerank_top5", "accepted_evidence": "evidence_gate"}[stage]
    if result.get("required_phrases_found", 0) < result.get("required_phrases_total", 0):
        return "qualifier_clipped"
    return "complete"


def pct(values: list[float], q: float) -> float:
    if not values:
        return 0.0
    values = sorted(values)
    return values[min(len(values) - 1, int(round(q * (len(values) - 1))))]


def spread(values: list[float], digits: int = 1) -> dict:
    """Mean and range across repeats; a single repeat has no range."""
    if not values:
        return {"mean": None, "min": None, "max": None, "repeats": 0}
    return {"mean": round(statistics.mean(values), digits), "min": round(min(values), digits),
            "max": round(max(values), digits), "repeats": len(values)}


def fmt_spread(value: dict, suffix: str = "") -> str:
    if value["mean"] is None:
        return "—"
    if value["repeats"] < 2 or value["min"] == value["max"]:
        return f"{value['mean']}{suffix}"
    return f"{value['mean']}{suffix} ({value['min']}–{value['max']})"


STAGE_TIMINGS = ("graph_ms", "vector_ms", "retrieve_ms", "rerank_ms", "evidence_ms")


def stage_timing(result: dict, name: str) -> float | None:
    if name in ("graph_ms", "vector_ms"):
        return (result.get("stage_timings_ms") or {}).get(name)
    return (result.get("stage_ms") or {}).get(name)


def anchor_measures(results: list[dict]) -> dict | None:
    """Concept matching: labelled hit rate, wrong matches and expansion size."""
    if not any("anchor_concepts" in r for r in results):
        return None
    labelled = [r for r in results if r.get("expected_anchors")]
    wrong = [sum(1 for name in set(r["anchor_concepts"]) if name not in r["expected_anchors"]) for r in labelled]
    return {
        "mean_anchors": round(statistics.mean(len(set(r.get("anchor_concepts") or [])) for r in results), 2),
        "mean_expanded_prerequisites": round(statistics.mean(len(r.get("expanded_prerequisites") or []) for r in results), 2),
        "unsupported_with_anchor": sum(1 for r in results if r["should_refuse"] and r.get("anchor_concepts")),
        "labelled": len(labelled),
        "expected_anchor_hit": sum(1 for r in labelled if any(name in r["anchor_concepts"] for name in r["expected_anchors"])),
        "wrong_anchors": sum(wrong),
        "questions_with_wrong_anchor": sum(1 for count in wrong if count),
    }


def summarise(path: Path) -> dict:
    report = json.loads(path.read_text())
    out: dict = {"fixture": path.stem, "dataset": report.get("dataset"), "graph_source": report["methodology"].get("graph_source"),
                 "git_head": report["methodology"].get("git_head"), "dataset_sha256": report["methodology"].get("dataset_sha256"),
                 "modes": {}}
    for mode, run in report["runs"].items():
        every = run["results"]
        repeats = sorted({r.get("repeat", 1) for r in every})
        results = [r for r in every if r.get("repeat", 1) == 1]
        supported = [r for r in results if not r["should_refuse"]]
        unsupported = [r for r in results if r["should_refuse"]]
        by_cat: dict[str, dict] = defaultdict(lambda: Counter())
        for r in results:
            c = by_cat[r["category"]]
            c["n"] += 1
            if not r["should_refuse"]:
                for stage in STAGES:
                    c[stage] += int(r[stage]["all_sources_hit"])
                c["phrases_found"] += r.get("required_phrases_found", 0)
                c["phrases_total"] += r.get("required_phrases_total", 0)
            else:
                c["refused"] += int(r["refused"])
            c["homonym_cited"] += int(bool(r.get("forbidden_source_cited")))
        latencies = [r["latency_seconds"] for r in results]
        out["modes"][mode] = {
            "supported": len(supported),
            "unsupported": len(unsupported),
            "complete": {stage: sum(r[stage]["all_sources_hit"] for r in supported) for stage in STAGES},
            "page_recall": {stage: round(statistics.mean(r[stage]["source_recall"] or 0 for r in supported), 3) if supported else None for stage in STAGES},
            "phrases": [sum(r.get("required_phrases_found", 0) for r in supported), sum(r.get("required_phrases_total", 0) for r in supported)],
            "false_refusals": sum(r["refused"] for r in supported),
            "admitted_unsupported": [r["id"] for r in unsupported if r["evidence_found"]],
            "homonym_cited": [r["id"] for r in results if r.get("forbidden_source_cited")],
            "first_loss": Counter(first_loss(r) for r in results),
            "cases": {r["id"]: first_loss(r) for r in results},
            "by_category": {k: dict(v) for k, v in by_cat.items()},
            "repeats": len(repeats),
            "final_complete_by_repeat": spread([sum(r["accepted_evidence"]["all_sources_hit"] for r in every
                                                    if r.get("repeat", 1) == k and not r["should_refuse"]) for k in repeats]),
            "mrr_at_5": {stage: round(statistics.mean(r[stage].get("reciprocal_rank_at_5") or 0 for r in supported), 3) if supported else None
                         for stage in ("raw_retrieval", "reranked_retrieval")},
            # Timings pool every repeat; p50 per repeat, then mean and range across repeats.
            "latency_p50_ms": spread([1000 * pct([r["latency_seconds"] for r in every if r.get("repeat", 1) == k], 0.5) for k in repeats]),
            "latency_p95_ms": spread([1000 * pct([r["latency_seconds"] for r in every if r.get("repeat", 1) == k], 0.95) for k in repeats]),
            "stage_p50_ms": {name: spread([pct(values, 0.5) for k in repeats
                                           if (values := [v for r in every if r.get("repeat", 1) == k
                                                          and (v := stage_timing(r, name)) is not None])])
                             for name in STAGE_TIMINGS},
            "anchors": anchor_measures(results),
            "latency_p50_s": round(pct(latencies, 0.5), 3),
            "latency_p95_s": round(pct(latencies, 0.95), 3),
            "mean_candidates": round(statistics.mean(r["candidate_count"] for r in results), 1),
            "rerank_calls": sum(r.get("rerank_calls", 0) for r in results),
            "prerequisite_lookups": sum(1 for r in results if r.get("prerequisite_passages")),
        }
    return out


def markdown(summaries: list[dict]) -> str:
    lines = []
    for s in summaries:
        lines += [f"### {s['fixture']} — {s['dataset']}", "", f"Graph: {s['graph_source']}", "", f"Commit `{s['git_head'][:7]}` · dataset sha256 `{s['dataset_sha256'][:12]}`", "",
                  "| Mode | Raw complete | Rerank complete | Final complete | Page recall (final) | Phrases | False refusals | Gate admitted unsupported | Homonym cited | p50 / p95 | Rerank calls | Graph lookups |",
                  "| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |"]
        for mode, m in s["modes"].items():
            n = m["supported"]
            lines.append(f"| {mode} | {m['complete']['raw_retrieval']}/{n} | {m['complete']['reranked_retrieval']}/{n} | {m['complete']['accepted_evidence']}/{n} | "
                         f"{m['page_recall']['accepted_evidence']} | {m['phrases'][0]}/{m['phrases'][1]} | {m['false_refusals']} | "
                         f"{', '.join(m['admitted_unsupported']) or '—'} | {', '.join(m['homonym_cited']) or '—'} | {m['latency_p50_s']}s / {m['latency_p95_s']}s | {m['rerank_calls']} | {m['prerequisite_lookups']} |")
        lines += ["", "Ranking quality and timings (p50 per repeat; mean with range across repeats):", "",
                  "| Mode | Repeats | Final complete | MRR@5 raw | MRR@5 reranked | Total p50 | Total p95 | Graph | Vector search | Retrieve (all) | Rerank | Evidence |",
                  "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |"]
        for mode, m in s["modes"].items():
            st = m["stage_p50_ms"]
            lines.append(f"| {mode} | {m['repeats']} | {fmt_spread(m['final_complete_by_repeat'])}/{m['supported']} | {m['mrr_at_5']['raw_retrieval']} | "
                         f"{m['mrr_at_5']['reranked_retrieval']} | {fmt_spread(m['latency_p50_ms'], ' ms')} | {fmt_spread(m['latency_p95_ms'], ' ms')} | "
                         + " | ".join(fmt_spread(st[name], " ms") for name in STAGE_TIMINGS) + " |")
        if any(m.get("anchors") for m in s["modes"].values()):
            lines += ["", "Concept matching (query subgraph):", "",
                      "| Mode | Mean matched concepts | Mean expanded prerequisites | Unsupported with a match | Labelled: right concept matched | Labelled: wrong matches (questions) |",
                      "| --- | ---: | ---: | ---: | ---: | ---: |"]
            for mode, m in s["modes"].items():
                a = m.get("anchors")
                if not a:
                    continue
                labelled = f"{a['expected_anchor_hit']}/{a['labelled']}" if a["labelled"] else "—"
                wrong = f"{a['wrong_anchors']} ({a['questions_with_wrong_anchor']})" if a["labelled"] else "—"
                lines.append(f"| {mode} | {a['mean_anchors']} | {a['mean_expanded_prerequisites']} | {a['unsupported_with_anchor']} | {labelled} | {wrong} |")
        lines += ["", "First failing stage per question:", "", "| Mode | " + " | ".join(sorted({k for m in s["modes"].values() for k in m["first_loss"]})) + " |",
                  "| --- |" + " ---: |" * len({k for m in s["modes"].values() for k in m["first_loss"]})]
        keys = sorted({k for m in s["modes"].values() for k in m["first_loss"]})
        for mode, m in s["modes"].items():
            lines.append(f"| {mode} | " + " | ".join(str(m["first_loss"].get(k, 0)) for k in keys) + " |")
        failing = defaultdict(list)
        for mode, m in s["modes"].items():
            for case, stage in m["cases"].items():
                if stage not in ("complete", "refused_ok"):
                    failing[case].append(f"{mode}: {stage}")
        if failing:
            lines += ["", "Cases not complete in at least one mode: " + "; ".join(f"`{case}` ({', '.join(v)})" for case, v in sorted(failing.items())), ""]
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reports", nargs="+", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    summaries = [summarise(path) for path in args.reports]
    text = markdown(summaries)
    if args.output:
        args.output.with_suffix(".json").write_text(json.dumps(summaries, indent=2, default=dict) + "\n")
        args.output.with_suffix(".md").write_text(text)
    print(text)
