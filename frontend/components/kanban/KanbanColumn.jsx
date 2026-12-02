"use client";

import { useDroppable } from "@dnd-kit/core";
import { motion, AnimatePresence } from "framer-motion";

import { cn } from "@/lib/utils";
import { STATUS_META } from "@/lib/ui";
import TaskCard from "@/components/kanban/TaskCard";

export default function KanbanColumn({
  status,
  tasks,
  canDragTask,
  activeTask,
  onTaskClick,
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const meta = STATUS_META[status];

  // Show a drop placeholder when hovering a column the card isn't already in.
  const showPlaceholder = isOver && activeTask && activeTask.status !== status;

  return (
    <div className="flex w-72 shrink-0 flex-col sm:w-auto sm:flex-1">
      {/* Column header */}
      <div className="mb-2.5 flex items-center gap-2 px-1 py-1.5">
        <span className={cn("h-2 w-2 rounded-full", meta.dot)} />
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          {meta.label}
        </h3>
        <span className="ml-1 grid h-5 min-w-5 place-items-center rounded-full border border-white/10 bg-white/[0.04] px-1.5 text-[11px] font-medium tabular-nums text-slate-400">
          {tasks.length}
        </span>
      </div>

      {/* Droppable body */}
      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-[72vh] flex-col gap-2.5 rounded-2xl border p-2.5 transition-all duration-200",
          "border-white/[0.06] bg-white/[0.015]",
          isOver && "border-emerald-500/40 bg-emerald-500/[0.05] shadow-[0_0_25px_-5px_rgba(16,185,129,0.2)]"
        )}
      >
        <AnimatePresence initial={false}>
          {tasks.map((task) => (
            <motion.div
              key={task.id}
              layout
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <TaskCard
                task={task}
                canDrag={canDragTask(task)}
                onClick={() => onTaskClick(task)}
              />
            </motion.div>
          ))}
        </AnimatePresence>

        {showPlaceholder && (
          <div className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4 text-center text-xs text-primary/70">
            Drop here
          </div>
        )}

        {/* Empty-column hint — purely visual, does not block the drop zone. */}
        {tasks.length === 0 && !showPlaceholder && (
          <div className="rounded-xl border border-dashed border-border/70 py-6 text-center text-xs text-muted-foreground">
            {status === "DONE" ? "Completed tasks appear here" : "Drop tasks here"}
          </div>
        )}
      </div>
    </div>
  );
}
