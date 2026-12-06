import { useEffect, useRef, useState } from "react";
import { Chips } from "../components/Chips";
import { CopyShareButtons } from "../components/CopyShareButtons";
import { CoverageLine } from "../components/CoverageLine";
import { Feedback } from "../components/FeedbackSheet";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { buildAsk } from "../lib/ask";
import type { AskItem } from "../lib/ask";
import { useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { OwnSpace } from "./Placeholders";

// Screen 13: ask a follow-up. Preset questions only, with no box to type in.
// Each reply is written from the view by ask.ts: what each record says, the
// record behind every line, and who can answer. It never picks a dose.

const TITLE = "Ask a follow-up";

/** One question and its reply. Focus lands here when it is asked, so it is read out. */
function Exchange({ item, isNew }: { item: AskItem; isNew: boolean }) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (isNew) ref.current?.focus();
  }, [isNew]);

  return (
    <li ref={ref} tabIndex={-1} data-ask={item.id} className="animate-unfold space-y-3 rounded-card outline-offset-4">
      <h2 className="ml-auto w-fit max-w-[85%] rounded-[20px] bg-surface-sunk px-4 py-2 text-base font-medium">{item.question}</h2>
      <div data-reply="true" className="rounded-card border border-line bg-surface p-4 shadow-card">
        <p>{item.lead}</p>
        <ul className="mt-2 space-y-2">
          {item.lines.map((line) => (
            <li key={line.text}>
              {line.text} <Chips cites={line.cites} about={line.about} showName={false} />
            </li>
          ))}
        </ul>
        <p className="mt-3">{item.close}</p>
        {item.toAsk && (
          <div className="mt-3 flex flex-wrap items-start gap-3 rounded-xl bg-surface-soft p-3">
            <p data-question="true" className="min-w-0 flex-1 basis-28 self-center font-medium">
              {item.toAsk.short}
            </p>
            <CopyShareButtons text={item.toAsk.full} what={item.toAsk.what} />
          </div>
        )}
      </div>
      <Feedback id={`ask/${item.id}`} />
    </li>
  );
}

export function Ask() {
  const view = useView();
  const [asked, setAsked] = useState<string[]>([]);
  if (useInOwnSpace()) return <OwnSpace title="Chats" />;

  const owner = getPerson(SPACE_OWNER_ID);
  const items = buildAsk(view, owner.firstName);
  const thread = asked.flatMap((id) => items.find((item) => item.id === id) ?? []);
  const left = items.filter((item) => !asked.includes(item.id));

  return (
    <div className="space-y-4 px-4 pb-8 pt-5">
      <header>
        <h1 className="text-xl font-medium">{TITLE}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {items.length > 0
            ? "Pick a question. Each answer shows its record."
            : "No questions to pick yet. They come from records that were added and could be read."}
        </p>
      </header>

      {thread.length > 0 && (
        <ol aria-label="Questions asked" className="space-y-5">
          {thread.map((item, index) => (
            <Exchange key={item.id} item={item} isNew={index === thread.length - 1} />
          ))}
        </ol>
      )}

      {left.length > 0 && (
        <ul aria-label="Questions to pick" className="flex flex-wrap gap-2">
          {left.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setAsked([...asked, item.id])}
                className="inline-flex min-h-tap items-center rounded-full border border-line-strong bg-surface px-4 text-left text-sm font-medium transition-colors hover:bg-surface-soft"
              >
                {item.question}
              </button>
            </li>
          ))}
        </ul>
      )}

      <CoverageLine coverage={view.coverage} />
    </div>
  );
}
