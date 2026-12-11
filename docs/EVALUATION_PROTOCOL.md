# Evaluation protocol

This is the plan for the evidence a thesis needs: does the verification work, and do people find it usable? The synthetic experiment in `docs/EVALUATION_RESULTS.md` only checks the pipeline; **this protocol produces the real results.**

## Research questions

1. **RQ1.** Does automated verification (GitHub, perceptual hashing, EXIF, scoring) detect fake or inflated completions better than the original rules and better than commit counts alone?
2. **RQ2.** How often do the flags bother honest students (false positives)?
3. **RQ3.** Do the member risk scores agree with how teammates rate each other's contribution?
4. **RQ4.** Do supervisors find the explanations usable?

## Participants

3 to 5 real student teams (3 to 5 members each), 2 to 3 weeks, working on actual course or FYP tasks in TasqOn. Get the supervisor's and students' informed consent: tell them what is logged (including the audit log) and that data is anonymised for the report.

Start recruiting now. The pilot needs about three weeks of real use, so it must begin by early January to finish before the February final.

## Setup per team

1. Supervisor creates the team and project, connects the GitHub repo (README, *Connecting GitHub*), and members add their GitHub usernames.
2. Agree the PR convention: `TASK-<id>` in the PR title or branch name.
3. Leave `enforceEvidence` **off** during the pilot so the system observes rather than blocks.

## Measurements

### A. Precision from real supervisor verdicts (RQ2)
Supervisors resolve every flag as `TRUE_POSITIVE` or `FALSE_POSITIVE`. After the pilot run:

```bash
cd backend && node eval/pilot-report.js
```

This prints precision per rule. Report the number of flags per team per week as the "annoyance" cost.

### B. Recall with injected anomalies (RQ1)
Recall needs known ground truth, so create it. In week 2, each team (with the supervisor's knowledge, outside the real tasks) runs a scripted session:

| Injection | How |
|---|---|
| Fake evidence | Upload a screenshot from another task after resizing and re-saving it |
| Ghost hours | Log 6 to 8 whole-number hours in a burst on a task with no commits |
| Bulk close | Move 4 untouched tasks to DONE within 5 minutes |
| Impersonation | Link a PR written by a teammate to your own task |
| Old photo | Upload a photo whose EXIF date is before the task existed |

Record each injected item in a spreadsheet (task id, type, time). Recall = injected items that produced a flag / injected items. Use clearly named test tasks and delete or label them afterwards so they do not pollute the precision numbers.

### C. Baselines (RQ1)
Compute for the same period, on the same tasks:
- **B0, original rules:** `NO_EVIDENCE`, `SPEED_ANOMALY`, SHA-256 duplicate only (these flags are still stored with their type).
- **B1, commit counts:** flag a code task with no merged PR or a trivial diff.
- **Proposed:** all rules, and the combined risk score at the threshold fixed beforehand (50).

Report precision, recall and F1 for each, with the number of injected items so readers can judge the sample size. Do not tune thresholds on the pilot data; if you must, tune on one team and report on the others.

### D. Agreement with peer evaluation (RQ3)
At the end of the pilot, each student rates every teammate's contribution from 1 to 5 (anonymous form). Compute Spearman's rank correlation between the member risk score (inverted) or the contribution ranking and the mean peer rating, per team. With 3 to 5 people per team the sample is tiny: report it as exploratory, not significant.

### E. Usability (RQ4)
Supervisors and students each fill in the standard **System Usability Scale (SUS)**, 10 items, 1 to 5. Score: for odd items subtract 1 from the answer; for even items subtract the answer from 5; add everything and multiply by 2.5 (range 0 to 100; about 68 is the average). Add three open questions: *Was a flag ever unfair? Did the reason shown help you decide? What was missing?*

## Reporting checklist

- State the assumptions of the synthetic experiment and its circularity (see its Limitations section).
- Give sample sizes everywhere. A handful of teams supports "evidence consistent with", not "proves".
- Report false positives as honestly as detections.
- Describe threats to validity: students knew they were being observed, injected cases are not real cheating, small teams, one institution.
- Say that perceptual hashing needs the optional `jimp` package and state whether it was installed during the pilot.

## Ethics

Anonymise names in the report. Make clear to participants that flags are prompts for a conversation, not grades. Delete pilot data after the thesis is marked, if the university requires it.
