import { ChevronDown, CircleAlert, Ticket } from "lucide-react";
import { useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { formatDuration } from "@/lib/datetime";
import type { DirectTrain } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EkartaPriceBadge } from "./EkartaPriceBadge";
import { JourneyTimes } from "./JourneyTimes";
import { MANDATORY_RESERVATION, TrainDetailsPanel } from "./TrainDetailsPanel";

/** One row of the direct list, expandable to its full stop list. */
export function DirectTrainCard({
  train,
  fromCode,
  toCode,
  dateIso,
  inProgress = false,
}: {
  train: DirectTrain;
  /** Origin station code (search input) — for the ticket-shop lookup. */
  fromCode: string;
  /** Destination station code (search input) — for the ticket-shop lookup. */
  toCode: string;
  /** Travel date, ISO `YYYY-MM-DD`. */
  dateIso: string;
  /** Train has departed but not yet arrived, by the timetable. */
  inProgress?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const reservation = train.offers.includes(MANDATORY_RESERVATION);
  const chevron = cn(
    "size-5 shrink-0 text-muted-foreground transition-transform duration-140 ease-out",
    open && "rotate-180",
  );

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={panelId}
        className="block w-full px-3.5 py-3 text-left transition-colors hover:bg-accent/40 focus-visible:-outline-offset-5 max-[360px]:px-3 @min-[620px]/results:grid @min-[620px]/results:grid-cols-[17.5rem_minmax(0,1fr)_1.25rem] @min-[620px]/results:items-center @min-[620px]/results:gap-x-6 @min-[620px]/results:px-4 @min-[620px]/results:py-3.5"
      >
        <span className="flex items-center gap-2">
          <JourneyTimes
            className="min-w-0 flex-1"
            departureTime={train.departureTime}
            departureDate={train.departureDate}
            arrivalTime={train.arrivalTime}
            arrivalDate={train.arrivalDate}
            duration={formatDuration(train.duration)}
          />
          <ChevronDown className={cn(chevron, "@min-[620px]/results:hidden")} />
        </span>

        <span className="mt-0.5 flex min-h-5.5 flex-wrap items-center gap-x-2 gap-y-0.5 @min-[620px]/results:mt-0">
          <span className="font-semibold whitespace-nowrap tabular-nums">
            Voz {train.trainNumber}
          </span>
          {train.soko && <Badge>Soko</Badge>}
          <EkartaPriceBadge
            className="ml-auto"
            fromCode={fromCode}
            toCode={toCode}
            dateIso={dateIso}
            trainNumber={train.trainNumber}
          />
        </span>

        <ChevronDown
          className={cn(
            chevron,
            "col-start-3 row-start-1 hidden @min-[620px]/results:block",
          )}
        />

        {(inProgress || train.delay || reservation || train.note) && (
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.9375rem]/5 font-medium @min-[620px]/results:col-span-2">
            {inProgress && <Badge variant="running">U toku</Badge>}
            {train.delay && (
              <span className="inline-flex items-center gap-1.25 font-[650] text-destructive">
                <CircleAlert className="size-4 shrink-0" />
                Kašnjenje: {train.delay}
              </span>
            )}
            {reservation && (
              <span className="inline-flex items-center gap-1.25">
                <Ticket className="size-4 shrink-0" />
                {MANDATORY_RESERVATION}
              </span>
            )}
            {train.note && <span className="min-w-0 wrap-anywhere">{train.note}</span>}
          </span>
        )}
      </button>

      <div id={panelId} hidden={!open}>
        {open && <TrainDetailsPanel train={train} />}
      </div>
    </div>
  );
}
