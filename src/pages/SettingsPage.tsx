import { useForm } from "@tanstack/react-form";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/">
          <ArrowLeft />
          Nazad na pretragu
        </Link>
      </Button>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void form.handleSubmit();
        }}
        className="space-y-6"
      >
        <Card>
          <CardHeader>
            <CardTitle>Podešavanja presedanja</CardTitle>
            <CardDescription>
              Vrednosti se čuvaju u pregledaču. Podrazumevano:{" "}
              {DEFAULT_MIN_TRANSFER_MINUTES} min presedanje, {DEFAULT_MAX_LAYOVER_MINUTES}{" "}
              min maksimalno čekanje.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form.Field
              name="min"
              validators={{ onChange: ({ value }) => validateMin(value) }}
            >
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="min-transfer">Minimalno vreme presedanja (min)</Label>
                  <Input
                    id="min-transfer"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => {
                      field.handleChange(event.target.value);
                      setSaved(false);
                    }}
                  />
                  <p className="text-sm text-muted-foreground">
                    Najmanje vreme potrebno da se pređe na drugi voz.
                  </p>
                </div>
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
                <div className="space-y-1.5">
                  <Label htmlFor="max-layover">Maksimalno vreme čekanja (min)</Label>
                  <Input
                    id="max-layover"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => {
                      field.handleChange(event.target.value);
                      setSaved(false);
                    }}
                  />
                  <p className="text-sm text-muted-foreground">
                    Duže čekanje na presedanju se ne prikazuje.
                  </p>
                </div>
              )}
            </form.Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Redosled presedanja</CardTitle>
            <CardDescription>
              Kako se sortiraju putovanja sa jednim presedanjem.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form.Field name="sortBy">
              {(field) => (
                <div className="space-y-2">
                  <Label id="sort-by-label">Sortiraj po</Label>
                  <RadioGroup
                    aria-labelledby="sort-by-label"
                    value={field.state.value}
                    onValueChange={(value) => {
                      field.handleChange(value as TransferSortBy);
                      setSaved(false);
                    }}
                  >
                    {SORT_BY_OPTIONS.map((option) => (
                      <div key={option.value} className="flex items-center gap-2">
                        <RadioGroupItem
                          id={`sort-by-${option.value}`}
                          value={option.value}
                        />
                        <Label htmlFor={`sort-by-${option.value}`}>{option.label}</Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
              )}
            </form.Field>

            <form.Subscribe selector={(state) => state.values.sortBy}>
              {(sortBy) =>
                sortBy === "both" && (
                  <form.Field name="sortPrimary">
                    {(field) => (
                      <div className="space-y-2">
                        <Label id="sort-primary-label">Prvo sortiraj po</Label>
                        <RadioGroup
                          aria-labelledby="sort-primary-label"
                          value={field.state.value}
                          onValueChange={(value) => {
                            field.handleChange(value as TransferSortKey);
                            setSaved(false);
                          }}
                        >
                          {SORT_PRIMARY_OPTIONS.map((option) => (
                            <div key={option.value} className="flex items-center gap-2">
                              <RadioGroupItem
                                id={`sort-primary-${option.value}`}
                                value={option.value}
                              />
                              <Label htmlFor={`sort-primary-${option.value}`}>
                                {option.label}
                              </Label>
                            </div>
                          ))}
                        </RadioGroup>
                      </div>
                    )}
                  </form.Field>
                )
              }
            </form.Subscribe>
          </CardContent>
        </Card>

        <form.Subscribe
          selector={(state) =>
            state.fieldMeta.min?.errors[0] ?? state.fieldMeta.max?.errors[0]
          }
        >
          {(error) => (
            <>
              {error && <p className="text-sm text-destructive">{String(error)}</p>}
              {saved && !error && (
                <p className="text-sm text-muted-foreground">Sačuvano.</p>
              )}
            </>
          )}
        </form.Subscribe>

        <div className="flex flex-wrap gap-2">
          <Button type="submit">Sačuvaj</Button>
          <Button type="button" variant="outline" onClick={handleReset}>
            Vrati na podrazumevano
          </Button>
        </div>
      </form>
    </div>
  );
}
