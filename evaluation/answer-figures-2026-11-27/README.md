# Generated answers may not add figures (2026-11-27)

**Change:** `has_unverified_detail` in `app/services/answer_contract.py` now also flags any number in a generated answer that appears in neither the cited passages nor the question. List enumerators ("1.", "(2)", "**(1)**") are ignored; "11.0" matches "11" and "1,200" matches "1200". A flagged answer takes the existing path: the reader gets the cited excerpts with a note that a detail couldn't be verified, and no further provider is called.

**Why:** the retrieval work this week stops the gate admitting questions about figures the documents never state. A model can still add figures on its own. Re-checking the saved answers found one: a Groq answer (`answer-generation-current`, `qa01`) listed "Status code (e.g., 200, 404)", along with header names the cited page never mentions, despite the prompt forbidding unsupplied examples.

## Results (saved captures only, no provider calls)

| Check | Before | After |
| --- | --- | --- |
| Saved answers flagged (32 live Groq + 12 deterministic) | 0 | 1 (`qa01`, figures 200 and 404) |
| Authored answer-contract cases, development (valid kept / invalid rejected) | 4/4, 12/12 | 4/4, 12/12 |
| Authored answer-contract cases, held-out | 3/3, 7/7 | 3/3, 7/7 |
| Backend tests | pass | pass (4 new) |

I read every flagged answer and every answer containing a number: the one flag is a true invented detail; enumerators in `qa02`/`qa03` are correctly ignored. No human review labels exist for these captures (`all_claims_reviewed` is false everywhere), so this is not a precision or recall estimate.

## Limits

- Only digits are checked. Spelled-out numbers ("two hundred") and invented non-numeric examples (the header names in `qa01`) still pass.
- A figure counts as supported if it appears anywhere in a cited passage, even in a different role.
- Measured on 44 saved answers; whether it reduces wrong answers in production needs new captures under an approved provider budget.

```bash
python scripts/scan_saved_answers.py
python -m unittest tests.test_answer_figures
python scripts/evaluate_answer_contract.py --split development --output /tmp/contract-dev
python scripts/evaluate_answer_contract.py --split held_out --output /tmp/contract-heldout
```
