import { useEkartaOffer } from "@/hooks/use-ekarta-offer";
import { cn, formatRsd } from "@/lib/utils";

/**
 * Online ticket price (from the e-karta shop) for one train on a relation+date,
 * shown as "od …". Renders nothing while the shop is checked and when the train
 * is not sold online, so cards can drop it in unconditionally.
 */
export function EkartaPriceBadge({
  fromCode,
  toCode,
  dateIso,
  trainNumber,
  className,
}: {
  fromCode: string;
  toCode: string;
  dateIso: string;
  trainNumber: string;
  className?: string;
}) {
  const offer = useEkartaOffer(fromCode, toCode, dateIso, trainNumber);

  if (offer.status !== "available" || offer.priceRsd === undefined) return null;

  return (
    <span className={cn("relative font-[650] whitespace-nowrap tabular-nums", className)}>
      <span>od {formatRsd(offer.priceRsd)}</span>{" "}
      <span className="sr-only">2. razred, 1 putnik</span>
    </span>
  );
}
