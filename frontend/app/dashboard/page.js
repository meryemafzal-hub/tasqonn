"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import AppShell from "@/components/shell/AppShell";
import { getUser, isAuthenticated } from "@/lib/auth";
import SupervisorDashboard from "@/components/dashboard/SupervisorDashboard";
import MemberDashboard from "@/components/dashboard/MemberDashboard";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.replace("/login");
      return;
    }
    setUser(getUser());
    setReady(true);
  }, [router]);

  if (!ready || !user) return null;

  const isSupervisor = ["SUPERVISOR", "ADMIN"].includes(user.role);

  return (
    <AppShell breadcrumb={[{ label: "Dashboard" }]}>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          {isSupervisor ? "Supervisor Dashboard" : `Welcome back, ${user.name.split(" ")[0]}`}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isSupervisor
            ? "Team workload, evidence review and anomaly monitoring."
            : "Your tasks, hours and evidence at a glance."}
        </p>
      </div>

      {isSupervisor ? (
        <SupervisorDashboard user={user} />
      ) : (
        <MemberDashboard user={user} />
      )}
    </AppShell>
  );
}
