import { ArrowRight, Pencil } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { DirectResults } from "@/components/features/DirectResults";
import { RailScene } from "@/components/features/RailScene";
import { SearchForm } from "@/components/features/SearchForm";
import { TransferResults } from "@/components/features/TransferResults";
import { Dialog } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useIsWide } from "@/hooks/use-media-query";
import { useStations } from "@/hooks/use-stations";
import {
  type SearchInput,
  type SearchState,
  useTrainSearch,
} from "@/hooks/use-train-search";
import { formatSerbianDate, formatWeekday, todayIso } from "@/lib/datetime";
import { cn } from "@/lib/utils";

const LOADING_DIRECT = "Tražim direktne vozove…";
const PLANNING = "Tražim veze…";

type Query = NonNullable<SearchState["query"]>;

/** `"pon, 15. 06. 2026."` */
function queryDate(query: Query): string {
  return `${formatWeekday(query.dateIso)}, ${formatSerbianDate(query.dateIso)}`;
}

/** The submitted search on narrow screens: a sticky button that opens the edit sheet. */
function RouteSummary({
  query,
  mode,
  onEdit,
}: {
  query: Query;
  mode: string;
  onEdit: () => void;
}) {
  return (
    <button
      type="button"
      data-sticky-summary
      onClick={(event) => {
        // Safari does not focus a clicked button; the sheet returns focus here.
        event.currentTarget.focus();
        onEdit();
      }}
      className="sticky top-[env(safe-area-inset-top)] z-30 flex min-h-16 w-full items-center gap-3 border-b bg-sky pt-1 pr-[max(var(--gutter),env(safe-area-inset-right),calc(50%-20rem+var(--gutter)))] pb-3 pl-[max(var(--gutter),env(safe-area-inset-left),calc(50%-20rem+var(--gutter)))] text-left focus-visible:-outline-offset-5 [@media(max-height:559px)]:static"
    >
      <span className="min-w-0 flex-1">
        <span className="sr-only">Izmeni pretragu:</span>{" "}
        <span className="block text-[1.0625rem]/[1.375rem] font-bold wrap-anywhere">
          {/* A long route breaks after the arrow, not inside a name. */}
          <span className="inline-block max-w-full">
            {query.from.name}
            <ArrowRight className="ml-1.25 inline size-4 align-[-2px] text-primary" />
          </span>{" "}
          <span className="sr-only">do</span>{" "}
          <span className="inline-block max-w-full">{query.to.name}</span>
        </span>{" "}
        <span className="block text-sm/[1.1875rem] text-muted-foreground tabular-nums">
          <span className="inline-block">{queryDate(query)}</span>{" "}
          <span className="inline-block">· {mode}</span>
        </span>
      </span>
      <span
        aria-hidden="true"
        className="flex shrink-0 items-center gap-1.5 font-[650] text-primary"
      >
        <Pencil className="size-5" />
        Izmeni
      </span>
    </button>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3">
        <h2 className="text-xl/[1.625rem] font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground">{children}</p>;
}

function ErrorNote({ message }: { message: string | null }) {
  return (
    <p role="alert" className="text-destructive wrap-anywhere">
      Greška: {message}
    </p>
  );
}

function DirectSkeleton() {
  return (
    <>
      <p className="mb-3 text-muted-foreground">{LOADING_DIRECT}</p>
      <div className="divide-y rounded-2xl border bg-card">
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid gap-2 px-3.5 py-3">
            <Skeleton className="h-8 w-3/5" />
            <Skeleton className="h-5 w-4/5" />
          </div>
        ))}
      </div>
    </>
  );
}

