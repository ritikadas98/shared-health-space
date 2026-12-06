import { m, useReducedMotion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, HandHeart, Smartphone, Stethoscope, UsersRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "../components/Button";
import { Chips } from "../components/Chips";
import { CoverageLine } from "../components/CoverageLine";
import { Tag } from "../components/Tag";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { READERS, buildUpToSpeed } from "../lib/upToSpeed";
import type { Reader, SpeedCard, SpeedItem } from "../lib/upToSpeed";
import { useStory, useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { useTour } from "../state/useTour";
import { OwnSpace } from "./Placeholders";

// Screen 11: get someone up to speed. Pick who is reading, then one topic per
// card in large type, to show on the phone. The cards come from
// buildUpToSpeed, which gives every reader the same facts. Nothing is sent.

const NOTHING_SENT = "Shown on your phone. Nothing is sent.";

/** The guided tour's last step: pick the caregiver, see the first card, finish on the recap. */
const TOUR_STEP = 6;
const TOUR_READER: Reader = "caregiver";

const READER_WORDS: Record<Reader, { label: string; hint: string; reading: string; icon: LucideIcon }> = {
  doctor: {
    label: "A new doctor",
    hint: "Medicines and doses first",
    reading: "For a new doctor",
    icon: Stethoscope,
  },
  caregiver: {
    label: "A new caregiver (Sam, visiting)",
    hint: "Each day, in plain words",
    reading: "For a new caregiver",
    icon: HandHeart,
  },
  family: {
    label: "Family catching up",
    hint: "The short version",
    reading: "For family catching up",
    icon: UsersRound,
  },
};

/** What the tour showed, one line each, and the screen that shows it. */
const RECAP: { line: string; to: string }[] = [
  { line: "The patient owns the space.", to: "/people" },
  { line: "Each fact opens the record behind it.", to: "/home" },
  { line: "Two records that differ give one question for the doctor.", to: "/home/disagree" },
  { line: "A new reader catches up from a few cards.", to: "/home/up-to-speed" },
  { line: "The patient chooses who sees what.", to: "/people/sharing" },
];

/** In the address, the recap can be named, so the tour can end on it for any reader. */
const RECAP_CARD = "recap";

function isReader(value: string | null): value is Reader {
  return READERS.some((reader) => reader === value);
}

function NothingSent() {
  return (
    <p className="flex items-center gap-1.5 px-1 text-xs text-ink-muted">
      <Smartphone aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={2} />
      {NOTHING_SENT}
    </p>
  );
}

function Chooser() {
  const tour = useTour();
  return (
    <div className="space-y-4 px-4 pb-8 pt-3">
      <Link
        to="/home"
        className="-ml-2 inline-flex min-h-tap items-center gap-1 rounded-full px-2 text-sm font-medium hover:bg-surface-sunk"
      >
        <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={1.75} />
        Back to the summary
      </Link>
      <header>
        <h1 className="text-2xl font-medium">Who are you bringing up to date?</h1>
        <p className="mt-2 text-sm text-ink-muted">Every reader gets the same facts.</p>
      </header>
      <ul className="space-y-3">
        {READERS.map((reader) => {
          const words = READER_WORDS[reader];
          return (
            <li key={reader}>
              <Link
                to={`/home/up-to-speed?reader=${reader}`}
                {...tour.target(TOUR_STEP, reader === TOUR_READER)}
                className="flex min-h-20 items-center gap-3 rounded-card border border-line bg-surface px-4 py-3 hover:bg-surface-soft"
              >
                <span aria-hidden="true" className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-sunk text-ink">
                  <words.icon className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-medium">{words.label}</span>
                  <span className="block text-sm text-ink-muted">{words.hint}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
              </Link>
            </li>
          );
        })}
      </ul>
      <NothingSent />
    </div>
  );
}

function Item({ item }: { item: SpeedItem }) {
  return (
    <li className="py-3 first:pt-1 last:pb-1">
      {(item.heading || item.tags.length > 0) && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          {item.heading && <span className="text-lg font-medium">{item.heading}</span>}
          {item.tags.map((tag) => (
            <Tag key={`${tag.kind}/${tag.label ?? ""}`} kind={tag.kind} by={tag.by} label={tag.label} />
          ))}
        </p>
      )}
      {item.lines.map((line) => (
        <Chips
          key={line.text}
          row={line.text}
          large
          cites={line.cites}
          about={item.heading ? `${item.heading.toLowerCase()}, ${line.text}` : line.text}
          showName={false}
        />
      ))}
    </li>
  );
}

function Topic({ card }: { card: SpeedCard }) {
  return (
    <section aria-labelledby="speed-title" className="rounded-card border border-line bg-surface px-5 py-5 shadow-card">
      <h1 id="speed-title" className="text-2xl font-medium">
        {card.title}
      </h1>
      {card.note && <p className="mt-2 text-sm text-ink-muted">{card.note}</p>}
      <ul className="mt-3 divide-y divide-line">
        {card.items.map((item) => (
          <Item key={item.key} item={item} />
        ))}
      </ul>
    </section>
  );
}

function Recap() {
  const { actions } = useStory();
  const tour = useTour();
  const navigate = useNavigate();
  return (
    <section
      aria-labelledby="speed-title"
      data-tour-recap="true"
      className="rounded-card border border-line bg-surface px-5 py-5 shadow-card"
    >
      <h1 id="speed-title" className="text-2xl font-medium">
        Tour recap
      </h1>
      <ul className="mt-3 divide-y divide-line">
        {RECAP.map(({ line, to }) => (
          <li key={line}>
            {/* Each line opens the screen it is about. Leaving this way ends the tour too. */}
            <Link
              to={to}
              onClick={tour.end}
              className="-mx-2 flex min-h-tap items-center gap-3 rounded-xl px-2 py-2.5 text-base font-medium transition-colors hover:bg-surface-soft"
            >
              <span aria-hidden="true" className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-sunk text-ink">
                <Check className="size-3.5" strokeWidth={2.25} />
              </span>
              <span className="min-w-0 flex-1">{line}</span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          {...tour.target(TOUR_STEP, true, "The tour ends here. Explore the rest")}
          onClick={() => {
            tour.end();
            navigate("/home");
          }}
        >
          Explore the rest
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            actions.restart();
            navigate("/intro");
          }}
        >
          Restart story
        </Button>
      </div>
    </section>
  );
}

function Cards({ reader, shown }: { reader: Reader; shown: number | typeof RECAP_CARD }) {
  const view = useView();
  const tour = useTour();
  const reduceMotion = useReducedMotion();
  const [, setParams] = useSearchParams();
  const owner = getPerson(SPACE_OWNER_ID);
  const cards = buildUpToSpeed(view, reader, { patientName: owner.firstName, nameOf: (id) => getPerson(id).firstName });
  // The recap is one more card after the last topic.
  const total = cards.length + 1;
  const index = shown === RECAP_CARD ? total : Math.min(Math.max(shown, 1), total);
  const onTour = tour.step === TOUR_STEP;
  const card = cards[index - 1];
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [direction, setDirection] = useState(1);

  const go = useCallback(
    (next: number) => {
      if (next < 1 || next > total || next === index) return;
      setDirection(next > index ? 1 : -1);
      setParams({ reader, card: String(next) }, { replace: true });
    },
    [index, reader, setParams, total],
  );

  useEffect(() => {
    // A new card starts at the top.
    document.getElementById("main")?.scrollTo?.(0, 0);
  }, [index]);

  useEffect(() => {
    // Left and right arrows move between cards, unless a control that uses them has focus.
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest('input, textarea, select, [role="radio"], [role="switch"], [role="tab"], [contenteditable="true"]')) return;
      if (event.key === "ArrowRight") go(index + 1);
      else if (event.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  const title = card ? card.title : "Tour recap";

  return (
    <div
      className="flex flex-1 flex-col px-4 pt-3"
      onTouchStart={(event) => {
        const point = event.touches[0];
        touch.current = point ? { x: point.clientX, y: point.clientY } : null;
      }}
      onTouchEnd={(event) => {
        const start = touch.current;
        const point = event.changedTouches[0];
        touch.current = null;
        if (!start || !point) return;
        const dx = point.clientX - start.x;
        const dy = point.clientY - start.y;
        // A clear sideways swipe only, so scrolling a long card does not turn it.
        if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        go(dx < 0 ? index + 1 : index - 1);
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/home/up-to-speed"
          className="-ml-2 inline-flex min-h-tap items-center gap-1 rounded-full px-2 text-sm font-medium hover:bg-surface-sunk"
        >
          <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={1.75} />
          Change reader
        </Link>
        <p className="text-sm text-ink-muted">{READER_WORDS[reader].reading}</p>
      </div>

      <p role="status" className="sr-only">
        Card {index} of {total}: {title}
      </p>

        <m.div
          key={`${reader}/${index}`}
          className="mt-2 space-y-3"
          initial={reduceMotion ? false : { opacity: 0, x: 16 * direction }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
        >
          {card ? <Topic card={card} /> : <Recap />}
          {card && <CoverageLine coverage={view.coverage} />}
          <NothingSent />
        </m.div>

      <nav
        aria-label="Cards"
        className="sticky bottom-0 -mx-4 mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line bg-canvas px-4 py-2.5 tight:static"
      >
        <Button variant="secondary" size="sm" className="min-h-tap" disabled={index <= 1} onClick={() => go(index - 1)}>
          <ChevronLeft aria-hidden="true" className="-ml-1 size-4" strokeWidth={2} />
          Previous card
        </Button>
        <p
          className="flex-1 whitespace-nowrap text-center text-sm tabular-nums text-ink-muted max-[359px]:order-first max-[359px]:basis-full tight:order-first tight:basis-full"
          aria-hidden="true"
        >
          {index} of {total}
        </p>
        {/* On the tour, the bar's "Finish tour" is the next move, so this one stays quiet. */}
        <Button variant={onTour ? "secondary" : "primary"} size="sm" className="min-h-tap" disabled={index >= total} onClick={() => go(index + 1)}>
          Next card
          <ChevronRight aria-hidden="true" className="-mr-1 size-4" strokeWidth={2} />
        </Button>
      </nav>
    </div>
  );
}

export function UpToSpeed() {
  const [params] = useSearchParams();
  const inOwnSpace = useInOwnSpace();
  if (inOwnSpace) return <OwnSpace title="Get someone up to date" />;

  const reader = params.get("reader");
  if (!isReader(reader)) return <Chooser />;
  const card = params.get("card");
  if (card === RECAP_CARD) return <Cards reader={reader} shown={RECAP_CARD} />;
  const shown = Number.parseInt(card ?? "1", 10);
  return <Cards reader={reader} shown={Number.isNaN(shown) ? 1 : shown} />;
}
