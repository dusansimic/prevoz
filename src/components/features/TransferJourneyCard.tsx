import { ArrowRightLeft, ChevronDown, CircleAlert } from "lucide-react";
import { useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatMinutes, formatSerbianDate, formatShortDate } from "@/lib/datetime";
import type { JourneyLeg, TransferJourney } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EkartaPriceBadge } from "./EkartaPriceBadge";
import { JourneyTimes } from "./JourneyTimes";
import { TrainDetailsPanel } from "./TrainDetailsPanel";

function DateLabel({ label, dateIso }: { label: string; dateIso: string }) {
  return (
    <span className="whitespace-nowrap text-muted-foreground">
      {label} <span aria-hidden="true">{formatShortDate(dateIso)}</span>
      <span className="sr-only">{formatSerbianDate(dateIso)}</span>
    </span>
  );
}

/** One leg button with its panel. The rail joins the two legs of a journey. */
function LegRow({
  leg,
  first,
  journeyDate,
}: {
  leg: JourneyLeg;
  /** The first leg starts the rail (hollow dot); the second ends it (filled). */
  first: boolean;
  /** Departure date of the journey, to label a leg that leaves on a later day. */
  journeyDate: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const { train } = leg;
  const departsLater = train.departureDate !== journeyDate;
  const arrivesLater = train.arrivalDate !== train.departureDate;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={panelId}
        className="grid min-h-15 w-full grid-cols-[0.875rem_minmax(0,1fr)_1.25rem] items-center gap-2 px-3.5 py-1.5 text-left transition-colors hover:bg-accent/40 focus-visible:-outline-offset-5 max-[360px]:px-3"
      >
        <span aria-hidden="true" className="relative -my-1.5 self-stretch">
          <span
            className={cn(
              "absolute left-[5.5px] w-[3px] bg-primary",
              first ? "top-3.5 bottom-0" : "top-0 h-5",
            )}
          />
          <span
            className={cn(
              "absolute top-[11px] left-px size-3 rounded-full border-[3px] border-primary",
              first ? "bg-card" : "bg-primary",
            )}
          />
        </span>

        <span className="min-w-0">
          <span className="sr-only">
            {leg.from.name} do {leg.to.name}
          </span>
          <span className="flex min-h-5.5 flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
            {/* Breaks after the dash only when very large text leaves no room. */}
            <span className="text-[1.0625rem]/[1.375rem] font-[650]">
              <span className="whitespace-nowrap">{train.departureTime} –</span>{" "}
              <span className="whitespace-nowrap">{train.arrivalTime}</span>
            </span>
            <EkartaPriceBadge
              className="ml-auto"
              fromCode={leg.from.code}
              toCode={leg.to.code}
              dateIso={train.departureDate}
              trainNumber={train.trainNumber}
            />
          </span>
          <span className="flex min-h-5.5 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold whitespace-nowrap tabular-nums">
              Voz {train.trainNumber}
            </span>
            {train.soko && <Badge>Soko</Badge>}
          </span>
          {(train.delay || departsLater || arrivesLater) && (
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.9375rem]/5">
              {train.delay && (
                <span className="inline-flex items-center gap-1.25 font-[650] text-destructive">
                  <CircleAlert className="size-4 shrink-0" />
                  Kašnjenje: {train.delay}
                </span>
              )}
              {departsLater && (
                <DateLabel label="Polazak" dateIso={train.departureDate} />
              )}
              {arrivesLater && <DateLabel label="Dolazak" dateIso={train.arrivalDate} />}
            </span>
          )}
        </span>

        <ChevronDown
          className={cn(
            "size-5 text-muted-foreground transition-transform duration-140 ease-out",
            open && "rotate-180",
          )}
        />
      </button>

      <div id={panelId} hidden={!open}>
        {open && (
          <TrainDetailsPanel
            train={train}
            endpoints={`${leg.from.name} → ${leg.to.name}`}
          />
        )}
      </div>
    </div>
  );
}

/** A one-transfer journey: two legs joined by a layover at the transfer station. */
export function TransferJourneyCard({
  journey,
  inProgress = false,
}: {
  journey: TransferJourney;
  /** Journey has started but not yet finished, by the timetable. */
  inProgress?: boolean;
}) {
  const [first, second] = journey.legs;

  return (
    <Card className="overflow-hidden">
      <div className="px-3.5 pt-3 pb-1.5 max-[360px]:px-3">
        <JourneyTimes
          departureTime={journey.departureTime}
          departureDate={journey.departureDate}
          arrivalTime={journey.arrivalTime}
          arrivalDate={journey.arrivalDate}
          duration={formatMinutes(journey.totalMinutes)}
        />
        {inProgress && (
          <div className="mt-1">
            <Badge variant="running">U toku</Badge>
          </div>
        )}
      </div>

      <LegRow leg={first} first journeyDate={journey.departureDate} />
      <div className="mx-1.5 grid min-h-13 grid-cols-[0.875rem_minmax(0,1fr)] items-center gap-2 rounded-[0.625rem] bg-accent px-1.75 py-1.5">
        <ArrowRightLeft className="-ml-px size-4 text-primary" />
        <div className="min-w-0">
          <p className="font-[650] wrap-anywhere">Presedanje: {journey.transfer.name}</p>
          <p className="text-[0.9375rem]/5 text-muted-foreground tabular-nums">
            Čekanje {formatMinutes(journey.waitMinutes)}
          </p>
        </div>
      </div>
      <LegRow leg={second} first={false} journeyDate={journey.departureDate} />
    </Card>
  );
}
