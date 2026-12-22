import { ArrowRight } from "lucide-react";
import { formatSerbianDate, formatShortDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";

interface JourneyTimesProps {
  departureTime: string;
  /** ISO `YYYY-MM-DD`, as is `arrivalDate`. */
  departureDate: string;
  arrivalTime: string;
  arrivalDate: string;
  /** Ready to show: see `formatDuration` and `formatMinutes`. */
  duration: string;
  className?: string;
}

/**
 * The time pair with its duration at the right. It uses only spans, so it can
 * sit inside a button.
 */
export function JourneyTimes({
  departureTime,
  departureDate,
  arrivalTime,
  arrivalDate,
  duration,
  className,
}: JourneyTimesProps) {
  return (
    <span
      className={cn(
        "flex flex-wrap items-center gap-x-2 text-[1.5625rem]/8 font-bold tabular-nums max-[360px]:text-[1.375rem]/7",
        className,
      )}
    >
      <span className="whitespace-nowrap">{departureTime}</span>
      <ArrowRight className="size-5 shrink-0 text-primary" />
      <span className="sr-only">do</span>
      <span className="whitespace-nowrap">
        <span>{arrivalTime}</span>
        {arrivalDate !== departureDate && (
          <>
            {" "}
            <span aria-hidden="true" className="text-sm font-semibold">
              {formatShortDate(arrivalDate)}
            </span>
            <span className="sr-only">{formatSerbianDate(arrivalDate)}</span>
          </>
        )}
      </span>
      <span className="ml-auto min-w-18.5 text-right text-base/[1.375rem] font-semibold whitespace-nowrap">
        {duration}
      </span>
    </span>
  );
}
