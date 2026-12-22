import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { DirectTrain, TrainDetails, TrainStop } from "@/lib/types";
import { cn, formatRsd } from "@/lib/utils";
import { getTrainDetails } from "@/services/train-service";

/** Upstream offer label. A direct row shows it, so its panel does not. */
export const MANDATORY_RESERVATION = "Obavezna rezervacija";

interface DetailsState {
  loading: boolean;
  error: string | null;
  data: TrainDetails | null;
}

/** 14px rail, name, two time columns. Narrow enlarged text stacks the times. */
const STOP_GRID =
  "grid grid-cols-[0.875rem_minmax(0,1fr)_3.75rem_3.75rem] items-center gap-x-1.5 max-[360px]:grid-cols-[0.875rem_minmax(0,1fr)_3.5rem_3.5rem] @min-[620px]/results:grid-cols-[0.875rem_minmax(0,1fr)_5rem_5rem] @max-[15rem]/stops:grid-cols-[0.875rem_minmax(0,1fr)]";

function StopTime({ label, value }: { label: string; value: string }) {
  return (
    <span className="text-right tabular-nums @max-[15rem]/stops:col-start-2 @max-[15rem]/stops:pl-1 @max-[15rem]/stops:text-left">
      <span className="sr-only @max-[15rem]/stops:not-sr-only">{label} </span>
      {value || "—"}
    </span>
  );
}

/** Rail between two stops: thick inside the queried segment, thin outside it. */
function Rail({ inSegment, half }: { inSegment: boolean; half: "top" | "bottom" }) {
  return (
    <span
      className={cn(
        "absolute h-1/2",
        half === "top" ? "top-0" : "bottom-0",
        inSegment ? "left-[5.5px] w-[3px] bg-primary" : "left-[6.5px] w-px bg-input",
      )}
    />
  );
}

function StopList({ stops }: { stops: TrainStop[] }) {
  const boarding = stops.findIndex((stop) => stop.inQueriedSegment);
  const alighting = stops.findLastIndex((stop) => stop.inQueriedSegment);

  return (
    <div className="@container/stops tabular-nums">
      <div
        aria-hidden="true"
        className={cn(
          STOP_GRID,
          "border-b border-border pb-1 text-sm/[1.1875rem] font-medium text-muted-foreground @max-[15rem]/stops:hidden",
        )}
      >
        <span className="col-span-2">Stanica</span>
        <span className="text-right">Dolazak</span>
        <span className="text-right">Polazak</span>
      </div>
      <ol className="mt-0.5">
        {stops.map((stop, i) => {
          const end = i === boarding || i === alighting;
          return (
            <li
              key={`${stop.sequence}-${stop.code}`}
              className={cn(
                STOP_GRID,
                "min-h-8.5 text-[0.9375rem]/5 font-medium",
                !stop.inQueriedSegment && "font-[450] text-muted-foreground",
                end && "font-bold",
              )}
            >
              <span
                aria-hidden="true"
                className="relative self-stretch @max-[15rem]/stops:row-span-3"
              >
                {i > 0 && <Rail half="top" inSegment={i > boarding && i <= alighting} />}
                {i < stops.length - 1 && (
                  <Rail half="bottom" inSegment={i >= boarding && i < alighting} />
                )}
                <span
                  className={cn(
                    "absolute top-1/2 -translate-y-1/2 rounded-full",
                    end
                      ? "left-px size-3 bg-primary"
                      : "left-0.5 size-2.5 border-[2.5px] border-primary bg-card",
                    !stop.inQueriedSegment && "border-2 border-input",
                  )}
                />
              </span>
              <span className="min-w-0 pl-1 wrap-anywhere">
                {stop.name}
                {end && (
                  <span className="sr-only">
                    {i === boarding ? " (ulazak)" : " (izlazak)"}
                  </span>
                )}
              </span>
              <StopTime label="Dolazak" value={stop.arrival} />
              <StopTime label="Polazak" value={stop.departure} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Facts from the details that the search results do not already show. */
function Extras({ train, details }: { train: DirectTrain; details: TrainDetails }) {
  const flags = [
    details.bicycle && !train.offers.some((o) => o.startsWith("Bicikl")) && "Bicikl",
    details.reservation && !train.offers.includes(MANDATORY_RESERVATION) && "Rezervacija",
  ].filter(Boolean);
  const delay = details.delay !== train.delay ? details.delay : "";
  const { secondClassPrice, firstClassPrice } = details;

  return (
    <>
      {flags.length > 0 && <p>{flags.join(" · ")}</p>}
      {delay && <p className="font-[650] text-destructive">Kašnjenje: {delay}</p>}
      {(secondClassPrice != null || firstClassPrice != null) && (
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-0.5 text-base/[1.375rem] tabular-nums">
          {secondClassPrice != null && (
            <span>
              2. razred:{" "}
              <span className="font-[650] text-foreground">
                {formatRsd(secondClassPrice)}
              </span>
            </span>
          )}
          {firstClassPrice != null && (
            <span>
              1. razred:{" "}
              <span className="font-[650] text-foreground">
                {formatRsd(firstClassPrice)}
              </span>
            </span>
          )}
        </div>
      )}
    </>
  );
}

/**
 * Data the results already hold, then the lazily loaded prices and stop list.
 * A transfer leg passes `endpoints`; its button shows fewer facts than a direct
 * row does, so the panel shows the rest.
 */
export function TrainDetailsPanel({
  train,
  endpoints,
}: {
  train: DirectTrain;
  endpoints?: string;
}) {
  const { detailsRef } = train;
  const [state, setState] = useState<DetailsState>({
    loading: true,
    error: null,
    data: null,
  });

  useEffect(() => {
    let active = true;
    setState({ loading: true, error: null, data: null });
    getTrainDetails(detailsRef)
      .then((data) => {
        if (active) setState({ loading: false, error: null, data });
      })
      .catch((err: unknown) => {
        if (active) {
          setState({
            loading: false,
            error: err instanceof Error ? err.message : "Greška pri učitavanju",
            data: null,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [detailsRef]);

  const isLeg = endpoints !== undefined;
  const offers = isLeg
    ? train.offers
    : train.offers.filter((offer) => offer !== MANDATORY_RESERVATION);
  const local = [train.rank, ...offers].filter(Boolean).join(" · ");

  return (
    <div className="px-3.5 pb-2.5 max-[360px]:px-3">
      <div className="border-t border-border pt-3.5 text-[0.9375rem]/5 text-muted-foreground">
        {endpoints && (
          <p className="mb-2 font-[650] text-foreground wrap-anywhere">{endpoints}</p>
        )}
        {local && <p className="wrap-anywhere">{local}</p>}
        {isLeg && train.note && <p className="wrap-anywhere">{train.note}</p>}

        {state.loading ? (
          <div className="space-y-2 py-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ) : state.data ? (
          <>
            <Extras train={train} details={state.data} />
            <div className="mt-1.5 text-foreground">
              <StopList stops={state.data.stops} />
            </div>
          </>
        ) : (
          <p role="alert" className="py-2 text-destructive wrap-anywhere">
            {state.error ?? "Nema detalja."}
          </p>
        )}
      </div>
    </div>
  );
}
