"use client";

import { useState } from "react";
import { toast } from "sonner";
import { GitBranch } from "lucide-react";

import api from "@/lib/api";
import { getToken, getUser, setSession } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Lets a user link their GitHub username so the app can check who authored a pull request.
export default function GithubCard({ user }) {
  const [login, setLogin] = useState(user?.githubLogin || "");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const { data } = await api.patch("/users/me", { githubLogin: login });
      setLogin(data.githubLogin || "");
      setSession(getToken(), { ...getUser(), githubLogin: data.githubLogin });
      toast.success(data.githubLogin ? "GitHub username saved." : "GitHub username removed.");
    } catch (err) {
      toast.error(err?.response?.data?.error || "Failed to save GitHub username.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-400">
          <GitBranch className="h-4.5 w-4.5" />
        </span>
        <div>
          <h2 className="font-semibold text-white">GitHub username</h2>
          <p className="text-xs text-slate-400">
            Used to check that pull requests linked to your tasks (title or branch containing TASK-&lt;id&gt;) are really yours.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Input
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          placeholder="octocat"
          className="h-9 w-44 border-white/10 bg-white/[0.04] text-white"
        />
        <Button size="sm" disabled={saving} onClick={save} className="bg-emerald-600 hover:bg-emerald-500">
          Save
        </Button>
      </div>
    </div>
  );
}
