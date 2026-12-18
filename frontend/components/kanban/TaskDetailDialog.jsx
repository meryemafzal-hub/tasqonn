"use client";

import { useEffect, useState, useRef } from "react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import {
  Calendar,
  User,
  Flag,
  Hash,
  FolderKanban,
  Clock,
  Paperclip,
  Image as ImageIcon,
  FileText,
  Link as LinkIcon,
  Video,
  Loader2,
  Check,
  X,
  Eye,
  Plus,
  AlertCircle,
  MessageSquare,
  Trash2,
  Square,
  CheckSquare,
  Tag,
} from "lucide-react";

import api, { errorInfo } from "@/lib/api";
import { cn } from "@/lib/utils";
import { STATUS_META, PRIORITY_META, EVIDENCE_STATUS_META, fmtDuration } from "@/lib/ui";
import AvatarInitials from "@/components/ui/avatar-initials";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import ErrorState from "@/components/ErrorState";
import TaskDetailSkeleton from "@/components/skeletons/TaskDetailSkeleton";
import TimerControl from "@/components/kanban/TimerControl";
import LabelChip from "@/components/kanban/LabelChip";
import { COLOR_NAMES, labelClasses } from "@/lib/labels";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const FILE_ICONS = {
  SCREENSHOT: ImageIcon,
  DOCUMENT: FileText,
  COMMIT_LINK: LinkIcon,
  VIDEO: Video,
};

function fmtDate(d) {
  return new Date(d).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function SectionLabel({ children }) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{children}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function FormError({ message }) {
  if (!message) return null;
  return (
    <div className="flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      {message}
    </div>
  );
}

function TaskSkillsEditor({ taskId, skills, canEdit, onSaved }) {
  const [input, setInput] = useState((skills || []).map((s) => s.skill?.name).filter(Boolean).join(", "));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setInput((skills || []).map((s) => s.skill?.name).filter(Boolean).join(", "));
  }, [skills]);

  async function saveSkills() {
    setSaving(true);
    try {
      const skillNames = input.split(",").map((s) => s.trim()).filter(Boolean);
      await api.post(`/skills/task/${taskId}`, { skillNames });
      toast.success("Required skills updated");
      onSaved?.();
    } catch {
      toast.error("Failed to save skills");
    } finally {
      setSaving(false);
    }
  }

  if (!canEdit) {
    return skills?.length ? (
      <span className="text-xs text-slate-300">{skills.map((s) => s.skill?.name).join(", ")}</span>
    ) : (
      <span className="text-xs text-muted-foreground">None</span>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Input
        placeholder="React, Prisma"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        className="h-8 text-xs"
      />
      <Button size="sm" variant="ghost" className="h-6 justify-start px-2 text-[11px]" disabled={saving} onClick={saveSkills}>
        {saving ? "Saving…" : "Save skills"}
      </Button>
    </div>
  );
}

