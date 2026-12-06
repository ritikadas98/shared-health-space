import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Avatar, AvatarStack } from "../components/Avatar";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ConceptLabel } from "../components/ConceptLabel";
import { CoverageLine } from "../components/CoverageLine";
import { FeedbackButtons } from "../components/FeedbackButtons";
import { PaperView } from "../components/PaperView";
import { SectionIcon } from "../components/SectionIcon";
import { SourceChip } from "../components/SourceChip";
import { Switch } from "../components/Switch";
import { Tag } from "../components/Tag";
import { ViewerSwitch } from "../components/ViewerSwitch";
import { SECTION_KINDS, SECTION_LABELS } from "../content/sections";
import { PAPER_IDS } from "../data/papers";
import { PEOPLE } from "../data/people";
import { personColor } from "../lib/personColor";
import { buildSummary, chipLines } from "../lib/summary";
import type { Paper, SourceRef } from "../lib/types";
import { useView } from "../state/story";

// A review page showing every shared part. Not part of the story.

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-6">
      <h2 className="text-lg font-medium">{title}</h2>
      {note && <p className="mt-0.5 text-sm text-ink-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function titleOf(papers: Paper[], source: SourceRef): string {
  return papers.find((paper) => paper.id === source.paperId)?.title ?? "A paper";
}

export function Preview() {
  const view = useView();
  const [opened, setOpened] = useState<SourceRef | null>(null);
  const [feedback, setFeedback] = useState<"good" | "bad" | undefined>(undefined);
  const [switchOn, setSwitchOn] = useState(true);

  useEffect(() => {
    document.title = "Components · Shared health space";
  }, []);

  const discharge = view.papers.find((paper) => paper.id === PAPER_IDS.dischargeSummary);
  const prescription = view.papers.find((paper) => paper.id === PAPER_IDS.handwrittenPrescription);
    const sampleMedicines = view.medicines.slice(0, 3);
  // A line that several papers back, to show the list the chip opens.
  const manyPapers = chipLines(buildSummary(view)).find((line) => line.cites.length > 1);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-8 pt-6">
      <header className="pb-6">
        <Link to="/home" className="rounded text-sm text-ink underline underline-offset-2">
          Back to the app
        </Link>
        <h1 className="mt-3 text-2xl font-medium">Components</h1>
        <p className="mt-1 text-ink-muted">Every shared part, for review. Data is read as the current viewer.</p>
      </header>

      <Section title="Person colours" note="One colour per person: pastel fill, darker text of the same hue. Used on avatars, the space switcher, tags and the People tab.">
        <ul className="grid gap-3 sm:grid-cols-3">
          {PEOPLE.map((person) => {
            const color = personColor(person.id);
            return (
              <li key={person.id} className="rounded-card border border-line bg-surface p-4">
                <div className="flex items-center gap-3">
                  <Avatar person={person} size="lg" />
                  <div>
                    <p className="font-medium">{person.firstName}</p>
                    <p className="text-sm text-ink-muted">{color.name}</p>
                  </div>
                </div>
                <p className={`mt-3 rounded-xl px-3 py-2 text-sm font-medium ${color.fill} ${color.text}`}>
                  Text in {person.firstName}'s colour
                </p>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Section icon tiles" note="Soft tints for the summary's sections. No red, amber or green on anything medical.">
        <ul className="grid gap-3 sm:grid-cols-2">
          {SECTION_KINDS.map((kind) => (
            <li key={kind} className="flex items-center gap-3 rounded-card border border-line bg-surface p-3">
              <SectionIcon kind={kind} />
              <span className="font-medium">{SECTION_LABELS[kind]}</span>
              <span className="ml-auto">
                <SectionIcon kind={kind} size="sm" />
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Button" note="Primary is black and fully rounded. Secondary is an outline.">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button size="sm">Small</Button>
          <Button variant="secondary" size="sm">
            Small secondary
          </Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Card">
        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <p className="font-medium">Plain card</p>
            <p className="mt-1 text-sm text-ink-muted">White, with a thin warm-grey border.</p>
          </Card>
          <Card tone="soft">
            <p className="font-medium">Soft card</p>
            <p className="mt-1 text-sm text-ink-muted">Warm grey, with no border.</p>
          </Card>
        </div>
      </Section>

      <Section title="SourceChip" note="One chip per line, with a paper count. A line with no source gets no chip.">
        <ul className="space-y-2">
          {sampleMedicines.map((medicine, index) => (
            <li key={`${medicine.ingredient}-${index}`}>
              <span className="capitalize">{medicine.ingredient}</span> {medicine.strengthMg} mg, {medicine.frequency}
              {medicine.source && (
                <SourceChip
                  cites={[
                    {
                      source: medicine.source,
                      paperTitle: titleOf(view.papers, medicine.source),
                      paperDate: view.papers.find((paper) => paper.id === medicine.source?.paperId)?.date ?? "",
                    },
                  ]}
                  about={`${medicine.ingredient} ${medicine.strengthMg} mg ${medicine.frequency}`}
                  onOpen={setOpened}
                />
              )}
            </li>
          ))}
          {manyPapers && (
            <li>
              {manyPapers.about} <SourceChip cites={manyPapers.cites} about={manyPapers.about} onOpen={setOpened} />
            </li>
          )}
          <li>
            A medicine whose paper is not shared
            <SourceChip cites={[]} about="a medicine whose paper is not shared" onOpen={setOpened} />
            <span className="text-sm text-ink-muted"> (no chip is drawn here)</span>
          </li>
        </ul>
        <p className="mt-3 text-sm text-ink-muted" role="status">
          {opened ? `Opened: ${titleOf(view.papers, opened)}, passage ${opened.passageId}` : "Press a chip to open its source."}
        </p>
      </Section>

      <Section title="Tag" note="What people said, kept apart from what was read from a paper. A named person's tag takes their colour.">
        <div className="flex flex-wrap items-center gap-2">
          <Tag kind="family" />
          <Tag kind="no-paper" />
          <Tag kind="family" by="clara" />
          <Tag kind="family" by="clara" label="Stopped, says Clara" />
          <Tag kind="family" by="sam" />
        </div>
      </Section>

      <Section title="CoverageLine" note="Counts come from the current view. The last sentence never changes.">
        <div className="max-w-sm">
          <CoverageLine coverage={view.coverage} />
        </div>
      </Section>

      <Section title="FeedbackButtons">
        <div className="flex items-center gap-3">
          <FeedbackButtons value={feedback} onGood={() => setFeedback("good")} onBad={() => setFeedback("bad")} />
          <p className="text-sm text-ink-muted" role="status">
            {feedback === "good" && "Marked as a good response."}
            {feedback === "bad" && "Marked as a bad response. The real screen asks what was wrong."}
            {!feedback && "Not rated yet."}
          </p>
        </div>
      </Section>

      <Section title="PaperView" note="A cited passage gets the teal tint. An unreadable line is flagged, not guessed.">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          {discharge && <PaperView paper={discharge} highlightPassageId={opened?.paperId === discharge.id ? opened.passageId : "ds-metoprolol"} />}
          {prescription && <PaperView paper={prescription} />}
        </div>
      </Section>

      <Section title="Avatars, switch and viewer switch">
        <div className="grid items-start gap-6 sm:grid-cols-2">
          <div className="space-y-4">
            <AvatarStack people={PEOPLE} />
            <Switch label="Explain mode" hint="A sample switch" checked={switchOn} onChange={setSwitchOn} />
          </div>
          <ViewerSwitch />
        </div>
      </Section>

      <footer className="border-t border-line pt-4">
        <ConceptLabel />
      </footer>
    </main>
  );
}
