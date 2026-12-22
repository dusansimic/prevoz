import type { DirectTrain, Station, TrainDetails, TrainDetailsRef } from "@/lib/types";

/**
 * Where the timetable comes from. The app knows only this interface, so a new
 * upstream API needs one new implementation and a change in ./index.ts.
 * Every method rejects with `TimetableUnavailableError` when it has no answer.
 */
export interface TimetableSource {
  /** Full station directory. */
  listStations(): Promise<Station[]>;
  /** Direct trains on an ISO date. Empty array = no direct trains. */
  searchDirect(from: Station, to: Station, dateIso: string): Promise<DirectTrain[]>;
  /** Stops, delay and prices for a train from search results. */
  getTrainDetails(ref: TrainDetailsRef): Promise<TrainDetails>;
}

/** The source gave no usable answer. The message is shown to the user. */
export class TimetableUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("Red vožnje trenutno nije dostupan. Pokušaj ponovo kasnije.", { cause });
    this.name = "TimetableUnavailableError";
  }
}
