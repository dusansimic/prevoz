import { useMemo } from "react";
import { toEpoch } from "@/lib/datetime";
import { sortJourneys } from "@/lib/transfers";
import type { TransferJourney } from "@/lib/types";
import { useSettingsStore } from "@/stores/settings";
import { TransferJourneyCard } from "./TransferJourneyCard";

export function TransferResults({
  journeys,
  now,
  showAll,
}: {
  journeys: TransferJourney[];
  /** Epoch ms to compare against; non-null only when the query date is today. */
  now: number | null;
  /** When true, keep departed journeys visible even for today. */
  showAll: boolean;
}) {
  const by = useSettingsStore((s) => s.transferSortBy);
  const primary = useSettingsStore((s) => s.transferSortPrimary);
  const sorted = useMemo(
    () => sortJourneys(journeys, { by, primary }),
    [journeys, by, primary],
  );
  const visible =
    now !== null && !showAll
      ? sorted.filter(
          (journey) => toEpoch(journey.arrivalDate, journey.arrivalTime) > now,
        )
      : sorted;

  if (journeys.length > 0 && visible.length === 0) {
    return (
      <p className="text-muted-foreground">
        Sva putovanja su završena. Uključi „Prikaži sve“.
      </p>
    );
  }

  return (
    <div className="@container/results space-y-2.5">
      {visible.map((journey) => {
        const inProgress =
          now !== null &&
          toEpoch(journey.departureDate, journey.departureTime) <= now &&
          now < toEpoch(journey.arrivalDate, journey.arrivalTime);
        return (
          <TransferJourneyCard
            key={journey.id}
            journey={journey}
            inProgress={inProgress}
          />
        );
      })}
    </div>
  );
}
