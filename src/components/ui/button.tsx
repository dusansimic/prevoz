import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

// Heights are minimums: long labels wrap and the button grows.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl text-center text-base font-semibold transition-colors disabled:pointer-events-none disabled:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        gold: "border border-ink bg-gold text-ink hover:brightness-95 active:inset-ring-2 active:inset-ring-ink disabled:border-transparent disabled:bg-muted",
        ghost: "hover:bg-accent",
        quiet: "font-[650] text-primary hover:bg-accent",
      },
      size: {
        default: "min-h-12 px-4 py-2",
        lg: "min-h-14 rounded-[0.875rem] px-5 py-3 text-lg/6 font-bold",
        icon: "size-12 shrink-0",
      },
    },
    defaultVariants: { variant: "gold", size: "default" },
  },
);

export interface ButtonProps
  extends React.ComponentProps<"button">,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { buttonVariants };
