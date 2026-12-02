# TasqOn — FYP Defense Demo Script

A click-by-click walkthrough that shows the **full evidence + anomaly loop**, the
novelty of TasqOn. Budget ~7–8 minutes.

## Before you start
1. Backend running: `cd backend && npm run seed && npm run dev` (→ `:5001`)
2. Frontend running: `cd frontend && npm run dev` (→ `:3000`)
3. Open http://localhost:3000 in the browser.
4. Have these two logins ready:
   - **Sara (Supervisor)** — `sara@tasqon.com` / `password123`
   - **Hamza (Member)** — `hamza@tasqon.com` / `password123`

> Tip: re-run `npm run seed` beforehand for a clean, predictable starting state.

---

## 1. Login as Sara (Supervisor) — dashboard tour
1. On the landing page click **Login**.
2. Enter `sara@tasqon.com` / `password123` → **Log in**.
3. You land on the **Supervisor Dashboard**. Point out:
   - **Stat cards**: Total Projects, Total Tasks, In Progress, **Unresolved Anomalies (1)**.
   - **Hours Logged Per Member** bar chart — note the colour coding:
     **Ayesha is red (>45h)**, **Hamza is amber (30–45h)**. Use the project dropdown to show it's per-project.
   - **Active Anomalies** panel — one `NO_EVIDENCE` flag on *"Deploy to staging"*.
   - **Recent Activity** feed — recent status changes / evidence uploads.

## 2. Open the Kanban board
1. Scroll to **Your Teams** → click **Web Team**.
2. In **Projects**, click **TasqOn Website**.
3. Tour the board: four columns (**To Do / In Progress / In Review / Done**) with
   task counts, priority badges (grey/amber/red), assignee initials, due dates,
   and the red ⚠ on any anomalous task.

## 3. Create a task and assign it to Hamza
1. Click **+ New Task** (top right — visible because Sara is the team supervisor).
2. Fill in: Title **"Add password strength meter"**, Priority **HIGH**,
   Assignee **Hamza Ahmed**, a due date.
3. Click **Create task** → it appears in **To Do**.
4. **Log out** (top-right).

## 4. Login as Hamza (Member) — work the task
1. **Login** as `hamza@tasqon.com` / `password123`.
2. His **Member Dashboard** shows **My Tasks**, **Hours This Week**, **My Recent Evidence**.
3. Go to **Web Team → TasqOn Website** board.
4. Find **"Add password strength meter"** in **To Do** and **drag it to In Progress**.
   (Point out: a member can only drag tasks assigned to them — other cards show a plain cursor.)
5. Click the card → **Task Detail** dialog → **Time Logs** section → enter **2** hours,
   a short note, **Add**. The total updates.

## 5. Trigger the anomaly — move to Done with no evidence
1. Close the dialog. **Drag the task from In Progress → Done.**
2. A **red ⚠ badge appears on the card immediately** (hover for *"Has unresolved anomaly"*).
3. This is the **NO_EVIDENCE** rule firing: a task was completed with no proof of work.

## 6. Upload evidence — anomaly auto-resolves
1. Click the card → **Task Detail**.
2. The **Anomalies** section lists *"Task marked DONE without any evidence uploaded"*.
3. In the **Evidence** section (upload form shows because Hamza is the assignee):
   choose any image file, set type **Screenshot**, click **Upload**.
4. Watch it happen: toast *"Evidence uploaded — any anomaly auto-resolves"*,
   the anomaly flips to **"No unresolved anomalies"**, the evidence appears as **PENDING**,
   and after closing the dialog the **red badge is gone** from the card.
5. **Log out.**

## 7. Back to Sara — verify + approve
1. **Login** as Sara again.
2. On the dashboard, the **Active Anomalies** panel no longer lists that task
   (Unresolved Anomalies stat dropped). The manual **Mark Resolved** button is also
   available here for anything a supervisor wants to clear by hand.
3. Open **Web Team → TasqOn Website → the task → Task Detail → Evidence**.
4. On the PENDING item click the green **✓** to **Approve** (or red **✗** to reject).
   Status flips to **APPROVED**.

## 8. Show the chart reflecting Hamza's hours
1. Return to the **Dashboard**.
2. In **Hours Logged Per Member**, Hamza's bar now includes the **+2h** logged in step 4.
3. Recap the story: *plan work → do work → prove work → the system verifies it and
   flags anything unproven → supervisor reviews → workload stays visible on the dashboard.*

---

## One-liner for the panel
> "TasqOn isn't just a task board — it closes the loop between *claiming* work is
> done and *proving* it, and automatically flags the gap."
