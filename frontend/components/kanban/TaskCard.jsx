"use client";

import { useDraggable } from "@dnd-kit/core";
import { motion } from "framer-motion";
import { Calendar, AlertTriangle, Paperclip, CheckCircle2, MessageSquare, ListChecks } from "lucide-react";

import { cn } from "@/lib/utils";
import { PRIORITY_META } from "@/lib/ui";
import AvatarInitials from "@/components/ui/avatar-initials";
import LabelChip from "@/components/kanban/LabelChip";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function CardBody({ task, overlay }) {
  const priority = PRIORITY_META[task.priority] || PRIORITY_META.MEDIUM;
  const isDone = task.status === "DONE";

  return (
    <div
      className={cn(
        "group relative rounded-xl border p-3.5 transition-all duration-200",
        overlay
          ? "rotate-[2.5deg] scale-[1.03] shadow-2xl border-emerald-500/50 bg-[#0e131d] ring-2 ring-emerald-500/40"
          : "card-hover border-white/[0.08] bg-[#0c1018]/90 backdrop-blur-xl hover:border-emerald-500/35 hover:shadow-[0_12px_28px_-12px_rgba(0,0,0,0.85)]"
      )}
    >
      {task.labels?.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {task.labels.map((label) => (
            <LabelChip key={label.id} label={label} />
          ))}
        </div>
      )}

      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 text-sm font-medium leading-snug text-slate-100 group-hover:text-white transition-colors">
          {task.title}
        </p>
        {task.unresolvedAnomalyCount > 0 && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex" />}>
                <motion.span
                  animate={{ scale: [1, 1.15, 1] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-rose-500/30 bg-rose-500/15 text-rose-300"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                </motion.span>
              </TooltipTrigger>
              <TooltipContent className="bg-rose-950 border-rose-800 text-rose-200 text-xs">
                Has unresolved anomaly
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex flex-wrap min-w-0 items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium tracking-wide",
              priority.tint
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", priority.dot)} />
            {priority.label}
          </span>

          {task.evidenceCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              <Paperclip className="h-2.5 w-2.5" />
              {task.evidenceCount}
            </span>
          )}

          {task.checklist?.total > 0 && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                task.checklist.done === task.checklist.total
                  ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                  : "border-border text-muted-foreground"
              )}
              title="Checklist"
            >
              <ListChecks className="h-2.5 w-2.5" />
              {task.checklist.done}/{task.checklist.total}
            </span>
          )}

          {task.commentCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground" title="Comments">
              <MessageSquare className="h-2.5 w-2.5" />
              {task.commentCount}
            </span>
          )}

          {isDone && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              Done
            </span>
          )}

          {task.dueDate && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-[10.5px] text-slate-400">
              <Calendar className="h-3 w-3 text-slate-500" />
              {new Date(task.dueDate).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </span>
          )}
        </div>

        {task.assignedTo && (
          <AvatarInitials
            name={task.assignedTo.name}
            className="h-6 w-6 shrink-0 transition-transform hover:scale-110 hover:ring-2 hover:ring-emerald-400/50"
          />
        )}
      </div>
    </div>
  );
}

export default function TaskCard({ task, canDrag, onClick, overlay = false }) {
  if (overlay) {
    return (
      <div className="w-64 cursor-grabbing">
        <CardBody task={task} overlay />
      </div>
    );
  }
  // Hooks may not run after an early return, so the draggable card is its own component.
  return <DraggableTaskCard task={task} canDrag={canDrag} onClick={onClick} />;
}

function DraggableTaskCard({ task, canDrag, onClick }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
    disabled: !canDrag,
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={onClick}
      className={cn(
        "outline-none",
        canDrag ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
        isDragging && "opacity-35 scale-[0.98]"
      )}
    >
      <CardBody task={task} />
    </div>
  );
}
