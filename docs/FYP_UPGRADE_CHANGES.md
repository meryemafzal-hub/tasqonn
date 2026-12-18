# FYP upgrade: what changed and why

Written after the teachers' review ("equivalent to a basic semester project"). Work is on two branches: `week1-security-fixes` (security) and `fyp-upgrade` (research features, built on top of the first).

**Nothing below has been run against the real database.** The backend files were syntax-checked, linted for undefined names, and the pure logic is covered by 28 unit tests, but Prisma's engine could not be downloaded in the build environment, so no route was exercised end to end. Test everything (see the checklist at the end) before merging.

## 1. Security fixes (branch `week1-security-fixes`)

| Problem found | Fix |
|---|---|
| Real database password and JWT secret committed in `backend/env.txt` | File is now a template; **rotate both** (old values stay in git history) |
| Hardcoded fallback JWT secret | Server refuses to start without a `JWT_SECRET` of 32+ characters |
| Anyone could sign up as ADMIN | ADMIN cannot be requested at signup; the signup page no longer offers it |
| OTPs from `Math.random()` | `crypto.randomInt`; Google-login placeholder password from `crypto.randomBytes` |
| No rate limiting on login / OTP / reset | In-memory limiter, 10 attempts per 15 minutes per IP (`middleware/rateLimit.js`) |
| `/uploads` served evidence publicly | Static route removed; files only via `/api/evidence/:id/file` with team check |
| Most routes ignored team membership | Team-scoped checks on projects, teams, tasks, time logs, evidence, anomalies, sprints, reports, skills (`services/access.js`) |
| A supervisor could approve evidence on any team, or their own | Review limited to the task's team supervisors; own uploads cannot be reviewed |
| Socket.io broadcast every team's activity to everyone | Sockets need a token and join per-team rooms |
| CORS open to every origin | `CORS_ORIGIN` allow-list |
| User search could list every account | Search term of 2+ characters required |

## 2. Research features (branch `fyp-upgrade`)

**Verification**
- **GitHub integration** (`services/githubVerification.js`, `routes/github.js`): signed webhooks (HMAC-SHA256, constant-time compare) store pull requests and CI results; a PR is tied to a task by `TASK-<id>` in its title or branch. Flags: `GITHUB_AUTHOR_MISMATCH`, `GITHUB_PR_NOT_MERGED`, `GITHUB_CI_FAILING`, `GITHUB_TRIVIAL_DIFF`. Flags close automatically when the situation changes (for example the PR is merged later). Tasks with no linked PR are not judged, so non-code work is not penalised.
- **Perceptual hashing** (`services/evidenceAnalysis.js`): 64-bit dHash plus Hamming distance (threshold 6) catches a re-saved or resized screenshot reused on another task of the same team. Image decoding needs the optional `jimp` package (see "Open items"); without it only the SHA-256 check runs.
- **EXIF check**: a small dependency-free JPEG parser reads the date taken; a photo more than a day older than its task raises `EVIDENCE_PREDATES_TASK`.
- **`BULK_CLOSURE`**: 3+ tasks moved to DONE by one person within 10 minutes.
- **Optional enforcement**: per-project switch that blocks DONE until evidence exists (the landing page used to claim this; now it is real and optional).

**Scoring and explanation** (`services/riskScoring.js`, `routes/risk.js`)
- Task risk: open flags combined with a noisy-OR (one flag keeps its score, more flags raise it, never above 100).
- Member risk: five features (round-number hours, bursty logging, completed tasks without evidence, hours per evidence file, flags per completed task), scored against fixed caps and, in teams of 4+, against teammates with z-scores and the IQR fence. Team workload skew is the Gini coefficient. Every score comes with plain-language reasons. Shown to supervisors in the project's **Risk & Integrity** tab.
- Flags now store `score` and `details` (the numbers behind the message).
- No machine-learning model was added. Isolation forest / logistic regression remain optional future work, and would need labelled pilot data first.