function Planning({ progress }: { progress: SearchState["progress"] }) {
  const counts = progress && progress.total > 0 ? progress : null;

  return (
    <div className="grid gap-2.5">
      <p id="planning" className="text-muted-foreground tabular-nums">
        {counts ? `Tražim veze (${counts.done}/${counts.total} stanica)` : PLANNING}
      </p>
      {/* Without a value the bar is indeterminate. */}
      <progress
        aria-labelledby="planning"
        value={counts?.done}
        max={counts?.total}
        className="mb-1 h-1.5 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary [&:indeterminate::-moz-progress-bar]:bg-muted"
      />
      {[0, 1].map((i) => (
        <div key={i} className="grid gap-3.5 rounded-2xl border bg-card p-3.5">
          <Skeleton className="h-6 w-3/5" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

function Results({
  state,
  query,
  showAll,
  onShowAllChange,
}: {
  state: SearchState;
  query: Query;
  showAll: boolean;
  onShowAllChange: (value: boolean) => void;
}) {
  const failed = state.status === "error";
  const isToday = query.dateIso === todayIso();
  // Non-null only for today; drives filtering of departed trains and the
  // in-progress marking. Computed once per render.
  const now = isToday ? Date.now() : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <Section
        title="Direktni vozovi"
        action={
          isToday && (
            <div className="flex items-center gap-2.5">
              <Label htmlFor="show-all" className="flex min-h-12 items-center">
                Prikaži sve
              </Label>
              <Switch
                id="show-all"
                checked={showAll}
                onCheckedChange={onShowAllChange}
                aria-describedby="show-all-note"
              />
              <span id="show-all-note" className="sr-only">
                Prikazuje i završena putovanja u oba odeljka.
              </span>
            </div>
          )
        }
      >
        {state.status === "searching" && !state.directLoaded ? (
          <DirectSkeleton />
        ) : failed && !state.directLoaded ? (
          <ErrorNote message={state.error} />
        ) : state.direct.length > 0 ? (
          <DirectResults
            trains={state.direct}
            fromCode={query.from.code}
            toCode={query.to.code}
            dateIso={query.dateIso}
            now={now}
            showAll={showAll}
          />
        ) : (
          <Note>Nema direktnih vozova za izabranu relaciju i datum.</Note>
        )}
      </Section>

      {state.requestedTransfers && (
        <Section title="Sa jednim presedanjem">
          {state.status === "searching" ? (
            <Planning progress={state.progress} />
          ) : failed ? (
            // A failed direct search shows its error above; planning never ran.
            state.directLoaded && <ErrorNote message={state.error} />
          ) : state.transfers.length > 0 ? (
            <TransferResults journeys={state.transfers} now={now} showAll={showAll} />
          ) : (
            <Note>Nije pronađeno putovanje sa jednim presedanjem.</Note>
          )}
        </Section>
      )}
    </div>
  );
}

export function SearchPage() {
  const { stations, loading, error } = useStations();
  const { state, search } = useTrainSearch();
  const isWide = useIsWide();
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { query } = state;

  // Crossing to the wide layout drops the edit sheet and its draft.
  if (isWide && editing) setEditing(false);

  // Only a submit makes a new query object; progress updates keep it.
  useEffect(() => {
    if (!query) return;
    document.documentElement.scrollTop = 0;
    headingRef.current?.focus({ preventScroll: true });
  }, [query]);

  const mode = state.requestedTransfers ? "i sa presedanjem" : "direktni";
  const phase =
    state.status !== "searching"
      ? ""
      : state.planningTransfers
        ? PLANNING
        : LOADING_DIRECT;

  const form = (initial?: SearchInput) => (
    <SearchForm
      initial={initial}
      stations={stations}
      stationsLoading={loading}
      stationsError={error}
      busy={state.status === "searching"}
      onSearch={(input) => {
        setEditing(false);
        setShowAll(false);
        search(input);
      }}
    />
  );
  const submitted = query && { ...query, withTransfers: state.requestedTransfers };

  return (
    <div
      className={cn(
        "flex flex-1 flex-col",
        query
          ? "lg:grid lg:grid-cols-[23.75rem_minmax(0,1fr)] lg:content-start lg:items-start lg:gap-12 lg:px-[max(1.5rem,calc(50%-33.75rem))] lg:py-8"
          : "bg-sky lg:bg-transparent",
      )}
    >
      {!submitted && (
        <div className="mx-auto flex w-full max-w-160 flex-1 flex-col lg:my-8 lg:max-w-120 lg:flex-none lg:overflow-hidden lg:rounded-2xl lg:border lg:bg-sky">
          <div className="px-gutter pt-3 lg:px-5 lg:pt-5">
            <h1 className="text-[2.125rem]/10 font-[750] tracking-[-0.01em]">
              Kuda putuješ?
            </h1>
            <p className="mt-1 text-muted-foreground">Red vožnje Srbija Voz</p>
          </div>
          <RailScene />
          <div className="relative -mt-6 rounded-t-3xl bg-card px-gutter pt-5 pb-safe lg:px-5 lg:pb-5 [@media(max-height:599px)]:mt-4 [@media(max-height:599px)]:flex-1">
            {form()}
          </div>
        </div>
      )}

      {submitted &&
        (isWide ? (
          <aside className="rounded-2xl border bg-card p-5 [@media(min-height:480px)]:sticky [@media(min-height:480px)]:top-6">
            {form(submitted)}
          </aside>
        ) : (
          <RouteSummary query={submitted} mode={mode} onEdit={() => setEditing(true)} />
        ))}

      {query && (
        <div className="mx-auto w-full max-w-160 px-gutter pb-safe lg:mx-0 lg:max-w-none lg:p-0">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className={isWide ? "text-[1.625rem]/8 font-[750] wrap-anywhere" : "sr-only"}
          >
            {query.from.name}{" "}
            <ArrowRight className="mx-1 inline size-5 align-[-2px] text-primary" />
            <span className="sr-only">do</span> {query.to.name}
          </h1>
          {isWide && (
            <p className="text-muted-foreground tabular-nums">
              {queryDate(query)} · {mode}
            </p>
          )}
          <Results
            state={state}
            query={query}
            showAll={showAll}
            onShowAllChange={setShowAll}
          />
        </div>
      )}

      {editing && submitted && (
        <Dialog variant="sheet" title="Izmeni pretragu" onClose={() => setEditing(false)}>
          {form(submitted)}
        </Dialog>
      )}

      <p role="status" className="sr-only">
        {phase}
      </p>
    </div>
  );
}
