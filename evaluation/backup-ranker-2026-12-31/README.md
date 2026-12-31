# Backup ranker against the full-size model (2026-12-31)

**Change:** when the hosted ranker (Cohere) fails or its quota runs out, questions are ranked on the API server by the 8-bit `ms-marco-MiniLM-L6-v2` instead of failing with a 503. Cohere is retried after `LLM_FAILOVER_COOLDOWN_SECONDS`.

**Question asked here:** does the 8-bit file make the same evidence decisions as the full-size model used for every earlier offline report?

| 83 authored questions, vector retrieval | Full size | 8-bit backup | Tiny model (rejected) |
| --- | ---: | ---: | ---: |
| Every required page cited (59 supported) | 43 | 43 | 38 |
| Refused (24 unsupported) | 23 | 23 | 23 |
| Same cited pages as full size (83) | – | 81 | 67 |

Differences: `g07` loses a passage the full-size model admitted (the wrong page either way); `g13` gains one (also not the required page).

**Cost:** median 12 passages a question. In the built image limited to 512 MB and 0.1 CPU: 2.0 s to load, 3.7 s for a 12-passage question. About 80 MB more memory once loaded; nothing before that.

**Tokenizer:** the 60-line word-piece tokenizer gave identical tokens to the original library on 765 of 765 texts, including accents, CJK, Devanagari and control characters.

**Limits:** small authored sets. This compares two sizes of one model. It does **not** show that the backup matches Cohere, whose scores are distributed differently; expect somewhat different refusals while the backup is active. Not yet exercised by a real Cohere outage.

Reproduce: see `scripts/evaluate_backup_ranker.py`. Base commit `016747e`, evidence threshold 0.35, 10 candidates, `all-MiniLM-L6-v2` embeddings. Model revision and hashes are in `scripts/fetch_backup_ranker.py`.
