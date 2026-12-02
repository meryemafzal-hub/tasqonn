# TasqOn

**Task, Team & Workload Management — with built-in evidence-of-work verification and anomaly detection.**

TasqOn is a Trello/Jira-style project manager for student and small teams, with one twist that sets it apart: every unit of work can be backed by uploaded **evidence** (screenshots, documents, commit links, videos) that a supervisor approves or rejects, and the system automatically **flags anomalies** — starting with tasks marked *Done* without any proof of work.

This repository is **FYP Part 1** (the MVP slice). See the scope statement at the bottom.

---

## Tech Stack

**Backend**
- Node.js + Express.js
- Prisma ORM + SQLite (`file:./dev.db`)
- JWT auth (`jsonwebtoken`) + `bcryptjs`
- Multer for local file uploads (`backend/uploads/`)
- Socket.io (installed; real-time feed is Part 2)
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
npm install
npx prisma db push      # create the SQLite schema
npm run seed            # load demo data (idempotent — safe to re-run)
npm run dev             # http://localhost:5001
```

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

## Features (Part 1 MVP)

- Auth: signup / login, JWT, role-based middleware (ADMIN / SUPERVISOR / MEMBER)
- Teams, team members, projects, tasks — full CRUD with role rules
- Kanban board (TODO → IN_PROGRESS → IN_REVIEW → DONE) with drag-and-drop
- Time logging per task + per-member hours summary
- Evidence upload (local storage) with supervisor approve / reject
- Anomaly rule **NO_EVIDENCE**: a task marked *Done* with zero evidence is auto-flagged; uploading evidence auto-resolves it
- Supervisor dashboard: stat cards, hours-per-member bar chart (colour-coded), active-anomaly panel, recent-activity feed
- Member dashboard: my open tasks, hours this week, my recent evidence
- Seed script with realistic demo data

---

## Module Ownership

| Owner | Modules |
|-------|---------|
| **Mariam** | Core setup, authentication, users/teams, tasks & the Kanban board |
| **Taha** | Time logging, per-member summaries, the supervisor & member dashboards |
| **Waleed** | Evidence upload/review pipeline and the anomaly detection service |

---

## FYP Scope

**Part 1 (this repo)** delivers the MVP above: the auth + team/project/task core, the
Kanban board, and the novel **evidence + anomaly loop** with a reporting dashboard.

**Part 2 (roadmap — intentionally not built yet):**
- Additional anomaly rules: `FAKE_PROGRESS`, `SPEED_ANOMALY`, `DUPLICATE_UPLOAD`, `IDLE_MEMBER`
- Sprints, backlog and burndown charts
- Skills module + skill-based auto-assignment
- PDF / CSV report generation
- `WorkloadSnapshot` cron jobs
- Real-time Socket.io activity feed
- Password reset, OAuth, 2FA
- Cloud file storage (S3 / Firebase)
