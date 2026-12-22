import * as LabelPrimitive from "@radix-ui/react-label";
import type * as React from "react";
import { cn } from "@/lib/utils";

export function Label({
  className,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      className={cn(
        "text-base leading-[1.375rem] font-medium peer-disabled:cursor-not-allowed",
        className,
      )}
      {...props}
    />
  );
}
