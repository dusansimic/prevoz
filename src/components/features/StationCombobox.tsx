import { Check, Loader2 } from "lucide-react";
import { type RefObject, useRef, useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, useInsideDialog } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-media-query";
import type { Station } from "@/lib/types";
import { cn, foldText } from "@/lib/utils";

interface StationComboboxProps {
  id?: string;
  /** Title of the picker and name of its search. Default: the empty value text. */
  label?: string;
  stations: Station[];
  value: Station | null;
  onChange: (station: Station | null) => void;
  loading?: boolean;
  /** Id of the text that describes the trigger. */
  describedBy?: string;
  /** Layout of the trigger. */
  className?: string;
}

interface StationListProps {
  label: string;
  stations: Station[];
  value: Station | null;
  onSelect: (station: Station) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

const PLACEHOLDER = "Izaberi stanicu…";

/** The search and the list, the same in the popover and in the full screen. */
function StationList({ label, stations, value, onSelect, inputRef }: StationListProps) {
  const [search, setSearch] = useState("");

  return (
    <Command
      label={label}
      filter={(itemValue, term) => (foldText(itemValue).includes(foldText(term)) ? 1 : 0)}
    >
      <CommandInput
        ref={inputRef}
        value={search}
        onValueChange={setSearch}
        placeholder="Pretraži stanice…"
      />
      <CommandList>
        <CommandEmpty>Nema rezultata.</CommandEmpty>
        <CommandGroup>
          {stations.map((station) => (
            <CommandItem
              key={station.code}
              value={`${station.name} ${station.code}`}
              onSelect={() => onSelect(station)}
            >
              <span className="min-w-0 flex-1">{station.name}</span>
              <Check
                className={cn(
                  "size-5 shrink-0 text-primary",
                  value?.code !== station.code && "invisible",
                )}
              />
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

/**
 * Accent-insensitive station picker (cmdk). Touch devices, narrow screens and
 * dialogs get a full-screen dialog; other devices get a popover.
 */
export function StationCombobox({
  id,
  label,
  stations,
  value,
  onChange,
  loading,
  describedBy,
  className,
}: StationComboboxProps) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const isMobile = useIsMobile();
  const fullScreen = useInsideDialog() || isMobile;
  const title = label ?? PLACEHOLDER;

  const list = (
    <StationList
      label={title}
      stations={stations}
      value={value}
      inputRef={inputRef}
      onSelect={(station) => {
        // Selecting the current station again clears the field.
        onChange(station.code === value?.code ? null : station);
        setOpen(false);
      }}
    />
  );

  const trigger = (
    <button
      id={id}
      type="button"
      role="combobox"
      aria-expanded={open}
      aria-haspopup="dialog"
      aria-describedby={describedBy}
      disabled={loading}
      onClick={
        fullScreen
          ? (event) => {
              // Safari does not focus a clicked button; the dialog returns focus here.
              event.currentTarget.focus();
              setOpen(true);
            }
          : undefined
      }
      className={cn(
        "flex min-h-12 w-full min-w-0 items-center gap-2 text-left disabled:cursor-not-allowed",
        className,
      )}
    >
      <span
        className={cn(
          "min-w-0 flex-1 text-lg/6 font-[650] wrap-anywhere",
          (!value || loading) && "font-[450] text-muted-foreground",
        )}
      >
        {loading ? "Učitavam stanice…" : (value?.name ?? PLACEHOLDER)}
      </span>
      {loading && (
        <Loader2 className="size-5 shrink-0 animate-spin text-muted-foreground" />
      )}
    </button>
  );

  if (fullScreen) {
    return (
      <>
        {trigger}
        {open && (
          <Dialog
            variant="picker"
            title={title}
            onClose={() => setOpen(false)}
            initialFocusRef={inputRef}
          >
            {list}
          </Dialog>
        )}
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        className="w-(--radix-popover-trigger-width) overflow-hidden p-0"
        align="start"
      >
        {list}
      </PopoverContent>
    </Popover>
  );
}
