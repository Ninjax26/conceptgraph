"""A small ranking model on this server, for when the hosted ranker is unavailable.

ms-marco-MiniLM-L6-v2 (Apache 2.0) in its 8-bit form: 23 MB on disk. It is
loaded on first use (about 80 MB), so a healthy hosted ranker costs nothing.
Scores are logits, which the evidence check already uses for local ranking.
"""
from __future__ import annotations

import logging
import threading
import unicodedata
from collections.abc import Sequence
from pathlib import Path

from app.core.config import settings

logger = logging.getLogger(__name__)

MODEL_FILE, VOCABULARY_FILE = "model.onnx", "vocab.txt"
MAX_TOKENS = 512


class WordPieces:
    """The model's own tokenizer: uncased BERT word pieces."""

    def __init__(self, vocabulary: Sequence[str]) -> None:
        self.ids = {piece: index for index, piece in enumerate(vocabulary)}
        self.unknown, self.start, self.end = (self.ids[name] for name in ("[UNK]", "[CLS]", "[SEP]"))

    @staticmethod
    def words(text: str) -> list[str]:
        cleaned = []
        for character in text:
            kind = unicodedata.category(character)
            if character in "\t\n\r" or kind == "Zs":
                cleaned.append(" ")
            elif character not in "\0\ufffd" and not kind.startswith("C"):
                cleaned.append(f" {character} " if _is_cjk(ord(character)) else character)
        # Accents are dropped after splitting them from their letters.
        plain = "".join(c for c in unicodedata.normalize("NFD", "".join(cleaned)) if unicodedata.category(c) != "Mn").lower()
        return "".join(f" {c} " if _is_punctuation(c) else c for c in plain).split()

    def encode(self, text: str) -> list[int]:
        found: list[int] = []
        for word in self.words(text):
            pieces, at = [], 0
            while at < len(word) and len(word) <= 100:
                for end in range(len(word), at, -1):
                    piece = self.ids.get(("##" if at else "") + word[at:end])
                    if piece is not None:
                        pieces.append(piece)
                        at = end
                        break
                else:
                    break
            found.extend(pieces if at == len(word) else [self.unknown])
        return found

    def pair(self, query: str, passage: str) -> tuple[list[int], list[int]]:
        first, second = self.encode(query), self.encode(passage)
        # Shorten whichever side is longer, one piece at a time.
        while len(first) + len(second) > MAX_TOKENS - 3:
            (first if len(first) > len(second) else second).pop()
        return [self.start, *first, self.end, *second, self.end], [0] * (len(first) + 2) + [1] * (len(second) + 1)


def _is_cjk(code: int) -> bool:
    return (0x4E00 <= code <= 0x9FFF or 0x3400 <= code <= 0x4DBF or 0x20000 <= code <= 0x2CEAF
            or 0xF900 <= code <= 0xFAFF or 0x2F800 <= code <= 0x2FA1F)


def _is_punctuation(character: str) -> bool:
    return unicodedata.category(character).startswith("P") or (character.isascii() and character in "$+<=>^`|~")


class BackupRanker:
    def __init__(self, directory: str | Path) -> None:
        self.directory = Path(directory)
        self._lock = threading.Lock()
        self._session = self._pieces = None

    @property
    def installed(self) -> bool:
        return all((self.directory / name).is_file() for name in (MODEL_FILE, VOCABULARY_FILE))

    def _load(self) -> None:
        if self._session is not None:
            return
        import onnxruntime

        options = onnxruntime.SessionOptions()
        options.intra_op_num_threads = options.inter_op_num_threads = 1
        # Give memory back between questions; the host is small.
        options.enable_cpu_mem_arena = options.enable_mem_pattern = False
        self._pieces = WordPieces((self.directory / VOCABULARY_FILE).read_text(encoding="utf-8").rstrip("\n").split("\n"))
        self._session = onnxruntime.InferenceSession(
            str(self.directory / MODEL_FILE), options, providers=["CPUExecutionProvider"])
        logger.info("Loaded the backup ranking model")

    def predict(self, pairs: Sequence[tuple[str, str]]) -> list[float]:
        # One question at a time keeps the memory peak predictable.
        with self._lock:
            self._load()
            import numpy

            scores = []
            # One passage at a time: batches need more memory and are no faster here.
            for query, passage in pairs:
                tokens, segments = self._pieces.pair(query, passage)
                logits = self._session.run(None, {
                    "input_ids": numpy.array([tokens], dtype=numpy.int64),
                    "attention_mask": numpy.ones((1, len(tokens)), dtype=numpy.int64),
                    "token_type_ids": numpy.array([segments], dtype=numpy.int64),
                })[0]
                scores.append(float(logits[0][0]))
            return scores


backup_ranker = BackupRanker(settings.backup_ranker_dir)
