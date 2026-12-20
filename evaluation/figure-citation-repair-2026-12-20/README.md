# Why correct answers fell back to excerpts, and the fix (2026-12-20)

**Symptom:** a production answer was replaced by cited excerpts ("A detail in the generated answer could not be verified…"), and the response didn't say why.

**Cause, from the 44 saved answers** (32 live Groq + 12 deterministic, no new provider calls): the unverified-detail check binds each figure to the citations of its own sentence block. Five saved answers fail it; four are correct answers with loosely placed citations:

- `qa09` (two captures): "PMP-104 has a maximum pressure of 11.0 bar and must be inspected every 60 days… [Source 1]", with Source 2 (the interval) cited a few lines later. 60 days is right and supplied, just not in that block's citation.
- `qa08` (two captures): "…whereas HTTP 429 reflects a rate-limiting condition [Source 1] [Source 2]". In one capture the two labels were separated by a no-break space, so they were read as separate groups.
- `qa01`: "Status code (e.g., 200, 404)", figures in no supplied passage. A real invented detail.

**Changes** (`app/services/answer_contract.py`, `app/services/synthesis_service.py`):

1. **Adjacent labels on one line form one citation group**, whatever the spacing.
2. **Citation repair before fallback.** If a block states a figure (or a measurement such as "60 days") that its own citations lack but another supplied passage states, that passage's label is added to the block. Nothing is removed or rewritten. A figure that no supplied passage states is left alone, so the check still rejects it; a number from the question gets no special pass (an answer can't invent a meaning for "HTTP 999").
3. **Fallback reason recorded.** When the excerpt fallback is used for an unverified detail, `generation_metadata.failover_reason` is `unverified_detail:<check>` (for example `figure_not_in_citation`, `contradicts_citation`, `measurement_not_in_citation`), and the same code is logged. No answer text is logged.

## Results (saved answers only)

| | Before | After |
| --- | --- | --- |
| Saved answers flagged | 5 / 44 | 4 / 44 (the no-break-space case now passes) |
| Correct answers falling back | 4 | **0** (3 kept with an added citation) |
| Invented figures falling back (`qa01`) | 1 | 1 |
| Authored answer-contract cases (dev: valid kept / invalid rejected) | 4/4, 12/12 | 4/4, 12/12 |
| Authored answer-contract cases (held-out) | 3/3, 7/7 | 3/3, 7/7 |

The production fallback couldn't be inspected directly (its answer text isn't stored), so this pattern is the most likely cause, not a confirmed one. The new reason code will show the cause of any future fallback.

## Limits

- Repair only handles figures and unit measurements. Contradictions, compared-value mismatches, unverified protocol names and over-claimed evidence still fall back.
- A repaired block may cite a page whose passage states the figure in a different role; the check was always literal.
- The saved answers carry no human review labels, so this is not a precision estimate.

```bash
python scripts/scan_saved_answers.py
python -m unittest tests.test_figure_citation_repair
python scripts/evaluate_answer_contract.py --split held_out --output /tmp/contract
```
