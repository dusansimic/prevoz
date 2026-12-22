import { Command as CommandPrimitive } from "cmdk";
import { Search, X } from "lucide-react";
import type * as React from "react";
import { cn } from "@/lib/utils";

// The same parts serve a popover and the full-screen picker dialog. The
// `in-data-[dialog=picker]` classes apply in the picker.

export function Command({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      className={cn(
        "flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-popover text-popover-foreground in-data-[dialog=picker]:min-h-30",
        className,
      )}
      {...props}
    />
  );
}

/** Pass `value` and `onValueChange` to get the "Obriši unos" button. */
export function CommandInput({
  className,
  value,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b-2 border-border pr-1 pl-3 focus-within:border-primary in-data-[dialog=picker]:mx-(--gutter) in-data-[dialog=picker]:mb-2 in-data-[dialog=picker]:rounded-xl in-data-[dialog=picker]:border-2 in-data-[dialog=picker]:border-primary">
      <Search className="size-5 shrink-0 text-muted-foreground" />
      <CommandPrimitive.Input
        value={value}
        className={cn(
          "min-h-11 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground in-data-[dialog=picker]:min-h-13 in-data-[dialog=picker]:text-lg",
          className,
        )}
        {...props}
      />
      {value ? (
        <button
          type="button"
          aria-label="Obriši unos"
          className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-accent in-data-[dialog=picker]:size-12"
          onClick={(event) => {
            props.onValueChange?.("");
            event.currentTarget.parentElement?.querySelector("input")?.focus();
          }}
          // cmdk would turn Enter into a selection of the active option.
          onKeyDown={(event) => {
            if (event.key === "Enter") event.stopPropagation();
          }}
        >
          <X className="size-5" />
        </button>
      ) : null}
    </div>
  );
}

export function CommandList({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      className={cn(
        "max-h-80 min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain in-data-[dialog=picker]:max-h-none in-data-[dialog=picker]:min-h-14",
        className,
      )}
      {...props}
    />
  );
}

export function CommandEmpty(props: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      className="px-4 py-6 text-center text-muted-foreground"
      {...props}
    />
  );
}

export const CommandGroup = CommandPrimitive.Group;

export function CommandItem({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-3 border-t border-border px-4 py-2 text-base/[1.375rem] font-[550] wrap-anywhere select-none data-[selected=true]:bg-accent in-data-[dialog=picker]:min-h-14 in-data-[dialog=picker]:text-[1.0625rem]",
        className,
      )}
      {...props}
    />
  );
}
