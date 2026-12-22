import { useForm, useStore } from "@tanstack/react-form";
import {
  ArrowUpDown,
  Calendar as CalendarIcon,
  ChevronDown,
  Loader2,
  Search,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { useInsideDialog } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-media-query";
import type { SearchInput } from "@/hooks/use-train-search";
import {
  formatDayMonth,
  formatSerbianDate,
  formatWeekday,
  fromIsoDate,
  toIsoDate,
} from "@/lib/datetime";
import type { Station } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StationCombobox } from "./StationCombobox";

interface SearchFormProps {
  /** Submitted search that seeds the fields. Read on mount only. */
  initial?: SearchInput;
  stations: Station[];
  stationsLoading: boolean;
  stationsError: string | null;
  busy: boolean;
  onSearch: (input: SearchInput) => void;
}

interface FormValues {
  from: Station | null;
  to: Station | null;
  date: Date;
  withTransfers: boolean;
}

const STATION_FIELDS = [
  { name: "from", label: "Polazna stanica" },
  { name: "to", label: "Odredišna stanica" },
] as const;

const fieldLabel = "text-sm/[1.1875rem] font-medium text-muted-foreground";

/** Native date input on touch devices and in dialogs, else a calendar popover. */
function DateField({ value, onChange }: { value: Date; onChange: (date: Date) => void }) {
  const [open, setOpen] = useState(false);
  const isMobile = useIsMobile();
  const native = useInsideDialog() || isMobile;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (native) {
    return (
      <div className="relative flex min-h-14 items-center gap-3 rounded-xl border border-input px-3 py-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ring">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap justify-between gap-x-2">
            <Label htmlFor="date" className={fieldLabel}>
              Datum
            </Label>
            <span id="date-short" className={fieldLabel}>
              {formatWeekday(value)}, {formatDayMonth(value)}
            </span>
          </div>
          <input
            id="date"
            type="date"
            className="native-date"
            aria-describedby="date-short"
            value={toIsoDate(value)}
            min={toIsoDate(today)}
            onChange={(event) => {
              // An empty value (a partly edited date) keeps the current date.
              if (event.target.value) onChange(fromIsoDate(event.target.value));
            }}
          />
        </div>
        <CalendarIcon className="pointer-events-none size-5 shrink-0 text-primary" />
      </div>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id="date"
          type="button"
          aria-labelledby="date-label"
          aria-describedby="date-value"
          className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-input px-3 py-1.5 text-left"
        >
          <CalendarIcon className="size-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span id="date-label" className={cn("block", fieldLabel)}>
              Datum
            </span>
            <span
              id="date-value"
              className="block text-[1.0625rem]/[1.375rem] font-[650] tabular-nums"
            >
              <span>{formatWeekday(value)},</span> <span>{formatSerbianDate(value)}</span>
            </span>
          </span>
          <ChevronDown className="size-5 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          defaultMonth={value}
          onSelect={(selected) => {
            // A second click on the selected day gives no date: keep it.
            if (selected) onChange(selected);
            setOpen(false);
          }}
          disabled={{ before: today }}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}

export function SearchForm({
  initial,
  stations,
  stationsLoading,
  stationsError,
  busy,
  onSearch,
}: SearchFormProps) {
  // Stable: TanStack Form applies changed defaults to an untouched form.
  const [defaultValues] = useState<FormValues>(() => ({
    from: initial?.from ?? null,
    to: initial?.to ?? null,
    date: initial ? fromIsoDate(initial.dateIso) : new Date(),
    withTransfers: initial?.withTransfers ?? false,
  }));

  const form = useForm({
    defaultValues,
    onSubmit: ({ value }) => {
      const { from, to, date, withTransfers } = value;
      if (!from || !to || from.code === to.code) return;
      onSearch({
        from,
        to,
        dateIso: toIsoDate(date),
        withTransfers,
      });
    },
  });

  const from = useStore(form.store, (state) => state.values.from);
  const to = useStore(form.store, (state) => state.values.to);
  const sameStation = from !== null && from.code === to?.code;
  const canSearch = from !== null && to !== null && !sameStation;
  const groupNote = sameStation
    ? "same-station"
    : stationsError
      ? "stations-error"
      : undefined;

  function swap() {
    const { from: currentFrom, to: currentTo } = form.state.values;
    form.setFieldValue("from", currentTo);
    form.setFieldValue("to", currentFrom);
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit();
      }}
      className="grid grid-cols-[minmax(0,1fr)] gap-3"
    >
      <div className="relative rounded-[0.875rem] border border-input">
        {/*
          Rail from the hollow departure dot to the filled arrival dot. It and the
          swap column are in px, so large text does not squeeze the names.
        */}
        <span
          aria-hidden="true"
          className="absolute top-[32px] bottom-[32px] left-[18px] w-[3px] bg-primary before:absolute before:top-[-6px] before:left-[-4.5px] before:size-[12px] before:rounded-full before:border-[3px] before:border-primary before:bg-card after:absolute after:bottom-[-6px] after:left-[-4.5px] after:size-[12px] after:rounded-full after:bg-primary"
        />
        {STATION_FIELDS.map(({ name, label }) => (
          // The button covers the whole row through its `after` layer. It is as wide
          // as the row, and so is its popover.
          <div
            key={name}
            className="relative flex min-h-16 flex-col justify-center not-first-of-type:border-t"
          >
            <Label htmlFor={name} className={cn(fieldLabel, "pt-2 pr-[68px] pl-[40px]")}>
              {label}
            </Label>
            <form.Field name={name}>
              {(field) => (
                <StationCombobox
                  id={name}
                  label={label}
                  stations={stations}
                  value={field.state.value}
                  onChange={field.handleChange}
                  loading={stationsLoading}
                  describedBy={groupNote}
                  className="min-h-6 pr-[68px] pb-2 pl-[40px] after:absolute after:inset-0 after:rounded-xl focus-visible:outline-0 focus-visible:after:outline-3 focus-visible:after:-outline-offset-5 focus-visible:after:outline-ring"
                />
              )}
            </form.Field>
            {name === "to" && (
              <button
                type="button"
                aria-label="Zameni stanice"
                onClick={swap}
                className="absolute top-[-24px] right-[10px] z-10 grid size-[48px] place-items-center rounded-full bg-secondary ring-4 ring-card hover:brightness-95"
              >
                <ArrowUpDown className="size-5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {sameStation && (
        <p id="same-station" role="alert" className="text-destructive">
          Polazna i odredišna stanica ne mogu biti iste.
        </p>
      )}
      {stationsError && (
        <p id="stations-error" role="alert" className="text-destructive wrap-anywhere">
          Neuspešno učitavanje stanica: {stationsError}
        </p>
      )}

      <form.Field name="date">
        {(field) => <DateField value={field.state.value} onChange={field.handleChange} />}
      </form.Field>

      <div className="flex min-h-12 items-center justify-between gap-4">
        <Label
          htmlFor="transfers"
          className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center"
        >
          Traži i putovanja sa jednim presedanjem
        </Label>
        <form.Field name="withTransfers">
          {(field) => (
            <Switch
              id="transfers"
              checked={field.state.value}
              onCheckedChange={field.handleChange}
            />
          )}
        </form.Field>
      </div>

      <Button type="submit" size="lg" disabled={!canSearch || busy} className="w-full">
        {busy ? <Loader2 className="animate-spin" /> : <Search />}
        Pretraži vozove
      </Button>
    </form>
  );
}
