# TasqOn — Project Guide for Claude Code

## Project
TasqOn is an FYP task/team/workload management web app — like Trello/Jira but with built-in evidence-of-work verification and anomaly detection.

## Current Milestone
FYP Part 1 (Milestone 1 of 4). Build ONLY the MVP slice.

## Tech Stack (LOCKED — do not deviate, do not suggest alternatives)
Backend:
- Runtime: Node.js (v18+)
- Framework: Express.js
- ORM: Prisma
- Database: SQLite (file:./dev.db)
- Auth: JWT (jsonwebtoken) + bcryptjs
- File uploads: Multer (local storage in backend/uploads)
- Real-time: Socket.io (installed, minimal use in Part 1)
- HTTP: axios
- Language: JavaScript (NOT TypeScript)

Frontend:
- Framework: Next.js 15 (App Router, JavaScript, no src/ dir)
- UI Lib: React 19
- Styling: Tailwind CSS v4
- Components: shadcn/ui + Radix UI primitives
- Icons: Lucide React
- Charts: Recharts
- Animations: Framer Motion
- Drag-and-drop: @dnd-kit/core
- Real-time: socket.io-client
- HTTP: axios
- Utils: clsx, tailwind-merge

## Roles
ADMIN, SUPERVISOR, MEMBER

## Rules for Claude Code
Part 1 FYP scope only. Do NOT build Sprints, Skills, PDF/CSV reports, WorkloadSnapshots, extra anomaly rules, password reset, OAuth, cloud storage, or Socket.io real-time feed. Do not switch stacks. Ask before adding new dependencies.

- Complete ONE feature per session
- Do not refactor unrelated files
- Keep code readable — students must be able to explain every line in defense
- Backend routes prefixed /api
- shadcn/ui components live in frontend/components/ui
