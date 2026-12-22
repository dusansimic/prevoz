import { ChevronLeft, ChevronRight } from "lucide-react";
import type * as React from "react";
import { useEffect, useRef } from "react";
import { type DayButton, DayPicker, getDefaultClassNames } from "react-day-picker";
import { srLatn } from "react-day-picker/locale";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navButton = cn(
  buttonVariants({ variant: "ghost", size: "icon" }),
  "size-(--cell-size) select-none aria-disabled:opacity-50",
);

/** Serbian (Latin) month grid with 44px cells. */
export function Calendar({
  className,
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  const defaults = getDefaultClassNames();

  return (
    <DayPicker
      locale={srLatn}
      showOutsideDays
      className={cn("p-3 [--cell-size:--spacing(11)]", className)}
      classNames={{
        root: cn("w-fit", defaults.root),
        months: cn("relative flex flex-col", defaults.months),
        month: cn("flex w-full flex-col gap-2", defaults.month),
        nav: cn(
          "absolute inset-x-0 top-0 flex w-full items-center justify-between",
          defaults.nav,
        ),
        button_previous: cn(navButton, defaults.button_previous),
        button_next: cn(navButton, defaults.button_next),
        month_caption: cn(
          "flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)",
          defaults.month_caption,
        ),
        caption_label: cn("font-semibold select-none", defaults.caption_label),
        month_grid: cn("w-full border-collapse", defaults.month_grid),
        weekdays: cn("flex", defaults.weekdays),
        weekday: cn(
          "w-(--cell-size) text-sm font-medium text-muted-foreground select-none",
          defaults.weekday,
        ),
        week: cn("flex w-full", defaults.week),
        day: cn("size-(--cell-size) p-0 text-center select-none", defaults.day),
        today: cn("rounded-xl bg-accent", defaults.today),
        outside: cn("text-muted-foreground", defaults.outside),
        disabled: cn("opacity-50", defaults.disabled),
        hidden: cn("invisible", defaults.hidden),
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === "left" ? <ChevronLeft /> : <ChevronRight />,
        DayButton: CalendarDayButton,
      }}
      {...props}
    />
  );
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  ...props
}: React.ComponentProps<typeof DayButton>) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  return (
    <Button
      ref={ref}
      variant="ghost"
      size="icon"
      className={cn(
        "size-full font-medium tabular-nums",
        modifiers.selected && "bg-primary text-primary-foreground hover:bg-primary",
        className,
      )}
      {...props}
    />
  );
}
