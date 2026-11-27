# Documentation map

**Start here**

| Doc | What it covers |
| --- | --- |
| [Architecture](ARCHITECTURE.md) | Components, document lifecycle, query path, repository guide |
| [Evaluation](EVALUATION.md) | Every measurement, with methodology and misses |
| [Operations](OPERATIONS.md) | Security boundaries, local setup, deployment, scaling profile, verification |
| [Design system](DESIGN_SYSTEM.md) | Visual identity, tokens, components, graph and motion rules |
| [Engineering handbook](../ENGINEERING_HANDBOOK.md) | Runtime invariants and how to change the system safely |
| [Implementation ledger](IMPLEMENTATION_PROGRESS.md) | What shipped, what was verified, and the roadmap |

**Design records**: the reasoning behind specific mechanisms. Most describe opt-in or not-yet-activated infrastructure; the first line of each says which.

| Area | Records |
| --- | --- |
| Answer quality | [Code audit](ANSWER_QUALITY_CODE_AUDIT.md) · [Next steps](ANSWER_QUALITY_NEXT.md) · [Backend closeout](BACKEND_CLOSEOUT.md) |
| Graph processing | [Pipeline fixes](graph-pipeline-fixes.md) · [Checkpoint compatibility](GRAPH_CHECKPOINT_COMPATIBILITY.md) · [Retry eligibility](GRAPH_RETRY_ELIGIBILITY.md) · [Continuation jobs](GRAPH_CONTINUATION_JOBS.md) · [Job maintenance](GRAPH_JOB_MAINTENANCE.md) · [Graph-only processor](GRAPH_ONLY_PROCESSOR.md) · [Idle dispatch](IDLE_GRAPH_DISPATCH.md) |
| Graph publication | [Snapshot staging](GRAPH_SNAPSHOT_STAGING.md) · [Snapshot budgets](GRAPH_SNAPSHOT_BUDGETS.md) · [Recovery checkpoints](GRAPH_RECOVERY_CHECKPOINTS.md) · [Projection replacement](GRAPH_PROJECTION_REPLACEMENT.md) · [Publication drafts](GRAPH_PUBLICATION_DRAFTS.md) · [Publication intents](GRAPH_PUBLICATION_INTENTS.md) · [Processor fencing](PROCESSOR_GRAPH_FENCING.md) |
| Rollout and recovery | [Deletion recovery](DELETION_RECOVERY.md) · [Drain and rollback rehearsal](DRAIN_ROLLBACK_REHEARSAL.md) · [Process inventory](ROLLOUT_PROCESS_INVENTORY.md) · [Vector rollout audit](VECTOR_ROLLOUT_AUDIT.md) · [Provider admission](PROVIDER_ADMISSION.md) |

[`releases/`](releases/) holds release notes. [`superpowers/`](superpowers/) holds dated implementation plans and specs kept as a working log.
