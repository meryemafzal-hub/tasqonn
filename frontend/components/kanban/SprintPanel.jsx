"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Calendar, Plus, TrendingDown, ArrowRight } from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export default function SprintPanel({ projectId, tasks, isTeamSupervisor, onTasksChanged }) {
  const [sprints, setSprints] = useState([]);
  const [selectedSprintId, setSelectedSprintId] = useState(null);
  const [burndown, setBurndown] = useState([]);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  // Functions passed to useState run once, on the first render only.
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() =>
    new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [creating, setCreating] = useState(false);

  async function loadSprints() {
    try {
      const { data } = await api.get(`/sprints?projectId=${projectId}`);
      setSprints(data);
      if (data.length > 0 && !selectedSprintId) {
        setSelectedSprintId(data[0].id);
      }
    } catch {
      toast.error("Failed to load sprints");
    }
  }

  async function loadBurndown(sprintId) {
    if (!sprintId) return setBurndown([]);
    try {
      const { data } = await api.get(`/sprints/${sprintId}/burndown`);
      setBurndown(data.series || []);
    } catch {
      setBurndown([]);
    }
  }

  useEffect(() => {
    loadSprints();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    loadBurndown(selectedSprintId);
  }, [selectedSprintId, sprints]);

  async function handleCreateSprint(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const { data } = await api.post("/sprints", {
        name: name.trim(),
        goal: goal.trim(),
        projectId: Number(projectId),
        startDate,
        endDate,
      });
      toast.success("Sprint created");
      setName("");
      setGoal("");
      setSelectedSprintId(data.id);
      await loadSprints();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Failed to create sprint");
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(sprintId, status) {
    try {
      await api.patch(`/sprints/${sprintId}`, { status });
      toast.success(`Sprint marked ${status}`);
      await loadSprints();
    } catch {
      toast.error("Failed to update sprint status");
    }
  }

  async function handleAssignTask(sprintId, taskId) {
    try {
      await api.patch(`/sprints/${sprintId}/assign-task`, { taskId });
      toast.success(sprintId === "backlog" ? "Moved to backlog" : "Added to sprint");
      await loadSprints();
      onTasksChanged?.();
    } catch {
      toast.error("Failed to move task");
    }
  }

  const backlogTasks = tasks.filter((t) => !t.sprintId);
  const selectedSprint = sprints.find((s) => s.id === selectedSprintId);

  return (
    <div className="grid gap-6">
      {isTeamSupervisor && (
        <form
          onSubmit={handleCreateSprint}
          className="glass grid gap-3 rounded-2xl p-5 sm:grid-cols-5 sm:items-end"
        >
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-slate-400">Sprint Name</label>
            <Input
              placeholder="Sprint 1 — Core API"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Start Date</label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">End Date</label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <Button type="submit" disabled={creating} className="bg-emerald-600 hover:bg-emerald-500">
            <Plus className="mr-1.5 h-4 w-4" />
            Create Sprint
          </Button>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Sprints & Backlog */}
        <div className="glass rounded-2xl p-5">
          <div className="mb-4 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-emerald-400" />
            <h2 className="font-semibold text-white">Sprints</h2>
          </div>

          {sprints.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sprints yet. Create one above to plan work.</p>
          ) : (
            <div className="space-y-3">
              {sprints.map((sp) => (
                <div
                  key={sp.id}
                  onClick={() => setSelectedSprintId(sp.id)}
                  className={`cursor-pointer rounded-xl border p-3.5 transition ${
                    selectedSprintId === sp.id
                      ? "border-emerald-500/50 bg-emerald-500/10"
                      : "border-white/10 bg-white/[0.02] hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-white">{sp.name}</p>
                      <p className="text-xs text-slate-400">
                        {new Date(sp.startDate).toLocaleDateString()} – {new Date(sp.endDate).toLocaleDateString()} · {sp.tasks?.length || 0} tasks
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{sp.status}</Badge>
                      {isTeamSupervisor && sp.status === "PLANNED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStatusChange(sp.id, "ACTIVE");
                          }}
                        >
                          Start
                        </Button>
                      )}
                      {isTeamSupervisor && sp.status === "ACTIVE" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStatusChange(sp.id, "COMPLETED");
                          }}
                        >
                          Complete
                        </Button>
                      )}
                    </div>
                  </div>

                  {sp.tasks?.length > 0 && (
                    <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-2">
                      {sp.tasks.map((t) => (
                        <li key={t.id} className="flex items-center justify-between text-xs text-slate-300">
                          <span className="truncate">
                            [{t.status}] {t.title}
                          </span>
                          {isTeamSupervisor && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-[11px]"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAssignTask("backlog", t.id);
                              }}
                            >
                              Backlog
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Backlog */}
          <div className="mt-6 border-t border-white/10 pt-4">
            <h3 className="mb-2 text-sm font-semibold text-white">Backlog ({backlogTasks.length})</h3>
            {backlogTasks.length === 0 ? (
              <p className="text-xs text-muted-foreground">All project tasks are assigned to sprints.</p>
            ) : (
              <ul className="space-y-1.5">
                {backlogTasks.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs"
                  >
                    <span className="truncate text-slate-200">{t.title}</span>
                    {isTeamSupervisor && selectedSprint && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-[11px] text-emerald-400"
                        onClick={() => handleAssignTask(selectedSprint.id, t.id)}
                      >
                        Add to {selectedSprint.name}
                        <ArrowRight className="ml-1 h-3 w-3" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Burndown & Velocity Charts */}
        <div className="grid gap-6">
          <div className="glass rounded-2xl p-5">
            <div className="mb-4 flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-cyan-400" />
              <h2 className="font-semibold text-white">
                Sprint Burndown {selectedSprint ? `— ${selectedSprint.name}` : ""}
              </h2>
            </div>

            {burndown.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Select a sprint with assigned tasks to view its burndown chart.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={burndown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0c1018",
                        borderColor: "rgba(255,255,255,0.1)",
                        borderRadius: "10px",
                      }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="ideal" name="Ideal Points" stroke="#94a3b8" strokeDasharray="4 4" dot={false} />
                    <Line type="monotone" dataKey="actual" name="Remaining Points" stroke="#10b981" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="glass rounded-2xl p-5">
            <h2 className="mb-4 font-semibold text-white">Sprint Velocity</h2>
            {sprints.length === 0 ? (
              <p className="text-sm text-muted-foreground">Velocity data will appear once sprints have tasks.</p>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={sprints.map((sp) => ({
                      name: sp.name,
                      committed: (sp.tasks || []).reduce((s, t) => s + (t.storyPoints || 1), 0),
                      completed: (sp.tasks || [])
                        .filter((t) => t.status === "DONE")
                        .reduce((s, t) => s + (t.storyPoints || 1), 0),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0c1018",
                        borderColor: "rgba(255,255,255,0.1)",
                        borderRadius: "10px",
                      }}
                    />
                    <Legend />
                    <Bar dataKey="committed" name="Committed Pts" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completed" name="Completed Pts" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
