import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { explainFor } from "../content/explain";
import { ExplainCard } from "./ExplainPanel";
import type { KeyboardEvent } from "react";
import { ConceptLabel } from "./ConceptLabel";
import { StoryControls } from "./StoryControls";

type MenuSheetProps = { open: boolean; onClose: () => void };

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The slide-out menu. A modal dialog inside the app: focus moves in, stays
 * in, and Escape closes it. The caller returns focus to the menu button.
 */
export function MenuSheet({ open, onClose }: MenuSheetProps) {
  const reduceMotion = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const entry = explainFor(useLocation().pathname);

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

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

  const duration = reduceMotion ? 0 : 0.2;

  return (
    <AnimatePresence>
      {open && (
        <div className="absolute inset-0 z-30">
          <m.div
            aria-hidden="true"
            className="absolute inset-0 bg-ink/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration }}
            onClick={onClose}
          />
          <m.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            onKeyDown={onKeyDown}
            className="absolute inset-y-0 right-0 flex w-5/6 max-w-80 flex-col bg-surface shadow-pop tight:w-full tight:max-w-none"
            initial={reduceMotion ? false : { x: "100%" }}
            animate={{ x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { x: "100%" }}
            transition={{ duration, ease: "easeOut" }}
          >
            <div className="flex items-center justify-between border-b border-line py-1.5 pl-4 pr-2">
              <h2 className="text-lg font-medium">Menu</h2>
              <button
                ref={closeRef}
                type="button"
                aria-label="Close menu"
                onClick={onClose}
                className="inline-flex size-tap items-center justify-center rounded-full transition-colors hover:bg-surface-soft"
              >
                <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-4">
              {/* On a phone there is no side panel, so the reason behind the screen lives here. */}
              {entry && (
                <div className="lap:hidden">
                  <p className="mb-2 text-sm font-medium text-ink-muted">Why this screen</p>
                  <ExplainCard entry={entry} />
                </div>
              )}
              <StoryControls onDone={onClose} />
            </div>
            <ConceptLabel className="border-t border-line px-4 py-2" />
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}
