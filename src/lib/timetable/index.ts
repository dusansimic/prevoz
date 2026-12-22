import type { TimetableSource } from "./source";
import { createSrbijavozSource } from "./srbijavoz-source";

export { type TimetableSource, TimetableUnavailableError } from "./source";

/** The source the app uses. Replace it here to change the upstream. */
export const timetable: TimetableSource = createSrbijavozSource();