**Engineering rigor**
- **Hash-chained audit log** (`services/audit.js`): every entry stores the hash of the previous one; `GET /api/audit/verify` (ADMIN) reports the first tampered row. Records uploads, reviews, status changes, flags, GitHub events.
- **Background jobs** (`services/jobQueue.js`): perceptual hashing, EXIF and GitHub checks run after the HTTP response. It is an in-process queue (lost on restart), which is fine for this scale and should be described as such.
- **Rules as pure functions** (`services/rules.js`) shared by the app and the evaluation harness.
- **Tests and CI**: 28 unit tests (`npm test`, Node's built-in runner) and `.github/workflows/ci.yml` (syntax check, tests, harness run).

**Evaluation**
- `backend/eval/run.js` (`npm run eval`): injected-anomaly experiment, 30 runs x 300 tasks, four fraud types, compared with the original rules and a commit-count baseline. Output in `docs/EVALUATION_RESULTS.md`. In this simulation the proposed rules reached recall about 0.86 (any rule) / 0.68 (score >= 50) against 0.43 for the original rules, with precision around 0.4 to 0.46. **These are simulated results from our own assumptions** and the file says so; the circularity is explained there. Ghost hours is the weak spot at task level.
- `docs/EVALUATION_PROTOCOL.md`: pilot design, injected-anomaly sessions, baselines, peer-rating agreement, SUS.
- Supervisors can now mark a resolved flag `TRUE_POSITIVE` / `FALSE_POSITIVE` (API field `resolution`), and `eval/pilot-report.js` turns those verdicts into per-rule precision.

## 3. Honesty fixes
- Landing page: removed the invented testimonials, company names and statistics; replaced the hero numbers with facts about the product; replaced the false "tasks cannot be moved to Done without evidence" claim with an accurate one. New section `components/landing/integrity.jsx` lists what is actually checked.
- `README.md` and `CLAUDE.md` rewritten to match the code (PostgreSQL, sprints, skills, reports, 2FA are all present). `docs/TasqOn_FYP_Part1_Report.md` is the submitted Part 1 report and was left as it was; it still describes the SQLite MVP.

## 4. Open items and things to know
1. **`jimp` was not installed.** An automatic safety check blocked the install, so I did not retry it. Without it perceptual hashing silently does nothing. To enable: `cd backend && npm install jimp` (pure JavaScript). Your `CLAUDE.md` rule says to ask before adding dependencies, so this is your decision.
2. **Schema changes** (all additive): new columns on User, Project, EvidenceFile, AnomalyLog; new tables `GithubPullRequest` and `AuditLog`; new `AnomalyType` values. Apply with `npx prisma db push`.
3. **Not done:** the real pilot (needs people and three weeks); a member-level evaluation in the harness; Cloudinary files are still public to anyone with the URL (needs authenticated delivery); the frontend was parse-checked only, not built or opened in a browser; `eval/pilot-report.js` is untested; no new demo data in `seed.js`.
4. **Rotate the Supabase password and `JWT_SECRET`.**
5. A Python service was not needed; everything runs in Node, so the stack is unchanged apart from the optional `jimp`.

## 5. Test checklist before merging
1. `cd backend && cp env.txt .env`, fill in values, `npx prisma db push`, `npm run seed`, `npm run dev`. Server must start; remove `JWT_SECRET` and it must refuse.
2. Sign up: Member and Supervisor work; sending `role: "ADMIN"` returns 403.
3. As a Member of one team, try opening another team's project, task, evidence file: expect 403.
4. Upload evidence as the assignee; as a supervisor of another team try to approve it: 403. As the right supervisor: 200; approve your own upload: 403.
5. Project settings: set `owner/repo`, copy the secret; send a test delivery from GitHub (or `curl` with an HMAC signature); a bad signature must return 401.
6. Open a PR titled `TASK-<id> ...` by someone else, move the task to DONE: expect `GITHUB_AUTHOR_MISMATCH` after a moment.
7. Move 3 tasks to DONE within 10 minutes: `BULK_CLOSURE`.
8. `GET /api/audit/verify` as ADMIN returns `valid: true`; edit one audit row in the database and it must report the broken id.
9. Open the **Risk & Integrity** tab as a supervisor; the dashboard shows the GitHub username card.
10. `cd backend && npm test && npm run eval`.

## 6. Integrity fixes (branch `fix-integrity-gaps`)

| Gap | Fix |
|---|---|
| The UI never sent a verdict when closing a flag, so no precision data was collected | Two buttons, **Real issue** / **False alarm**, send `TRUE_POSITIVE` / `FALSE_POSITIVE` |
| Exact duplicates were saved without a score and added nothing to task risk | The app now calls the same `ruleExactDuplicate` as the evaluation harness (score 85) |
| Rejected files still counted as evidence | Only PENDING / APPROVED count (`services/evidenceRules.js`); rejecting the last valid file of a DONE task raises `NO_EVIDENCE` |
| Story points could not be set; burndown used `updatedAt` | `storyPoints` (1-100) on create and edit; new `Task.completedAt`; burndown maths moved to `services/burndown.js` |
| "Commit link" needed a file upload | Paste an https link to a commit or pull/merge request; reused links are caught like reused files |
| Google login skipped 2FA and could accept another app's token | It asks for the emailed code, and is refused unless `GOOGLE_CLIENT_ID` is set |

**After pulling:** run `npx prisma db push` (adds `Task.completedAt`). To repair rows saved before this
change without re-seeding, run this once in the database:

```sql
UPDATE "Task" SET "completedAt" = "updatedAt" WHERE status = 'DONE' AND "completedAt" IS NULL;
UPDATE "AnomalyLog" SET score = 85 WHERE type = 'DUPLICATE_UPLOAD' AND score IS NULL;
```

## 7. Rejection reasons and flag appeals (branch `rejection-reasons-and-appeals`)

- **Rejection reason:** `PATCH /api/evidence/:id/reject` needs `{ reason }` (5-500 characters). It is stored in `EvidenceFile.rejectionReason` and shown to the member on the task and the dashboard.
- **Appeal:** `POST /api/anomalies/:id/appeal` with `{ text }`. Only the task's assignee, only while the flag is open, once per flag. It does not close the flag or change its score; the supervisor still decides, and the member sees the outcome.
- Both are written to the audit log. `eval/pilot-report.js` also reports how many appeals were accepted.

**After pulling:** run `npx prisma db push` (adds `rejectionReason`, `appealText`, `appealedAt`).

## 8. Ghost-hours rules (branch `ghost-hours-rules`)

- **`DAILY_HOURS_LIMIT`:** more than 12h claimed for one day, over all tasks (score 55); more than 16h scores 80. Each time log now has a `workDate`, so someone who enters a whole week of honest hours on Friday is not flagged. One log cannot be over 24h.
- **`UNSUPPORTED_HOURS`:** 4h or more on a DONE task with no evidence and no linked pull request (score 45). It closes by itself when evidence or a pull request appears.
- **Simulated result** at risk score >= 50: GHOST_HOURS recall 0.09 -> 0.59, overall recall 0.68 -> 0.83, precision 0.46 -> 0.44, F1 0.54 -> 0.57. The limits and scores were fixed before the run. See the limitations in `EVALUATION_RESULTS.md`.

**After pulling:** run `npx prisma db push` (adds `TimeLog.workDate` and two `AnomalyType` values).

## 9. Notifications (branch `notifications`)

- New `Notification` table and `/api/notifications` routes; each user only ever sees their own.
- Members are told about: a task assigned to them, a deadline within a day, evidence approved or rejected (with the reason), a flag on their task, and the decision on it.
- Supervisors are told about: evidence to review and appeals. If the only supervisor is the one involved, the admins are told instead.
- Nobody is notified about their own action. A notification that fails to save never blocks the action itself.
- Pushed live through Socket.io to a private room per user. Clicking one opens the task.

**After pulling:** run `npx prisma db push` (adds the `Notification` table).

## 10. Comments on tasks (branch `task-comments`)

First item from the Trello gap analysis.

- **Schema:** new `Comment` table (taskId, userId, text, createdAt). Apply with `npx prisma db push`.
- **API:** `POST /api/comments` with `{ taskId, text }` (1-2000 characters, anyone in the task's team); `DELETE /api/comments/:id` (the author, or a supervisor of the team). Comments come back with `GET /api/tasks/:id`, and `GET /api/tasks` adds `commentCount`.
- **Notifications:** `TASK_COMMENT` goes to the assignee and everyone who commented before, never to the writer.
- **Audit:** `comment.created` and `comment.deleted`; the deleted text is kept in the audit payload.
- **Pure helpers** in `services/comments.js`, tested in `tests/comments.test.js`.
- Comments cannot be edited, on purpose: a comment can be part of the record around a flag or an appeal.

## 11. Normalised skill auto-assignment (branch `normalised-auto-assign`)

The old score was `Σ 10 × skill level − 3 × open tasks`. Its weights had no source, and the two terms were on different scales, so how much workload mattered changed with the number of required skills.

The new score is a **weighted sum model** (Fishburn, 1967), also called simple additive weighting, over two criteria normalised to 0..1:

```
skillMatch(m) = Σ m's levels in the required skills / (5 × number of required skills)
load(m)       = open tasks of m / most open tasks of anyone in the team
score(m)      = 0.7 × skillMatch(m) − 0.3 × load(m)
```

- Ties go to fewer open tasks, then the lower user id, so the result never depends on list order.
- A task with no required skills is given to the least-loaded member.
- Skill levels must be whole numbers from 1 to 5 (`POST /api/skills/user` now refuses others; old values outside the range are clamped).
- The response adds `reason` (shown in the toast) and `ranking` (every member's skill match, load and score). The audit entry stores the winner's numbers.
- Pure function in `services/autoAssign.js`, tested in `tests/autoAssign.test.js`. The weight `W_SKILL` can be passed in, so the evaluation can try 0.5 / 0.7 / 0.9.

## 12. Anomaly rule fixes (branch `fix-anomaly-rules`)

The rule functions in `services/rules.js` were right, but the code that gathers their inputs from the database had four faults. The evaluation harness calls the rule functions directly, so it could not see them; its results are unchanged.

| Rule | Fault | Fix |
|---|---|---|
| `BULK_CLOSURE` | Counted "moved to DONE" entries, so moving one task to DONE three times counted as three closed tasks | Counts **distinct tasks** (`countDistinctTasks`), from the status history |
| `BULK_CLOSURE`, `IDLE_MEMBER` | Matched people by **name** in the activity feed; names are not unique | Match by **user id**: status changes (`changedById`), time logs, timers, evidence uploads. Only a person's own moves count for bulk closure, not GitHub or automation moves |
| `IDLE_MEMBER` | Flagged a member for a task assigned to them that same day | Only tasks **held for 7+ days** count. New column `Task.assignedAt`, set on create and on every reassignment (manual or auto-assign); older tasks fall back to `createdAt`. The flag goes on the task held longest and says for how long |
| `DUPLICATE_UPLOAD` (exact) | Compared files across **all teams**, and the message showed another team's task number | Limited to the same team, like the near-duplicate check |

- `ruleIdleMember` is a new pure function; tests in `tests/anomalyRules.test.js`.
- **After pulling:** run `npx prisma db push` (adds `Task.assignedAt`). Open `IDLE_MEMBER` flags raised under the old rule stay open until a supervisor closes them.

## 13. Checklists on tasks (branch `task-checklists`)

Second item from the Trello gap analysis.

- **Schema:** new `ChecklistItem` table (taskId, text, done, position, doneAt, createdAt). Apply with `npx prisma db push`.
- **API:** `POST /api/checklist` with `{ taskId, text }` (1-300 characters, added at the end); `PATCH /api/checklist/:id` with `{ done }` or `{ text }`; `DELETE /api/checklist/:id`. Only the task's assignee or a supervisor of its team may change a checklist; anyone in the team can see it. Items come back with `GET /api/tasks/:id` in order, and `GET /api/tasks` adds `checklist: { done, total }`.
- **Screen:** a Checklist section under the description with a progress bar; the card shows `done/total`, green when complete.
- Ticking items does not move the task or count as evidence: a checklist is for planning, not proof of work.
- **Pure helpers** in `services/checklist.js`, tested in `tests/checklist.test.js`.

## 14. Labels and board filters (branch `task-labels`)

Third item from the Trello gap analysis.

- **Schema:** new `Label` table (projectId, name, color; names unique per project) and `TaskLabel` join table. Apply with `npx prisma db push`.
- **API:** `GET /api/labels?projectId=`; `POST /api/labels` with `{ projectId, name, color }`; `PATCH` and `DELETE /api/labels/:id`; `PUT /api/labels/task/:taskId` with `{ labelIds }` sets exactly those labels. Anyone in the team can see labels; only a supervisor of the team can create, change or put them on tasks, the same rule as for other task fields. A task may only carry labels of its own project. Tasks come back with `labels: [{ id, name, color }]`.
- **Colours:** a fixed set of nine (`LABEL_COLORS` in `services/labels.js`, mapped to Tailwind classes in `frontend/lib/labels.js`).
- **Screen:** label chips on cards; a Labels row in the task dialog where a supervisor clicks labels on and off or creates a new one. Renaming and deleting a label exist in the API only for now.
- **Filter bar** above the Board and Calendar tabs: search (title, description or `#id`), assignee (or unassigned), label, priority, and due date (overdue, due in 7 days, no due date). It only changes what is shown; the header numbers still count every task. Filter logic is a plain function, `matchesFilter` in `frontend/lib/labels.js`.
- **Pure helpers** in `services/labels.js`, tested in `tests/labels.test.js`.

