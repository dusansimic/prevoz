import { format, parse } from "date-fns";
import { srLatn } from "date-fns/locale/sr-Latn";

/** Date/time helpers over the SDK's ISO date (`YYYY-MM-DD`) + `HH:mm` shapes. */

const ISO_DATE_FORMAT = "yyyy-MM-dd";

/** Local `Date` → ISO `YYYY-MM-DD` (no timezone shift). */
export function toIsoDate(date: Date): string {
  return format(date, ISO_DATE_FORMAT);
}

/** Today as ISO `YYYY-MM-DD`. */
export function todayIso(): string {
  return toIsoDate(new Date());
}

/** ISO `YYYY-MM-DD` → local `Date` (midnight, no timezone off-by-one). */
export function fromIsoDate(iso: string): Date {
  return parse(iso, ISO_DATE_FORMAT, new Date());
}

/** Epoch milliseconds for an ISO date + `HH:mm` pair. */
export function toEpoch(dateIso: string, hhmm: string): number {
  const time = /^\d{1,2}:\d{2}$/.test(hhmm) ? hhmm : "00:00";
  return parse(`${dateIso} ${time}`, `${ISO_DATE_FORMAT} H:mm`, new Date()).getTime();
}

/** Whole minutes between two ISO-date + `HH:mm` moments (b − a). */
export function diffMinutes(
  aDate: string,
  aTime: string,
  bDate: string,
  bTime: string,
): number {
  return Math.round((toEpoch(bDate, bTime) - toEpoch(aDate, aTime)) / 60_000);
}

/** `95` → `"1 h 35 min"`, `40` → `"40 min"`. */
export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

/** Timetable duration `"01:05"` → `"1 h 5 min"`; other text stays as it is. */
export function formatDuration(value: string): string {
  const m = /^(\d+):([0-5]\d)$/.exec(value);
  return m ? formatMinutes(Number(m[1]) * 60 + Number(m[2])) : value;
}

/**
 * ISO `YYYY-MM-DD` → the e-karta shop API's date format: unpadded **M-D-YYYY**
 * (note the month-first order and no leading zeros, e.g. `"7-5-2026"`).
 */
export function toEkartaDate(dateIso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!m) return dateIso;
  return `${Number(m[2])}-${Number(m[3])}-${m[1]}`;
}

/** ISO `YYYY-MM-DD` → `dd.MM.` for compact display. */
export function formatShortDate(dateIso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!m) return dateIso;
  return `${m[3]}.${m[2]}.`;
}

/**
 * A `Date` or ISO `YYYY-MM-DD` string → Serbian date `dd. mm. yyyy.`
 * (e.g. `"11. 07. 2026."`). Timezone-safe for the string case.
 */
export function formatSerbianDate(date: Date | string): string {
  const d = typeof date === "string" ? fromIsoDate(date) : date;
  return format(d, "dd. MM. yyyy.");
}

/** Short Serbian (Latin) weekday, e.g. `"pon"`. */
export function formatWeekday(date: Date | string): string {
  const d = typeof date === "string" ? fromIsoDate(date) : date;
  return format(d, "EEE", { locale: srLatn });
}

/** Day and short month in Serbian (Latin), e.g. `"15. jun"`. */
export function formatDayMonth(date: Date | string): string {
  const d = typeof date === "string" ? fromIsoDate(date) : date;
  return format(d, "d. MMM", { locale: srLatn });
}
