# TasqOn — Task Management with Proof of Work

**Final Year Project — Part 1 Report (Approximately 35% Implementation)**

**Project Team**
- Mariam — Core Platform, Authentication, Tasks & Kanban Board
- Taha — Time Logging & Dashboards
- Waleed — Evidence Upload & Anomaly Detection

**Date:** 13 July 2026
**Supervisor:** __________________
**Institution:** __________________

---

## Table of Contents

1. Executive Summary
2. Problem Statement
3. Objectives
4. Scope
5. Technology Stack
6. System Architecture
7. Database Design
8. Epics and User Stories
9. UI / UX Design
10. Flow Diagrams
11. API Specification
12. Implementation Highlights
13. Testing & Verification
14. Challenges & Learnings
15. Part 2 Roadmap
16. Risk Register
17. Conclusion
18. Appendices

---

## 1. Executive Summary

TasqOn is a task, team, and workload management platform in the mould of Trello or Jira, built around one structural difference: a task cannot be trusted as "done" on the strength of a status change alone. Every completed task is expected to carry uploaded evidence — a screenshot, a document, a commit link, or a video — which a supervisor reviews and approves or rejects. Tasks that are marked Done without any such evidence are automatically flagged by a rule-based anomaly detector, giving supervisors a lightweight, always-on check on reported progress without requiring them to audit every task by hand.

General-purpose project trackers (Trello, Jira, Asana) are built to organise work, not to verify it: a card moved to "Done" is taken at face value. In a student team, remote team, or any setting where a supervisor cannot observe work directly, this creates a trust gap between what is reported and what was actually produced. TasqOn closes that specific gap. The novelty of the project is not the Kanban board itself — it is the evidence-first task closure model and the anomaly detection layer built on top of it.

This report documents Part 1 of the FYP, representing approximately 35% of the total planned implementation. Part 1 delivers a complete, working accountability loop end to end: a supervisor creates a team and project, assigns tasks, a member works the task on a drag-and-drop Kanban board, logs time against it, and — when marking it Done — is expected to have already attached evidence. If they have not, the system raises a NO_EVIDENCE anomaly automatically; uploading evidence afterwards resolves it automatically. A supervisor dashboard surfaces team-wide stats, an hours-per-member chart, and the list of active anomalies. What is deliberately deferred to Part 2 — sprints and burndown charts, a skills/auto-assignment module, PDF/CSV reporting, additional anomaly rules, a real-time activity feed, and cloud storage — is listed in Section 4.2.

---

## 2. Problem Statement

Established task management tools such as Trello, Jira, and Asana are optimised for organising and visualising workflow: boards, columns, assignees, and due dates. None of them verify that the work behind a status change actually happened. A task card moved into a "Done" column is, structurally, just a database row with an updated status field — there is no requirement, prompt, or check attached to that transition.

In practice this produces a trust gap between reported progress and real progress. A supervisor reviewing a board sees a set of green checkmarks and status labels, not evidence. Inflated or premature status updates go unnoticed until a deadline is missed or a deliverable is found incomplete, at which point the cost of finding out is highest. Existing tools offer no built-in mechanism to catch this earlier, and bolting on manual verification (screenshots pasted into a chat, ad hoc check-ins) does not scale and leaves no queryable record.

TasqOn addresses this directly by making evidence upload a first-class part of the task lifecycle rather than an afterthought, and by adding a lightweight, automated anomaly detection layer that flags the specific case that matters most in Part 1: a task closed with zero evidence attached. The result is a workflow tool that still looks and behaves like a Kanban board, but where "done" carries an audit trail and unverified completions surface themselves instead of requiring a supervisor to go looking for them.

---

## 3. Objectives

Part 1 was scoped against seven measurable objectives:

1. Deliver a working proof-of-concept covering the core accountability loop end to end — from task creation through to evidence-backed completion.
2. Implement role-based authentication with three roles (Admin, Supervisor, Member) and enforce role rules server-side.
3. Build a Kanban-style task board with drag-and-drop status transitions across four columns.
4. Enable evidence upload against tasks, with a supervisor approve/reject workflow.
5. Implement one working anomaly detection rule (NO_EVIDENCE) with automatic creation and automatic resolution.
6. Provide a supervisor dashboard with workload visualisation (stats, an hours-per-member chart, and an active-anomalies panel).
7. Produce a demo-ready seed dataset and a documented, repeatable demo flow for the FYP defense.

---

## 4. Scope

### 4.1 In Scope (Part 1)

Every row below is implemented in the current codebase and traceable to a specific route, service, or page.

| Feature | Status |
|---|---|
| Signup / login with JWT issuance | Implemented — backend/routes/auth.js |
| Role-based access control (Admin / Supervisor / Member) | Implemented — backend/middleware/auth.js |
| Team creation + membership management | Implemented — backend/routes/teams.js |
| Project creation under a team | Implemented — backend/routes/projects.js |
| Task CRUD with role-scoped update rules | Implemented — backend/routes/tasks.js |
| Kanban board with drag-and-drop status changes | Implemented — frontend/app/projects/[projectId]/page.js |
| Time logging against tasks + per-project summary | Implemented — backend/routes/timelogs.js |
| Evidence upload (local storage) with type tagging | Implemented — backend/routes/evidence.js |
| Supervisor evidence approve / reject workflow | Implemented — backend/routes/evidence.js |
| NO_EVIDENCE anomaly rule (auto-create, auto-resolve) | Implemented — backend/services/anomalyService.js |
| Supervisor dashboard (stats, hours chart, anomalies, activity) | Implemented — backend/routes/dashboard.js, frontend/components/dashboard/SupervisorDashboard.jsx |
| Member dashboard (open tasks, hours this week, recent evidence) | Implemented — frontend/components/dashboard/MemberDashboard.jsx |
| Lightweight activity feed (status changes, uploads) | Implemented — ActivityLog model, backend/routes/dashboard.js |
| Seed script with realistic demo data | Implemented — backend/prisma/seed.js |
| Loading / empty / error states across all data views | Implemented — components/skeletons, EmptyState, ErrorState |

### 4.2 Out of Scope (Part 2)

The following are explicitly deferred and are not present anywhere in the current codebase:

- Sprints, backlog management, and burndown/velocity charts
- Skills module and skill-based auto-assignment of tasks
- PDF / CSV report generation
- Additional anomaly rules: FAKE_PROGRESS, SPEED_ANOMALY, DUPLICATE_UPLOAD, IDLE_MEMBER
- WorkloadSnapshot scheduled/cron jobs
- Password reset, OAuth sign-in, and two-factor authentication
- Real-time Socket.io activity feed (the library is installed and a bare connection handler exists in server.js, but no events are emitted to clients)
- Cloud file storage for evidence (S3 / Firebase) — Part 1 uses local disk storage only

### 4.3 Assumptions and Constraints

- Single-tenant, single-server deployment — no multi-tenancy or horizontal scaling in Part 1.
- SQLite is used as the database for Part 1 (file-based, zero-config); a migration to PostgreSQL is planned for Part 2 to support concurrent writes at scale.
- Evidence files are stored on local disk under backend/uploads/; there is no size-based rotation or cloud offload in Part 1.
- The application targets modern evergreen browsers (latest Chrome, Safari, Firefox) — no legacy browser support was tested or targeted.

---

## 5. Technology Stack

Versions below are read directly from package.json and the installed node_modules in both backend and frontend — they are exact, not approximated. **Note:** the project's internal stack guide (CLAUDE.md) documents "Next.js 15" and "Radix UI primitives" as the locked stack; the as-built code runs **Next.js 16.2.10** and uses **Base UI** (`@base-ui/react`) for unstyled primitives, with `@radix-ui/react-slot` used only for the Slot composition pattern inside the shared form component. This report describes the code as it actually exists.

### 5.1 Backend

| Library | Version | Purpose |
|---|---|---|
| express | 5.2.1 | HTTP server and routing |
| @prisma/client / prisma | 6.19.3 | ORM client + CLI/migrations |
| bcryptjs | 3.0.3 | Password hashing |
| jsonwebtoken | 9.0.3 | JWT signing/verification |
| multer | 2.2.0 | Multipart file upload handling |
| socket.io | 4.8.3 | Installed for Part 2 real-time feed; not wired to events in Part 1 |
| cors | 2.8.6 | Cross-origin request handling |
| dotenv | 17.4.2 | Environment variable loading |
| nodemon | 3.1.14 | Dev-only auto-restart |

### 5.2 Frontend

