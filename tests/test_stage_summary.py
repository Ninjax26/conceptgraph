import json
import tempfile
import unittest
from pathlib import Path

from scripts.summarize_stage_failures import fmt_spread, markdown, spread, summarise


def _result(case, repeat, latency, complete=True, rr=1.0, refuse=False):
    hit = {"all_sources_hit": complete, "source_recall": 1.0 if complete else 0.0, "reciprocal_rank_at_5": rr}
    return {"id": case, "repeat": repeat, "category": "direct", "should_refuse": refuse, "refused": False,
            "evidence_found": True, "raw_retrieval": hit, "reranked_retrieval": hit, "accepted_evidence": hit,
            "candidate_pool_all_sources_hit": True, "latency_seconds": latency, "candidate_count": 10,
            "stage_timings_ms": {"graph_ms": 5.0, "vector_ms": 10.0},
            "stage_ms": {"retrieve_ms": 15.0, "rerank_ms": 100.0 * repeat, "evidence_ms": 1.0}}


class StageSummaryTests(unittest.TestCase):
    def test_spread_reports_mean_and_range(self):
        self.assertEqual(spread([1, 2, 3]), {"mean": 2, "min": 1, "max": 3, "repeats": 3})
        self.assertEqual(fmt_spread(spread([1.0, 3.0]), " ms"), "2.0 ms (1.0–3.0)")
        self.assertEqual(fmt_spread(spread([4.0]), " ms"), "4.0 ms")
        self.assertEqual(fmt_spread(spread([])), "—")

    def test_repeats_timings_and_mrr_are_summarised(self):
        results = [_result("a", 1, 0.2, rr=1.0), _result("b", 1, 0.4, rr=0.5),
                   _result("a", 2, 0.3, rr=1.0), _result("b", 2, 0.5, rr=0.5)]
        report = {"dataset": "fixture", "methodology": {"graph_source": "reference", "git_head": "abcdef0",
                  "dataset_sha256": "0" * 64}, "runs": {"two_hop": {"results": results}}}
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "run.json"
            path.write_text(json.dumps(report))
            summary = summarise(path)
        mode = summary["modes"]["two_hop"]
        self.assertEqual(mode["repeats"], 2)
        self.assertEqual(mode["mrr_at_5"]["reranked_retrieval"], 0.75)
        self.assertEqual(mode["final_complete_by_repeat"]["mean"], 2)
        self.assertEqual(mode["stage_p50_ms"]["rerank_ms"], {"mean": 150.0, "min": 100.0, "max": 200.0, "repeats": 2})
        self.assertIn("MRR@5 reranked", markdown([summary]))


if __name__ == "__main__":
    unittest.main()
