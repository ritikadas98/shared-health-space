import { ChevronRight, FileText, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { PAPER_SHORT_NAMES } from "../content/words";
import { countOf, formatDate } from "../lib/format";
import type { SourceRef } from "../lib/types";

/** One paper behind a fact: where to open it, and how to name it. */
export type ChipSource = { source: SourceRef; paperTitle: string; paperDate: string };

type SourceChipProps = {
  /** Every paper behind this line. With none, nothing is drawn. */
  cites: ChipSource[];
  /** What the line is about, for the spoken label: "apixaban 5 mg twice daily". */
  about: string;
  onOpen: (source: SourceRef) => void;
  /** Words to show in place of the count, such as "See the whole paper". */
  label?: string;
  /** With one paper, also show its short name. On by default. */
  showName?: boolean;
  /** Set by the guided tour on the one chip to tap. */
  tourTarget?: number;
  /**
   * Draw the source as a whole row, not a chip after a line: this value
   * in bold, the papers muted under it, a teal paper mark, a chevron. With no
   * paper to open, the value is still shown, as plain words.
   */
  row?: ReactNode;
  /** Larger type for a row, on cards made to be shown across a table. */
  large?: boolean;
};

const FOCUSABLE = "button:not([disabled])";

/** The phone frame's own layer for sheets. Outside the app shell there is none, so the page is used. */
const SHEET_ROOT_ID = "sheet-root";

function shortName(cite: ChipSource): string {
  return PAPER_SHORT_NAMES[cite.source.paperId] ?? cite.paperTitle;
}

type PickerProps = {
  cites: ChipSource[];
  about: string;
  onPick: (source: SourceRef) => void;
  onClose: () => void;
  /** On the guided tour, the first paper takes over the mark from the chip. */
  tourTarget?: number;
};

/** A small sheet listing the papers behind one line. A modal dialog: focus stays in, Escape closes. */
function PaperPicker({ cites, about, onPick, onClose, tourTarget }: PickerProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const root = document.getElementById(SHEET_ROOT_ID);

  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>("li button")?.focus();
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
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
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
        onKeyDown={onKeyDown}
        className="relative mx-auto w-full max-w-md animate-sheet-rise rounded-t-[20px] bg-surface px-4 pb-5 pt-3 shadow-pop"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-base font-medium">
            {countOf(cites.length, "record says", "records say")} this
            <span className="sr-only">: {about}</span>
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-mr-2 inline-flex size-tap shrink-0 items-center justify-center rounded-full transition-colors hover:bg-surface-soft"
          >
            <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </button>
        </div>
        <ul className="mt-1 divide-y divide-line rounded-card border border-line">
          {cites.map((cite, index) => (
            <li key={`${cite.source.paperId}/${cite.source.passageId}`}>
              <button
                type="button"
                data-paper={cite.source.paperId}
                data-tour-target={index === 0 ? tourTarget : undefined}
                data-tour-hint={index === 0 && tourTarget !== undefined ? `Pick ${shortName(cite)}` : undefined}
                onClick={() => onPick(cite.source)}
                className="flex min-h-tap w-full flex-wrap items-center justify-between gap-x-3 px-3.5 py-2.5 text-left -outline-offset-2 hover:bg-surface-soft"
              >
                <span className="min-w-0 font-medium">{shortName(cite)}</span>
                <span className="shrink-0 text-sm text-ink-muted">{formatDate(cite.paperDate)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    root ?? document.body,
  );
}

/**
 * The one small marker after a line, saying how many papers back it. With
 * one paper it opens that paper at the exact passage. With several it opens
 * a short list to pick from. A line with no source gets no chip, so nothing
 * points at a paper the viewer cannot see.
 */
export function SourceChip({ cites, about, onOpen, label, showName = true, tourTarget, row, large = false }: SourceChipProps) {
  const [picking, setPicking] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const only = cites.length === 1 ? cites[0] : undefined;
  // Type steps down one size under each heading: card title 22, item name 18,
  // value 16, papers 14. Under a named item ("large"), the value is regular
  // weight so the name above it stays the thing that leads.
  const valueClass = large ? "block text-base text-ink" : "block text-base font-medium text-ink";
  if (cites.length === 0) {
    // No paper the viewer can open: no mark, no chevron, nothing to tap.
    return row === undefined ? null : (
      <span className="flex items-center gap-3 py-1">
        <span aria-hidden="true" className="size-4 shrink-0" />
        {/* A note about the rows, not a value: muted, so the values stay the thing to read. */}
        <span className="block text-sm text-ink-muted">{row}</span>
      </span>
    );
  }

  const paperCount = new Set(cites.map((cite) => cite.source.paperId)).size;
  const close = () => {
    setPicking(false);
    buttonRef.current?.focus();
  };

  const words = (
    <>
      <span className="sr-only">
        {only ? "Source" : "Sources"} for {about}:{" "}
      </span>
      {label ?? countOf(paperCount, "record", "records")}
      {only && !label && showName && <span className="font-normal">&nbsp;· {shortName(only)}</span>}
      {only && !label && !showName && <span className="sr-only">, {shortName(only)}</span>}
    </>
  );
  const common = {
    ref: buttonRef,
    type: "button" as const,
    "aria-haspopup": only ? undefined : ("dialog" as const),
    "data-tour-target": picking ? undefined : tourTarget,
    onClick: () => (only ? onOpen(only.source) : setPicking(true)),
  };

  return (
    <>
      {row !== undefined ? (
        <button
          {...common}
          data-tour-hint={!picking && tourTarget !== undefined ? "Now tap the dose to see its record" : undefined}
          className="-mx-2 flex min-h-tap w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-surface-soft"
        >
          <FileText aria-hidden="true" className="size-4 shrink-0 text-accent" strokeWidth={1.75} />
          <span className="min-w-0 flex-1">
            {/* The spoken name already says what the line is about, so the value is for the eye. */}
            <span aria-hidden="true" className={valueClass}>
              {row}
            </span>
            <span className="block text-xs text-ink-muted">{words}</span>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
        </button>
      ) : (
        <button
          {...common}
          data-tour-hint={!picking && tourTarget !== undefined ? "Now tap the source beside the dose" : undefined}
          className="mx-0.5 inline-flex min-h-6 max-w-full items-center rounded-full border border-accent-line bg-accent-tint px-2 align-middle text-xs font-medium text-accent-strong transition-colors hover:border-accent hover:bg-accent hover:text-white"
        >
          {words}
        </button>
      )}
      {picking && (
        <PaperPicker
          cites={cites}
          about={about}
          tourTarget={tourTarget}
          onClose={close}
          onPick={(source) => {
            setPicking(false);
            onOpen(source);
          }}
        />
      )}
    </>
  );
}
