import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md px-1.75 py-px text-sm/[1.1875rem] font-[650]",
  {
    variants: {
      variant: {
        default: "bg-accent text-primary",
        // The dot keeps the state readable without the colour.
        running:
          "bg-running-bg text-running before:size-1.75 before:rounded-full before:bg-current",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
