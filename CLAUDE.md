# TasqOn — Project Guide for Claude Code

## Project
TasqOn is an FYP task/team/workload management web app — like Trello/Jira but with built-in
evidence-of-work verification and explainable anomaly scoring.

Research focus: "Automated verification of task-completion evidence with explainable anomaly
scoring, evaluated against ground truth." See `docs/EVALUATION_PROTOCOL.md`.

## Tech Stack
Backend: Node.js 18+, Express 5, Prisma 6 on PostgreSQL (Supabase), JWT + bcryptjs, Multer,
Cloudinary (local-disk fallback), Socket.io, node-cron, Nodemailer. JavaScript, not TypeScript.
Frontend: Next.js (App Router, JavaScript, no src/), React 19, Tailwind v4, shadcn/ui,
Recharts, Framer Motion, @dnd-kit, axios. Note `frontend/AGENTS.md`: read the bundled Next.js docs
in `node_modules/next/dist/docs/` before writing Next-specific code.

Testing: Node's built-in runner (`cd backend && npm test`). Evaluation: `npm run eval`.

## Roles
ADMIN, SUPERVISOR, MEMBER. ADMIN is never self-service; create it with the seed script or in the database.
Team-level rights come from `TeamMember.roleInTeam`; use the helpers in `backend/services/access.js`
(`canAccessTeam`, `canSuperviseTeam`, ...) for every new route.

## Rules for Claude Code
- Ask before adding new dependencies. (`jimp` is deliberately optional: perceptual hashing is skipped without it.)
- Every new route must check team membership; never trust a global role alone.
- Detection logic goes in pure functions (no Prisma, no I/O) so it can be unit-tested and reused by `backend/eval/`.
- Every flag needs a human-readable `message` and, where possible, `details` explaining why it was raised.
- Do not refactor unrelated files. One feature per session.
- Keep code readable — students must be able to explain every line in the defense.
- Backend routes are prefixed `/api`. shadcn/ui components live in `frontend/components/ui`.
- Never commit real secrets. `backend/env.txt` is a template only.
