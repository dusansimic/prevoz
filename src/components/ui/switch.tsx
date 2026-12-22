import * as SwitchPrimitive from "@radix-ui/react-switch";
import type * as React from "react";
import { cn } from "@/lib/utils";

/** 46×26 track. The `after` layer makes the hit area 48×48. */
export function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "peer relative inline-flex h-6.5 w-11.5 shrink-0 cursor-pointer items-center rounded-full p-0.75 transition-colors duration-140 ease-out after:absolute after:-inset-x-px after:-inset-y-2.75 disabled:cursor-not-allowed data-[state=checked]:bg-primary data-[state=unchecked]:bg-input",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-5 rounded-full bg-card transition-transform duration-140 ease-out data-[state=checked]:translate-x-5" />
    </SwitchPrimitive.Root>
  );
}
