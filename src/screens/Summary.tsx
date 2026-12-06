import { ChevronDown, ChevronRight, History, MessageCircle, MessageCircleQuestion, Sparkles, UsersRound } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Chips } from "../components/Chips";
import { CoverageLine } from "../components/CoverageLine";
import { Feedback } from "../components/FeedbackSheet";
import { PrivateNotes } from "../components/PrivateNotes";
import { SectionIcon } from "../components/SectionIcon";
import { Tag } from "../components/Tag";
import { SECTION_KINDS, SECTION_LABELS } from "../content/sections";
import type { SectionKind } from "../content/sections";
import { PEOPLE, SPACE_OWNER_ID, SPACE_STARTER_ID, getPerson } from "../data/people";
import { countOf, formatDate, listOf } from "../lib/format";
import { buildGlance } from "../lib/glance";
import { peopleInSpace } from "../lib/space";
import { aboutDose, aboutStopped, buildSummary, doseText } from "../lib/summary";
import type { MedicineRow } from "../lib/summary";
import type { FamilyReportedItem } from "../lib/types";
import { useStory, useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { useTour } from "../state/useTour";
import { OwnSpace } from "./Placeholders";

// Screen 8, the core screen: one picture from every paper the viewer can
// see, with the page behind every fact one tap away. Everything shown
// comes from useView. This file only lays it out. It leads with "At a glance"
// and keeps every section folded until tapped.

/** The good or bad response on the summary is stored under this id. */
const FEEDBACK_ID = "summary";

/** Which sections are open. Kept for the session, so coming back from a paper looks the same. */
const OPEN_KEY = "shared-health-space.summary-open.v2";

/** Every section starts folded. The header says how much is inside. */
const OPEN_AT_START: Record<SectionKind, boolean> = { conditions: false, medicines: false, events: false, doctors: false };

/** The guided tour's summary step: open this section, then tap a source in it. */
const TOUR_STEP = 3;
const TOUR_SECTION: SectionKind = "medicines";

function loadOpen(): Record<SectionKind, boolean> {
  try {
    const saved: unknown = JSON.parse(window.sessionStorage.getItem(OPEN_KEY) ?? "null");
    if (typeof saved !== "object" || saved === null) return OPEN_AT_START;
    const record = saved as Record<string, unknown>;
    const open = { ...OPEN_AT_START };
    // One open at most, even if an older save had more.
    const first = SECTION_KINDS.find((kind) => record[kind] === true);
    if (first) open[first] = true;
    return open;
  } catch {
    return OPEN_AT_START;
  }
}

function saveOpen(open: Record<SectionKind, boolean>): void {
  try {
    window.sessionStorage.setItem(OPEN_KEY, JSON.stringify(open));
  } catch {
    // Storage can be switched off. The sections still open and close.
  }
}

type SectionProps = {
  kind: SectionKind;
  /** A short count beside the name, such as "5 medicines". */
  count: string;
  open: boolean;
  onToggle: () => void;
  /** True while the guided tour points at this header. */
  tourTarget?: boolean;
  children: ReactNode;
};

/** One section of the summary. The heading is a button that opens and closes it. */
function Section({ kind, count, open, onToggle, tourTarget = false, children }: SectionProps) {
  const bodyId = useId();
  const tour = useTour();
  const headerRef = useRef<HTMLButtonElement>(null);
  const opening = useRef(false);
  const reduceMotion = useReducedMotion();

  // Opening a section folds the one above it, so the page can jump away from
  // what was tapped. Once it opens, bring its header back into view.
  useEffect(() => {
    if (!open || !opening.current) return;
    opening.current = false;
    headerRef.current?.scrollIntoView?.({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
  }, [open, reduceMotion]);

  return (
    <section className="scroll-mt-3 rounded-card border border-line bg-surface">
      <h2>
        <button
          ref={headerRef}
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => {
            opening.current = !open;
            onToggle();
          }}
          {...tour.target(TOUR_STEP, tourTarget, `Open ${SECTION_LABELS[kind]}`)}
          className={`flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left -outline-offset-2 transition-colors hover:bg-surface-soft ${open ? "rounded-t-card" : "rounded-card"}`}
        >
          <SectionIcon kind={kind} />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-medium">{SECTION_LABELS[kind]}</span>
            <span className="block text-xs font-normal text-ink-muted">{count}</span>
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

function Rows({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-line">{children}</ul>;
}

/** One medicine: its name as a short label, then one row per dose the papers give, each opening its paper. */
function MedicineItem({ row, tourTarget = false }: { row: MedicineRow; tourTarget?: boolean }) {
  return (
    <li className="py-3">
      <p className="text-sm font-medium text-ink-muted">
        {row.name}
        {row.brandNames.length > 0 && <span className="font-normal"> ({row.brandNames.join(", ")})</span>}
      </p>
      <ul>
        {row.doses.map((dose, index) => (
          <li key={doseText(dose)}>
            <Chips row={doseText(dose)} cites={dose.cites} about={aboutDose(row, dose)} tourTarget={tourTarget && index === 0} />
          </li>
        ))}
        {row.stoppedOn.length > 0 && (
          <li>
            <Chips row="Marked as stopped" cites={row.stoppedOn} about={aboutStopped(row)} />
          </li>
        )}
      </ul>
      {row.familyStopped.map((item) => (
        <p key={item.id} className="mt-1 pb-1">
          <Tag kind="family" by={item.reportedBy} label={`Stopped, says ${getPerson(item.reportedBy).firstName}`} />
        </p>
      ))}
    </li>
  );
}

/** Something the family said that sits on no prescribed medicine's row. It has no chip, by design. */
function FamilyItem({ item }: { item: FamilyReportedItem }) {
  const who = getPerson(item.reportedBy).firstName;
  const name = item.ingredient.charAt(0).toUpperCase() + item.ingredient.slice(1);
  return (
    <li className="py-3.5">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span className="font-medium">{name}</span>
        {item.kind === "taken-no-paper" ? (
          <Tag kind="no-paper" by={item.reportedBy} />
        ) : (
          <Tag kind="family" by={item.reportedBy} label={`Stopped, says ${who}`} />
        )}
      </p>
      {item.kind === "taken-no-paper" && <p className="mt-1 text-sm text-ink-muted">Taken from the drugstore, says {who}</p>}
    </li>
  );
}

const ACTIONS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/home/up-to-speed", label: "Get someone up to date", icon: UsersRound },
  { to: "/home/changes", label: "What changed", icon: History },
  { to: "/chats", label: "Ask about this", icon: MessageCircle },
];

/** The small round tile at the start of an "At a glance" line. Decorative. */
function GlanceIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-soft text-ink">
      <Icon className="size-[18px]" strokeWidth={1.75} />
    </span>
  );
}

export function Summary() {
  const view = useView();
  const { state } = useStory();
  const inOwnSpace = useInOwnSpace();
  const [open, setOpen] = useState(loadOpen);

  if (inOwnSpace) return <OwnSpace title="Home" />;

  const owner = getPerson(SPACE_OWNER_ID);
  const summary = buildSummary(view);
  const glance = buildGlance(view);
  const whose = view.isOwner ? "your" : `${owner.firstName}'s`;
  // Who is really in the space. The owner's helpers are named, never counted as a badge.
  const inSpace = peopleInSpace({
    people: PEOPLE,
    ownerId: SPACE_OWNER_ID,
    starterId: SPACE_STARTER_ID,
    accepted: state.accepted,
    sharing: state.sharing,
  });
  const helpers = inSpace.filter((person) => person.id !== SPACE_OWNER_ID);

  const section = (kind: SectionKind) => ({
    kind,
    open: open[kind],
    onToggle: () => {
      // One section open at a time: opening one folds the rest, so the phone
      // shows one list, not four. Tapping the open one folds it.
      const next = { ...OPEN_AT_START, [kind]: !open[kind] };
      setOpen(next);
      saveOpen(next);
    },
  });

  const updated =
    summary.latestPaperDate === null
      ? "No records yet."
      : `Updated from ${countOf(summary.paperCount, "record", "records")}. Newest: ${formatDate(summary.latestPaperDate)}.`;

  return (
    <div className="space-y-4 px-4 pb-8 pt-5">
      <header>
        <h1 className="text-xl font-medium">{view.isOwner ? "Your summary" : `${owner.firstName}'s summary`}</h1>
        <p className="mt-1 text-sm text-ink-muted">{updated}</p>
      </header>

      <PrivateNotes notes={view.privateNotes} />

      <section aria-labelledby="glance-title" className="rounded-card border border-line bg-surface px-4 pb-4 pt-3.5 shadow-card">
        <h2 id="glance-title" className="text-sm font-medium text-ink-muted">
          At a glance
        </h2>
        <ul className="mt-3 space-y-3.5">
          {glance.changed && (
            <li className="flex items-start gap-3 tight:flex-col">
              <GlanceIcon icon={Sparkles} />
              <p className="min-w-0 flex-1 self-center">
                <span className="sr-only">What changed: </span>
                {glance.changed.text} <Chips cites={glance.changed.cites} about="what changed" showName={false} />
              </p>
            </li>
          )}
          {glance.questionCount > 0 && (
            <li className="flex items-start gap-3 tight:flex-col">
              <GlanceIcon icon={MessageCircleQuestion} />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  <span className="sr-only">What to ask: </span>
                  {countOf(glance.questionCount, "question", "questions")} for {whose} next visit
                </p>
                <p className="text-sm text-ink-muted">Two records say different things</p>
                <Link
                  to="/home/disagree"
                  className="mt-2.5 inline-flex min-h-9 items-center justify-center rounded-full bg-ink px-4 text-sm font-medium text-white transition-[background-color,transform] duration-150 hover:bg-ink/85 active:scale-[0.98]"
                >
                  See the questions
                </Link>
              </div>
            </li>
          )}
          {helpers.length > 0 && (
            <li className="flex items-center gap-1">
              {/* As wide as an icon tile and its gap, so the three lines share one left edge. */}
              <span aria-hidden="true" className="flex min-w-11 shrink-0 justify-center -space-x-1">
                {helpers.map((person) => (
                  <Avatar key={person.id} person={person} />
                ))}
              </span>
              <p className="min-w-0 flex-1">
                <span className="sr-only">Who is helping: </span>
                {listOf(helpers.map((person) => person.firstName))} {helpers.length === 1 ? "is" : "are"} helping
              </p>
            </li>
          )}
        </ul>
      </section>

      <Section {...section("conditions")} count={countOf(summary.conditions.length, "condition", "conditions")}>
        <Rows>
          {summary.conditions.map((row) => (
            <li key={row.name} className="py-1">
              <Chips row={row.name} cites={row.cites} about={row.name} />
            </li>
          ))}
        </Rows>
      </Section>

      <Section
        {...section("medicines")}
        count={countOf(summary.medicines.length, "medicine", "medicines")}
        tourTarget={!open[TOUR_SECTION]}
      >
        <Rows>
          {summary.medicines.map((row, index) => (
            <MedicineItem key={row.key} row={row} tourTarget={index === 0 && open[TOUR_SECTION]} />
          ))}
        </Rows>
        {summary.familyOnly.length > 0 && (
          <div className="-mx-4 border-t border-line bg-canvas px-4 pb-1 pt-3 last:rounded-b-card">
            <h3 className="text-sm font-medium text-ink-muted">Said by family. Not in a record.</h3>
            <Rows>
              {summary.familyOnly.map((item) => (
                <FamilyItem key={item.id} item={item} />
              ))}
            </Rows>
          </div>
        )}
      </Section>

      <Section {...section("events")} count={countOf(summary.events.length, "entry", "entries")}>
        <Rows>
          {summary.events.map((row) => (
            <li key={row.key} className="py-1">
              <Chips row={row.text} cites={row.cites} about={row.text} />
            </li>
          ))}
        </Rows>
      </Section>

      <Section {...section("doctors")} count={countOf(summary.doctors.length, "place", "places")}>
        <Rows>
          {summary.doctors.map((row) => (
            <li key={row.name} className="py-1">
              <Chips row={row.name} cites={row.cites} about={row.name} />
            </li>
          ))}
        </Rows>
      </Section>

      <CoverageLine coverage={view.coverage} />

      <nav aria-label="More from this summary">
        <ul className="divide-y divide-line rounded-card border border-line bg-surface">
          {ACTIONS.map((action) => (
            <li key={action.to}>
              <Link
                to={action.to}
                className="flex min-h-12 items-center gap-3 px-4 py-2.5 -outline-offset-2 first:rounded-t-card last:rounded-b-card hover:bg-surface-soft"
              >
                <action.icon aria-hidden="true" className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
                <span className="min-w-0 flex-1 font-medium">{action.label}</span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Feedback id={FEEDBACK_ID} prompt="How was this summary?" />
    </div>
  );
}
