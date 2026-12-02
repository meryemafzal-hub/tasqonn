"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Reusable empty state: gradient icon tile + title + description + optional action.
export default function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className={cn("flex flex-col items-center py-12 text-center", className)}
    >
      <div className="relative mb-4">
        {/* Soft radial glow behind the icon */}
        <span className="absolute inset-0 -z-10 rounded-2xl bg-primary/20 blur-xl" />
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/15 text-primary">
          {Icon && <Icon className="h-6 w-6" />}
        </span>
      </div>
      <p className="text-base font-semibold">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      )}
      {action && (
        <Button className="mt-4" onClick={action.onClick}>
          {action.icon && <action.icon className="h-4 w-4" />}
          {action.label}
        </Button>
      )}
    </motion.div>
  );
}