| Library | Version | Purpose |
|---|---|---|
| next | 16.2.10 | App Router framework (SSR/CSR, routing, bundling) |
| react / react-dom | 19.2.4 | UI runtime |
| @dnd-kit/core | 6.3.1 | Kanban drag-and-drop with keyboard support |
| @base-ui/react | 1.6.0 | Unstyled accessible primitives (Dialog, Select, Menu, etc.) |
| @radix-ui/react-slot | 1.3.0 | Slot/render-prop composition for the Form primitive |
| tailwindcss | 4.3.2 | Utility-first styling |
| shadcn | 4.13.0 | Component scaffolding CLI (generates components/ui/*) |
| framer-motion | 12.42.2 | Page transitions, stagger and hover animation |
| recharts | 3.9.2 | Hours-per-member bar chart on the dashboard |
| react-hook-form | 7.81.0 | Form state management (login/signup) |
| @hookform/resolvers | 5.4.0 | Bridges react-hook-form to zod validation |
| zod | 4.4.3 | Schema validation for login/signup forms |
| axios | 1.18.1 | HTTP client with interceptors |
| sonner | 2.0.7 | Toast notifications |
| next-themes | 0.4.6 | Dark/light theme toggling |
| lucide-react | 1.24.0 | Icon set |
| class-variance-authority | 0.7.1 | Variant-based component styling |
| clsx / tailwind-merge | 2.1.1 / 3.6.0 | Conditional class composition |
| socket.io-client | 4.8.3 | Installed for Part 2; no active connection wired in Part 1 |

### 5.3 Key Rationale

- **Next.js App Router** — chosen for React 19 support, server components, file-based routing, and a mature ecosystem that reduces boilerplate for a small team.
- **Prisma + SQLite** — a zero-config, file-based database is ideal for rapid Part 1 development and gives a portable dev.db that ships with the repo for demos, without requiring a running database server.
- **JWT + bcryptjs** — an industry-standard stateless authentication pattern; no session store is needed, which keeps the backend simple to reason about.
- **@dnd-kit/core** — a modern, accessible drag-and-drop library with built-in keyboard sensor support, satisfying the accessibility requirement without extra work.
- **shadcn/ui + Base UI** — unstyled, accessible primitives generated directly into the codebase (not an opaque dependency), giving full control over styling while keeping ARIA behaviour correct.
- **Recharts** — a declarative, React-native charting library that composes cleanly with the dashboard's component tree and Tailwind-driven theming.
- **Multer** — the standard Express middleware for multipart file uploads; sufficient for local disk storage in Part 1.

---

## 6. System Architecture

### 6.1 High-Level Description

TasqOn follows a decoupled client-server architecture. The frontend is a Next.js application that renders the UI and communicates with the backend exclusively over a RESTful JSON API (there is no server-side data fetching directly against the database from the frontend). The backend is an Express application that owns all business logic and database access through Prisma. Authentication is stateless: every protected request carries a JWT in the Authorization header, verified by middleware before the request reaches a route handler. The database is a single SQLite file (dev.db). Uploaded evidence files are written to a local folder (backend/uploads/) and served back through a dedicated authenticated route rather than as static files with predictable URLs. Socket.io is installed and a bare connection handler exists in server.js, but Part 1 does not emit or consume any real-time events — that is Part 2 scope.

### 6.2 Architecture Diagram

```
   +-------------------+        HTTPS (JSON)        +----------------------+
   |   Browser          | -------------------------> |   Express API        |
   |   Next.js (React)   |   Authorization: Bearer JWT|   (server.js)        |
   |   axios client      | <-------------------------|   /api/* routes      |
   +---------+-----------+        JSON responses      +----------+-----------+
             |                                                    |
             | multipart/form-data                                | Prisma ORM
             | POST /api/evidence                                 | (reads/
             v                                                    |  writes)
   +----------------------+                                       v
   |  Local Uploads FS     |                          +----------------------+
   |  backend/uploads/     | <---- multer writes ------|   SQLite (dev.db)    |
   |  (evidence files)     |       file to disk         |   file-based DB      |
   +----------------------+                            +----------------------+

   Edge labels:
   - Browser -> API: every request except /auth/* carries a JWT issued at
     login/signup; middleware/auth.js verifies it and attaches req.user.
   - API -> SQLite: all reads/writes go through Prisma Client (schema.prisma)
     — no raw SQL in route handlers.
   - API -> Uploads FS: only POST /api/evidence writes files (via Multer);
     GET /api/evidence/:id/file streams them back through an authenticated
     route (not a public static path).
```

### 6.3 Layered Architecture

| Layer | Responsibility | Key Files |
|---|---|---|
| Presentation | Renders UI, manages client state, calls the API | frontend/app/**/page.js, frontend/components/** |
| API | HTTP routing, request validation, auth enforcement | backend/routes/*.js, backend/middleware/auth.js |
| Service | Business rules that span routes (anomaly detection, access checks) | backend/services/anomalyService.js, backend/services/access.js |
| Data | Schema definition, relations, enums | backend/prisma/schema.prisma |
| Storage | Persisted evidence files on local disk | backend/uploads/ |

---

## 7. Database Design

The schema is defined in backend/prisma/schema.prisma using SQLite as the datasource. It contains nine models and eight enums.

### 7.1 Entity Descriptions

**User**

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Int | PK, autoincrement | |
| name | String | required | |
| email | String | unique, required | Used as login identifier |
| password | String | required | bcrypt hash, never returned by the API |
| role | Role (enum) | default MEMBER | Global role: ADMIN / SUPERVISOR / MEMBER |
| createdAt | DateTime | default now() | |

**Team**

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Int | PK, autoincrement | |
| name | String | required | |
| description | String? | optional | |
| createdAt | DateTime | default now() | |

**TeamMember**

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Int | PK, autoincrement | |
| teamId | Int | FK -> Team, cascade delete | |
| userId | Int | FK -> User, cascade delete | |
| roleInTeam | TeamRole (enum) | default MEMBER | SUPERVISOR / MEMBER — scoped to this team only |
| — | — | @@unique([teamId, userId]) | A user can only be added once per team |

**Project**

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Int | PK, autoincrement | |
| name | String | required | |
| description | String? | optional | |
| teamId | Int | FK -> Team, cascade delete | |
| createdAt | DateTime | default now() | |

**Task**

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Int | PK, autoincrement | |
| title | String | required | |
| description | String? | optional | |
| status | TaskStatus (enum) | default TODO | TODO / IN_PROGRESS / IN_REVIEW / DONE |
| priority | Priority (enum) | default MEDIUM | LOW / MEDIUM / HIGH |
| assignedToId | Int? | FK -> User, optional | Null = unassigned |
| projectId | Int | FK -> Project, cascade delete | |
| dueDate | DateTime? | optional | |
| createdAt / updatedAt | DateTime | default now() / @updatedAt | |

**TimeLog**

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Int | PK, autoincrement | |
| taskId | Int | FK -> Task, cascade delete | |
| userId | Int | FK -> User, cascade delete | |
| hours | Float | required, > 0 (enforced in route) | |
| note | String? | optional | |
| loggedAt | DateTime | default now() | |

**EvidenceFile**

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Int | PK, autoincrement | |
| taskId | Int | FK -> Task, cascade delete | |
| uploadedById | Int | FK -> User, cascade delete | Must be the task's assignee (route-enforced) |
| filePath | String | required | Filename on disk under backend/uploads/ |
| fileType | EvidenceType (enum) | default SCREENSHOT | SCREENSHOT / DOCUMENT / COMMIT_LINK / VIDEO |
| status | EvidenceStatus (enum) | default PENDING | PENDING / APPROVED / REJECTED |
| uploadedAt | DateTime | default now() | |

**AnomalyLog**

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Int | PK, autoincrement | |
| taskId | Int | FK -> Task, cascade delete | |
| type | AnomalyType (enum) | default NO_EVIDENCE | Only value defined in Part 1 |
| severity | Severity (enum) | default MEDIUM | LOW / MEDIUM / HIGH |
| message | String | required | Human-readable description |
| detectedAt | DateTime | default now() | |
| resolved | Boolean | default false | Auto-resolved on evidence upload, or manually by a supervisor |

**ActivityLog** — a lightweight, denormalised feed used to power the "Recent Activity" panel. It intentionally has no foreign-key relation to Task or Project — it snapshots the task title and actor name at write time so the row remains meaningful even if the underlying task is later deleted, and so it does not need Socket.io to exist.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | Int | PK, autoincrement | |
| taskId | Int? | no FK relation | Snapshot reference only |
| projectId | Int? | no FK relation | Used to scope activity by project |
| title | String | required | Task title at write time |
| action | String | required | e.g. "moved to DONE", "uploaded evidence" |
| actorName | String | required | Name of the user who performed the action |
| createdAt | DateTime | default now() | |

### 7.2 Entity-Relationship Diagram

```
Crow's-foot relations (||--o{ = one-to-many, }o--|| = many-to-one):

  User ||--o{ TeamMember      }o--|| Team
  User ||--o{ Task            (assignedTo, optional)
  User ||--o{ TimeLog
  User ||--o{ EvidenceFile    (uploadedBy)
  Team ||--o{ Project
  Project ||--o{ Task
  Task ||--o{ TimeLog
  Task ||--o{ EvidenceFile
  Task ||--o{ AnomalyLog
  ActivityLog  — standalone, snapshots taskId/projectId, no FK relation

Structural view (top-down, one parent per level):

  [ Team ]
     |  1..*
     +--> [ Project ]
              |  1..*
              +--> [ Task ] <---- assignedTo (0..1) ---- [ User ]
                      |
                      +--> [ TimeLog ]      1..* each,
                      +--> [ EvidenceFile ]  FK = taskId,
                      +--> [ AnomalyLog ]    cascade delete

  [ Team ] --1..*--> [ TeamMember ] <--1..*-- [ User ]
  [ User ] --1..*--> [ TimeLog ]
  [ User ] --1..*--> [ EvidenceFile ]   (as uploadedBy)

  [ ActivityLog ]  — no FK relation; free-standing audit rows
```

### 7.3 Enumerations

| Enum | Values |
|---|---|
| Role | ADMIN, SUPERVISOR, MEMBER |
| TeamRole | SUPERVISOR, MEMBER |
| TaskStatus | TODO, IN_PROGRESS, IN_REVIEW, DONE |
| Priority | LOW, MEDIUM, HIGH |
| EvidenceType | SCREENSHOT, DOCUMENT, COMMIT_LINK, VIDEO |
| EvidenceStatus | PENDING, APPROVED, REJECTED |
| AnomalyType | NO_EVIDENCE |
| Severity | LOW, MEDIUM, HIGH |

### 7.4 Key Design Decisions

- **TeamMember as a join table with its own roleInTeam field**, distinct from User.role: a global SUPERVISOR account is not automatically a supervisor of every team. A user can be a MEMBER on one team and a SUPERVISOR on another, because authorization for team-scoped actions (creating tasks, approving evidence) is resolved against TeamMember.roleInTeam, not the global User.role, wherever the distinction matters (see backend/services/access.js).
- **AnomalyLog as its own table** rather than a status flag on Task: this keeps the anomaly history intact even after a flag is resolved, supports multiple anomaly types per task in Part 2 without a schema change, and lets the dashboard query "all unresolved anomalies across my teams" as a simple filtered join instead of scanning every task.
- **status and priority are enums, not free-text strings**: this gives referential integrity at the database level (an invalid status value cannot be persisted) and lets the frontend map a fixed, known set of values to consistent colours and labels (see frontend/lib/ui.js).
- **EvidenceFile.filePath stores a bare filename, not a full path or URL**: the file lives under backend/uploads/ and is resolved server-side before being streamed back through an authenticated route. This keeps the schema storage-agnostic — swapping to a cloud provider in Part 2 only requires changing what filePath contains (e.g. an S3 key) and how the file-serving route resolves it, not the schema itself.

---

## 8. Epics and User Stories

Implemented functionality is grouped into six epics, each mapped to the team member who owns that module.

### E1 — Authentication & Access Control
**Owner:** Mariam · **Status:** Implemented

Covers account creation, login, logout, and the server-side enforcement of role-based permissions on every protected route. This is the foundation every other epic depends on.

| ID | As a… | I want to… | So that… | Status | Reference |
|---|---|---|---|---|---|
| US-1.1 | new user | sign up with a role selection | I can access the platform in my correct capacity | Done | routes/auth.js, app/signup/page.js |
| US-1.2 | returning user | log in with email and password | I can resume my work | Done | routes/auth.js, app/login/page.js |
| US-1.3 | authenticated user | log out | my session is protected on shared machines | Done | components/shell/AppShell.jsx |
| US-1.4 | the system | enforce role-based access on protected routes | members cannot perform supervisor actions | Done | middleware/auth.js (requireAuth, requireRole) |

### E2 — Team & Project Management
**Owner:** Mariam · **Status:** Implemented

Covers creating teams, adding members with a team-scoped role, and creating projects within a team.

| ID | As a… | I want to… | So that… | Status | Reference |
|---|---|---|---|---|---|
| US-2.1 | supervisor | create a team and add members with roles | I can organise people around work | Done | routes/teams.js, app/teams/[teamId]/page.js |
| US-2.2 | supervisor | create projects under a team | work can be grouped by initiative | Done | routes/projects.js |
| US-2.3 | member | see the teams I belong to | I know where my work lives | Done | routes/teams.js (GET /), components/dashboard/TeamsSection.jsx |
| US-2.4 | supervisor | view all projects under a team I manage | I can navigate to any board | Done | routes/projects.js (GET ?teamId=) |

### E3 — Task Management & Kanban Board
**Owner:** Mariam · **Status:** Implemented

Covers task creation and the drag-and-drop board that is the primary daily-use surface of the app.

| ID | As a… | I want to… | So that… | Status | Reference |
|---|---|---|---|---|---|
| US-3.1 | supervisor | create tasks with title, description, priority, assignee, due date | work is fully specified up front | Done | routes/tasks.js (POST /), NewTaskDialog.jsx |
| US-3.2 | member | view tasks assigned to me on a Kanban board | I know what to work on | Done | app/projects/[projectId]/page.js |
| US-3.3 | member | drag tasks between status columns | my progress is reflected instantly | Done | KanbanColumn.jsx, TaskCard.jsx (@dnd-kit) |
| US-3.4 | supervisor | see all tasks in a project regardless of assignee | I have full board visibility | Done | routes/tasks.js (GET ?projectId=) |
| US-3.5 | any user | click a task to see its full details | I can review logs, evidence and anomalies | Done | TaskDetailDialog.jsx |

### E4 — Time Logging
**Owner:** Taha · **Status:** Implemented

Covers logging hours against a task and aggregating them for the workload chart.

| ID | As a… | I want to… | So that… | Status | Reference |
|---|---|---|---|---|---|
| US-4.1 | member | log hours against tasks assigned to me | my effort is recorded | Done | routes/timelogs.js (POST /) |
| US-4.2 | supervisor | view total hours logged per member per project | I can see workload distribution | Done | routes/timelogs.js (GET /summary) |
| US-4.3 | any user | see historical time logs on a task | I understand where time went | Done | TaskDetailDialog.jsx (Time Logs section) |

### E5 — Evidence Upload & Approval
**Owner:** Waleed · **Status:** Implemented

Covers the upload of proof-of-work files and the supervisor review workflow — half of the project's core novelty.

| ID | As a… | I want to… | So that… | Status | Reference |
|---|---|---|---|---|---|
| US-5.1 | member | upload evidence files (screenshot, document, commit link, video) | I can prove a task was completed | Done | routes/evidence.js (POST /, Multer) |
| US-5.2 | supervisor | review, approve, or reject uploaded evidence | unverified claims don't stand | Done | routes/evidence.js (PATCH /:id/approve\|reject) |
| US-5.3 | member | see the approval status of my uploaded evidence | I know if my proof was accepted | Done | TaskDetailDialog.jsx, MemberDashboard.jsx |
| US-5.4 | authorized user | view (open) an uploaded evidence file | I can inspect the actual proof | Done | routes/evidence.js (GET /:id/file) |

### E6 — Anomaly Detection & Supervisor Dashboard
**Owner:** Waleed + Taha · **Status:** Implemented

The other half of the project's novelty: an automated check that a completed task is actually backed by evidence, surfaced through a supervisor-facing dashboard.

| ID | As a… | I want to… | So that… | Status | Reference |
|---|---|---|---|---|---|
| US-6.1 | the system | auto-flag tasks marked DONE with zero evidence | unverified completions don't go unnoticed | Done | services/anomalyService.js (checkNoEvidence) |
| US-6.2 | the system | auto-resolve a NO_EVIDENCE anomaly when evidence is later uploaded | the flag doesn't linger once proof exists | Done | services/anomalyService.js (autoResolveOnUpload) |
| US-6.3 | supervisor | see a dashboard with team stats, workload chart, and unresolved anomalies | I have a single view of team health | Done | routes/dashboard.js, SupervisorDashboard.jsx |
| US-6.4 | supervisor | mark an anomaly as resolved manually | I can close a flag after reviewing it myself | Done | routes/anomalies.js (PATCH /:id/resolve) |
| US-6.5 | member | a role-appropriate dashboard showing my open tasks and hours | I see what matters to me, not team-wide data | Done | MemberDashboard.jsx, routes/dashboard.js (/my-summary) |

### Deferred Epics (Part 2)

| Epic | Description | Status |
|---|---|---|
| E7 — Sprints & Backlog | Sprint planning, backlog grooming, burndown/velocity charts | Planned for Part 2 |
| E8 — Skills Module | Per-member skill tags and skill-based auto-assignment of tasks | Planned for Part 2 |
| E9 — Reporting | PDF and CSV export of project/team reports | Planned for Part 2 |
| E10 — Advanced Anomalies | FAKE_PROGRESS, SPEED_ANOMALY, DUPLICATE_UPLOAD, IDLE_MEMBER rules | Planned for Part 2 |
| E11 — Real-Time Feed | Socket.io-driven live activity feed (library installed, not wired) | Planned for Part 2 |
| E12 — Cloud Storage | Migrate evidence storage from local disk to S3 or Firebase | Planned for Part 2 |

---

## 9. UI / UX Design

### 9.1 Design Language

The interface follows a dark-first SaaS aesthetic, referencing Linear, the Vercel dashboard, and Notion. Dark mode is the default theme (toggleable to light) via next-themes. Colours are defined as CSS custom properties in app/globals.css using an indigo/violet primary palette (brand gradient from #6366F1 through #A78BFA to #EC4899), with semantic tokens for success, warning, danger, and info states. Typography uses Inter (variable font) for UI text and JetBrains Mono for code and tabular figures. Cards, the sidebar, and modal dialogs use a glassmorphism treatment (backdrop-filter blur + translucent background) defined as reusable `.glass`, `.glass-strong`, and `.glass-subtle` utility classes. Micro-interactions — page transitions, staggered list entry, hover lifts on cards, a pulsing indicator on unresolved anomalies — are implemented with Framer Motion throughout.

### 9.2 Screens Implemented

| Route | Screen | Purpose | Primary Users |
|---|---|---|---|
| / | Landing page | Marketing entry point; explains the product and links to sign in / sign up | Anonymous visitors |
| /login | Login | Email/password authentication | All roles |
| /signup | Signup | Account creation with role selection | All roles |
| /dashboard | Dashboard (role-branched) | Supervisor view: stats, hours chart, anomalies, activity, teams. Member view: my tasks, hours this week, my evidence, teams | Supervisor/Admin and Member (different components) |
| /teams/[teamId] | Team detail | Team members list, add-member dialog, projects grid, new-project dialog | Supervisor manages; Member views |
| /projects/[projectId] | Kanban board | Four-column drag-and-drop board, task creation, task detail dialog | All roles (drag permissions vary) |
| /not-found | 404 page | Shown for any unmatched route | All roles |

### 9.3 Component Library

**shadcn/ui primitives** (frontend/components/ui/): Button, Card, Input, Textarea, Select, Dialog, Badge, Tooltip, DropdownMenu, Form, Label, Skeleton, Toaster (sonner), AvatarInitials.

**Custom application components:**
- Shell: AppShell (collapsible sidebar + top bar), MeshBackground, PageTransition, theme-provider
- Feedback: EmptyState, ErrorState, ConnectionBanner, and eight composed skeleton components (one per data view, sized to match its real layout to avoid content shift)
- Kanban: KanbanColumn, TaskCard (with a separate DragOverlay render path), NewTaskDialog, TaskDetailDialog
- Dashboard: SupervisorDashboard, MemberDashboard, TeamsSection

### 9.4 Accessibility

- Keyboard-operable drag-and-drop: @dnd-kit's KeyboardSensor is registered alongside the PointerSensor, so tasks can be moved between columns without a mouse.
- Visible focus rings on all interactive elements via :focus-visible, using the --ring design token.
- Icon-only buttons (approve/reject evidence, view file, sidebar collapse, theme toggle) carry explicit aria-label attributes.
- Dialog focus trapping and ARIA roles are provided by the underlying Base UI primitives, not hand-rolled.

### 9.5 Screenshots

*(Insert actual application screenshots before submission — six figures: Landing page, Login page, Supervisor dashboard, Kanban board, Task detail dialog, Active anomalies panel.)*

---

## 10. Flow Diagrams

Each flow below shows the primary (happy-path) route alongside the alternative / error paths actually handled in the code.

### 10.1 Authentication Flow

```
PRIMARY PATH
  [Landing page] -> [Login form] -> POST /api/auth/login
        -> bcrypt.compare(password, hash)
        -> sign JWT { id, role }, expiresIn 7d
        -> 200 { token, user }
        -> frontend: setSession(token, user) -> localStorage
        -> redirect to /dashboard

ALTERNATIVE / ERROR PATHS
  Wrong email or password
     -> 401 { error: "Invalid credentials" }
     -> inline form error banner shown on the login card

  Network unreachable (backend down)
     -> axios request fails with no response object
     -> lib/api.js interceptor -> toast "Can't reach the server."
     -> ConnectionBanner appears after 3 consecutive failures

  JWT expires or is invalidated mid-session
     -> any subsequent API call returns 401
     -> lib/api.js interceptor: clearSession() + redirect to /login
     -> flash message shown once login page mounts
```

### 10.2 Task Creation Flow

```
PRIMARY PATH
  Supervisor on /projects/[projectId]
     -> click "+ New Task"
     -> NewTaskDialog: title, description, priority, assignee, dueDate
     -> submit -> POST /api/tasks
     -> 201 Created (status defaults to TODO)
     -> dialog closes, board list updated, toast "Task created."

ALTERNATIVE / ERROR PATHS
  Missing title
     -> client-side check blocks submit, inline error shown

  User is not a supervisor of this project's team
     -> "+ New Task" button is not rendered at all (isTeamSupervisor check)
     -> defense in depth: requireRole("SUPERVISOR","ADMIN") on the backend
        would still return 403 if the request were sent directly

  Server error (e.g. bad projectId)
     -> error banner shown inside the dialog, form values retained
     -> user can correct and resubmit without re-entering everything
```

### 10.3 Kanban Drag-and-Drop Flow

```
PRIMARY PATH
  Member or Supervisor drags a card to a new column
     -> dnd-kit onDragEnd fires with { active, over }
     -> optimistic UI update: setTasks(... new status ...)
     -> PATCH /api/tasks/:id { status: newStatus }
     -> 200 OK -> state already correct, nothing further to do
     -> if newStatus === "DONE": refetch board (anomaly may now exist)

ALTERNATIVE / ERROR PATHS
  Member attempts to drag a task not assigned to them
     -> useDraggable({ disabled: !canDrag }) — the card is not draggable
        in the first place (canDragTask checks assignedToId === user.id
        unless the user is the team supervisor)

  PATCH request fails (network / server error / stale auth)
     -> setTasks(... revert to previousStatus ...)
     -> toast.error("Couldn't update task. Reverting.")

  Card is dropped into DONE with zero evidence uploaded
     -> PATCH succeeds (status change itself is always allowed)
     -> backend: anomalyService.checkNoEvidence(taskId) runs inline
     -> AnomalyLog row created (type=NO_EVIDENCE, resolved=false)
     -> frontend refetches -> task now carries unresolvedAnomalyCount > 0
     -> TaskCard renders a pulsing red AlertTriangle badge
```

### 10.4 Evidence Upload + Anomaly Resolution Flow

**This is the central novelty flow of the project — the loop that distinguishes TasqOn from a plain Kanban tool.**

```
================================ PRIMARY PATH =================================

  1. Assignee opens the task (Task Detail dialog)
        |
        v
  2. Evidence section: choose file + fileType, click "Upload"
        |
        v
  3. POST /api/evidence  (multipart/form-data: file, taskId, fileType)
        |
        v
  4. Multer diskStorage middleware
        - destination: backend/uploads/ (created if missing)
        - filename: `${Date.now()}-${sanitize(originalname)}`
        |
        v
  5. Route handler:
        - verify req.user.id === task.assignedToId  (else 403)
        - prisma.evidenceFile.create({ status: "PENDING", ... })
        |
        v
  6. anomalyService.autoResolveOnUpload(taskId)
        - updateMany AnomalyLog WHERE taskId, type=NO_EVIDENCE,
          resolved=false  SET resolved = true
        |
        v
  7. ActivityLog row written ("uploaded evidence")
        |
        v
  8. 201 Created -> frontend: toast "Evidence uploaded."
        -> dialog refetches task detail
        -> Evidence list now shows the new file, status = PENDING
        -> Anomalies section disappears if it was the only unresolved one
        -> board refetches -> red badge cleared from the TaskCard

  9. Supervisor opens the same task
        -> clicks Approve  ->  PATCH /api/evidence/:id/approve
        -> status: PENDING -> APPROVED
        -> toast "Evidence approved."

============================ ALTERNATIVE / ERROR PATHS ========================

  Non-assignee attempts to upload
     -> 403 { error: "Only the task assignee can upload evidence" }
     -> in practice the upload form is not even rendered for a non-assignee
        (isAssignee check in TaskDetailDialog); this is a second, server-side
        line of defence

  Task was never marked DONE (no anomaly exists)
     -> autoResolveOnUpload finds zero matching rows -> no-op, safe to call
        unconditionally on every upload

  Supervisor rejects instead of approving
     -> PATCH /api/evidence/:id/reject -> status: PENDING -> REJECTED
     -> toast "Evidence rejected."
     -> assignee can upload a new file; the previous rejected row remains
        as a record (rows are never deleted)

  File exceeds the 20 MB Multer limit, or the request is otherwise malformed
     -> Multer/Express error -> upload fails client-side
     -> inline form error shown; the existing evidence list is untouched
```

### 10.5 Anomaly Detection Flow (NO_EVIDENCE rule)

```
PRIMARY PATH

  Task status changes to DONE
     via PATCH /api/tasks/:id { status: "DONE" }
        |
        v
  Route handler updates the Task row, then calls:
     anomalyService.checkNoEvidence(taskId)
        |
        v
  checkNoEvidence(taskId):
     1. load the task; if status !== "DONE", return null (defensive guard)
     2. count EvidenceFile WHERE taskId = X
     3. if count > 0 -> return null (no anomaly needed)
     4. find an existing unresolved NO_EVIDENCE AnomalyLog for this task
        -> if one already exists, return it unchanged (no duplicate)
     5. otherwise: INSERT AnomalyLog
        { type: NO_EVIDENCE, severity: MEDIUM, resolved: false,
          message: "Task marked DONE without any evidence uploaded" }
        |
        v
  PATCH response returns the updated task to the frontend
        |
        v
  Frontend refetches the board (only triggered when newStatus === DONE)
     -> TaskCard shows a pulsing red AlertTriangle badge
     -> next dashboard load shows it in the Active Anomalies panel
        and increments the Unresolved Anomalies stat card

ALTERNATIVE / EDGE PATHS

  Task already has evidence attached before being marked DONE
     -> evidenceCount > 0 at step 3 -> no anomaly created at all

  Task already has an unresolved NO_EVIDENCE anomaly
     -> step 4 finds it and returns early -> no duplicate row, safe to
        call checkNoEvidence repeatedly (e.g. if the same task is
        re-saved with status already DONE)

  Task is moved out of DONE and back again without evidence
     -> each transition back into DONE re-runs the check; because the
        prior anomaly is still unresolved, no second row is created —
        the original flag simply remains open until evidence is
        uploaded or a supervisor resolves it manually
```

---

## 11. API Specification

All endpoints are prefixed with `/api`. "Auth" indicates whether a valid JWT is required (requireAuth middleware); "Roles" lists any additional role restriction (requireRole) beyond being authenticated.

**Health**

| Method | Endpoint | Auth | Roles | Purpose | Body | Response |
|---|---|---|---|---|---|---|
| GET | /api/health | No | — | Liveness check | — | { status: "ok" } |

**auth.js — Authentication**

| Method | Endpoint | Auth | Roles | Purpose | Body | Response |
|---|---|---|---|---|---|---|
| POST | /auth/signup | No | — | Create an account; hashes password, issues JWT | name, email, password, role? | 201 { token, user } |
| POST | /auth/login | No | — | Authenticate; verifies password, issues JWT | email, password | 200 { token, user } |

**users.js — User Lookup**

| Method | Endpoint | Auth | Roles | Purpose | Body | Response |
|---|---|---|---|---|---|---|
| GET | /users | Yes | Any | Search users by name/email (member picker) | ?search= | 200 [ user ] |

**teams.js — Teams**

| Method | Endpoint | Auth | Roles | Purpose | Body | Response |
|---|---|---|---|---|---|---|
| GET | /teams | Yes | Any | Teams the current user belongs to | — | 200 [ team ] |
| POST | /teams | Yes | SUPERVISOR / ADMIN | Create a team; creator auto-added as SUPERVISOR | name, description? | 201 team |
| GET | /teams/:id | Yes | Any | Team detail with members | — | 200 team \| 404 |
| POST | /teams/:id/members | Yes | SUPERVISOR / ADMIN | Add a user to a team with a role | userId, roleInTeam | 201 member |

**projects.js — Projects**

| Method | Endpoint | Auth | Roles | Purpose | Body | Response |
|---|---|---|---|---|---|---|
| GET | /projects | Yes | Any | Projects for a team | ?teamId= | 200 [ project ] |
| POST | /projects | Yes | SUPERVISOR / ADMIN | Create a project under a team | name, description?, teamId | 201 project |
| GET | /projects/:id | Yes | Any | Project detail with team + members | — | 200 project \| 404 |

**tasks.js — Tasks**

| Method | Endpoint | Auth | Roles | Purpose | Body | Response |
|---|---|---|---|---|---|---|
| GET | /tasks | Yes | Any | Tasks for a project, with assignee + counts | ?projectId= | 200 [ task ] |
| POST | /tasks | Yes | SUPERVISOR / ADMIN | Create a task | title, description?, priority?, assignedToId?, projectId, dueDate? | 201 task |
| GET | /tasks/:id | Yes | Any | Full task detail (logs, evidence, anomalies) | — | 200 task \| 404 |
| PATCH | /tasks/:id | Yes | Any (scoped) | Update; SUPERVISOR/ADMIN any field, MEMBER only status on own task | any of: title, description, status, priority, assignedToId, dueDate | 200 task \| 403 |
| DELETE | /tasks/:id | Yes | SUPERVISOR / ADMIN | Delete a task | — | 200 { ok:true } \| 404 |

**timelogs.js — Time Logging**

| Method | Endpoint | Auth | Roles | Purpose | Body | Response |
|---|---|---|---|---|---|---|
| POST | /timelogs | Yes | Any (scoped) | Log hours; assignee or team supervisor only | taskId, hours, note? | 201 log \| 403 |
| GET | /timelogs | Yes | Any | Time logs for a task | ?taskId= | 200 [ log ] |
| GET | /timelogs/summary | Yes | Any | Total hours per user for a project | ?projectId= | 200 [ {userId, userName, totalHours} ] |

**evidence.js — Evidence**

| Method | Endpoint | Auth | Roles | Purpose | Body | Response |
|---|---|---|---|---|---|---|
| POST | /evidence | Yes | Assignee only | Upload evidence (multipart); auto-resolves anomaly | file, taskId, fileType | 201 evidence \| 403 |
| GET | /evidence | Yes | Any | Evidence for a task | ?taskId= | 200 [ evidence ] |
| PATCH | /evidence/:id/approve | Yes | SUPERVISOR / ADMIN | Mark evidence APPROVED | — | 200 evidence |
| PATCH | /evidence/:id/reject | Yes | SUPERVISOR / ADMIN | Mark evidence REJECTED | — | 200 evidence |
| GET | /evidence/:id/file | Yes | Any | Stream the file from disk | — | 200 file \| 404 |

**anomalies.js — Anomalies**

| Method | Endpoint | Auth | Roles | Purpose | Body | Response |
|---|---|---|---|---|---|---|
| GET | /anomalies | Yes | Any | Anomalies; scoped by project or the caller's supervised teams | ?projectId=, ?resolved= | 200 [ anomaly ] |
| GET | /anomalies/mine | Yes | Any | Unresolved anomalies across teams the caller supervises | — | 200 [ anomaly ] |
| PATCH | /anomalies/:id/resolve | Yes | SUPERVISOR / ADMIN | Mark an anomaly resolved | — | 200 anomaly |

**dashboard.js — Dashboard Aggregates**

| Method | Endpoint | Auth | Roles | Purpose | Body | Response |
|---|---|---|---|---|---|---|
| GET | /dashboard/stats | Yes | Any | Project/task/in-progress/anomaly counts for my teams | — | 200 { projectCount, taskCount, inProgressCount, unresolvedAnomalyCount } |
| GET | /dashboard/my-summary | Yes | Any | My open tasks, hours this week, recent evidence | — | 200 { myOpenTasks, hoursThisWeek, myRecentEvidence } |
| GET | /dashboard/activity | Yes | Any | Last 10 activity entries across my teams' projects | — | 200 [ activity ] |

---

## 12. Implementation Highlights

### 12.1 Anomaly Service — the Project's Novelty

The anomaly detection logic lives entirely in backend/services/anomalyService.js, deliberately kept separate from the route handler in tasks.js that triggers it. This is a service-layer extraction, not an accident of file organisation: the rule needs to be callable from more than one place in principle (a future scheduled job in Part 2, for instance), it needs to be unit-testable without spinning up Express, and keeping it out of the route handler keeps tasks.js focused on request/response concerns rather than business rules.

```javascript
// backend/services/anomalyService.js

// If a task is DONE, has zero evidence files, and has no open NO_EVIDENCE
// anomaly yet, create one. Safe to call repeatedly (it de-duplicates).
async function checkNoEvidence(taskId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task || task.status !== "DONE") return null;

  const evidenceCount = await prisma.evidenceFile.count({ where: { taskId } });
  if (evidenceCount > 0) return null;

  const existing = await prisma.anomalyLog.findFirst({
    where: { taskId, type: "NO_EVIDENCE", resolved: false },
  });
  if (existing) return existing;

  return prisma.anomalyLog.create({
    data: {
      taskId,
      type: "NO_EVIDENCE",
      severity: "MEDIUM",
      message: "Task marked DONE without any evidence uploaded",
    },
  });
}

// When evidence is uploaded, close any open NO_EVIDENCE anomaly for the task.
async function autoResolveOnUpload(taskId) {
  await prisma.anomalyLog.updateMany({
    where: { taskId, type: "NO_EVIDENCE", resolved: false },
    data: { resolved: true },
  });
}
```

The check runs synchronously, inline with the request that triggers it (the PATCH /api/tasks/:id handler awaits checkNoEvidence() before responding). At Part 1's scale — a handful of teams, a single anomaly rule, no background workers — a job queue would be pure overhead; the extra latency of one findUnique, one count, and at most one create is negligible and gives the supervisor dashboard an anomaly the moment it happens rather than on the next poll cycle.

Part 2 will add several more rules (FAKE_PROGRESS, SPEED_ANOMALY, DUPLICATE_UPLOAD, IDLE_MEMBER). The current AnomalyType enum and AnomalyLog table are already shaped to support this without a schema change — the planned refactor (see Section 15) is to replace the single checkNoEvidence() call-site with a small rule registry: an array of `{ type, trigger, evaluate }` objects that the relevant route handlers iterate over, so adding a rule means adding an entry to the registry rather than a new call-site in every route that could plausibly trigger it.

### 12.2 Kanban Drag-and-Drop

@dnd-kit/core was chosen over alternatives (react-beautiful-dnd, native HTML5 drag-and-drop) for its built-in keyboard sensor and its unopinionated, hook-based API that composes cleanly with the existing card and column components. The board uses an optimistic-update pattern: the UI reflects the new column immediately on drop, the PATCH request fires in the background, and on failure the local state is rolled back to its pre-drag value.

```javascript
// frontend/app/projects/[projectId]/page.js
async function handleDragEnd(event) {
  setActiveTask(null);
  const { active, over } = event;
  if (!over) return;

  const newStatus = over.id;
  const task = tasks.find((t) => t.id === active.id);
  if (!task || !STATUSES.includes(newStatus) || task.status === newStatus) return;

  const previousStatus = task.status;
  setTasks((prev) =>
    prev.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t))
  );

  try {
    await api.patch(`/tasks/${task.id}`, { status: newStatus });
    if (newStatus === "DONE") fetchAll(); // anomaly may now exist
  } catch (err) {
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: previousStatus } : t))
    );
    toast.error("Couldn't update task. Reverting.");
  }
}
```

### 12.3 JWT Auth Middleware

requireAuth parses the Authorization header, verifies the token, and attaches a minimal `{ id, role }` object to req.user for downstream handlers. requireRole is a higher-order function that returns middleware checking req.user.role against an allow-list, used to gate supervisor-only routes (create team, create project, create task, delete task, approve/reject evidence, resolve anomaly).

```javascript
// backend/middleware/auth.js
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Missing or malformed Authorization header" });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden: insufficient role" });
    }
    next();
  };
}
```

### 12.4 File Upload with Multer

Evidence files are written to backend/uploads/ using Multer's disk storage engine. The original filename is sanitised (non-alphanumeric characters other than `. _ -` are stripped) and prefixed with a millisecond timestamp to guarantee uniqueness without a separate lookup. Files are capped at 20 MB. Local storage was chosen for Part 1 because it requires no external account or network dependency during development and demos; the schema already stores only a bare filename (see Section 7.4), so migrating to S3 or Firebase in Part 2 is a change to this middleware and the file-serving route, not to the data model.

```javascript
// backend/routes/evidence.js
function sanitize(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${sanitize(file.originalname)}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });
```

---

## 13. Testing & Verification

TasqOn Part 1 has no automated test suite (unit or end-to-end); verification was performed manually by driving the running application through each flow described in Section 10 and confirming the resulting state in the UI, the API response, and the database. End-to-end automated testing with Playwright is listed as Part 2 work in Section 15.

### 13.1 Manual Test Matrix

| Test Case | Steps | Expected Result | Result |
|---|---|---|---|
| Signup | Fill signup form with a new email + role, submit | Account created, JWT issued, redirected to /dashboard | Pass |
| Login | Enter valid credentials, submit | JWT + user returned, redirected to /dashboard, no credentials in the URL | Pass |
| Login — invalid credentials | Enter wrong password | 401, inline form error shown, no redirect | Pass |
| Logout | Click Log out in the top bar | Session cleared from localStorage, redirected to /login | Pass |
| Session expiry | Corrupt the stored JWT, trigger any API call | 401 -> clearSession() -> redirect to /login with a flash toast | Pass |
| Create team | Supervisor: New Team dialog, submit | Team created, creator added as SUPERVISOR TeamMember | Pass |
| Create project | Supervisor: New Project dialog on a team page | Project created under that team | Pass |
| Create task | Supervisor: New Task dialog on a project board | Task created in TODO, appears on the board | Pass |
| Drag-and-drop | Drag a task card to a new column | Optimistic move, PATCH persists, state correct after refresh | Pass |
| Drag permission | Member attempts to drag another member's task | Card is not draggable (disabled); no request is sent | Pass |
| Log time | Open task, submit hours in Time Logs | TimeLog row created, total hours updates, toast shown | Pass |
| Upload evidence | Assignee uploads a file with a type | EvidenceFile created as PENDING, toast shown | Pass |
| Approve / reject evidence | Supervisor clicks approve/reject on a PENDING file | Status updates to APPROVED/REJECTED | Pass |
| Anomaly trigger | Move a task with zero evidence to DONE | AnomalyLog created; red badge appears on the card | Pass |
| Anomaly auto-resolve | Upload evidence on the flagged task | Anomaly resolved=true; badge disappears on next fetch | Pass |
| Anomaly manual resolve | Supervisor clicks Resolve on the dashboard panel | Anomaly resolved=true, removed from the active list | Pass |
| Dashboard renders (Supervisor) | Log in as a supervisor | Stat cards, hours chart, anomalies panel, activity feed all populate | Pass |
| Dashboard renders (Member) | Log in as a member | My Tasks, Hours This Week, My Recent Evidence populate | Pass |
| Empty state — no teams | Log in as a brand-new member with no team | "No teams yet" empty state with role-appropriate copy | Pass |
| Empty state — empty column | Open a project with no tasks in a column | "Drop tasks here" hint shown; column still accepts drops | Pass |
| Error state — backend down | Stop the API, reload the dashboard | Each section shows an independent error state with Retry | Pass |
| Error state — 404 | Navigate to /projects/999999 | In-shell "Project not found" state with a link back to the dashboard | Pass |

*All rows above were exercised against the running application with the seeded demo dataset described in Section 13.3. No performance, load, or automated coverage figures are reported, as none were measured.*

### 13.2 Demo Script

The full click-by-click walkthrough used for the FYP defense is maintained in docs/DEMO_SCRIPT.md and reproduced in full below.

**Before you start**
- Backend running: `cd backend && npm run seed && npm run dev` (→ :5001)
- Frontend running: `cd frontend && npm run dev` (→ :3000)
- Open http://localhost:3000 in the browser
- Two logins ready: Sara (Supervisor) sara@tasqon.com / password123 · Hamza (Member) hamza@tasqon.com / password123

**1. Login as Sara (Supervisor) — dashboard tour**
- On the landing page click Login; sign in as Sara.
- Tour the Supervisor Dashboard: stat cards (Total Projects, Total Tasks, In Progress, Unresolved Anomalies), the Hours Logged Per Member chart (colour-coded, project-selectable), the Active Anomalies panel (one NO_EVIDENCE flag on "Deploy to staging"), and the Recent Activity feed.

**2. Open the Kanban board**
- Your Teams → Web Team → Projects → TasqOn Website.
- Tour the four columns (To Do / In Progress / In Review / Done) with task counts, priority badges, assignee initials, due dates, and the red anomaly badge.

**3. Create a task and assign it to Hamza**
- Click + New Task. Title "Add password strength meter", Priority HIGH, Assignee Hamza Ahmed, a due date.
- Create task → appears in To Do. Log out.

**4. Login as Hamza (Member) — work the task**
- His Member Dashboard shows My Tasks, Hours This Week, My Recent Evidence.
- Web Team → TasqOn Website board. Drag the new task from To Do to In Progress (only his own tasks are draggable).
- Open the card → Time Logs → log 2 hours with a note. The total updates.

**5. Trigger the anomaly — move to Done with no evidence**
- Drag the task from In Progress to Done.
- A red pulsing badge appears on the card immediately — the NO_EVIDENCE rule has fired.

**6. Upload evidence — anomaly auto-resolves**
- Open the card. The Anomalies section lists the flag.
- Evidence section (visible because Hamza is the assignee): choose a file, set type Screenshot, Upload.
- Toast confirms the upload; the Anomalies section disappears; the evidence appears as PENDING; the card's red badge clears. Log out.

**7. Back to Sara — verify + approve**
- Login as Sara. The Active Anomalies panel no longer lists that task; the Unresolved Anomalies stat has dropped.
- Open the task's Evidence section and click Approve on the PENDING item. Status flips to APPROVED.

**8. Show the chart reflecting Hamza's hours**
- Return to the dashboard. Hamza's bar in Hours Logged Per Member now includes the +2h logged in step 4.
- Recap: plan work → do work → prove work → the system verifies it and flags anything unproven → supervisor reviews → workload stays visible on the dashboard.

### 13.3 Seed Data Credentials

Populated by backend/prisma/seed.js — idempotent, safe to re-run at any time with `npm run seed`.

| Email | Password | Role | Team |
|---|---|---|---|
| admin@tasqon.com | admin123 | ADMIN | — |
| sara@tasqon.com | password123 | SUPERVISOR | Web Team |
| ali@tasqon.com | password123 | SUPERVISOR | Mobile Team |
| hamza@tasqon.com | password123 | MEMBER | Web Team |
| ayesha@tasqon.com | password123 | MEMBER | Web Team |
| bilal@tasqon.com | password123 | MEMBER | Mobile Team |
| zainab@tasqon.com | password123 | MEMBER | Mobile Team |

---

## 14. Challenges & Learnings

Scope discipline was the hardest engineering decision of Part 1, not the hardest engineering problem. It was tempting throughout to reach for adjacent features — a burndown chart once the task model existed, a report export once the dashboard existed — that would have diluted the core deliverable. Holding the line at "one working anomaly rule" instead of building the rule engine and all five rules at once, for instance, meant Part 1 could actually be finished and demonstrated end to end rather than left in a half-built state across several features.

Integrating @dnd-kit with an optimistic-update pattern under React 19 required care around rollback correctness: the local state has to be captured before the optimistic update is applied, not derived after the fact, so that a failed PATCH can be reverted to the exact prior value rather than an approximation of it. Getting the drag overlay to render a full copy of the card (rather than transforming the source element in place) also turned out to be necessary for the drag to feel physically correct — the source card dims in place while a separate floating copy follows the pointer.

Running the anomaly check synchronously at status-change time, rather than on a scheduled job, was chosen deliberately for Part 1: it gives immediate feedback and needs no background worker infrastructure, at the cost of never re-checking a task that was already DONE before the rule existed, or that sits DONE indefinitely without a status change to re-trigger it. That trade-off is acceptable at Part 1's scale and is exactly the gap a future WorkloadSnapshot cron job (Section 15) is intended to close.

The dark-mode-first, glassmorphism-based visual redesign (backdrop-filter blur on cards, the sidebar, and modal dialogs) required deliberate light-mode tuning of the same CSS variables rather than a simple colour inversion, since translucent surfaces read very differently against a light background than a dark one; the --glass-opacity token is set differently per theme for exactly this reason.

Splitting ownership by module — Mariam on the core platform, Taha on time logging and dashboards, Waleed on evidence and anomalies — worked because authentication, teams, projects, and tasks were completed first. Every other module depends on that core existing, so finishing it first unblocked the other two tracks to work in parallel rather than in sequence.

---

## 15. Part 2 Roadmap

| Phase / Feature | Owner | Est. Effort | Dependency |
|---|---|---|---|
| Sprints & Backlog | Mariam | 3 weeks | Task model (existing) |
| Burndown & Velocity charts | Taha | 2 weeks | Sprints |
| Skills module + auto-assignment | Taha | 2 weeks | — |
| Rule registry refactor | Waleed | 1 week | Existing AnomalyLog schema |
| Remaining anomaly rules (FAKE_PROGRESS, SPEED_ANOMALY, DUPLICATE_UPLOAD, IDLE_MEMBER) | Waleed | 3 weeks | Rule registry refactor |
| WorkloadSnapshot cron job | Taha | 1 week | — |
| PDF report generation (pdfkit) | Waleed | 1 week | — |
| CSV export (csv-stringify) | Waleed | 0.5 week | — |
| Real-time activity feed (Socket.io) | Mariam | 1.5 weeks | Existing Socket.io install |
| Migration: SQLite → PostgreSQL | Whole team | 1 week | — |
| Cloud storage for evidence (S3 or Firebase) | Waleed | 1 week | — |
| Password reset via email | Mariam | 1 week | — |
| OAuth (Google) sign-in | Mariam | 1 week | — |
| End-to-end tests (Playwright) | Whole team | Ongoing | — |

**Total estimated Part 2 effort: approximately 16–18 weeks with three developers working in parallel.**

---

## 16. Risk Register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| SQLite concurrency limits under demo/production load | Low | Medium | Plan PostgreSQL migration in Part 2 (Section 15) |
| Local file storage disk exhaustion | Low | Low | Add upload size limits; migrate to cloud storage in Part 2 |
| JWT secret leakage | Low | High | .env is git-ignored; rotate the secret before any real deployment |
| No rate limiting on the API | Medium | Medium | Add express-rate-limit in Part 2 |
| Anomaly rule false positives (e.g. legitimate no-artifact tasks such as meetings) | Medium | Low | Add a "no-evidence-required" task flag in Part 2 |

---

## 17. Conclusion

Part 1 of TasqOn delivers a functional, end-to-end accountability loop: a supervisor can stand up a team and project, assign work, a member can move that work across a Kanban board and log time against it, and the system holds the "Done" status to a standard — evidence is expected, its absence is flagged automatically, and uploading it clears the flag automatically. This represents roughly 35% of the total planned system and, by design, every out-of-scope item listed in Section 4.2 is absent from the codebase rather than half-built.

The core novelty — evidence-first task closure paired with rule-based anomaly detection — is demonstrable today, end to end, with real data and no mocked steps, as documented in the demo script in Section 13.2. Part 2 will extend this foundation along two tracks: broadening the anomaly engine from a single rule to a small registry of rules covering more failure modes, and adding the Agile ceremony features (sprints, backlog, burndown) that Part 1 intentionally left out to keep this milestone shippable. In parallel, Part 2 also carries the production-readiness work — PostgreSQL migration, cloud file storage, rate limiting — needed to take the system beyond a local demo deployment.

---

## 18. Appendices

### Appendix A — Folder Structure

**backend/ (2 levels, node_modules excluded)**

```
backend/
├── .env
├── package.json
├── package-lock.json
├── server.js
├── middleware/
│   └── auth.js
├── prisma/
│   ├── client.js
│   ├── dev.db
│   ├── schema.prisma
│   └── seed.js
├── routes/
│   ├── anomalies.js
│   ├── auth.js
│   ├── dashboard.js
│   ├── evidence.js
│   ├── projects.js
│   ├── tasks.js
│   ├── teams.js
│   ├── timelogs.js
│   └── users.js
├── services/
│   ├── access.js
│   └── anomalyService.js
└── uploads/            (evidence files written at runtime)
```

**frontend/ (2 levels, node_modules and .next excluded)**

```
frontend/
├── .env.local
├── package.json
├── package-lock.json
├── components.json     (shadcn config)
├── jsconfig.json
├── next.config.mjs
├── postcss.config.mjs
├── eslint.config.mjs
├── app/
│   ├── globals.css
│   ├── layout.js
│   ├── not-found.js
│   ├── page.js         (landing)
│   ├── dashboard/page.js
│   ├── login/page.js
│   ├── signup/page.js
│   ├── teams/[teamId]/page.js
│   └── projects/[projectId]/page.js
├── components/
│   ├── ConnectionBanner.jsx, EmptyState.jsx, ErrorState.jsx,
│   │   PageTransition.jsx, theme-provider.jsx
│   ├── dashboard/       (SupervisorDashboard, MemberDashboard, TeamsSection)
│   ├── kanban/          (KanbanColumn, TaskCard, NewTaskDialog, TaskDetailDialog)
│   ├── shell/           (AppShell, MeshBackground)
│   ├── skeletons/       (8 composed skeleton components)
│   └── ui/              (14 shadcn/ui primitives)
├── lib/
│   ├── api.js, auth.js, ui.js, useFetch.js, utils.js
└── public/              (static assets)
```

### Appendix B — Full Dependency Lists

**backend/package.json**

```json
"dependencies": {
  "@prisma/client": "^6.19.3",
  "bcryptjs": "^3.0.3",
  "cors": "^2.8.6",
  "dotenv": "^17.4.2",
  "express": "^5.2.1",
  "jsonwebtoken": "^9.0.3",
  "multer": "^2.2.0",
  "socket.io": "^4.8.3"
},
"devDependencies": {
  "nodemon": "^3.1.14",
  "prisma": "^6.19.3"
}
```

**frontend/package.json**

```json
"dependencies": {
  "@base-ui/react": "^1.6.0",
  "@dnd-kit/core": "^6.3.1",
  "@hookform/resolvers": "^5.4.0",
  "@radix-ui/react-slot": "^1.3.0",
  "axios": "^1.18.1",
  "class-variance-authority": "^0.7.1",
  "clsx": "^2.1.1",
  "framer-motion": "^12.42.2",
  "lucide-react": "^1.24.0",
  "next": "16.2.10",
  "next-themes": "^0.4.6",
  "react": "19.2.4",
  "react-dom": "19.2.4",
  "react-hook-form": "^7.81.0",
  "recharts": "^3.9.2",
  "shadcn": "^4.13.0",
  "socket.io-client": "^4.8.3",
  "sonner": "^2.0.7",
  "tailwind-merge": "^3.6.0",
  "tw-animate-css": "^1.4.0"
},
"devDependencies": {
  "@tailwindcss/postcss": "^4",
  "eslint": "^9",
  "eslint-config-next": "16.2.10",
  "tailwindcss": "^4"
}
```

### Appendix C — Full Prisma Schema (verbatim)

```prisma
// TasqOn — Prisma schema (Milestone 1 MVP scope only)

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

// ---------- Enums ----------
enum Role { ADMIN  SUPERVISOR  MEMBER }
enum TeamRole { SUPERVISOR  MEMBER }
enum TaskStatus { TODO  IN_PROGRESS  IN_REVIEW  DONE }
enum Priority { LOW  MEDIUM  HIGH }
enum EvidenceType { SCREENSHOT  DOCUMENT  COMMIT_LINK  VIDEO }
enum EvidenceStatus { PENDING  APPROVED  REJECTED }
enum AnomalyType { NO_EVIDENCE }
enum Severity { LOW  MEDIUM  HIGH }

// ---------- Models ----------
model User {
  id        Int      @id @default(autoincrement())
  name      String
  email     String   @unique
  password  String
  role      Role     @default(MEMBER)
  createdAt DateTime @default(now())
  teamMemberships TeamMember[]
  assignedTasks   Task[]         @relation("AssignedTasks")
  timeLogs        TimeLog[]
  uploadedFiles   EvidenceFile[]
}

model Team {
  id          Int      @id @default(autoincrement())
  name        String
  description String?
  createdAt   DateTime @default(now())
  members  TeamMember[]
  projects Project[]
}

model TeamMember {
  id         Int      @id @default(autoincrement())
  teamId     Int
  userId     Int
  roleInTeam TeamRole @default(MEMBER)
  team Team @relation(fields: [teamId], references: [id], onDelete: Cascade)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@unique([teamId, userId])
}

model Project {
  id          Int      @id @default(autoincrement())
  name        String
  description String?
  teamId      Int
  createdAt   DateTime @default(now())
  team  Team   @relation(fields: [teamId], references: [id], onDelete: Cascade)
  tasks Task[]
}

model Task {
  id           Int        @id @default(autoincrement())
  title        String
  description  String?
  status       TaskStatus @default(TODO)
  priority     Priority   @default(MEDIUM)
  assignedToId Int?
  projectId    Int
  dueDate      DateTime?
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
  assignedTo User?   @relation("AssignedTasks", fields: [assignedToId], references: [id])
  project    Project @relation(fields: [projectId], references: [id], onDelete: Cascade)
  timeLogs  TimeLog[]
  evidence  EvidenceFile[]
  anomalies AnomalyLog[]
}

model TimeLog {
  id       Int      @id @default(autoincrement())
  taskId   Int
  userId   Int
  hours    Float
  note     String?
  loggedAt DateTime @default(now())
  task Task @relation(fields: [taskId], references: [id], onDelete: Cascade)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model EvidenceFile {
  id           Int            @id @default(autoincrement())
  taskId       Int
  uploadedById Int
  filePath     String
  fileType     EvidenceType   @default(SCREENSHOT)
  status       EvidenceStatus @default(PENDING)
  uploadedAt   DateTime       @default(now())
  task       Task @relation(fields: [taskId], references: [id], onDelete: Cascade)
  uploadedBy User @relation(fields: [uploadedById], references: [id], onDelete: Cascade)
}

model AnomalyLog {
  id         Int         @id @default(autoincrement())
  taskId     Int
  type       AnomalyType @default(NO_EVIDENCE)
  severity   Severity    @default(MEDIUM)
  message    String
  detectedAt DateTime    @default(now())
  resolved   Boolean     @default(false)
  task Task @relation(fields: [taskId], references: [id], onDelete: Cascade)
}

// Lightweight, in-DB feed of task changes for the "Recent Activity" panel.
model ActivityLog {
  id        Int      @id @default(autoincrement())
  taskId    Int?
  projectId Int?
  title     String
  action    String
  actorName String
  createdAt DateTime @default(now())
}
```

### Appendix D — Environment Variables Template

No `.env.example` currently exists in the repository. The template below reflects the variable names actually read by the code (backend/server.js via dotenv, and backend/middleware/auth.js) with placeholder values substituted for the real development secret.

**backend/.env**
```
DATABASE_URL="file:./dev.db"
JWT_SECRET="replace_with_a_long_random_string"
PORT=5001
```

**frontend/.env.local**
```
NEXT_PUBLIC_API_URL=http://localhost:5001/api
```

### Appendix E — Setup Instructions (verbatim from README.md)

**Backend**
```bash
cd backend
npm install
npx prisma db push      # create the SQLite schema
npm run seed            # load demo data (idempotent — safe to re-run)
npm run dev             # http://localhost:5001
```

**Frontend (in a second terminal)**
```bash
cd frontend
npm install
npm run dev             # http://localhost:3000
```

Ports: backend runs on 5001 and frontend on 3000 (port 5000 is avoided because macOS AirPlay Receiver occupies it by default). Open http://localhost:3000 and log in with a demo account from Section 13.3.
