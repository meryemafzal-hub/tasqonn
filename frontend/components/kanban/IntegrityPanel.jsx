"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Supervisor-only tab: explainable risk scores + GitHub / evidence settings for the project.
export default function IntegrityPanel({ project, onProjectChanged }) {
  const [risk, setRisk] = useState(null);
  const [error, setError] = useState(null);
  const [repo, setRepo] = useState(project.githubRepo || "");
  const [enforce, setEnforce] = useState(Boolean(project.enforceEvidence));
  const [automation, setAutomation] = useState(project.automationEnabled !== false);
  const [rules, setRules] = useState([]);
  const [secret, setSecret] = useState(null); // shown once, right after it is generated
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get(`/risk/project/${project.id}`)
      .then(({ data }) => setRisk(data))
      .catch(() => setError("Couldn't load risk scores."));
    api
      .get("/projects/automation-rules")
      .then(({ data }) => setRules(data))
      .catch(() => {});
  }, [project.id]);

  async function saveSettings(extra = {}) {
    setSaving(true);
    try {
      const { data } = await api.patch(`/projects/${project.id}/settings`, {
        githubRepo: repo,
        enforceEvidence: enforce,
        automationEnabled: automation,
        ...extra,
      });
      if (data.webhookSecret) setSecret(data.webhookSecret);
      toast.success("Project settings saved.");
      onProjectChanged?.();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  const levelColor = (score) =>
    score >= 60 ? "text-rose-300" : score >= 30 ? "text-amber-300" : "text-emerald-300";

  return (
    <div className="space-y-4">
      <div className="glass rounded-2xl p-5">
        <h2 className="font-semibold text-white">Evidence &amp; GitHub settings</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Input
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            placeholder="owner/repository"
            className="h-9 w-64 border-white/10 bg-white/[0.04] text-white"
          />
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={enforce} onChange={(e) => setEnforce(e.target.checked)} />
            Require evidence before a task can be DONE
          </label>
          <Button size="sm" disabled={saving} onClick={() => saveSettings()} className="bg-emerald-600 hover:bg-emerald-500">
            Save
          </Button>
          {project.hasGithubSecret && (
            <Button size="sm" variant="outline" disabled={saving} onClick={() => saveSettings({ regenerateSecret: true })}>
              New webhook secret
            </Button>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          In GitHub: Settings → Webhooks → payload URL <code>{"<backend-url>"}/api/github/webhook/{project.id}</code>,
          content type <code>application/json</code>, events <em>Pull requests</em> and <em>Check suites</em>.
        </p>
        {secret && (
          <p className="mt-2 break-all rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 font-mono text-xs text-amber-200">
            Webhook secret (shown once, copy it now): {secret}
          </p>
        )}
      </div>

      <div className="glass rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-white">Automation rules</h2>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={automation} onChange={(e) => setAutomation(e.target.checked)} />
            On for this project (press Save above)
          </label>
        </div>
        <ul className="mt-2 list-disc pl-5 text-xs text-slate-300">
          {rules.map((rule) => (
            <li key={rule.id}>{rule.text}</li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-500">
          Moves made by a rule or by GitHub show up in each task&apos;s status history. A merged pull request never
          moves a task to Done.
        </p>
      </div>

      {error && <p className="text-sm text-rose-300">{error}</p>}

      {risk && (
        <>
          <div className="glass rounded-2xl p-5">
            <h2 className="font-semibold text-white">Member risk</h2>
            <p className="text-xs text-slate-400">
              Workload skew (Gini): {risk.workloadGini} — 0 is perfectly even, towards 1 means one person carries the project.
            </p>
            <div className="mt-3 space-y-3">
              {risk.members.map((m) => (
                <div key={m.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-white">{m.name}</span>
                    <span className={`font-mono text-sm font-semibold ${levelColor(m.score)}`}>{m.score}/100</span>
                  </div>
                  {m.reasons.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-500">No unusual patterns.</p>
                  ) : (
                    <ul className="mt-1 list-disc pl-5 text-xs text-slate-300">
                      {m.reasons.map((r) => (
                        <li key={r.feature}>{r.message}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="glass rounded-2xl p-5">
            <h2 className="font-semibold text-white">Task risk</h2>
            {risk.tasks.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No flagged tasks.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {risk.tasks.map((t) => (
                  <div key={t.taskId} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-white">
                        #{t.taskId} {t.title}
                      </span>
                      <span className={`font-mono text-sm font-semibold ${levelColor(t.score)}`}>{t.score}/100</span>
                    </div>
                    <ul className="mt-1 list-disc pl-5 text-xs text-slate-300">
                      {t.reasons.map((r) => (
                        <li key={r.type}>{r.message}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
