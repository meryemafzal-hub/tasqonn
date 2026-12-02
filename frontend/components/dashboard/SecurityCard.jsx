"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";

import api from "@/lib/api";
import { getToken, setSession } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export default function SecurityCard({ user }) {
  const [enabled, setEnabled] = useState(Boolean(user?.twoFactorEnabled));
  const [saving, setSaving] = useState(false);

  async function toggle2FA() {
    setSaving(true);
    try {
      const next = !enabled;
      const { data } = await api.patch("/auth/2fa", { enabled: next });
      setEnabled(Boolean(data.user.twoFactorEnabled));
      setSession(getToken(), data.user);
      toast.success(next ? "Two-Factor Authentication (Email OTP) enabled." : "Two-Factor Authentication disabled.");
    } catch {
      toast.error("Failed to update 2FA setting.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-400">
          <ShieldCheck className="h-4.5 w-4.5" />
        </span>
        <div>
          <h2 className="font-semibold text-white">Two-Factor Authentication (Email OTP)</h2>
          <p className="text-xs text-slate-400">
            Require a 6-digit verification code sent to {user?.email} on every sign-in.
          </p>
        </div>
      </div>

      <Button
        size="sm"
        variant={enabled ? "outline" : "default"}
        disabled={saving}
        onClick={toggle2FA}
        className={enabled ? "border-emerald-500/40 text-emerald-300" : "bg-emerald-600 hover:bg-emerald-500"}
      >
        {enabled ? "2FA Enabled (Disable)" : "Enable 2FA"}
      </Button>
    </div>
  );
}
