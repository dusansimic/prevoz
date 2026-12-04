import { useForm, useStore } from "@tanstack/react-form";
import { ArrowRightLeft, CalendarIcon, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-media-query";
import type { SearchInput } from "@/hooks/use-train-search";
import { formatSerbianDate, fromIsoDate, toIsoDate } from "@/lib/datetime";
import type { Station } from "@/lib/types";
import { StationCombobox } from "./StationCombobox";

interface SearchFormProps {
  stations: Station[];
  stationsLoading: boolean;
  busy: boolean;
  onSearch: (input: SearchInput) => void;
}

export function SearchForm({
  stations,
  stationsLoading,
  busy,
  onSearch,
}: SearchFormProps) {
  const [dateOpen, setDateOpen] = useState(false);
  const isMobile = useIsMobile();

  const form = useForm({
    defaultValues: {
      from: null as Station | null,
      to: null as Station | null,
      date: new Date(),
      withTransfers: false,
    },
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

  // Disable past days in the calendar.
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  function swap() {
    const { from: currentFrom, to: currentTo } = form.state.values;
    form.setFieldValue("from", currentTo);
    form.setFieldValue("to", currentFrom);
  }

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void form.handleSubmit();
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="from">Polazna stanica</Label>
              <form.Field name="from">
                {(field) => (
                  <StationCombobox
                    id="from"
                    stations={stations}
                    value={field.state.value}
                    onChange={field.handleChange}
                    loading={stationsLoading}
                    placeholder="Npr. Beograd Centar…"
                  />
                )}
              </form.Field>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={swap}
              aria-label="Zameni stanice"
              className="hidden sm:inline-flex"
            >
              <ArrowRightLeft />
            </Button>

            <div className="space-y-1.5">
              <Label htmlFor="to">Odredišna stanica</Label>
              <form.Field name="to">
                {(field) => (
                  <StationCombobox
                    id="to"
                    stations={stations}
                    value={field.state.value}
                    onChange={field.handleChange}
                    loading={stationsLoading}
                    placeholder="Bilo koja stanica…"
                  />
                )}
              </form.Field>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="date">Datum</Label>
              <form.Field name="date">
                {(field) =>
                  isMobile ? (
                    <Input
                      id="date"
                      type="date"
                      value={toIsoDate(field.state.value)}
                      min={toIsoDate(today)}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (value) field.handleChange(fromIsoDate(value));
                      }}
                    />
                  ) : (
                    <Popover open={dateOpen} onOpenChange={setDateOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          id="date"
                          type="button"
                          variant="outline"
                          className="w-full justify-start font-normal"
                        >
                          <CalendarIcon className="opacity-70" />
                          {formatSerbianDate(field.state.value)}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.state.value}
                          onSelect={(selected) => {
                            if (selected) {
                              field.handleChange(selected);
                              setDateOpen(false);
                            }
                          }}
                          disabled={{ before: today }}
                          autoFocus
                        />
                      </PopoverContent>
                    </Popover>
                  )
                }
              </form.Field>
            </div>
          </div>

          <div className="space-y-3 rounded-lg bg-muted/50 p-3">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="transfers" className="cursor-pointer">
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
          </div>

          {sameStation && (
            <p className="text-sm text-destructive">
              Polazna i odredišna stanica ne mogu biti iste.
            </p>
          )}

          <Button
            type="submit"
            disabled={!canSearch || busy}
            className="w-full sm:w-auto"
          >
            <Search />
            Pretraži vozove
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
