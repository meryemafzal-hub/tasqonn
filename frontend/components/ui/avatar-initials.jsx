"use client";

import { cn } from "@/lib/utils";
import { initialsOf, avatarGradient } from "@/lib/ui";

// A small circular avatar showing initials on a deterministic gradient.
export default function AvatarInitials({ name, className, ring = false }) {
  return (
    <span
      title={name}
      style={{ backgroundImage: avatarGradient(name) }}
      className={cn(
        "grid shrink-0 place-items-center rounded-full text-[10px] font-semibold text-white shadow-sm",
        ring && "ring-2 ring-background",
        "h-6 w-6",
        className
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
