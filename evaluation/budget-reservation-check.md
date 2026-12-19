# Phase 3 provider admission check

Real isolated PostgreSQL; three separate admission processes per contention case; no provider calls.

- concurrent_additive_migration_preserves_legacy_counts: passed
- old_release_sql_compatible_without_dropping_usage: passed
- single_reservation_statement_excluding_transaction_control: passed
- stale_pool_checkout_single_charge: passed
- minute_burst_preserves_interactive_reserve: passed
- separate_process_request_holdback_and_total_cap: passed
- separate_process_token_cap_no_overspend: passed
- denial_rolls_back_insert_and_releases_lock: passed
- failed_attempt_retains_committed_reservation: passed
- cancelled_lock_wait_no_reservation_or_leaked_lock: passed
- expired_windows_reset_counts_and_estimates_together: passed
- minute_reset_preserves_current_daily_usage: passed
- status_scoped_and_matches_committed_usage: passed

## Measurements

- minute_burst: `{"background_accepted": 8, "background_attempts": 40, "fixed_test_epoch": 86401, "interactive_accepted": 2, "interactive_attempts": 10, "minute_limit": 10}`
- request_priority: `{"background_accepted": 6, "background_denied": 6, "interactive_accepted": 2, "processes": 3, "reserved_estimated_tokens": 3200, "total_requests": 8}`
- token_admission: `{"accepted": 4, "denied": 5, "processes": 3, "reserved_estimated_tokens": 2800, "total_requests": 4}`

## Limits

- Real PostgreSQL and separate admission processes, not separate API/ingestion workers.
- No hosted LLM/embedding/reranking/R2/Neo4j calls; no production load or answer-quality claim.
- Token reservations are explicit fixture estimates, not vendor-reported usage.
- Existing application budgets/data were not accessed; the isolated random schema was removed.
- Estimated-token limits and interactive reserves default to zero (opt-in).

## Local timing

On an isolated PostgreSQL 18.7 Unix socket, each run discarded 10 warmup
reservations and timed 100 sequential reservations of 20 tokens. The order was
baseline, candidate, candidate, baseline. Both versions used a three-connection
pool. The baseline used the service at `91c37c9` and pre-ping on every checkout.
The candidate used the combined statement and the new pool checks.
The final counters were 440 requests and 8,800 estimated tokens, including warmup.

| Run | Median ms | p95 ms |
| --- | ---: | ---: |
| Baseline 1 | 0.969 | 1.084 |
| Candidate 1 | 0.395 | 0.443 |
| Candidate 2 | 0.397 | 0.486 |
| Baseline 2 | 0.990 | 1.206 |

These are local reservation timings. The single SQL statement does not
eliminate transaction setup or commit traffic. Production latency also
depends on connection reuse, distance, and contention.

Run `python scripts/evaluate_provider_admission.py --socket-dir "$PRIVATE_TEST_SOCKET" --output /private/tmp/budget-check`
against a disposable local database for the 13 checks above. The minute burst
pins the test clock. Separate process tests use the actual database clock.
The local timing comparison was a separate experiment. See the
[check results and file hashes](budget-reservation-check.json).