// Supervisors can change the story points; everyone else just sees the number.
function StoryPointsEditor({ taskId, points, canEdit, onSaved }) {
  const [value, setValue] = useState(String(points));
  const [saving, setSaving] = useState(false);

  if (!canEdit) return <span>{points}</span>;

  async function save() {
    setSaving(true);
    try {
      await api.patch(`/tasks/${taskId}`, { storyPoints: Number(value) });
      toast.success("Story points updated");
      onSaved?.();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Failed to save story points");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <Input
        type="number"
        min="1"
        max="100"
        step="1"
        aria-label="Story points"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="h-8 w-16 text-xs tabular-nums"
      />
      <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" disabled={saving || value === String(points)} onClick={save}>
        {saving ? "Saving…" : "Save"}
      </Button>
    </div>
  );
}

// Small form for a short explanation (a rejection reason or an appeal).
// onSubmit does the API call; if it throws, the server's message is shown here.
function ExplanationForm({ label, placeholder, submitLabel, onSubmit, onCancel }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSubmit(text.trim());
    } catch (err) {
      setError(err?.response?.data?.error || "Couldn't save. Please try again.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2.5 grid gap-2">
      <FormError message={error} />
      <Textarea
        aria-label={label}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={500}
        rows={2}
        autoFocus
        className="text-xs"
      />
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" disabled={saving || text.trim().length < 5}>
          {saving ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

export default function TaskDetailDialog({
  task,
  open,
  onOpenChange,
  currentUser,
  isTeamSupervisor,
  projectName,
  projectId,
  projectLabels = [],
  onChanged,
}) {
  const [detail, setDetail] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  async function loadDetail() {
    if (!task) return;
    setError(null);
    try {
      const { data } = await api.get(`/tasks/${task.id}`);
      setDetail(data);
    } catch (err) {
      setError(errorInfo(err));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (open && task) {
      setIsLoading(true);
      setDetail(null);
      loadDetail();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id]);

  function refresh() {
    loadDetail();
    onChanged?.();
  }

  if (!task) return null;

  const isAssignee = detail?.assignedTo?.id === currentUser?.id;
  const canLog = isAssignee || isTeamSupervisor;
  // Open flags, plus closed ones that were appealed so the member can see the outcome.
  const visibleAnomalies = detail?.anomalies?.filter((a) => !a.resolved || a.appealText) || [];
  const totalHours = (detail?.timeLogs || []).reduce((s, l) => s + l.hours, 0);
  const status = detail && STATUS_META[detail.status];
  const priority = detail && PRIORITY_META[detail.priority];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[86vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            {status && (
              <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium", status.tint)}>
                <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} />
                {status.label}
              </span>
            )}
          </div>
          <DialogTitle className="text-xl leading-tight">{detail?.title || task.title}</DialogTitle>
          <DialogDescription className="font-mono text-xs">Task #{task.id}</DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <TaskDetailSkeleton />
        ) : error ? (
          <div>
            <ErrorState
              title={error.status === 404 ? "Task not found" : "Couldn't load this task"}
              description={error.status === 404 ? "This task may have been deleted." : error.message}
              onRetry={error.status === 404 ? undefined : loadDetail}
            />
            <div className="text-center">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            </div>
          </div>
        ) : detail ? (
          <div className="grid gap-6 md:grid-cols-3">
            {/* Left column */}
            <div className="grid min-w-0 gap-6 md:col-span-2">
              <section>
                <SectionLabel>Description</SectionLabel>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {detail.description || "No description provided."}
                </p>
              </section>

              <ChecklistSection
                taskId={detail.id}
                items={detail.checklistItems || []}
                canEdit={isAssignee || isTeamSupervisor}
                onChanged={refresh}
              />

              {visibleAnomalies.length > 0 && (
                <AnomaliesSection anomalies={visibleAnomalies} isAssignee={isAssignee} isTeamSupervisor={isTeamSupervisor} onChanged={refresh} />
              )}

              <EvidenceSection
                taskId={detail.id}
                evidence={detail.evidence}
                isAssignee={isAssignee}
                isTeamSupervisor={isTeamSupervisor}
                onChanged={refresh}
              />

              <TimeLogsSection
                taskId={detail.id}
                taskStatus={detail.status}
                logs={detail.timeLogs}
                totalHours={totalHours}
                canLog={canLog}
                onChanged={refresh}
              />

              <CommentsSection
                taskId={detail.id}
                comments={detail.comments || []}
                currentUserId={currentUser?.id}
                isTeamSupervisor={isTeamSupervisor}
                onChanged={refresh}
              />

              <StatusHistorySection changes={detail.statusChanges || []} flow={detail.flow} />
            </div>

            {/* Meta sidebar */}
            <aside className="grid h-fit gap-4 rounded-xl border border-border/60 bg-foreground/[0.02] p-4 text-sm">
              <MetaRow icon={User} label="Assignee">
                <div className="flex flex-col gap-2">
                  {detail.assignedTo ? (
                    <span className="flex items-center gap-2">
                      <AvatarInitials name={detail.assignedTo.name} className="h-5 w-5 text-[9px]" />
                      {detail.assignedTo.name}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Unassigned</span>
                  )}
                  {isTeamSupervisor && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={async () => {
                        try {
                          const { data } = await api.post(`/skills/auto-assign/${detail.id}`);
                          toast.success(`Auto-assigned to ${data.matchedUser.name}`, { description: data.reason });
                          refresh();
                        } catch (err) {
                          toast.error(err?.response?.data?.error || "Auto-assign failed");
                        }
                      }}
                    >
                      Auto-assign by skill
                    </Button>
                  )}
                </div>
              </MetaRow>
              <MetaRow icon={Flag} label="Priority">
                {priority && (
                  <span className={cn("inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs", priority.tint)}>
                    <span className={cn("h-1.5 w-1.5 rounded-full", priority.dot)} />
                    {priority.label}
                  </span>
                )}
              </MetaRow>
              <MetaRow icon={Tag} label="Labels">
                <LabelsEditor
                  taskId={detail.id}
                  projectId={projectId}
                  taskLabels={detail.labels || []}
                  projectLabels={projectLabels}
                  canEdit={isTeamSupervisor}
                  onChanged={refresh}
                />
              </MetaRow>
              <MetaRow icon={Calendar} label="Due date">
                {detail.dueDate ? new Date(detail.dueDate).toLocaleDateString() : "—"}
              </MetaRow>
              <MetaRow icon={Hash} label="Story points">
                <StoryPointsEditor
                  key={detail.storyPoints}
                  taskId={detail.id}
                  points={detail.storyPoints}
                  canEdit={isTeamSupervisor}
                  onSaved={refresh}
                />
              </MetaRow>
              <MetaRow icon={Clock} label="Lead / cycle time">
                {detail.flow ? (
                  <span className="font-mono text-xs">
                    {fmtDuration(detail.flow.leadHours)} / {fmtDuration(detail.flow.cycleHours)}
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">Not recorded</span>
                )}
              </MetaRow>
              <MetaRow icon={FolderKanban} label="Project">{projectName || "—"}</MetaRow>
              <MetaRow icon={Flag} label="Required Skills">
                <TaskSkillsEditor
                  taskId={detail.id}
                  skills={detail.requiredSkills || []}
                  canEdit={isTeamSupervisor}
                  onSaved={refresh}
                />
              </MetaRow>
            </aside>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

// ---------- Labels ----------
// Shows the task's labels. A supervisor can open the picker, click labels on and off,
// and create a new label for the project (which is put on this task straight away).
function LabelsEditor({ taskId, projectId, taskLabels, projectLabels, canEdit, onChanged }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLOR_NAMES[0]);

  const selectedIds = taskLabels.map((l) => l.id);

  async function saveLabels(ids) {
    setBusy(true);
    try {
      await api.put(`/labels/task/${taskId}`, { labelIds: ids });
      onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Couldn't update the labels.");
    } finally {
      setBusy(false);
    }
  }

  function toggle(id) {
    saveLabels(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  }

  async function createLabel(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const { data } = await api.post("/labels", { projectId, name, color });
      await api.put(`/labels/task/${taskId}`, { labelIds: [...selectedIds, data.id] });
      setName("");
      onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Couldn't create the label.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {taskLabels.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {taskLabels.map((l) => (
            <LabelChip key={l.id} label={l} />
          ))}
        </div>
      ) : (
        <span className="text-muted-foreground">None</span>
      )}

      {canEdit && !editing && (
        <Button size="sm" variant="outline" className="h-7 w-fit text-xs" onClick={() => setEditing(true)}>
          Edit labels
        </Button>
      )}

      {canEdit && editing && (
        <div className="grid gap-2 rounded-lg border border-border/60 p-2">
          {projectLabels.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {projectLabels.map((l) => {
                const on = selectedIds.includes(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    disabled={busy}
                    onClick={() => toggle(l.id)}
                    aria-pressed={on}
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-medium transition-opacity disabled:cursor-wait",
                      labelClasses(l.color),
                      on ? "ring-1 ring-white/60" : "opacity-50 hover:opacity-100"
                    )}
                  >
                    {on && <Check className="mr-0.5 inline h-2.5 w-2.5" />}
                    {l.name}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">This project has no labels yet.</p>
          )}

          <form onSubmit={createLabel} className="flex flex-col gap-1.5">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New label"
              maxLength={30}
              className="h-7 text-xs"
              aria-label="New label name"
            />
            <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Label colour">
              {COLOR_NAMES.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={c}
                  onClick={() => setColor(c)}
                  className={cn("h-4 w-4 rounded-full border", labelClasses(c), color === c && "ring-2 ring-white/70")}
                />
              ))}
            </div>
            <div className="flex gap-1.5">
              <Button type="submit" size="sm" className="h-7 text-xs" disabled={busy || !name.trim()}>
                Add
              </Button>
              <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditing(false)}>
                Done
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------- Checklist ----------
const MAX_ITEM_LENGTH = 300; // same limit as backend/services/checklist.js

function ChecklistSection({ taskId, items, canEdit, onChanged }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [formError, setFormError] = useState("");

  // Other team members see nothing until there is something to show.
  if (!canEdit && items.length === 0) return null;

  const done = items.filter((i) => i.done).length;
  const percent = items.length ? Math.round((done / items.length) * 100) : 0;

  async function handleAdd(e) {
    e.preventDefault();
    if (!text.trim()) {
      setFormError("Write the item first.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await api.post("/checklist", { taskId, text });
      setText("");
      onChanged();
    } catch (err) {
      setFormError(err?.response?.data?.error || "Couldn't add the item. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(item) {
    setBusyId(item.id);
    try {
      await api.patch(`/checklist/${item.id}`, { done: !item.done });
      onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Couldn't update the item.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item) {
    setBusyId(item.id);
    try {
      await api.delete(`/checklist/${item.id}`);
      onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Couldn't delete the item.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <SectionLabel>Checklist{items.length > 0 ? ` · ${done}/${items.length}` : ""}</SectionLabel>

      {items.length > 0 && (
        <div className="mb-3 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
            <div
              className={cn("h-full rounded-full transition-all", percent === 100 ? "bg-emerald-500" : "bg-sky-500")}
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="w-9 text-right font-mono text-xs tabular-nums text-muted-foreground">{percent}%</span>
        </div>
      )}

      {items.length > 0 && (
        <ul className="mb-3 flex flex-col gap-1">
          {items.map((item) => (
            <li key={item.id} className="group flex items-start gap-2 rounded-lg px-1 py-1 hover:bg-foreground/[0.03]">
              <button
                type="button"
                onClick={() => handleToggle(item)}
                disabled={!canEdit || busyId === item.id}
                className="mt-0.5 shrink-0 text-muted-foreground hover:text-foreground disabled:cursor-default disabled:opacity-70"
                aria-label={item.done ? `Untick: ${item.text}` : `Tick: ${item.text}`}
              >
                {item.done ? <CheckSquare className="h-4 w-4 text-emerald-400" /> : <Square className="h-4 w-4" />}
              </button>
              <span className={cn("min-w-0 flex-1 break-words text-sm", item.done && "text-muted-foreground line-through")}>
                {item.text}
              </span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  disabled={busyId === item.id}
                  className="shrink-0 rounded p-0.5 text-muted-foreground opacity-0 hover:text-rose-300 focus:opacity-100 group-hover:opacity-100 disabled:opacity-50"
                  aria-label={`Delete: ${item.text}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && (
        <form onSubmit={handleAdd} className="grid gap-2">
          <FormError message={formError} />
          <div className="flex items-center gap-2">
            <Input
              placeholder="Add an item…"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={MAX_ITEM_LENGTH}
              className="h-8 text-sm"
              aria-label="New checklist item"
            />
            <Button type="submit" size="sm" variant="outline" disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Add
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

// ---------- Comments ----------
const MAX_COMMENT_LENGTH = 2000; // same limit as backend/services/comments.js

function CommentsSection({ taskId, comments, currentUserId, isTeamSupervisor, onChanged }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!text.trim()) {
      setFormError("Write something first.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await api.post("/comments", { taskId, text });
      setText("");
      onChanged();
    } catch (err) {
      setFormError(err?.response?.data?.error || "Couldn't add the comment. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this comment?")) return;
    setDeletingId(id);
    try {
      await api.delete(`/comments/${id}`);
      toast.success("Comment deleted.");
      onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Couldn't delete the comment.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section>
      <SectionLabel>Comments · {comments.length}</SectionLabel>

      {comments.length === 0 ? (
        <p className="mb-3 text-sm text-muted-foreground">No comments yet.</p>
      ) : (
        <ul className="mb-3 flex flex-col gap-2">
          {comments.map((c) => (
            <li key={c.id} className="flex items-start gap-2.5 rounded-xl border border-border bg-foreground/[0.01] p-2.5">
              <AvatarInitials name={c.user.name} className="mt-0.5 h-6 w-6" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{c.user.name}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="font-mono text-xs text-muted-foreground">{fmtDate(c.createdAt)}</span>
                    {(c.user.id === currentUserId || isTeamSupervisor) && (
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id)}
                        disabled={deletingId === c.id}
                        className="rounded p-0.5 text-muted-foreground hover:text-rose-300 disabled:opacity-50"
                        aria-label="Delete comment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </span>
                </div>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-muted-foreground">{c.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="grid gap-2 rounded-xl border border-border/60 bg-foreground/[0.02] p-3">
        <FormError message={formError} />
        <Textarea
          placeholder="Write a comment…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_COMMENT_LENGTH}
          className="min-h-16 text-sm"
          aria-label="New comment"
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessageSquare className="h-3.5 w-3.5" />}
            {saving ? "Posting…" : "Comment"}
          </Button>
        </div>
      </form>
    </section>
  );
}

// ---------- Status history ----------
const SOURCE_LABEL = { USER: "", GITHUB: " · by GitHub", AUTOMATION: " · by a rule" };

function StatusHistorySection({ changes, flow }) {
  if (changes.length === 0) return null;
  return (
    <section>
      <SectionLabel>Status history</SectionLabel>
      {flow && (
        <p className="mb-2 text-xs text-muted-foreground">
          Time in To Do {fmtDuration(flow.hoursInStatus.TODO)} · In Progress {fmtDuration(flow.hoursInStatus.IN_PROGRESS)} · In
          Review {fmtDuration(flow.hoursInStatus.IN_REVIEW)}
        </p>
      )}
      <ol className="flex flex-col gap-1.5">
        {changes.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-2 text-xs">
            <span>
              {c.fromStatus ? `${STATUS_META[c.fromStatus].label} → ` : "Created in "}
              <span className="font-medium">{STATUS_META[c.toStatus].label}</span>
              <span className="text-muted-foreground">{SOURCE_LABEL[c.source] || ""}</span>
            </span>
            <span className="shrink-0 font-mono text-muted-foreground">{fmtDate(c.changedAt)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function MetaRow({ icon: Icon, label, children }) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3 w-3" />
        {label}
      </p>
      <div className="text-sm">{children}</div>
    </div>
  );
}

// ---------- Anomalies ----------
// What the member sees once an appealed flag is closed.
function appealOutcome(anomaly) {
  if (anomaly.resolution === "FALSE_POSITIVE") return "Appeal accepted: false alarm";
  if (anomaly.resolution === "TRUE_POSITIVE") return "Appeal declined: real issue";
  return "Closed automatically";
}

function AnomaliesSection({ anomalies, isAssignee, isTeamSupervisor, onChanged }) {
  const [resolvingId, setResolvingId] = useState(null);
  const [appealingId, setAppealingId] = useState(null);

  async function handleAppeal(id, text) {
    await api.post(`/anomalies/${id}/appeal`, { text });
    toast.success("Appeal sent.");
    setAppealingId(null);
    onChanged();
  }

  // resolution: "TRUE_POSITIVE" (real issue) or "FALSE_POSITIVE" (false alarm).
  // These labels are the ground truth for the pilot study's precision numbers.
  async function handleResolve(id, resolution) {
    setResolvingId(id);
    try {
      await api.patch(`/anomalies/${id}/resolve`, { resolution });
      toast.success(resolution === "TRUE_POSITIVE" ? "Closed as a real issue." : "Closed as a false alarm.");
      onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Couldn't resolve anomaly.");
    } finally {
      setResolvingId(null);
    }
  }

  return (
    <section>
      <SectionLabel>Anomalies · {anomalies.filter((a) => !a.resolved).length} open</SectionLabel>
      <div className="flex flex-col gap-2">
        {anomalies.map((a) => (
          <div key={a.id} className={cn("rounded-xl border p-3", a.resolved ? "border-border bg-foreground/[0.02]" : "border-danger/20 bg-danger/[0.06]")}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5">
                {a.resolved ? (
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-muted-foreground" />
                ) : (
                  <motion.span
                    animate={{ scale: [1, 1.3, 1], opacity: [1, 0.6, 1] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-danger"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium">{a.message}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{a.type} · {a.severity} · {fmtDate(a.detectedAt)}</p>
                  {a.appealText && (
                    <p className="mt-1.5 break-words text-xs text-amber-200">
                      <span className="font-medium">{isAssignee ? "Your appeal:" : "Member's appeal:"}</span> {a.appealText}
                    </p>
                  )}
                  {a.appealText && (
                    <p className="mt-1 text-xs font-medium">{a.resolved ? appealOutcome(a) : "Waiting for the supervisor's decision"}</p>
                  )}
                </div>
              </div>
              {isAssignee && !a.resolved && !a.appealText && appealingId !== a.id && (
                <Button size="sm" variant="secondary" onClick={() => setAppealingId(a.id)}>Appeal</Button>
              )}
              {/* Nobody closes flags on their own task, not even a supervisor. */}
              {isTeamSupervisor && !isAssignee && !a.resolved && (
                <div className="flex shrink-0 flex-col gap-1.5">
                  <Button size="sm" variant="secondary" disabled={resolvingId === a.id} onClick={() => handleResolve(a.id, "TRUE_POSITIVE")}>
                    Real issue
                  </Button>
                  <Button size="sm" variant="ghost" disabled={resolvingId === a.id} onClick={() => handleResolve(a.id, "FALSE_POSITIVE")}>
                    False alarm
                  </Button>
                </div>
              )}
            </div>
            {appealingId === a.id && (
              <ExplanationForm
                label="Why is this flag wrong?"
                placeholder="Explain why this flag is wrong. A supervisor will read it. You can appeal once."
                submitLabel="Send appeal"
                onSubmit={(text) => handleAppeal(a.id, text)}
                onCancel={() => setAppealingId(null)}
              />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- Evidence ----------
function EvidenceSection({ taskId, evidence, isAssignee, isTeamSupervisor, onChanged }) {
  const fileRef = useRef(null);
  const [fileType, setFileType] = useState("SCREENSHOT");
  const [commitUrl, setCommitUrl] = useState("");
  const isLink = fileType === "COMMIT_LINK";
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [actioningId, setActioningId] = useState(null);
  const [viewingId, setViewingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);

  async function handleUpload(e) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (isLink && !commitUrl.trim()) {
      setUploadError("Paste a commit or pull request link.");
      return;
    }
    if (!isLink && !file) {
      setUploadError("Choose a file to upload.");
      return;
    }
    setUploading(true);
    setUploadError("");
    try {
      if (isLink) {
        await api.post("/evidence", { taskId, fileType, url: commitUrl });
      } else {
        const form = new FormData();
        form.append("file", file);
        form.append("taskId", String(taskId));
        form.append("fileType", fileType);
        await api.post("/evidence", form);
      }
      toast.success(isLink ? "Link added." : "Evidence uploaded.");
      setCommitUrl("");
      if (fileRef.current) fileRef.current.value = "";
      onChanged();
    } catch (err) {
      setUploadError(err?.response?.data?.error || "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function handleReject(id, reason) {
    await api.patch(`/evidence/${id}/reject`, { reason });
    toast.success("Evidence rejected.");
    setRejectingId(null);
    onChanged();
  }

  async function handleApprove(id) {
    setActioningId(id);
    try {
      await api.patch(`/evidence/${id}/approve`);
      toast.success("Evidence approved.");
      onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Action failed.");
    } finally {
      setActioningId(null);
    }
  }

  async function handleView(ev) {
    // A commit link lives on GitHub/GitLab, so open it directly instead of downloading it.
    if (ev.fileType === "COMMIT_LINK" && ev.filePath.startsWith("https://")) {
      window.open(ev.filePath, "_blank", "noopener,noreferrer");
      return;
    }
    const id = ev.id;
    setViewingId(id);
    try {
      const res = await api.get(`/evidence/${id}/file`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      // A blob page runs inside this app, so only images, PDFs and videos are opened.
      // Anything else (the server sends it as application/octet-stream) is downloaded.
      const safeToShow = /^(image\/(png|jpeg|gif|webp)|application\/pdf|video\/(mp4|webm))$/.test(res.data.type);
      if (safeToShow) {
        window.open(url, "_blank", "noopener,noreferrer");
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = `evidence-${id}`;
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      toast.error("Couldn't open file.");
    } finally {
      setViewingId(null);
    }
  }

  return (
    <section>
      <SectionLabel>Evidence · {evidence.length}</SectionLabel>

      {evidence.length === 0 ? (
        <p className="mb-3 text-sm text-muted-foreground">No evidence uploaded yet.</p>
      ) : (
        <ul className="mb-3 flex flex-col gap-2">
          {evidence.map((ev) => {
            const Icon = FILE_ICONS[ev.fileType] || FileText;
            return (
              <li key={ev.id} className="rounded-xl border border-border bg-foreground/[0.01] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-foreground/5 text-muted-foreground"><Icon className="h-4 w-4" /></span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{ev.uploadedBy.name}</p>
                      <p className="text-[11px] text-muted-foreground">{fmtDate(ev.uploadedAt)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-medium", EVIDENCE_STATUS_META[ev.status])}>{ev.status}</span>
                    <Button size="icon-sm" variant="ghost" aria-label="View evidence" disabled={viewingId === ev.id} onClick={() => handleView(ev)}>
                      {viewingId === ev.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                    </Button>
                    {isTeamSupervisor && ev.status === "PENDING" && (
                      <>
                        <Button size="icon-sm" variant="ghost" aria-label="Approve evidence" className="text-emerald-400 hover:bg-emerald-500/10" disabled={actioningId === ev.id} onClick={() => handleApprove(ev.id)}>
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon-sm" variant="ghost" aria-label="Reject evidence" className="text-rose-400 hover:bg-rose-500/10" disabled={actioningId === ev.id} onClick={() => setRejectingId(ev.id)}>
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
                {ev.rejectionReason && (
                  <p className="mt-2 break-words text-xs text-rose-300">
                    <span className="font-medium">Reason:</span> {ev.rejectionReason}
                    {isAssignee && <span className="text-muted-foreground"> Upload new evidence below.</span>}
                  </p>
                )}
                {rejectingId === ev.id && (
                  <ExplanationForm
                    label="Reason for rejection"
                    placeholder="What is wrong, and what should be uploaded instead?"
                    submitLabel="Reject evidence"
                    onSubmit={(reason) => handleReject(ev.id, reason)}
                    onCancel={() => setRejectingId(null)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {isAssignee ? (
        <form onSubmit={handleUpload} className="grid gap-2 rounded-xl border border-border/60 bg-foreground/[0.02] p-3">
          <FormError message={uploadError} />
          {isLink ? (
            <Input
              key="link"
              type="url"
              aria-label="Commit or pull request link"
              placeholder="https://github.com/owner/repo/commit/…"
              value={commitUrl}
              onChange={(e) => setCommitUrl(e.target.value)}
              className="text-xs"
            />
          ) : (
            <Input key="file" ref={fileRef} type="file" accept=".png,.jpg,.jpeg,.gif,.webp,.pdf,.mp4,.mov,.webm,.docx,.xlsx,.pptx" className="text-xs" />
          )}
          <div className="flex items-center gap-2">
            <Select value={fileType} onValueChange={setFileType}>
              <SelectTrigger size="sm" className="flex-1 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="SCREENSHOT">Screenshot</SelectItem>
                <SelectItem value="DOCUMENT">Document</SelectItem>
                <SelectItem value="COMMIT_LINK">Commit link</SelectItem>
                <SelectItem value="VIDEO">Video</SelectItem>
              </SelectContent>
            </Select>
            <Button type="submit" size="sm" disabled={uploading}>
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              {uploading ? "Saving…" : isLink ? "Add link" : "Upload"}
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-xs text-muted-foreground">Only the assignee can upload evidence.</p>
      )}
    </section>
  );
}

// ---------- Time Logs ----------
// Today as "YYYY-MM-DD" in the user's own time zone.
function todayText() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function TimeLogsSection({ taskId, taskStatus, logs, totalHours, canLog, onChanged }) {
  const [hours, setHours] = useState("");
  const [workDate, setWorkDate] = useState(todayText);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    const h = Number(hours);
    if (!h || h <= 0) {
      setFormError("Enter a positive number of hours.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await api.post("/timelogs", { taskId, hours: h, note, workDate });
      toast.success(`Logged ${h}h.`);
      setHours("");
      setNote("");
      onChanged();
    } catch (err) {
      setFormError(err?.response?.data?.error || "Couldn't log time. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <SectionLabel>Time Logs · {totalHours}h</SectionLabel>

      {logs.length === 0 ? (
        <p className="mb-3 text-sm text-muted-foreground">No time logged yet.</p>
      ) : (
        <ul className="mb-3 flex flex-col gap-2">
          {logs.map((l) => (
            <li key={l.id} className="flex items-start gap-2.5 rounded-xl border border-border bg-foreground/[0.01] p-2.5">
              <AvatarInitials name={l.user.name} className="mt-0.5 h-6 w-6" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-sm font-medium">
                    {l.user.name}
                    {l.source === "TIMER" && (
                      <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-px text-[10px] font-normal text-emerald-300">
                        timed
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">{l.hours}h · {l.workDate ? `worked ${l.workDate}` : fmtDate(l.loggedAt)}</span>
                </div>
                {l.note && <p className="mt-0.5 text-xs text-muted-foreground">{l.note}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canLog && (
        <div className="mb-2">
          <TimerControl taskId={taskId} taskStatus={taskStatus} onChanged={onChanged} />
        </div>
      )}

      {canLog ? (
        <form onSubmit={handleSubmit} className="grid gap-2 rounded-xl border border-border/60 bg-foreground/[0.02] p-3">
          <FormError message={formError} />
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Day worked
            <Input type="date" max={todayText()} value={workDate} onChange={(e) => setWorkDate(e.target.value)} className="h-8 w-40 text-xs" required />
          </label>
          <div className="flex items-start gap-2">
            <Input type="number" step="0.25" min="0" max="24" placeholder="Hrs" value={hours} onChange={(e) => setHours(e.target.value)} className="w-20 text-xs tabular-nums" />
            <Textarea placeholder="What did you work on? (optional)" value={note} onChange={(e) => setNote(e.target.value)} className="min-h-9 flex-1 text-xs" rows={1} />
            <Button type="submit" size="sm" disabled={saving}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving ? "Logging…" : "Log"}
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-xs text-muted-foreground">Only the assignee or a supervisor can log time.</p>
      )}
    </section>
  );
}
