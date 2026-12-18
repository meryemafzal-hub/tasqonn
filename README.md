# TasqOn

**Task, Team & Workload Management — with built-in evidence-of-work verification and anomaly detection.**

TasqOn is a Trello/Jira-style project manager for student and small teams, with one twist that sets it apart: every unit of work can be backed by uploaded **evidence** (screenshots, documents, commit links, videos) that a supervisor approves or rejects, and the system automatically **verifies** that evidence and **flags anomalies** with an explanation of why.

**Research focus:** automated verification of task-completion evidence with explainable anomaly scoring, evaluated against injected ground truth and a pilot study. See [docs/EVALUATION_PROTOCOL.md](docs/EVALUATION_PROTOCOL.md) and [docs/EVALUATION_RESULTS.md](docs/EVALUATION_RESULTS.md).

---

## Tech Stack

**Backend**
- Node.js + Express.js
- Prisma ORM + PostgreSQL (Supabase); see `backend/prisma/schema.prisma`
- JWT auth (`jsonwebtoken`) + `bcryptjs`, email OTP / 2FA via Nodemailer
- Multer uploads, stored on Cloudinary when configured, otherwise in `backend/uploads/` (never served statically)
- Socket.io: authenticated, one room per team, used for the live activity feed
- GitHub webhooks (HMAC-verified) for pull-request / CI evidence
- Node's built-in test runner (`npm test`), no extra test dependency
- JavaScript (no TypeScript)

**Frontend**
- Next.js (App Router, JavaScript, no `src/`)
- React 19 + Tailwind CSS v4
- shadcn/ui + Radix/Base UI primitives, Lucide icons
- Recharts (charts), Framer Motion (animation)
- `@dnd-kit/core` (Kanban drag-and-drop)
- axios, clsx, tailwind-merge

---

## Setup

> **Ports:** backend runs on **5001** and frontend on **3000**.
> (Port 5000 is avoided because macOS AirPlay Receiver occupies it.)

**Backend**
```bash
cd backend
cp env.txt .env         # then edit .env: DATABASE_URL, a 32+ character JWT_SECRET, CORS_ORIGIN
npm install
npx prisma db push      # create / update the schema (adds new columns and tables safely)
npm run seed            # load demo data (idempotent — safe to re-run)
npm run dev             # http://localhost:5001
```

The server refuses to start without a `JWT_SECRET` of at least 32 characters. Generate one with
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

**Tests and evaluation** (no database needed)
```bash
cd backend
npm test                # unit tests for the verification, scoring and audit logic
npm run eval            # injected-anomaly experiment -> docs/EVALUATION_RESULTS.md
```

**Optional: perceptual image hashing.** Decoding images needs the `jimp` package, which is not
installed by default. Without it the app still runs and only the exact (SHA-256) duplicate check
applies. To enable near-duplicate detection run `npm install jimp` in `backend/`.

**Frontend** (in a second terminal)
```bash
cd frontend
npm install
npm run dev             # http://localhost:3000
```

Open http://localhost:3000 and log in with a demo account below.

> The seed is self-clearing, so `npm run seed` can be re-run any time to reset
> the demo data. (The `prisma db push --force-reset` flow also works but Prisma
> requires an extra confirmation for that destructive command.)

---

## Demo Credentials

| Role | Email | Password | Team |
|------|-------|----------|------|
| ADMIN | `admin@tasqon.com` | `admin123` | — |
| SUPERVISOR | `sara@tasqon.com` | `password123` | Web Team |
| SUPERVISOR | `ali@tasqon.com` | `password123` | Mobile Team |
| MEMBER | `hamza@tasqon.com` | `password123` | Web Team |
| MEMBER | `ayesha@tasqon.com` | `password123` | Web Team |
| MEMBER | `bilal@tasqon.com` | `password123` | Mobile Team |
| MEMBER | `zainab@tasqon.com` | `password123` | Mobile Team |

A full click-by-click walkthrough for the defense is in **[docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md)**.

---

## Features

**Core**
- Auth: signup / login, JWT, email OTP, optional 2FA, role-based middleware (ADMIN / SUPERVISOR / MEMBER). ADMIN accounts cannot be self-registered.
- Teams, team members, projects, tasks with team-scoped access control
- Kanban board with drag-and-drop, sprints and burndown, skills and auto-assignment, CSV / PDF reports
- Skill-based auto-assignment: a weighted sum model over two normalised criteria, `0.7 × skill match − 0.3 × workload` (skill levels 1-5; workload relative to the busiest team member). The supervisor sees why the person was chosen
- Time logging, evidence upload with supervisor approve / reject (nobody can review their own evidence)
- Comments on tasks: anyone in the team can comment; the assignee and earlier commenters are notified; the author or a team supervisor can delete a comment (the deleted text stays in the audit log). The card shows the comment count
- Checklists on tasks: the assignee or a team supervisor adds, ticks and deletes items; the rest of the team can see them. The task dialog shows a progress bar and the card shows `done/total`
- Labels and board filters: each project has coloured labels that supervisors create and put on tasks; a filter bar above the board and calendar narrows tasks by text, assignee, label, priority and due date

