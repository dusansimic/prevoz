import { X } from "lucide-react";
import {
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { Button } from "@/components/ui/button";
import { useVisualViewport } from "@/hooks/use-visual-viewport";
import { cn } from "@/lib/utils";

const InsideDialogContext = createContext(false);

/**
 * True under a modal dialog. A popover portalled to `body` is inert there, so
 * fields must not use one.
 */
export function useInsideDialog(): boolean {
  return useContext(InsideDialogContext);
}

interface DialogProps {
  /** `sheet`: bottom sheet. `picker`: full screen above the keyboard. */
  variant: "sheet" | "picker";
  title: string;
  /** Close button, backdrop or Escape. The parent must then unmount the dialog. */
  onClose: () => void;
  /** Element to focus on open. Default: the title. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/** Modal on the native `<dialog>`. Render it only while it is open. */
export function Dialog({
  variant,
  title,
  onClose,
  initialFocusRef,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const picker = variant === "picker";
  useVisualViewport(`[data-viewport="${id}"]`, picker);

  // A layout effect: iOS opens the keyboard only for focus in the task of the tap.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    (initialFocusRef ?? titleRef).current?.focus();
    // close() returns focus to the opener.
    return () => dialog.close();
  }, [initialFocusRef]);

  // The target checks matter: React bubbles the events of a nested dialog.
  return (
    <InsideDialogContext value={true}>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape sends `cancel`. */}
      <dialog
        ref={ref}
        data-dialog={variant}
        data-viewport={id}
        aria-labelledby={`${id}-title`}
        className={cn(
          "fixed inset-x-0 w-full bg-card text-foreground open:flex open:flex-col backdrop:bg-scrim",
          picker
            ? "top-(--vvo,0px) bottom-auto h-(--vvh,100dvh) max-h-none max-w-none"
            : "top-auto bottom-0 mx-auto max-h-[92dvh] max-w-160 rounded-t-3xl open:animate-sheet-in",
        )}
        onCancel={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          onClose();
        }}
        onClose={(event) => {
          // StrictMode reopens the dialog before the first close event arrives.
          const dialog = event.currentTarget;
          if (event.target === dialog && !dialog.open && dialog.isConnected) onClose();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <div
          className={cn(
            "min-h-0 overflow-y-auto overscroll-contain",
            picker
              ? "flex flex-1 flex-col pt-[env(safe-area-inset-top)] pr-[max(env(safe-area-inset-right),(100%-40rem)/2)] pb-[env(safe-area-inset-bottom)] pl-[max(env(safe-area-inset-left),(100%-40rem)/2)]"
              : "px-gutter pt-2 pb-safe",
          )}
        >
          <div
            className={cn(
              "flex min-h-14 shrink-0 items-center gap-2",
              picker ? "pr-1 pl-(--gutter)" : "-mr-3",
            )}
          >
            <h2
              ref={titleRef}
              id={`${id}-title`}
              tabIndex={-1}
              className="mr-auto min-w-0 text-[1.375rem]/7 font-[750] wrap-anywhere"
            >
              {title}
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Zatvori"
              onClick={onClose}
            >
              <X />
            </Button>
          </div>
          {children}
        </div>
      </dialog>
    </InsideDialogContext>
  );
}
