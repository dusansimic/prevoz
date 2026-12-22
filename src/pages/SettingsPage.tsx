import { useForm } from "@tanstack/react-form";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  DEFAULT_TRANSFER_SORT,
  type TransferSortBy,
  type TransferSortKey,
} from "@/lib/transfers";
import {
  DEFAULT_MAX_LAYOVER_MINUTES,
  DEFAULT_MIN_TRANSFER_MINUTES,
  useSettingsStore,
} from "@/stores/settings";

const MIN_ERROR = "Minimalno vreme presedanja mora biti ceo broj veći od 0.";
const MAX_ERROR =
  "Maksimalno vreme presedanja mora biti ceo broj veći ili jednak minimumu.";

const SORT_BY_OPTIONS: Array<{ value: TransferSortBy; label: string }> = [
  { value: "departure", label: "Vremenu polaska" },
  { value: "arrival", label: "Vremenu dolaska" },
  { value: "both", label: "Oba" },
];

const SORT_PRIMARY_OPTIONS: Array<{ value: TransferSortKey; label: string }> = [
  { value: "departure", label: "Vremenu polaska" },
  { value: "arrival", label: "Vremenu dolaska" },
];

function validateMin(value: string): string | undefined {
  const min = Number(value);
  return !Number.isInteger(min) || min < 1 ? MIN_ERROR : undefined;
}

function validateMax(value: string, minValue: string): string | undefined {
  const max = Number(value);
  return !Number.isInteger(max) || max < Number(minValue) ? MAX_ERROR : undefined;
}

