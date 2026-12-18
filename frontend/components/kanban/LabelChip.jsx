"use client";

import { cn } from "@/lib/utils";
import { labelClasses } from "@/lib/labels";

// A small coloured pill showing one label's name.
export default function LabelChip({ label, className }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center truncate rounded-full border px-2 py-0.5 text-[10px] font-medium",
        labelClasses(label.color),
        className
      )}
      title={label.name}
    >
      {label.name}
    </span>
  );
}
