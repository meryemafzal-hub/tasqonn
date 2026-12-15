"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  User,
  Lock,
  Mail,
  Sparkles,
} from "lucide-react";

import api from "@/lib/api";
import { setSession } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/brand/logo";
import { SpatialCard } from "@/components/ui/spatial";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

const DEMO_ACCOUNTS = [
  {
    role: "ADMIN",
    label: "Admin",
    email: "admin@tasqon.com",
    pass: "admin123",
    icon: Sparkles,
    tone: "border-violet-500/30 bg-violet-500/10 text-violet-300 hover:border-violet-400/50",
  },
  {
    role: "SUPERVISOR",
    label: "Supervisor",
    email: "sara@tasqon.com",
    pass: "password123",
    icon: ShieldCheck,
    tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400/50",
  },
  {
    role: "MEMBER",
    label: "Member",
    email: "hamza@tasqon.com",
    pass: "password123",
    icon: User,
    tone: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:border-cyan-400/50",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [requires2FA, setRequires2FA] = useState(false);
  const [otp, setOtp] = useState("");
  // Set only while a Google login is waiting for its 2FA code.
  const [googleCredential, setGoogleCredential] = useState(null);

  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            try {
              const { data } = await api.post("/auth/google", { credential: response.credential });
              if (data.requires2FA) {
                setFormError("");
                setOtp("");
                setGoogleCredential(response.credential);
                setRequires2FA(true);
                toast.success("2FA code sent to your email.");
                return;
              }
              setSession(data.token, data.user);
              toast.success(`Welcome, ${data.user.name}.`);
              router.push("/dashboard");
            } catch (err) {
              setFormError(err?.response?.data?.error || "Google sign-in failed.");
            }
          },
        });
        const el = document.getElementById("google-signin-btn");
        if (el) window.google.accounts.id.renderButton(el, { theme: "filled_black", size: "large", width: 340 });
      }
    };
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, [router]);

  useEffect(() => {
    const flash = sessionStorage.getItem("tasqon_flash");
    if (flash) {
      toast.error(flash);
      sessionStorage.removeItem("tasqon_flash");
    }
  }, []);

  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function handleLoginWithValues(values) {
    setLoading(true);
    setFormError("");
    try {
      const payload = requires2FA ? { ...values, otp: otp.trim() } : values;
      const { data } = await api.post("/auth/login", payload);
      if (data.requires2FA) {
        setRequires2FA(true);
        toast.success("2FA code sent to your email.");
        return;
      }
      setSession(data.token, data.user);
      toast.success(`Welcome back, ${data.user.name}.`);
      router.push("/dashboard");
    } catch (err) {
      setFormError(
        err?.response?.data?.error || "Login failed. Please check your details and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // Second step of a Google login: send the same Google token again with the emailed code.
  async function submitGoogleCode() {
    if (!otp.trim()) {
      setFormError("Enter the 2FA code from your email.");
      return;
    }
    setLoading(true);
    setFormError("");
    try {
      const { data } = await api.post("/auth/google", { credential: googleCredential, otp: otp.trim() });
      setSession(data.token, data.user);
      toast.success(`Welcome, ${data.user.name}.`);
      router.push("/dashboard");
    } catch (err) {
      setFormError(err?.response?.data?.error || "Google sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  function cancelTwoFactor() {
    setGoogleCredential(null);
    setRequires2FA(false);
    setOtp("");
    setFormError("");
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (googleCredential) {
      await submitGoogleCode();
      return;
    }
    const valid = await form.trigger();
    if (!valid) return;
    const values = form.getValues();
    await handleLoginWithValues(values);
  }

  function quickFill(account) {
    form.setValue("email", account.email);
    form.setValue("password", account.pass);
    cancelTwoFactor();
  }

  return (
    <div className="relative isolate flex min-h-screen flex-col overflow-hidden bg-[#0a0d14] text-[#d5dbe5]">
      {/* Ambient background glow */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="dot-background absolute inset-0 opacity-30" />
        <div className="animate-ken-burns absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_20%,rgba(5,150,105,0.14),transparent_65%),radial-gradient(circle_at_80%_40%,rgba(20,184,166,0.1),transparent_50%)]" />
        <div className="noise-overlay absolute inset-0" />
      </div>

      <header className="container-page flex h-20 items-center justify-between">
        <Link href="/" aria-label="TasqOn home">
          <Logo />
        </Link>
        <Link
          href="/"
          className="text-xs font-medium text-slate-400 transition-colors hover:text-white"
        >
          ← Back to home
        </Link>
      </header>

      <main className="container-page flex flex-1 items-center justify-center py-10">
        <div className="w-full max-w-md">
          <SpatialCard tilt={3} className="p-7 sm:p-8">
            <div className="mb-6 text-center">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Sign In to <span className="text-emerald-400">TasqOn</span>
              </h1>
              <p className="mt-1.5 text-xs text-slate-400">
                Access your projects, team workspace, and evidence board.
              </p>
            </div>

            {/* Quick Demo Credentials Switcher */}
            <div className="mb-6">
              <p className="mb-2 text-[10.5px] font-mono uppercase tracking-wider text-slate-500">
                1-Click Demo Accounts
              </p>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => quickFill(acc)}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition-all ${acc.tone}`}
                  >
                    <acc.icon className="h-4 w-4" />
                    <span className="text-[11px] font-semibold">{acc.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <Form {...form}>
              <form onSubmit={onSubmit} noValidate className="space-y-4">
                <AnimatePresence>
                  {formError && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{formError}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* A Google login needs no email or password, only the 2FA code below. */}
                {!googleCredential && (
                  <>
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                            Email Address
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                              <Input
                                type="email"
                                placeholder="you@example.com"
                                className="h-11 rounded-xl border-white/10 bg-white/[0.04] pl-10 text-white placeholder:text-slate-500 focus-visible:ring-emerald-500/40"
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-xs text-rose-400" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center justify-between">
                            <FormLabel className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                              Password
                            </FormLabel>
                            <Link
                              href="/forgot-password"
                              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 hover:underline"
                            >
                              Forgot password?
                            </Link>
                          </div>
                          <FormControl>
                            <div className="relative">
                              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                              <Input
                                type="password"
                                placeholder="••••••••"
                                className="h-11 rounded-xl border-white/10 bg-white/[0.04] pl-10 text-white placeholder:text-slate-500 focus-visible:ring-emerald-500/40"
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-xs text-rose-400" />
                        </FormItem>
                      )}
                    />

                  </>
                )}

                {requires2FA && (
                  <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                      Two-Factor OTP Code
                    </label>
                    <Input
                      type="text"
                      placeholder="Enter 6-digit 2FA code from email"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="h-11 rounded-xl border-white/10 bg-white/[0.04] text-white placeholder:text-slate-500 focus-visible:ring-emerald-500/40"
                    />
                    <button
                      type="button"
                      onClick={cancelTwoFactor}
                      className="text-xs text-slate-400 hover:text-white hover:underline"
                    >
                      Use a different account
                    </button>
                  </div>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="btn-anim mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 font-medium text-white shadow-lg transition-colors hover:bg-emerald-500"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {requires2FA ? "Verifying 2FA…" : "Signing in…"}
                    </>
                  ) : (
                    <>
                      {requires2FA ? "Verify 2FA & Sign In" : "Sign In to Workspace"}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            </Form>

            {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
              <div className="mt-4 flex justify-center">
                <div id="google-signin-btn" />
              </div>
            )}

            <div className="my-6 flex items-center gap-3 text-[11px] text-slate-600">
              <span className="h-px flex-1 bg-white/[0.08]" />
              or
              <span className="h-px flex-1 bg-white/[0.08]" />
            </div>

            <p className="text-center text-xs text-slate-400">
              Don&apos;t have an account?{" "}
              <Link href="/signup" className="font-semibold text-emerald-400 hover:text-emerald-300 hover:underline">
                Create one now
              </Link>
            </p>
          </SpatialCard>
        </div>
      </main>

      <footer className="py-4 text-center text-[11px] text-slate-600">
        © {new Date().getFullYear()} TasqOn · Accountable Teamwork. Verifiable Proof.
      </footer>
    </div>
  );
}
