"""The backup ranker answers when the hosted one cannot, and only then."""
import asyncio
import hashlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, Mock, patch

import httpx

from app.core.exceptions import SharedProviderBudgetExceeded
from app.services.backup_ranker import BackupRanker, WordPieces
from app.services.provider_failover import provider_circuit_breaker
from app.services.query_profile import profile_query
from app.services.rerank_service import RerankService, settings
from scripts import fetch_backup_ranker

CHUNKS = [{"text": "Bread is baked in an oven."}, {"text": "TLS protects data in transit."}]
VOCABULARY = ["[PAD]", "[UNK]", "[CLS]", "[SEP]", "tls", "protect", "##s", "data", ".", "cafe"]


class FallbackTests(unittest.TestCase):
    def setUp(self):
        provider_circuit_breaker.clear()
        self.addCleanup(provider_circuit_breaker.clear)
        self.enterContext(patch.object(settings, "rerank_provider", "cohere"))
        self.backup = Mock(installed=True)
        self.backup.predict.side_effect = lambda pairs: [3.0 if "TLS" in passage else -4.0 for _, passage in pairs]
        self.enterContext(patch("app.services.rerank_service.backup_ranker", self.backup))
        self.service = RerankService()

    def ask(self):
        with profile_query() as profile:
            ranked = asyncio.run(self.service.rerank("What protects data?", CHUNKS))
        return [chunk["text"][:3] for chunk in ranked], profile

    def test_quota_failure_uses_the_backup_and_skips_the_hosted_ranker_for_a_while(self):
        error = httpx.HTTPStatusError("429", request=httpx.Request("POST", "https://x"), response=httpx.Response(429))
        self.service._rerank_with_cohere = AsyncMock(side_effect=error)
        for _ in range(2):
            ranked, profile = self.ask()
            self.assertEqual(ranked, ["TLS", "Bre"])
            self.assertEqual(profile["hosted_rerank_failed"], 1)  # Also keeps it out of the evidence cache.
        self.assertEqual(self.service._rerank_with_cohere.await_count, 1)
        provider_circuit_breaker.clear()
        self.service._rerank_with_cohere = AsyncMock(return_value=CHUNKS)
        self.assertEqual(self.ask(), (["Bre", "TLS"], {}))

    def test_the_apps_own_limit_does_not_mark_the_provider_as_down(self):
        self.service._rerank_with_cohere = AsyncMock(side_effect=SharedProviderBudgetExceeded("limit"))
        self.ask()
        self.ask()
        self.assertEqual(self.service._rerank_with_cohere.await_count, 2)

    def test_healthy_ranking_never_touches_the_backup(self):
        self.service._rerank_with_cohere = AsyncMock(return_value=CHUNKS)
        self.ask()
        self.backup.predict.assert_not_called()

    def test_without_the_model_the_failure_is_reported_as_before(self):
        self.backup.installed = False
        self.service._rerank_with_cohere = AsyncMock(side_effect=RuntimeError("down"))
        with self.assertRaises(RuntimeError):
            self.ask()

    def test_cancelling_a_question_does_not_start_the_backup(self):
        self.service._rerank_with_cohere = AsyncMock(side_effect=asyncio.CancelledError)
        with self.assertRaises(asyncio.CancelledError):
            self.ask()
        self.backup.predict.assert_not_called()


class WordPieceTests(unittest.TestCase):
    def setUp(self):
        self.pieces = WordPieces(VOCABULARY)

    def test_words_are_split_like_the_model_expects(self):
        self.assertEqual(self.pieces.encode("TLS protects\u00a0data. Café unknown"), [4, 5, 6, 7, 8, 9, 1])

    def test_pairs_are_marked_and_the_longer_side_is_shortened(self):
        self.assertEqual(self.pieces.pair("TLS", "data."), ([2, 4, 3, 7, 8, 3], [0, 0, 0, 1, 1, 1]))
        tokens, kinds = self.pieces.pair("TLS", "data " * 900)
        self.assertEqual((len(tokens), len(kinds), tokens[:3], tokens[-1]), (512, 512, [2, 4, 3], 3))


class DownloadTests(unittest.TestCase):
    def test_an_altered_or_failed_download_leaves_no_model_and_does_not_stop_the_build(self):
        with tempfile.TemporaryDirectory() as folder, patch("builtins.print"):
            for reply in (lambda *a, **k: io.BytesIO(b"other"), Mock(side_effect=OSError("offline"))):
                with patch("urllib.request.urlopen", reply):
                    self.assertFalse(fetch_backup_ranker.fetch(Path(folder)))
                self.assertFalse(BackupRanker(folder).installed)
            files = {name: (path, hashlib.sha256(b"ok").hexdigest()) for name, (path, _) in fetch_backup_ranker.FILES.items()}
            with patch.object(fetch_backup_ranker, "FILES", files), patch("urllib.request.urlopen", lambda *a, **k: io.BytesIO(b"ok")):
                self.assertTrue(fetch_backup_ranker.fetch(Path(folder)))
            self.assertTrue(BackupRanker(folder).installed)


if __name__ == "__main__":
    unittest.main()
