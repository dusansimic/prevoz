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
import {
  DEFAULT_MAX_LAYOVER_MINUTES,
  DEFAULT_MIN_TRANSFER_MINUTES,
  useSettingsStore,
} from "@/stores/settings";

const MIN_ERROR = "Minimalno vreme presedanja mora biti ceo broj veći od 0.";
const MAX_ERROR =
  "Maksimalno vreme presedanja mora biti ceo broj veći ili jednak minimumu.";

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
  const setMinTransferMinutes = useSettingsStore((s) => s.setMinTransferMinutes);
  const setMaxLayoverMinutes = useSettingsStore((s) => s.setMaxLayoverMinutes);
  const reset = useSettingsStore((s) => s.reset);

  const [saved, setSaved] = useState(false);

  const form = useForm({
    defaultValues: {
      min: String(minTransferMinutes),
      max: String(maxLayoverMinutes),
    },
    onSubmit: ({ value }) => {
      setMinTransferMinutes(Number(value.min));
      setMaxLayoverMinutes(Number(value.max));
      setSaved(true);
    },
  });

  function handleReset() {
    reset();
    form.reset({
      min: String(DEFAULT_MIN_TRANSFER_MINUTES),
      max: String(DEFAULT_MAX_LAYOVER_MINUTES),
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

      <Card>
        <CardHeader>
          <CardTitle>Podešavanja presedanja</CardTitle>
          <CardDescription>
            Vrednosti se čuvaju u pregledaču. Podrazumevano:{" "}
            {DEFAULT_MIN_TRANSFER_MINUTES} min presedanje, {DEFAULT_MAX_LAYOVER_MINUTES}{" "}
            min maksimalno čekanje.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              event.stopPropagation();
              void form.handleSubmit();
            }}
            className="space-y-4"
          >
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
        </CardContent>
      </Card>
    </div>
  );
}
