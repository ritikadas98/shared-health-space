import { useEffect, useId, useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { createPortal } from "react-dom";

type SheetProps = {
  /** The question or the subject, in a few words. */
  title: string;
  /** One or two short sentences under the title. */
  body?: string;
  children: ReactNode;
  /** Closing changes nothing. The caller returns focus to what opened the sheet. */
  onClose: () => void;
};

const FOCUSABLE = "button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href]";

/** The phone frame's own layer for sheets. Outside the app shell there is none, so the page is used. */
const SHEET_ROOT_ID = "sheet-root";

function sameRadioGroup(a: Element | null, b: Element | undefined): boolean {
  return a instanceof HTMLInputElement && b instanceof HTMLInputElement && a.type === "radio" && b.type === "radio" && a.name === b.name;
}

/**
 * A sheet that rises from the bottom of the phone. A modal dialog: focus
 * stays in, Escape closes, and focus starts on the element marked
 * data-keep. Neutral on purpose: ink and grey only.
 */
export function Sheet({ title, body, children, onClose }: SheetProps) {
  const titleId = useId();
  const bodyId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const root = document.getElementById(SHEET_ROOT_ID);

  useEffect(() => {
    (panelRef.current?.querySelector<HTMLElement>("[data-keep]") ?? panelRef.current)?.focus();
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const items = [...(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    // Radios in one group share a single tab stop, so any of them can be the first stop.
    if (event.shiftKey && (active === first || active === panelRef.current || sameRadioGroup(active, first))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div className={`${root ? "absolute" : "fixed"} inset-0 z-40 flex flex-col justify-end`}>
      <div aria-hidden="true" className="absolute inset-0 animate-sheet-fade bg-ink/40" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={body ? bodyId : undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="relative mx-auto max-h-full w-full max-w-md animate-sheet-rise overflow-y-auto rounded-t-[20px] bg-surface px-5 pb-5 pt-5 shadow-pop outline-none"
      >
        <h2 id={titleId} className="text-lg font-medium">
          {title}
        </h2>
        {body && (
          <p id={bodyId} className="mt-1.5 text-base text-ink">
            {body}
          </p>
        )}
        {children}
      </div>
    </div>,
    root ?? document.body,
  );
}
