"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Plus, Users, FolderKanban, Loader2, ArrowUpRight, AlertCircle } from "lucide-react";

import api from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import { Button } from "@/components/ui/button";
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
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import TeamsGridSkeleton from "@/components/skeletons/TeamsGridSkeleton";
import { SpatialCard } from "@/components/ui/spatial";

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
const rise = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } },
};

export default function TeamsSection({ canCreate }) {
  const { data, isLoading, error, refetch } = useFetch("/teams");
  const [teams, setTeams] = useState([]);
  useEffect(() => {
    if (data) setTeams(data);
  }, [data]);

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  async function handleCreateTeam(e) {
    e.preventDefault();
    if (!name.trim()) {
      setFormError("Team name is required.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const { data: created } = await api.post("/teams", { name, description });
      setTeams((prev) => [created, ...prev]);
      setOpen(false);
      setName("");
      setDescription("");
      toast.success("Team created.");
    } catch (err) {
      setFormError(err?.response?.data?.error || "Couldn't create team. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Your Teams</h2>
        {canCreate && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button size="sm" variant="secondary" />}>
              <Plus className="h-4 w-4" />
              New Team
            </DialogTrigger>
            <NewTeamDialogContent
              name={name} setName={setName}
              description={description} setDescription={setDescription}
              saving={saving} formError={formError}
              onSubmit={handleCreateTeam}
            />
          </Dialog>
        )}
      </div>

      {isLoading ? (
        <TeamsGridSkeleton />
      ) : error ? (
        <div className="glass rounded-2xl">
          <ErrorState onRetry={refetch} description={error.message} />
        </div>
      ) : teams.length === 0 ? (
        <div className="glass rounded-2xl">
          <EmptyState
            icon={Users}
            title="No teams yet"
            description={canCreate ? "Create your first team to start assigning tasks and tracking work." : "Ask your supervisor to add you to a team."}
            action={canCreate ? { label: "Create team", icon: Plus, onClick: () => setOpen(true) } : undefined}
          />
        </div>
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => (
            <motion.div key={team.id} variants={rise} className="h-full">
              <Link href={`/teams/${team.id}`} className="group block h-full">
                <SpatialCard tilt={4} className="flex h-full flex-col justify-between p-5 transition-colors group-hover:border-emerald-500/30">
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <span className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-500/25 bg-emerald-500/15 text-emerald-300 shadow-sm">
                        <Users className="h-4.5 w-4.5" />
                      </span>
                      <span className="grid h-7 w-7 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-slate-400 opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-emerald-300">
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <p className="font-semibold text-white group-hover:text-emerald-300 transition-colors">{team.name}</p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">{team.description || "No description provided"}</p>
                  </div>
                  <div className="mt-4 flex items-center gap-3 border-t border-white/[0.07] pt-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Users className="h-3.5 w-3.5 text-slate-500" />
                      {team._count.members} member{team._count.members !== 1 && "s"}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <FolderKanban className="h-3.5 w-3.5 text-slate-500" />
                      {team._count.projects} project{team._count.projects !== 1 && "s"}
                    </span>
                  </div>
                </SpatialCard>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}
    </section>
  );
}

function NewTeamDialogContent({ name, setName, description, setDescription, saving, formError, onSubmit }) {
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Create a team</DialogTitle>
        <DialogDescription>You will be added as the team supervisor.</DialogDescription>
      </DialogHeader>
      <form onSubmit={onSubmit} className="grid gap-4">
        {formError && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {formError}
          </div>
        )}
        <div className="grid gap-2">
          <Label htmlFor="team-name" className="text-xs uppercase tracking-wide text-muted-foreground">Name</Label>
          <Input id="team-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Web Team" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="team-desc" className="text-xs uppercase tracking-wide text-muted-foreground">Description</Label>
          <Textarea id="team-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does this team work on?" />
        </div>
        <DialogFooter>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Creating…" : "Create team"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
