"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Loader2, AlertCircle } from "lucide-react";

import api from "@/lib/api";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Dialog for supervisors to create a task on this project's board.
export default function NewTaskDialog({ projectId, members, onCreated }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [assignedToId, setAssignedToId] = useState("none");
  const [dueDate, setDueDate] = useState("");
  const [storyPoints, setStoryPoints] = useState("1");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  async function handleCreate(e) {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Task title is required.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const { data } = await api.post("/tasks", {
        title,
        description,
        priority,
        assignedToId: assignedToId === "none" ? null : Number(assignedToId),
        projectId,
        dueDate: dueDate || null,
        storyPoints: Number(storyPoints),
      });
      toast.success("Task created.");
      // New tasks start in TODO with zero counts.
      onCreated({ ...data, evidenceCount: 0, unresolvedAnomalyCount: 0 });
      setOpen(false);
      setTitle("");
      setDescription("");
      setPriority("MEDIUM");
      setAssignedToId("none");
      setDueDate("");
      setStoryPoints("1");
    } catch (err) {
      setFormError(err?.response?.data?.error || "Couldn't create task. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus className="h-4 w-4" />
        New Task
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a task</DialogTitle>
          <DialogDescription>It will start in the To Do column.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCreate} className="grid gap-4">
          {formError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {formError}
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="task-title" className="text-xs uppercase tracking-wide text-muted-foreground">Title</Label>
            <Input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Build login page"
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="task-desc" className="text-xs uppercase tracking-wide text-muted-foreground">Description</Label>
            <Textarea
              id="task-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What needs to be done?"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground">Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">Low</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground">Assignee</Label>
              <Select value={assignedToId} onValueChange={setAssignedToId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.user.id} value={String(m.user.id)}>
                      {m.user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="task-due" className="text-xs uppercase tracking-wide text-muted-foreground">Due date</Label>
              <Input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="task-points" className="text-xs uppercase tracking-wide text-muted-foreground">Story points</Label>
              <Input
                id="task-points"
                type="number"
                min="1"
                max="100"
                step="1"
                value={storyPoints}
                onChange={(e) => setStoryPoints(e.target.value)}
                required
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Creating…" : "Create task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