/** Label and hint at the left, numeric input at the right, error below. */
function NumberRow({
  id,
  label,
  hint,
  error,
  value,
  onChange,
  onBlur,
}: {
  id: string;
  label: string;
  hint: string;
  error: string | undefined;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_4.875rem] items-center gap-x-4 gap-y-0.5 px-4 py-3 @max-[15rem]:grid-cols-1">
      <Label htmlFor={id} className="font-semibold">
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        className="col-start-2 row-span-2 row-start-1 [appearance:textfield] px-1 text-center text-lg font-semibold [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none @max-[15rem]:col-start-1 @max-[15rem]:row-span-1 @max-[15rem]:row-start-3 @max-[15rem]:my-1 @max-[15rem]:w-19.5"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${hintId} ${errorId}` : hintId}
        value={value}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={hintId} className="col-start-1 text-sm/[1.1875rem] text-muted-foreground">
        {hint}
      </p>
      {error && (
        <p id={errorId} className="col-span-full text-sm/[1.1875rem] text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** A labelled radio group. The whole row selects its option. */
function SortGroup<T extends string>({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const labelId = `${name}-label`;

  return (
    <div>
      <p id={labelId} className="px-4 pt-3 pb-0.5 font-[650]">
        {label}
      </p>
      <RadioGroup
        aria-labelledby={labelId}
        className="gap-0"
        value={value}
        onValueChange={(next) => onChange(next as T)}
      >
        {options.map((option) => (
          <Label
            key={option.value}
            htmlFor={`${name}-${option.value}`}
            className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 font-[450] has-data-[state=checked]:font-[650]"
          >
            <RadioGroupItem id={`${name}-${option.value}`} value={option.value} />
            {option.label}
          </Label>
        ))}
      </RadioGroup>
    </div>
  );
}

export function SettingsPage() {
  const minTransferMinutes = useSettingsStore((s) => s.minTransferMinutes);
  const maxLayoverMinutes = useSettingsStore((s) => s.maxLayoverMinutes);
  const transferSortBy = useSettingsStore((s) => s.transferSortBy);
  const transferSortPrimary = useSettingsStore((s) => s.transferSortPrimary);
  const setTransferSortBy = useSettingsStore((s) => s.setTransferSortBy);
  const setTransferSortPrimary = useSettingsStore((s) => s.setTransferSortPrimary);
  const setMinTransferMinutes = useSettingsStore((s) => s.setMinTransferMinutes);
  const setMaxLayoverMinutes = useSettingsStore((s) => s.setMaxLayoverMinutes);
  const reset = useSettingsStore((s) => s.reset);

  const [saved, setSaved] = useState(false);

  const form = useForm({
    defaultValues: {
      min: String(minTransferMinutes),
      max: String(maxLayoverMinutes),
      sortBy: transferSortBy as TransferSortBy,
      sortPrimary: transferSortPrimary as TransferSortKey,
    },
    onSubmit: ({ value }) => {
      setMinTransferMinutes(Number(value.min));
      setMaxLayoverMinutes(Number(value.max));
      setTransferSortBy(value.sortBy);
      setTransferSortPrimary(value.sortPrimary);
      setSaved(true);
    },
    onSubmitInvalid: ({ formApi }) => {
      const id = formApi.getFieldMeta("min")?.errors.length
        ? "min-transfer"
        : "max-layover";
      document.getElementById(id)?.focus();
    },
  });

  function handleReset() {
    reset();
    form.reset({
      min: String(DEFAULT_MIN_TRANSFER_MINUTES),
      max: String(DEFAULT_MAX_LAYOVER_MINUTES),
      sortBy: DEFAULT_TRANSFER_SORT.by,
      sortPrimary: DEFAULT_TRANSFER_SORT.primary,
    });
    setSaved(true);
  }

  return (
    <div className="mx-auto flex w-full max-w-[calc(35rem+2*var(--gutter))] flex-1 flex-col px-gutter pb-safe">
      <Button asChild variant="quiet" className="-ml-2 self-start px-2">
        <Link to="/">
          <ArrowLeft />
          Nazad na pretragu
        </Link>
      </Button>

      <h1 className="text-[1.625rem]/8 font-[750]">Podešavanja presedanja</h1>
      <p className="mt-1 mb-3.5 text-[0.9375rem]/5 text-muted-foreground">
        Vrednosti se čuvaju u pregledaču. Podrazumevano: {DEFAULT_MIN_TRANSFER_MINUTES}{" "}
        min presedanje, {DEFAULT_MAX_LAYOVER_MINUTES} min maksimalno čekanje.
      </p>

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void form.handleSubmit();
        }}
      >
        <Card className="@container divide-y divide-border">
          <form.Field
            name="min"
            validators={{ onChange: ({ value }) => validateMin(value) }}
          >
            {(field) => (
              <NumberRow
                id="min-transfer"
                label="Minimalno vreme presedanja (min)"
                hint="Najmanje vreme potrebno da se pređe na drugi voz."
                error={field.state.meta.errors[0]}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(value) => {
                  field.handleChange(value);
                  setSaved(false);
                }}
              />
            )}
          </form.Field>

          <form.Field
            name="max"
            validators={{
              onChangeListenTo: ["min"],
              onChange: ({ value, fieldApi }) =>
                validateMax(value, fieldApi.form.getFieldValue("min")),
            }}
          >
            {(field) => (
              <NumberRow
                id="max-layover"
                label="Maksimalno vreme čekanja (min)"
                hint="Duže čekanje na presedanju se ne prikazuje."
                error={field.state.meta.errors[0]}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(value) => {
                  field.handleChange(value);
                  setSaved(false);
                }}
              />
            )}
          </form.Field>
        </Card>

        <h2 className="flex min-h-14 items-center text-xl/[1.625rem] font-bold">
          Redosled presedanja
        </h2>
        <Card className="divide-y divide-border overflow-hidden">
          <form.Field name="sortBy">
            {(field) => (
              <SortGroup
                name="sort-by"
                label="Sortiraj po"
                options={SORT_BY_OPTIONS}
                value={field.state.value}
                onChange={(value) => {
                  field.handleChange(value);
                  setSaved(false);
                }}
              />
            )}
          </form.Field>

          <form.Subscribe selector={(state) => state.values.sortBy}>
            {(sortBy) =>
              sortBy === "both" && (
                <form.Field name="sortPrimary">
                  {(field) => (
                    <SortGroup
                      name="sort-primary"
                      label="Prvo sortiraj po"
                      options={SORT_PRIMARY_OPTIONS}
                      value={field.state.value}
                      onChange={(value) => {
                        field.handleChange(value);
                        setSaved(false);
                      }}
                    />
                  )}
                </form.Field>
              )
            }
          </form.Subscribe>
        </Card>

        <p role="status" className="min-h-5 text-center text-sm/5 text-muted-foreground">
          {saved ? "Sačuvano." : ""}
        </p>
        <Button type="submit" size="lg" className="w-full">
          Sačuvaj
        </Button>
        <Button
          type="button"
          variant="quiet"
          className="mt-1 w-full"
          onClick={handleReset}
        >
          Vrati na podrazumevano
        </Button>
      </form>
    </div>
  );
}
