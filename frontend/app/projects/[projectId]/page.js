"use client";

import { useEffect, useState, use } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";

import AppShell from "@/components/shell/AppShell";
import api, { errorInfo } from "@/lib/api";
import { getUser, isAuthenticated } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import ErrorState from "@/components/ErrorState";
import KanbanBoardSkeleton from "@/components/skeletons/KanbanBoardSkeleton";
import KanbanColumn from "@/components/kanban/KanbanColumn";
import TaskCard from "@/components/kanban/TaskCard";
import NewTaskDialog from "@/components/kanban/NewTaskDialog";
import TaskDetailDialog from "@/components/kanban/TaskDetailDialog";
import SprintPanel from "@/components/kanban/SprintPanel";
import IntegrityPanel from "@/components/kanban/IntegrityPanel";
import FlowPanel from "@/components/kanban/FlowPanel";
import CalendarPanel from "@/components/kanban/CalendarPanel";
import BoardFilters from "@/components/kanban/BoardFilters";
import { EMPTY_FILTER, matchesFilter } from "@/lib/labels";
import { Download } from "lucide-react";

const STATUSES = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];

export default function ProjectBoardPage({ params }) {
  const { projectId } = use(params);
  const router = useRouter();
  const linkedTaskId = Number(useSearchParams().get("task")) || null; // set by notification links

  const [user, setUser] = useState(null);
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [activeTask, setActiveTask] = useState(null);
  const [activeTab, setActiveTab] = useState("board");
  const [labels, setLabels] = useState([]); // the project's labels
  const [filter, setFilter] = useState(EMPTY_FILTER);

  async function downloadReport(format) {
    try {
      const res = await api.get(`/reports/project/${projectId}/${format}`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `project-${projectId}-report.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(`Failed to download ${format.toUpperCase()} report`);
    }
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  useEffect(() => {
    if (!isAuthenticated()) {
      router.replace("/login");
      return;
    }
    setUser(getUser());
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  async function fetchAll() {
    setError(null);
    try {
      const [projectRes, taskRes, labelRes] = await Promise.all([
        api.get(`/projects/${projectId}`),
        api.get(`/tasks?projectId=${projectId}`),
        api.get(`/labels?projectId=${projectId}`),
      ]);
      setProject(projectRes.data);
      setTasks(taskRes.data);
      setLabels(labelRes.data);
    } catch (err) {
      setError(errorInfo(err));
    } finally {
      setLoading(false);
    }
  }

  // A notification link (?task=12) opens that task. The dialog loads the details itself,
  // so the id is enough for a task that is newer than this board.
  const linkedTask = linkedTaskId
    ? tasks.find((t) => t.id === linkedTaskId) || { id: linkedTaskId, title: "Task" }
    : null;
  const openTask = linkedTask || selectedTask;

  function closeTask() {
    setSelectedTask(null);
    // Drop ?task= so the same notification can open the task again.
    if (linkedTaskId) router.replace(`/projects/${projectId}`);
  }

  function retry() {
    setLoading(true);
    fetchAll();
  }

  const isTeamSupervisor =
    !!user &&
    !!project &&
    (user.role === "ADMIN" || // same rule as canSuperviseTeam in the backend
      project.team.members.some((m) => m.userId === user.id && m.roleInTeam === "SUPERVISOR"));

  function canDragTask(task) {
    if (!user) return false;
    return isTeamSupervisor || task.assignedToId === user.id;
  }

  function handleDragStart(event) {
    setActiveTask(tasks.find((t) => t.id === event.active.id) || null);
  }

  async function handleDragEnd(event) {
    setActiveTask(null);
    const { active, over } = event;
    if (!over) return;

    const newStatus = over.id;
    const task = tasks.find((t) => t.id === active.id);
    if (!task || !STATUSES.includes(newStatus) || task.status === newStatus) return;

    const previousStatus = task.status;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t))
    );

    try {
      await api.patch(`/tasks/${task.id}`, { status: newStatus });
      if (newStatus === "DONE") fetchAll();
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: previousStatus } : t))
      );
      toast.error("Couldn't update task. Reverting.");
    }
  }

  const breadcrumb = project
    ? [
        { label: project.team.name, href: `/teams/${project.teamId}` },
        { label: project.name },
      ]
    : [{ label: "Board" }];

  if (loading) {
    return (
      <AppShell breadcrumb={[{ label: "Board" }]}>
        <KanbanBoardSkeleton />
      </AppShell>
    );
  }

  if (error || !project) {
    const notFound = error?.status === 404;
    return (
      <AppShell breadcrumb={[{ label: "Board" }]}>
        <div className="glass mt-6 rounded-2xl">
          <ErrorState
            title={notFound ? "Project not found" : "Couldn't load the board"}
            description={notFound ? "This project may have been deleted, or the link is incorrect." : error?.message}
            onRetry={notFound ? undefined : retry}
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

  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.status === "DONE").length;
  const completionPercent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const totalEvidence = tasks.reduce((acc, t) => acc + (t.evidenceCount || 0), 0);
  const activeAnomalies = tasks.reduce((acc, t) => acc + (t.unresolvedAnomalyCount || 0), 0);
  // The filter only changes what the board and calendar show; the header numbers use every task.
  const visibleTasks = tasks.filter((t) => matchesFilter(t, filter));
  const showFilters = activeTab === "board" || activeTab === "calendar";

  return (
    <AppShell breadcrumb={breadcrumb}>
      <div className="mb-6 rounded-2xl border border-white/[0.08] bg-[#0c1018]/80 backdrop-blur-xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                {project.team.name}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">{project.name}</h1>
            {project.description && (
              <p className="mt-1 text-xs text-slate-400">
                {project.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
              <span className="text-[11px] text-slate-400">Progress</span>
              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${completionPercent}%` }} />
              </div>
              <span className="font-mono text-xs font-semibold text-white">{completionPercent}%</span>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-xs">
              <span className="text-slate-400">Evidence:</span>
              <span className="font-mono font-semibold text-emerald-300">{totalEvidence}</span>
            </div>

            <div className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs ${activeAnomalies > 0 ? "border-rose-500/30 bg-rose-500/10 text-rose-300" : "border-emerald-500/20 bg-emerald-500/5 text-emerald-400"}`}>
              <span>Anomalies:</span>
              <span className="font-mono font-semibold">{activeAnomalies}</span>
            </div>

            <Button variant="outline" size="sm" onClick={() => downloadReport("csv")}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => downloadReport("pdf")}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              PDF
            </Button>

            {isTeamSupervisor && (
              <NewTaskDialog
                projectId={project.id}
                members={project.team.members}
                onCreated={(task) => setTasks((prev) => [...prev, task])}
              />
            )}
          </div>
        </div>

        <div className="mt-4 flex gap-2 border-t border-white/10 pt-3">
          <Button
            size="sm"
            variant={activeTab === "board" ? "default" : "ghost"}
            onClick={() => setActiveTab("board")}
          >
            Kanban Board
          </Button>
          <Button
            size="sm"
            variant={activeTab === "calendar" ? "default" : "ghost"}
            onClick={() => setActiveTab("calendar")}
          >
            Calendar
          </Button>
          <Button
            size="sm"
            variant={activeTab === "sprints" ? "default" : "ghost"}
            onClick={() => setActiveTab("sprints")}
          >
            Sprints & Burndown
          </Button>
          <Button
            size="sm"
            variant={activeTab === "flow" ? "default" : "ghost"}
            onClick={() => setActiveTab("flow")}
          >
            Flow
          </Button>
          {isTeamSupervisor && (
            <Button
              size="sm"
              variant={activeTab === "integrity" ? "default" : "ghost"}
              onClick={() => setActiveTab("integrity")}
            >
              Risk &amp; Integrity
            </Button>
          )}
        </div>
      </div>

      {showFilters && (
        <BoardFilters
          filter={filter}
          onChange={setFilter}
          members={project.team.members}
          labels={labels}
          shown={visibleTasks.length}
          total={tasks.length}
        />
      )}

      {activeTab === "integrity" && isTeamSupervisor ? (
        <IntegrityPanel project={project} onProjectChanged={fetchAll} />
      ) : activeTab === "calendar" ? (
        <CalendarPanel tasks={visibleTasks} onTaskClick={(task) => setSelectedTask(task)} />
      ) : activeTab === "flow" ? (
        <FlowPanel projectId={project.id} onTaskClick={(task) => setSelectedTask(task)} />
      ) : activeTab === "sprints" ? (
        <SprintPanel
          projectId={project.id}
          tasks={tasks}
          isTeamSupervisor={isTeamSupervisor}
          onTasksChanged={fetchAll}
        />
      ) : (
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-4 overflow-x-auto pb-4">
            {STATUSES.map((status) => (
              <KanbanColumn
                key={status}
                status={status}
                tasks={visibleTasks.filter((t) => t.status === status)}
                canDragTask={canDragTask}
                activeTask={activeTask}
                onTaskClick={(task) => setSelectedTask(task)}
              />
            ))}
          </div>

          <DragOverlay dropAnimation={null}>
            {activeTask ? <TaskCard task={activeTask} canDrag overlay /> : null}
          </DragOverlay>
        </DndContext>
      )}

      <TaskDetailDialog
        task={openTask}
        open={!!openTask}
        onOpenChange={(open) => !open && closeTask()}
        currentUser={user}
        isTeamSupervisor={isTeamSupervisor}
        projectName={project.name}
        projectId={project.id}
        projectLabels={labels}
        onChanged={fetchAll}
      />
    </AppShell>
  );
}
