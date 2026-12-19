# Checking cited measurements and explicit contradictions

This offline experiment extends the answer verification step in revision
`cf9af75`. A rejected draft takes the existing excerpt fallback path.
Synthesis tests inject a draft and check that generation is called once.

| Authored cases | Baseline correct decisions | Candidate correct decisions |
| --- | ---: | ---: |
| Keep paired measurement answers | 12/12 | 12/12 |
| Reject swapped, repeated, shared incorrectly or omitted measurements | 0/20 | 20/20 |
| Reject explicit reversals | 0/24 | 24/24 |
| Keep verbatim claims | 24/24 | 24/24 |
| Keep paraphrases | 5/5 | 5/5 |

The reversal baseline included the measurement change. The first pass caught
22/24 reversals. The two misses were opposite directions of the HTTP example.
After that run, normalization was extended for emphatic “itself” before an
auxiliary verb. The examples are development fixtures. The 24 reversals are
12 sentence pairs checked in both directions. The 32 measurement cases use
four sets of values and the same eight answer shapes.

Replaying 44 saved responses flagged the same five captures before and after
both changes. This is a regression comparison. Those captures lack human
judgments of factual support and completeness.

## Scope

The measurement check expects two explicit equipment labels and one recognized
measurement dimension. The contradiction check requires matching wording
around selected operators or reversed prerequisite statements. It skips
conditional sentences. It cannot establish general entailment, resolve
pronouns, or decide which conflicting version of a document is current.
Correctly keeping a paraphrase only means the guard did not reject it.

## Reproduction

Run from the repository root with the backend environment active.

```sh
python scripts/evaluate_measurement_claims.py
python -m scripts.evaluate_claim_polarity
python scripts/scan_saved_answers.py
python -m unittest discover -s tests
```

The full local suite passed 892 tests, including isolated loopback fixtures.
No hosted inference or production writes were needed.
