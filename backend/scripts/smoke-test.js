// One-command check of the running backend.
//
//   1. Start the backend (npm run dev) with a freshly seeded database (npm run seed)
//   2. In a second terminal, from the backend folder:  npm run smoke
//
// It logs in as the demo users, creates its own "Smoke test" project and tasks in the Web Team,
// exercises the security and verification features, and prints PASS or FAIL for every check.
// It deletes the tasks it created. The empty "Smoke test" project stays (there is no delete route).
//
// Needs Node 18+ (built-in fetch). Logging in uses the login rate limit (10 per 15 minutes per IP),
// and each run logs in 4 times, so do not run it more than twice in quick succession.
const crypto = require("crypto");

const BASE = process.env.API_URL || "http://localhost:5001/api";
const PASSWORD = "password123"; // demo accounts from the seed script (see README)
const ADMIN_PASSWORD = "admin123";

// A valid 1x1 PNG, so the evidence upload has a real image.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

let passed = 0;
let failed = 0;

function check(name, ok, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? "  -> " + detail : ""}`);
  }
}

// Small fetch wrapper: returns { status, body }.
async function api(method, path, { token, json, form, headers = {}, rawBody } = {}) {
  const options = { method, headers: { ...headers }, redirect: "manual" };
  if (token) options.headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(json);
  }
  if (rawBody !== undefined) options.body = rawBody;
  if (form) options.body = form;
  const res = await fetch(BASE + path, options);
  let body = null;
  const text = await res.text();
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

async function login(email, password) {
  const { status, body } = await api("POST", "/auth/login", { json: { email, password } });
  if (status !== 200 || !body || !body.token) {
    throw new Error(`Could not log in as ${email} (HTTP ${status}). Did you run "npm run seed"? Response: ${JSON.stringify(body)}`);
  }
  return { token: body.token, user: body.user };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Poll until the project has an open anomaly of this type on this task (background jobs are async).
async function waitForFlag(token, projectId, taskId, type, tries = 12) {
  for (let i = 0; i < tries; i++) {
    const { body } = await api("GET", `/anomalies?projectId=${projectId}&resolved=all`, { token });
    if (Array.isArray(body) && body.some((a) => a.taskId === taskId && a.type === type)) return true;
    await sleep(500);
  }
  return false;
}

async function main() {
  console.log(`Smoke test against ${BASE}\n`);

  // ---- reachability
  try {
    const health = await api("GET", "/health");
    check("backend is reachable", health.status === 200, `HTTP ${health.status}`);
  } catch (err) {
    console.log(`  FAIL  cannot reach ${BASE}: ${err.message}`);
    console.log("\nStart the backend first (npm run dev) and check the port in backend/.env.");
    process.exit(1);
  }

  // ---- logins
  const sara = await login("sara@tasqon.com", PASSWORD); // supervisor, Web Team
  const hamza = await login("hamza@tasqon.com", PASSWORD); // member, Web Team
  const ali = await login("ali@tasqon.com", PASSWORD); // supervisor, Mobile Team
  const admin = await login("admin@tasqon.com", ADMIN_PASSWORD);
  check("demo users can log in", true);

  console.log("\nAccess control");
  const unauth = await api("GET", "/projects");
  check("no token -> 401", unauth.status === 401, `got ${unauth.status}`);

  const teams = await api("GET", "/teams", { token: sara.token });
  const webTeam = Array.isArray(teams.body) && teams.body.find((t) => /web/i.test(t.name));
  check("Sara sees the Web Team", !!webTeam, JSON.stringify(teams.body).slice(0, 120));
  if (!webTeam) throw new Error("Web Team not found; reseed the database.");

  const stamp = new Date().toISOString().slice(0, 19);
  const proj = await api("POST", "/projects", {
    token: sara.token,
    json: { name: `Smoke test ${stamp}`, teamId: webTeam.id },
  });
  check("Sara can create a project in her team", proj.status === 201, `got ${proj.status}`);
  const projectId = proj.body.id;

  const aliCreate = await api("POST", "/projects", {
    token: ali.token,
    json: { name: "Should fail", teamId: webTeam.id },
  });
  check("Ali (other team's supervisor) cannot create a Web Team project", aliCreate.status === 403, `got ${aliCreate.status}`);

  check("Hamza (member) can open the project", (await api("GET", `/projects/${projectId}`, { token: hamza.token })).status === 200);
  check("Ali (other team) cannot open the project", (await api("GET", `/projects/${projectId}`, { token: ali.token })).status === 403);
  check("Ali cannot list its tasks", (await api("GET", `/tasks?projectId=${projectId}`, { token: ali.token })).status === 403);
  check("Ali cannot see its anomalies", (await api("GET", `/anomalies?projectId=${projectId}`, { token: ali.token })).status === 403);
  check("project data never includes the webhook secret", !JSON.stringify((await api("GET", `/projects/${projectId}`, { token: sara.token })).body).includes("githubWebhookSecret"));

  // ---- tasks
  const created = [];
  async function newTask(title, assignee = hamza.user.id) {
    const r = await api("POST", "/tasks", { token: sara.token, json: { title, projectId, assignedToId: assignee } });
    if (r.status !== 201) throw new Error(`Could not create task "${title}": HTTP ${r.status} ${JSON.stringify(r.body)}`);
    created.push(r.body.id);
    return r.body.id;
  }
  const withEvidence = await newTask("smoke: has evidence");
  const noEvidenceA = await newTask("smoke: no evidence A");
  const noEvidenceB = await newTask("smoke: no evidence B");
  const noEvidenceC = await newTask("smoke: no evidence C");
  const githubTask = await newTask("smoke: github task");
  const gated = await newTask("smoke: evidence required");
  check("tasks created for Hamza", created.length === 6);

  console.log("\nEvidence");
  function evidenceForm(taskId) {
    const form = new FormData();
    form.append("file", new Blob([PNG], { type: "image/png" }), "smoke.png");
    form.append("taskId", String(taskId));
    form.append("fileType", "SCREENSHOT");
    return form;
  }
  const notAssignee = await api("POST", "/evidence", { token: sara.token, form: evidenceForm(withEvidence) });
  check("only the assignee can upload evidence (Sara refused)", notAssignee.status === 403, `got ${notAssignee.status}`);

  const up = await api("POST", "/evidence", { token: hamza.token, form: evidenceForm(withEvidence) });
  check("assignee Hamza can upload evidence", up.status === 201, `got ${up.status} ${JSON.stringify(up.body).slice(0, 150)}`);
  const evidenceId = up.body && up.body.id;

  check("Ali (other team) cannot approve it", (await api("PATCH", `/evidence/${evidenceId}/approve`, { token: ali.token })).status === 403);
  check("Hamza cannot approve his own evidence", (await api("PATCH", `/evidence/${evidenceId}/approve`, { token: hamza.token })).status === 403);
  check("Sara (team supervisor) can approve", (await api("PATCH", `/evidence/${evidenceId}/approve`, { token: sara.token })).status === 200);

  const fileOk = await api("GET", `/evidence/${evidenceId}/file`, { token: hamza.token });
  check("a team member can open the file", fileOk.status === 200 || fileOk.status === 302, `got ${fileOk.status}`);
  check("another team cannot open the file", (await api("GET", `/evidence/${evidenceId}/file`, { token: ali.token })).status === 403);
  check("the file is not public under /uploads", (await fetch(BASE.replace(/\/api$/, "") + "/uploads/anything.png")).status === 404);

  console.log("\nAnomaly rules");
  for (const id of [noEvidenceA, noEvidenceB, noEvidenceC]) {
    await api("PATCH", `/tasks/${id}`, { token: sara.token, json: { status: "DONE" } });
  }
  check("NO_EVIDENCE flag raised", await waitForFlag(sara.token, projectId, noEvidenceA, "NO_EVIDENCE"));
  check("BULK_CLOSURE flag raised (3 tasks closed in a row)", await waitForFlag(sara.token, projectId, noEvidenceC, "BULK_CLOSURE"));

  const risk = await api("GET", `/risk/project/${projectId}`, { token: sara.token });
  check("risk scores load for the supervisor", risk.status === 200 && Array.isArray(risk.body.members), `got ${risk.status}`);
  check("task risk lists the flagged task with reasons", risk.status === 200 && risk.body.tasks.some((t) => t.taskId === noEvidenceA && t.score > 0 && t.reasons.length > 0));
  check("risk scores are hidden from members", (await api("GET", `/risk/project/${projectId}`, { token: hamza.token })).status === 403);
  check("risk scores are hidden from another team's supervisor", (await api("GET", `/risk/project/${projectId}`, { token: ali.token })).status === 403);

  console.log("\nProject settings");
  check("Ali cannot change the project's settings", (await api("PATCH", `/projects/${projectId}/settings`, { token: ali.token, json: { enforceEvidence: true } })).status === 403);
  const enforceOn = await api("PATCH", `/projects/${projectId}/settings`, { token: sara.token, json: { enforceEvidence: true } });
  check("Sara can switch on 'evidence required'", enforceOn.status === 200, `got ${enforceOn.status}`);
  const blocked = await api("PATCH", `/tasks/${gated}`, { token: sara.token, json: { status: "DONE" } });
  check("DONE is blocked without evidence", blocked.status === 400, `got ${blocked.status}`);
  await api("PATCH", `/projects/${projectId}/settings`, { token: sara.token, json: { enforceEvidence: false } });
  const allowed = await api("PATCH", `/tasks/${gated}`, { token: sara.token, json: { status: "DONE" } });
  check("DONE allowed again once the switch is off", allowed.status === 200, `got ${allowed.status}`);

  console.log("\nGitHub webhook");
  const gh = await api("PATCH", "/users/me", { token: hamza.token, json: { githubLogin: "hamza-smoke" } });
  check("Hamza can save his GitHub username", gh.status === 200, `got ${gh.status} ${JSON.stringify(gh.body).slice(0, 100)}`);
  const settings = await api("PATCH", `/projects/${projectId}/settings`, {
    token: sara.token,
    json: { githubRepo: "smoke-org/smoke-repo", regenerateSecret: true },
  });
  const secret = settings.body && settings.body.webhookSecret;
  check("a webhook secret is generated", settings.status === 200 && !!secret, `got ${settings.status}`);

  await api("PATCH", `/tasks/${githubTask}`, { token: sara.token, json: { status: "DONE" } });
  const payload = JSON.stringify({
    action: "closed",
    repository: { full_name: "smoke-org/smoke-repo" },
    pull_request: {
      number: 9001,
      title: `TASK-${githubTask} smoke change`,
      user: { login: "someone-else" },
      merged: true,
      additions: 120,
      deletions: 4,
      head: { sha: "abc123", ref: "feature/smoke" },
    },
  });
  const hook = (body, signature, delivery) =>
    api("POST", `/github/webhook/${projectId}`, {
      rawBody: body,
      headers: {
        "Content-Type": "application/json",
        "X-GitHub-Event": "pull_request",
        "X-GitHub-Delivery": delivery,
        "X-Hub-Signature-256": signature,
      },
    });
  const goodSig = "sha256=" + crypto.createHmac("sha256", secret || "x").update(payload).digest("hex");
  check("a wrong signature is rejected (401)", (await hook(payload, "sha256=" + "0".repeat(64), "smoke-bad")).status === 401);
  const good = await hook(payload, goodSig, "smoke-" + Date.now());
  check("a correctly signed webhook is accepted (202)", good.status === 202, `got ${good.status} ${JSON.stringify(good.body)}`);
  check("PR written by someone else raises GITHUB_AUTHOR_MISMATCH", await waitForFlag(sara.token, projectId, githubTask, "GITHUB_AUTHOR_MISMATCH"));

  console.log("\nAudit log");
  const audit = await api("GET", "/audit/verify", { token: admin.token });
  check("audit chain verifies for the admin", audit.status === 200 && audit.body.valid === true, JSON.stringify(audit.body));
  check("audit log is admin only", (await api("GET", "/audit/verify", { token: sara.token })).status === 403);

  // ---- cleanup
  console.log("\nCleaning up");
  await api("PATCH", `/projects/${projectId}/settings`, { token: sara.token, json: { githubRepo: "", enforceEvidence: false } });
  for (const id of created) await api("DELETE", `/tasks/${id}`, { token: sara.token });
  await api("PATCH", "/users/me", { token: hamza.token, json: { githubLogin: "" } });
  console.log("  deleted the smoke-test tasks");
}

main()
  .catch((err) => {
    failed += 1;
    console.log(`\nSTOPPED: ${err.message}`);
  })
  .finally(() => {
    console.log(`\n${passed} passed, ${failed} failed`);
    process.exit(failed === 0 ? 0 : 1);
  });
