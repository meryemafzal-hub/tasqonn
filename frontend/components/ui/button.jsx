import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent bg-clip-padding text-sm font-medium tracking-tight whitespace-nowrap transition-all duration-200 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Gradient brand with an inner top highlight; glows on hover.
        default:
          "bg-gradient-brand text-white shadow-[0_2px_8px_-2px_rgba(0,0,0,0.25),inset_0_1px_0_0_rgba(255,255,255,0.18)] hover:shadow-[0_0_0_1px_rgba(16,185,129,0.4),0_0_24px_-4px_rgba(16,185,129,0.45),inset_0_1px_0_0_rgba(255,255,255,0.18)]",
        secondary:
          "glass text-foreground hover:border-primary/40 hover:bg-foreground/5",
        outline:
          "border-border bg-transparent text-foreground hover:border-primary/60 hover:bg-primary/5",
        ghost:
          "text-foreground hover:bg-foreground/5 active:bg-foreground/10 aria-expanded:bg-foreground/5",
        destructive:
          "bg-danger/90 text-white hover:bg-danger hover:shadow-glow-danger",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-3.5",
        sm: "h-8 rounded-[min(var(--radius-md),10px)] px-2.5 text-[0.8rem]",
        xs: "h-7 rounded-[min(var(--radius-md),9px)] px-2 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 px-5 text-base",
        icon: "size-9 grid place-items-center",
        "icon-sm": "size-8 grid place-items-center rounded-[min(var(--radius-md),10px)]",
        "icon-xs": "size-7 grid place-items-center rounded-[min(var(--radius-md),9px)] [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props} />
  );
}

export { Button, buttonVariants }