**Verification and integrity**
- Rules: `NO_EVIDENCE`, `SPEED_ANOMALY`, `DUPLICATE_UPLOAD` (exact SHA-256 and perceptual near-duplicate), `IDLE_MEMBER`, `BULK_CLOSURE`, `EVIDENCE_PREDATES_TASK` (EXIF date), `DAILY_HOURS_LIMIT` (over 12h claimed for one day), `UNSUPPORTED_HOURS` (4h+ on a finished task with no evidence and no pull request)
- GitHub: PR author vs assignee, unmerged PR, failing CI, trivial diff vs hours logged
- Optional per-project switch: evidence required before a task can be marked DONE
- Explainable risk scores per task and per member (z-score / IQR / Gini), shown in the project's *Risk & Integrity* tab
- Rejecting evidence needs a reason, which the member sees before uploading again
- A member can appeal a flag on their own task once; the supervisor reads the explanation before deciding
- Bell notifications, live: new tasks, deadlines, evidence to review and its result, flags, appeals and decisions
- Nobody can close a flag on their own task; another supervisor or an admin must do it
- Supervisors close each flag as *Real issue* or *False alarm* (stored as `TRUE_POSITIVE` / `FALSE_POSITIVE`), which gives real precision data for the pilot
- Hash-chained audit log (`GET /api/audit/verify`, ADMIN only)
- Slow checks run in a background job queue, so uploads stay fast

**Flow, time and automation**
- Status history: every column change is stored (`TaskStatusChange`), shown in the task dialog with who or what moved it (a person, GitHub or a rule)
- *Flow* tab: average lead time (created → Done), cycle time (work started → Done), average time per column, the tasks waiting longest, and a cumulative flow diagram from daily snapshots (`StatusSnapshot`). Tasks created before history existed are left out rather than guessed
- `SPEED_ANOMALY` also fires when a task with a full history spent under 5 minutes In Progress with almost no hours logged
- *My Tasks* page: everything assigned to you across all your teams, grouped by due date
- *Calendar* tab: read-only month view of the board by due date
- Start/stop timer on a task: stopping it logs the measured time (`source: "TIMER"`); under a minute is not logged, over 16h is refused as forgotten. `DAILY_HOURS_LIMIT` and `UNSUPPORTED_HOURS` say how many hours were timed vs typed in
- GitHub: opening a pull request for `TASK-<id>` moves the task to In Review. A merge never moves a task to Done
- Fixed automation rules, switchable per project in *Risk & Integrity*: approved evidence on an In Review task → Done; rejected evidence (none left) → back to In Progress; timer started on To Do → In Progress; moved to In Review → supervisors notified

**Connecting GitHub**
1. A supervisor opens a project, then *Risk & Integrity*, enters `owner/repo` and saves. A webhook secret is shown once.
2. In the GitHub repo: Settings, Webhooks, payload URL `https://<backend>/api/github/webhook/<projectId>`, content type `application/json`, the secret, events *Pull requests* and *Check suites*.
3. Each member saves their GitHub username on the dashboard.
4. Put `TASK-<id>` in the PR title or branch name to link it to a task.
5. Opening (or marking ready) a linked PR moves the task to In Review. Moving it to Done still needs evidence and a person.

---

## Module Ownership

| Owner | Modules |
|-------|---------|
| **Mariam** | Core setup, authentication, users/teams, tasks & the Kanban board |
| **Taha** | Time logging, per-member summaries, the supervisor & member dashboards |
| **Waleed** | Evidence upload/review pipeline and the anomaly detection service |

---

## Documentation

| File | What it is |
|------|------------|
| [docs/FYP_UPGRADE_CHANGES.md](docs/FYP_UPGRADE_CHANGES.md) | Everything changed after the teachers' review, and what is still open |
| [docs/EVALUATION_PROTOCOL.md](docs/EVALUATION_PROTOCOL.md) | Pilot study, SUS survey and measurement plan |
| [docs/EVALUATION_RESULTS.md](docs/EVALUATION_RESULTS.md) | Output of the synthetic injected-anomaly experiment (with its limitations) |
| docs/TasqOn_FYP_Part1_Report.md | The Part 1 report as submitted (describes the earlier SQLite MVP) |
