import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import type { ReactNode } from "react";

type FoldProps = {
  title: string;
  /** A short line under the title, such as "7 papers". */
  count?: string;
  children: ReactNode;
};

/** A folded card: the heading is a button that opens and closes it. Detail stays one tap away (D36). */
export function Fold({ title, count, children }: FoldProps) {
  const bodyId = useId();
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-card border border-line bg-surface">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen(!open)}
          className={`flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left -outline-offset-2 transition-colors hover:bg-surface-soft ${open ? "rounded-t-card" : "rounded-card"}`}
        >
          <span className="min-w-0 flex-1">
            <span className="block text-base font-medium">{title}</span>
            {count && <span className="block text-xs font-normal text-ink-muted">{count}</span>}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`size-5 shrink-0 text-ink-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            strokeWidth={1.75}
          />
        </button>
      </h2>
      <div id={bodyId} hidden={!open} className="animate-unfold border-t border-line px-4">
        {children}
      </div>
    </section>
  );
}
