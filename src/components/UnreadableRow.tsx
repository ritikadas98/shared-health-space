import type { ReactNode } from "react";
import { unreadableLine } from "../content/words";
import { Scrawl } from "./RecordImage";

/**
 * A line nobody could read, shown where the line is: the same scrawl as on
 * the record, then which line it is. It appears only on a record that has one.
 */
export function UnreadableRow({ lineNumber, children }: { lineNumber: number; children?: ReactNode }) {
  return (
    <li data-unreadable="true" className="space-y-1 px-4 py-3">
      <Scrawl className="h-5 w-32 text-ink-muted" />
      <p className="text-sm text-ink-muted">{unreadableLine(lineNumber)}</p>
      {children}
    </li>
  );
}
