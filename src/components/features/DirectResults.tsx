import { Card } from "@/components/ui/card";
import { toEpoch } from "@/lib/datetime";
import type { DirectTrain } from "@/lib/types";
import { DirectTrainCard } from "./DirectTrainCard";

export function DirectResults({
  trains,
  fromCode,
  toCode,
  dateIso,
  now,
  showAll,
}: {
  trains: DirectTrain[];
  /** Origin station code (search input) — passed to each card's shop lookup. */
  fromCode: string;
  /** Destination station code (search input) — passed to each card. */
  toCode: string;
  /** Travel date, ISO `YYYY-MM-DD`. */
  dateIso: string;
  /** Epoch ms to compare against; non-null only when the query date is today. */
  now: number | null;
  /** When true, keep departed trains visible even for today. */
  showAll: boolean;
}) {
  const visible =
    now !== null && !showAll
      ? trains.filter((train) => toEpoch(train.arrivalDate, train.arrivalTime) > now)
      : trains;

  if (trains.length > 0 && visible.length === 0) {
    return (
      <p className="text-muted-foreground">
        Sva putovanja su završena. Uključi „Prikaži sve“.
      </p>
    );
  }

  return (
    <Card className="@container/results divide-y divide-border overflow-hidden">
      {visible.map((train) => {
        const inProgress =
          now !== null &&
          toEpoch(train.departureDate, train.departureTime) <= now &&
          now < toEpoch(train.arrivalDate, train.arrivalTime);
        return (
          <DirectTrainCard
            key={`${train.trainNumber}-${train.departureTime}`}
            train={train}
            fromCode={fromCode}
            toCode={toCode}
            dateIso={dateIso}
            inProgress={inProgress}
          />
        );
      })}
    </Card>
  );
}
