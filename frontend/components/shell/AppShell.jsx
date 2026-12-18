"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  ListTodo,
  Users,
  PanelLeftClose,
  PanelLeft,
  LogOut,
  Sun,
  Moon,
  ChevronRight,
} from "lucide-react";

import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { getUser, clearSession } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import AvatarInitials from "@/components/ui/avatar-initials";
import { Logo } from "@/components/brand/logo";
import NotificationBell from "@/components/shell/NotificationBell";
import RunningTimerChip from "@/components/shell/RunningTimerChip";

export default function AppShell({ children, breadcrumb = [] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [user, setUser] = useState(null);
  const [teams, setTeams] = useState([]);

  useEffect(() => {
    setUser(getUser());
    // The sidebar lists the user's teams as real navigation targets.
    api
      .get("/teams")
      .then((r) => setTeams(r.data))
      .catch(() => {});
  }, []);

  function handleLogout() {
    clearSession();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-full flex-1">
      {/* ---------- Sidebar ---------- */}
      <motion.aside
        animate={{ width: collapsed ? 68 : 256 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="glass sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r md:flex"
      >
        {/* Logo */}
        <Link href="/dashboard" className="flex h-16 items-center px-4 overflow-hidden">
          <Logo compact={collapsed} />
        </Link>

        {/* Nav */}
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-2.5 py-4 no-scrollbar">
          <NavItem
            href="/dashboard"
            icon={LayoutDashboard}
            label="Dashboard"
            active={pathname === "/dashboard"}
            collapsed={collapsed}
          />
          <NavItem
            href="/my-tasks"
            icon={ListTodo}
            label="My Tasks"
            active={pathname === "/my-tasks"}
            collapsed={collapsed}
          />

          {/* Teams section — real navigation to each team's page. */}
          {teams.length > 0 && (
            <>
              <AnimatePresence>
                {!collapsed && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="mt-4 mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    Teams
                  </motion.p>
                )}
              </AnimatePresence>
              {teams.map((t) => (
                <NavItem
                  key={t.id}
                  href={`/teams/${t.id}`}
                  icon={Users}
                  label={t.name}
                  active={pathname === `/teams/${t.id}`}
                  collapsed={collapsed}
                />
              ))}
            </>
          )}
        </nav>

        {/* Collapse toggle */}
        <div className="border-t border-border/60 p-2.5">
          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
          >
            {collapsed ? (
              <PanelLeft className="h-4.5 w-4.5 shrink-0" />
            ) : (
              <PanelLeftClose className="h-4.5 w-4.5 shrink-0" />
            )}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </motion.aside>

      {/* ---------- Main column ---------- */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar breadcrumb={breadcrumb} user={user} onLogout={handleLogout} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

function NavItem({ href, icon: Icon, label, active, collapsed }) {
  return (
    <Link
      href={href}
      title={collapsed ? label : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200",
        active
          ? "border border-emerald-500/25 bg-emerald-500/10 text-emerald-300 shadow-[0_0_20px_-5px_rgba(16,185,129,0.25)]"
          : "text-slate-400 hover:border-white/10 hover:bg-white/[0.04] hover:text-white"
      )}
    >
      {active && (
        <span className="absolute -left-1 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-emerald-400" />
      )}
      <Icon className={cn("h-4.5 w-4.5 shrink-0 transition-colors", active ? "text-emerald-400" : "text-slate-400 group-hover:text-slate-200")} />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );
}

function TopBar({ breadcrumb, user, onLogout }) {
  const roleTones = {
    ADMIN: "border-violet-400/25 bg-violet-400/10 text-violet-300",
    SUPERVISOR: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
    MEMBER: "border-cyan-400/25 bg-cyan-400/10 text-cyan-300",
  };

  return (
    <header className="glass sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-white/[0.08] px-4 md:px-6">
      {/* Mobile logo */}
      <Link href="/dashboard" className="flex items-center gap-2 md:hidden">
        <Logo compact />
      </Link>

      {/* Breadcrumb */}
      <div className="flex min-w-0 items-center gap-1.5 text-sm">
        {breadcrumb.map((crumb, i) => (
          <div key={i} className="flex min-w-0 items-center gap-1.5">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />}
            {crumb.href ? (
              <Link
                href={crumb.href}
                className="truncate text-slate-400 transition-colors hover:text-white"
              >
                {crumb.label}
              </Link>
            ) : (
              <span className="truncate font-medium text-white">{crumb.label}</span>
            )}
          </div>
        ))}
      </div>

      {/* Right controls — all visible, no hidden menus */}
      <div className="ml-auto flex items-center gap-2.5">
        {user && <RunningTimerChip />}
        {user && <NotificationBell />}
        <ThemeToggle />

        {user && (
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] py-1 pl-1.5 pr-3">
            <AvatarInitials name={user.name} className="h-6 w-6 text-[10px]" />
            <div className="hidden leading-tight sm:block">
              <p className="text-xs font-medium text-slate-200">{user.name}</p>
              <span className={cn("inline-block rounded px-1.5 py-0.2 font-mono text-[9px] uppercase tracking-wider", roleTones[user.role] || "text-slate-400")}>
                {user.role}
              </span>
            </div>
          </div>
        )}

        <Button variant="ghost" size="sm" onClick={onLogout} aria-label="Log out" className="text-slate-400 hover:text-rose-300 hover:bg-rose-500/10">
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Log out</span>
        </Button>
      </div>
    </header>
  );
}

// Visible dark/light toggle (was previously buried in a dropdown).
function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = mounted ? resolvedTheme !== "light" : true;

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="relative"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isDark ? "moon" : "sun"}
          initial={{ rotate: -90, opacity: 0 }}
          animate={{ rotate: 0, opacity: 1 }}
          exit={{ rotate: 90, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="inline-flex"
        >
          {isDark ? <Moon className="h-4.5 w-4.5" /> : <Sun className="h-4.5 w-4.5" />}
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}
