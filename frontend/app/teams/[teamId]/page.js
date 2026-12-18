"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Plus, UserPlus, FolderKanban, Search, Loader2, ArrowUpRight, AlertCircle } from "lucide-react";

import AppShell from "@/components/shell/AppShell";
import api from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import { cn } from "@/lib/utils";
import { isAuthenticated } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import AvatarInitials from "@/components/ui/avatar-initials";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import TeamDetailSkeleton from "@/components/skeletons/TeamDetailSkeleton";
import { SpatialCard } from "@/components/ui/spatial";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const LABEL = "text-xs uppercase tracking-wide text-muted-foreground";

export default function TeamPage({ params }) {
  const { teamId } = use(params);
  const router = useRouter();
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    if (!isAuthenticated()) router.replace("/login");
    else setAuthed(true);
  }, [router]);

  const teamFetch = useFetch(authed ? `/teams/${teamId}` : null, { enabled: authed });
  const projectsFetch = useFetch(authed ? `/projects?teamId=${teamId}` : null, { enabled: authed });

  const [projects, setProjects] = useState([]);
  useEffect(() => {
    if (projectsFetch.data) setProjects(projectsFetch.data);
  }, [projectsFetch.data]);

  const team = teamFetch.data;
  const user = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("tasqon_user") || "null") : null;
  // Same rule as canSuperviseTeam in the backend: ADMIN, or a SUPERVISOR inside this team.
  const canManage =
    !!user &&
    (user.role === "ADMIN" ||
      !!team?.members?.some((m) => m.userId === user.id && m.roleInTeam === "SUPERVISOR"));

  const crumb = [{ label: "Teams", href: "/dashboard" }, { label: team?.name || "Team" }];

  // Loading
  if (!authed || teamFetch.isLoading) {
    return (
      <AppShell breadcrumb={crumb}>
        <TeamDetailSkeleton />
      </AppShell>
    );
  }

  // Error / not found
  if (teamFetch.error) {
    const notFound = teamFetch.error.status === 404;
    return (
      <AppShell breadcrumb={crumb}>
        <div className="glass mt-6 rounded-2xl">
          <ErrorState
            title={notFound ? "Team not found" : "Something went wrong"}
            description={notFound ? "This team may have been deleted, or the link is incorrect." : teamFetch.error.message}
            onRetry={notFound ? undefined : teamFetch.refetch}
          />
          {notFound && (
            <div className="pb-8 text-center">
              <Button variant="outline" onClick={() => router.push("/dashboard")}>Back to dashboard</Button>
            </div>
          )}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell breadcrumb={crumb}>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">{team.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{team.description || "No description"}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ---- Members ---- */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Members ({team.members.length})</h2>
            {canManage && <AddMemberDialog teamId={team.id} onAdded={teamFetch.refetch} />}
          </div>
          <div className="glass grid gap-1 rounded-2xl p-2">
            {team.members.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors hover:bg-foreground/[0.03]">
                <div className="flex min-w-0 items-center gap-3">
                  <AvatarInitials name={m.user.name} className="h-8 w-8 text-xs" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{m.user.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{m.user.email}</p>
                  </div>
                </div>
                <Badge variant="outline" className={cn("shrink-0", m.roleInTeam === "SUPERVISOR" ? "border-primary/30 bg-primary/10 text-primary" : "text-muted-foreground")}>
                  {m.roleInTeam}
                </Badge>
              </div>
            ))}
          </div>
        </section>

        {/* ---- Projects ---- */}
        <section className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Projects ({projects.length})</h2>
            {canManage && <NewProjectDialog teamId={team.id} onCreated={(p) => setProjects((prev) => [p, ...prev])} />}
          </div>

          {projectsFetch.error ? (
            <div className="glass rounded-2xl">
              <ErrorState onRetry={projectsFetch.refetch} description={projectsFetch.error.message} />
            </div>
          ) : projects.length === 0 ? (
            <div className="glass rounded-2xl">
              <EmptyState
                icon={FolderKanban}
                title="No projects yet"
                description="Projects group tasks for a team."
                action={canManage ? { label: "New project", icon: Plus, onClick: () => document.getElementById("new-project-trigger")?.click() } : undefined}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {projects.map((p) => (
                <motion.div key={p.id} className="h-full">
                  <Link href={`/projects/${p.id}`} className="group block h-full">
                    <SpatialCard tilt={4} className="flex h-full flex-col justify-between p-5 transition-colors group-hover:border-emerald-500/30">
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <span className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-500/25 bg-emerald-500/15 text-emerald-300 shadow-sm">
                            <FolderKanban className="h-4.5 w-4.5" />
                          </span>
                          <span className="grid h-7 w-7 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-slate-400 opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-emerald-300">
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                        <p className="font-semibold text-white group-hover:text-emerald-300 transition-colors">{p.name}</p>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">{p.description || "No description provided"}</p>
                      </div>
                      <div className="mt-4 flex items-center gap-2 border-t border-white/[0.07] pt-3 text-[11px] text-slate-400">
                        <span className="tabular-nums font-medium text-emerald-400">{p._count.tasks} task{p._count.tasks !== 1 && "s"}</span>
                        <span>·</span>
                        <span>Kanban board</span>
                      </div>
                    </SpatialCard>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

// ---- Add member ----
function AddMemberDialog({ teamId, onAdded }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);
  const [role, setRole] = useState("MEMBER");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      try {
        const { data } = await api.get(`/users?search=${encodeURIComponent(query)}`);
        setResults(data);
      } catch {
        // search failures are non-critical
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query, open]);

  async function handleAdd() {
    if (!selected) {
      setFormError("Select a user to add.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await api.post(`/teams/${teamId}/members`, { userId: selected.id, roleInTeam: role });
      toast.success(`${selected.name} added to team.`);
      setOpen(false);
      setSelected(null);
      setQuery("");
      onAdded();
    } catch (err) {
      setFormError(err?.response?.data?.error || "Couldn't add member. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant="secondary" />}>
        <UserPlus className="h-4 w-4" />
        Add Member
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a member</DialogTitle>
          <DialogDescription>Search by name or email, then pick a team role.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          {formError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {formError}
            </div>
          )}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search users…" value={query} onChange={(e) => { setQuery(e.target.value); setSelected(null); }} />
          </div>

          <div className="max-h-48 overflow-y-auto rounded-xl border border-border">
            {results.length === 0 ? (
              <p className="p-3 text-sm text-muted-foreground">No users found.</p>
            ) : (
              results.map((u) => (
                <button key={u.id} type="button" onClick={() => setSelected(u)} className={cn("flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-foreground/5", selected?.id === u.id && "bg-primary/10")}>
                  <AvatarInitials name={u.name} className="h-6 w-6" />
                  <span className="min-w-0 flex-1 truncate">{u.name} <span className="text-muted-foreground">({u.email})</span></span>
                  {selected?.id === u.id && <Badge className="shrink-0">selected</Badge>}
                </button>
              ))
            )}
          </div>

          <div className="grid gap-2">
            <Label className={LABEL}>Role in team</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="MEMBER">Member</SelectItem>
                <SelectItem value="SUPERVISOR">Supervisor</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleAdd} disabled={!selected || saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Adding…" : "Add to team"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---- New project ----
function NewProjectDialog({ teamId, onCreated }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  async function handleCreate(e) {
    e.preventDefault();
    if (!name.trim()) {
      setFormError("Project name is required.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const { data } = await api.post("/projects", { name, description, teamId });
      toast.success("Project created.");
      setOpen(false);
      setName("");
      setDescription("");
      onCreated(data);
    } catch (err) {
      setFormError(err?.response?.data?.error || "Couldn't create project. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" id="new-project-trigger" />}>
        <Plus className="h-4 w-4" />
        New Project
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a project</DialogTitle>
          <DialogDescription>Projects hold the Kanban board and its tasks.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCreate} className="grid gap-4">
          {formError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {formError}
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="proj-name" className={LABEL}>Name</Label>
            <Input id="proj-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. TasqOn App" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="proj-desc" className={LABEL}>Description</Label>
            <Textarea id="proj-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short summary of the project" />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Creating…" : "Create project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
