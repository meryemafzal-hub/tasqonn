"use client";

import { motion } from "framer-motion";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Reusable error state: danger-tinted icon + message + Retry.
export default function ErrorState({
  title = "Something went wrong",
  description = "We couldn't load this. Try again in a moment.",
  onRetry,
  detail,
  className,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className={cn("flex flex-col items-center py-12 text-center", className)}
    >
      <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-rose-500/15 text-rose-400">
        <AlertTriangle className="h-6 w-6" />
      </span>
      <p className="text-base font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      {detail && (
        <p className="mt-2 font-mono text-[11px] text-muted-foreground/70">{detail}</p>
      )}
      {onRetry && (
        <Button variant="outline" className="mt-4" onClick={onRetry}>
          <RotateCw className="h-4 w-4" />
          Retry
        </Button>
      )}
    </motion.div>
  );
}
