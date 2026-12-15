# Evaluation results (synthetic injected-anomaly experiment)

> **Read this first.** These numbers come from a simulation (`backend/eval/run.js`). The detectors are the real application code, but the *data* is generated from assumptions listed at the top of that file. They show how each rule behaves and prove the pipeline works; they are **not** a measurement of real students. The pilot study replaces them with real data.

Setup: 30 runs x 300 tasks (9000 tasks, 1584 injected frauds, 17.6%). Mean ± standard deviation over runs. Score threshold 50 fixed before running.

| Detector | Precision | Recall | F1 |
|---|---|---|---|
| Original rules (NO_EVIDENCE, SPEED, SHA-256 duplicate) | 0.44 ± 0.08 | 0.43 ± 0.08 | 0.43 ± 0.07 |
| Commit count only (no merged PR or trivial code) | 0.31 ± 0.10 | 0.15 ± 0.05 | 0.20 ± 0.06 |
| Before ghost-hours rules: any rule fires | 0.40 ± 0.04 | 0.86 ± 0.04 | 0.54 ± 0.04 |
| Proposed: any rule fires | 0.38 ± 0.04 | 0.89 ± 0.04 | 0.54 ± 0.04 |
| Before ghost-hours rules: combined risk score >= 50 | 0.46 ± 0.05 | 0.68 ± 0.07 | 0.54 ± 0.05 |
| + UNSUPPORTED_HOURS only: score >= 50 | 0.46 ± 0.04 | 0.79 ± 0.04 | 0.58 ± 0.04 |
| + DAILY_HOURS_LIMIT only: score >= 50 | 0.45 ± 0.05 | 0.75 ± 0.06 | 0.56 ± 0.05 |
| Proposed: combined risk score >= 50 | 0.44 ± 0.04 | 0.83 ± 0.05 | 0.57 ± 0.04 |

## Recall by injected fraud type

| Detector | FAKE_EVIDENCE | GHOST_HOURS | BULK_CLOSED | IMPERSONATION |
|---|---|---|---|---|
| Original rules (NO_EVIDENCE, SPEED, SHA-256 duplicate) | 0.15 | 0.55 | 0.79 | 0.12 |
| Commit count only (no merged PR or trivial code) | 0.08 | 0.33 | 0.07 | 0.10 |
| Before ghost-hours rules: any rule fires | 0.98 | 0.59 | 0.96 | 1.00 |
| Proposed: any rule fires | 0.98 | 0.67 | 0.96 | 1.00 |
| Before ghost-hours rules: combined risk score >= 50 | 0.98 | 0.09 | 0.84 | 1.00 |
| + UNSUPPORTED_HOURS only: score >= 50 | 0.98 | 0.47 | 0.84 | 1.00 |
| + DAILY_HOURS_LIMIT only: score >= 50 | 0.98 | 0.32 | 0.84 | 1.00 |
| Proposed: combined risk score >= 50 | 0.98 | 0.59 | 0.84 | 1.00 |

## Limitations (state these in the report)

- **Circularity.** The fraud generator injects exactly the signals the rules look for, so high recall on FAKE_EVIDENCE and IMPERSONATION is partly by construction. Real students will cheat in ways the rules do not anticipate.
- **Task-level scoring cannot see round-number or bursty time logging.** The member-level model in `services/riskScoring.js` covers those, and this harness does not yet evaluate it.
- **Ghost hours are still only partly detectable.** Invented hours on a task that has some evidence, on a day with a believable total, look the same as real work to every rule here.
- **The daily total is simulated from our own assumptions** (`crunchDay`, `ghostOnTopOfRealDay`), so the gain from `DAILY_HOURS_LIMIT` depends on them. `UNSUPPORTED_HOURS` uses only data that was already in the simulation.
- The limits and scores of the two ghost-hours rules were fixed before this run and not tuned on the results. The simulated tasks are identical in the before and after rows.
- **Precision is moderate** because honest behaviour (forgotten evidence, end-of-sprint closing, tiny fixes after long debugging) also trips the rules. The pilot shows how often this happens for real.
- All probabilities are assumptions. Changing them changes the numbers; run the harness with different assumptions as a sensitivity analysis.

## Assumptions used

```json
{
  "tasksPerRun": 300,
  "fraudRate": 0.2,
  "codeTaskShare": 0.55,
  "honest": {
    "forgetsEvidence": 0.1,
    "veryFastTinyTask": 0.02,
    "endOfSprintBulkClose": 0.05,
    "unmergedAtClose": 0.08,
    "ciFailureAfterMerge": 0.06,
    "tinyFixLongDebugging": 0.05,
    "legitScreenshotReuse": 0.03,
    "wrongClockPhoto": 0.02,
    "hasExifPhoto": 0.3,
    "crunchDay": 0.03
  },
  "fraud": {
    "recycledImageResaved": 0.85,
    "recycledImageBitFlipRate": 0.05,
    "recycledHasOldExif": 0.4,
    "ghostNoEvidence": 0.5,
    "ghostOnTopOfRealDay": 0.5,
    "ghostNoPullRequest": 0.6,
    "bulkNoEvidence": 0.8,
    "bulkSeenInWindow": 0.85,
    "impersonationOnlyCodeTasks": true
  }
}
```
