"use client";

import { useState } from "react";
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
  User,
  Sparkles,
  Lock,
  Mail,
  UserCircle,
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

const signupSchema = z.object({
  name: z.string().min(2, "Name is too short"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["ADMIN", "SUPERVISOR", "MEMBER"]),
});

const ROLES = [
  {
    id: "MEMBER",
    label: "Member",
    blurb: "Work, log hours, upload evidence",
    icon: User,
  },
  {
    id: "SUPERVISOR",
    label: "Supervisor",
    blurb: "Review tasks, approve/reject proof",
    icon: ShieldCheck,
  },
  {
    id: "ADMIN",
    label: "Admin",
    blurb: "Manage teams, projects and access",
    icon: Sparkles,
  },
];

export default function SignupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");

  const form = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: "", email: "", password: "", role: "MEMBER" },
  });

  const selectedRole = form.watch("role");

  async function onSubmit(e) {
    e.preventDefault();
    const valid = await form.trigger();
    if (!valid) return;
    const values = form.getValues();

    setLoading(true);
    setFormError("");
    try {
      if (!otpSent) {
        await api.post("/auth/send-otp", { email: values.email, purpose: "SIGNUP" });
        setOtpSent(true);
        toast.success("Verification code sent to your email.");
      } else {
        if (!otp.trim()) {
          setFormError("Please enter the 6-digit verification code.");
          setLoading(false);
          return;
        }
        const { data } = await api.post("/auth/signup", { ...values, otp: otp.trim() });
        setSession(data.token, data.user);
        toast.success("Account created. Welcome to TasqOn.");
        router.push("/dashboard");
      }
    } catch (err) {
      setFormError(err?.response?.data?.error || "Signup failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative isolate flex min-h-screen flex-col overflow-hidden bg-[#0a0d14] text-[#d5dbe5]">
      {/* Ambient background glow */}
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
          Already have an account? Sign In
        </Link>
      </header>

      <main className="container-page flex flex-1 items-center justify-center py-10">
        <div className="w-full max-w-lg">
          <SpatialCard tilt={3} className="p-7 sm:p-8">
            <div className="mb-6 text-center">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Create Your <span className="text-emerald-400">TasqOn</span> Account
              </h1>
              <p className="mt-1.5 text-xs text-slate-400">
                Join your university team and track tasks with verifiable proof of work.
              </p>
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

                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        Full Name
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <UserCircle className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                          <Input
                            placeholder="Hamza Ahmed"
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
                            placeholder="hamza@tasqon.com"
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
                      <FormLabel className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        Password (minimum 6 characters)
                      </FormLabel>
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

                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        Select Your Role
                      </FormLabel>
                      <div className="grid grid-cols-3 gap-2">
                        {ROLES.map((r) => {
                          const active = selectedRole === r.id;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => field.onChange(r.id)}
                              className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-all ${
                                active
                                  ? "border-emerald-500 bg-emerald-500/15 text-white shadow-[0_0_15px_-4px_rgba(16,185,129,0.3)]"
                                  : "border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-white"
                              }`}
                            >
                              <r.icon className={`h-4.5 w-4.5 ${active ? "text-emerald-400" : "text-slate-400"}`} />
                              <span className="text-xs font-semibold">{r.label}</span>
                            </button>
                          );
                        })}
                      </div>
                      <FormMessage className="text-xs text-rose-400" />
                    </FormItem>
                  )}
                />

                {otpSent && (
                  <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                      Verification Code (OTP)
                    </label>
                    <Input
                      type="text"
                      placeholder="Enter 6-digit code from email"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="h-11 rounded-xl border-white/10 bg-white/[0.04] text-white placeholder:text-slate-500 focus-visible:ring-emerald-500/40"
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="btn-anim mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 font-medium text-white shadow-lg transition-colors hover:bg-emerald-500"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {otpSent ? "Verifying & Creating…" : "Sending Code…"}
                    </>
                  ) : (
                    <>
                      {otpSent ? "Verify & Create Account" : "Send Verification Code"}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            </Form>

            <div className="my-6 flex items-center gap-3 text-[11px] text-slate-600">
              <span className="h-px flex-1 bg-white/[0.08]" />
              or
              <span className="h-px flex-1 bg-white/[0.08]" />
            </div>

            <p className="text-center text-xs text-slate-400">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-emerald-400 hover:text-emerald-300 hover:underline">
                Sign in here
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
