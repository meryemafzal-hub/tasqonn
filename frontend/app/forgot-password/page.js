"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2, AlertCircle, ArrowRight, Mail, Lock, KeyRound } from "lucide-react";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/brand/logo";
import { SpatialCard } from "@/components/ui/spatial";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSendOtp(e) {
    e.preventDefault();
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await api.post("/auth/forgot-password", { email: email.trim() });
      toast.success("If an account exists for this email, a reset code has been sent to it.");
      setStep(2);
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to send reset code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    if (!otp.trim() || newPassword.length < 8) {
      setError("Enter the 6-digit OTP and a new password (min 8 characters).");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await api.post("/auth/reset-password", {
        email: email.trim(),
        otp: otp.trim(),
        newPassword,
      });
      toast.success("Password reset successful. Please sign in.");
      router.push("/login");
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to reset password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative isolate flex min-h-screen flex-col overflow-hidden bg-[#0a0d14] text-[#d5dbe5]">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="dot-background absolute inset-0 opacity-30" />
        <div className="animate-ken-burns absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_20%,rgba(5,150,105,0.14),transparent_65%),radial-gradient(circle_at_20%_40%,rgba(20,184,166,0.1),transparent_50%)]" />
        <div className="noise-overlay absolute inset-0" />
      </div>

      <header className="container-page flex h-20 items-center justify-between">
        <Link href="/" aria-label="TasqOn home">
          <Logo />
        </Link>
        <Link
          href="/login"
          className="text-xs font-medium text-slate-400 transition-colors hover:text-white"
        >
          Back to Sign In
        </Link>
      </header>

      <main className="container-page flex flex-1 items-center justify-center py-10">
        <div className="w-full max-w-md">
          <SpatialCard className="p-8">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {step === 1 ? "Reset your password" : "Enter verification code"}
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              {step === 1
                ? "We'll send a 6-digit OTP to your email."
                : `Enter the code sent to ${email} and choose a new password.`}
            </p>

            {error && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {step === 1 ? (
              <form onSubmit={handleSendOtp} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <Input
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-11 rounded-xl border-white/10 bg-white/[0.04] pl-10 text-white placeholder:text-slate-500 focus-visible:ring-emerald-500/40"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  size="lg"
                  disabled={loading}
                  className="btn-anim flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 font-medium text-white hover:bg-emerald-500"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending OTP…
                    </>
                  ) : (
                    <>
                      Send Reset Code
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    6-Digit OTP
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <Input
                      type="text"
                      placeholder="123456"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="h-11 rounded-xl border-white/10 bg-white/[0.04] pl-10 text-white placeholder:text-slate-500 focus-visible:ring-emerald-500/40"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <Input
                      type="password"
                      placeholder="••••••••"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="h-11 rounded-xl border-white/10 bg-white/[0.04] pl-10 text-white placeholder:text-slate-500 focus-visible:ring-emerald-500/40"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  size="lg"
                  disabled={loading}
                  className="btn-anim flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 font-medium text-white hover:bg-emerald-500"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Resetting…
                    </>
                  ) : (
                    <>
                      Reset Password
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            )}
          </SpatialCard>
        </div>
      </main>
    </div>
  );
}
