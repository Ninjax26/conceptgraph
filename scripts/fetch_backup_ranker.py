"""Download the pinned backup ranking model and check it byte for byte.

    python scripts/fetch_backup_ranker.py models/backup-ranker

Exits normally when the download fails: the API then runs without a backup.
"""
import hashlib
import sys
import urllib.request
from pathlib import Path

SOURCE = ("https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2/resolve/"
          "233902d25c440f23af6f7d6e94d2946bac0bee0a/")
FILES = {
    "model.onnx": ("onnx/model_quint8_avx2.onnx", "c80a8b34256ea453093d612e3ac48d3d965a0c0a48c7906709af8b8e28461bf9"),
    "vocab.txt": ("vocab.txt", "07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3"),
}


def fetch(directory: Path) -> bool:
    directory.mkdir(parents=True, exist_ok=True)
    for name, (path, expected) in FILES.items():
        target = directory / name
        try:
            for attempt in range(3):
                try:
                    with urllib.request.urlopen(SOURCE + path, timeout=60) as response:
                        content = response.read()
                    break
                except OSError:
                    if attempt == 2:
                        raise
            if hashlib.sha256(content).hexdigest() != expected:
                raise ValueError("checksum mismatch")
            target.write_bytes(content)
        except (OSError, ValueError) as exc:
            for left in FILES:
                (directory / left).unlink(missing_ok=True)
            print(f"WARNING: no backup ranker ({name}: {exc}). Questions will fail while the hosted ranker is down.")
            return False
    print("Backup ranker installed.")
    return True


if __name__ == "__main__":
    fetch(Path(sys.argv[1] if len(sys.argv) > 1 else "models/backup-ranker"))
