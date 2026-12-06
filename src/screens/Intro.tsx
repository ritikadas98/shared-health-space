import { useNavigate } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Button } from "../components/Button";
import { PEOPLE } from "../data/people";
import { useStory } from "../state/story";
import { useTour } from "../state/useTour";

// Screen 1. Two sentences on the idea, then two ways in.

const KICKER = "A concept for ChatGPT Health";
const TITLE = "Shared health space";
const SENTENCE_ONE = "A shared space in ChatGPT Health, owned by the patient.";
const SENTENCE_TWO = "Anyone who helps can follow their care and pass it on, with the page behind every fact.";
const HOW_TO = "Explain mode shows why each screen is built this way.";

/** Grey bars standing in for lines of text on a small drawn page. */
function Lines({ widths }: { widths: string[] }) {
  return (
    <div className="space-y-1.5">
      {widths.map((width, index) => (
        <span key={index} className={`block h-1.5 rounded-full bg-paper-line ${width}`} />
      ))}
    </div>
  );
}

/**
 * The picture at the top: a small stack of papers, one line picked out with
 * its source chip, and the three people gathered around it. Decorative.
 */
function Composition() {
  return (
    <div aria-hidden="true" className="relative mx-auto h-56 w-full max-w-[19rem]">
      <div className="absolute left-3 top-6 h-40 w-32 -rotate-6 rounded-page border border-paper-line bg-paper p-3 shadow-page">
        <span className="mb-2.5 block h-2 w-14 rounded-full bg-paper-smudge/50" />
        <Lines widths={["w-full", "w-5/6", "w-full", "w-2/3", "w-full", "w-3/4"]} />
      </div>
      <div className="absolute right-3 top-3 h-40 w-32 rotate-[5deg] rounded-page border border-paper-line bg-paper p-3 shadow-page">
        <span className="mb-2.5 block h-2 w-16 rounded-full bg-paper-smudge/50" />
        <Lines widths={["w-full", "w-3/4", "w-full", "w-5/6", "w-1/2"]} />
      </div>
      <div className="absolute left-1/2 top-0 h-44 w-36 -translate-x-1/2 rounded-page border border-paper-line bg-surface p-3.5 shadow-pop">
        <span className="mb-3 block h-2 w-16 rounded-full bg-paper-smudge/60" />
        <Lines widths={["w-full", "w-5/6"]} />
        <div className="-mx-1.5 my-2 flex items-center gap-1.5 rounded-md border-l-2 border-accent bg-accent-tint px-1.5 py-1.5">
          <span className="block h-1.5 flex-1 rounded-full bg-accent-line" />
          <span className="block h-3 w-6 rounded-full border border-accent-line bg-surface" />
        </div>
        <Lines widths={["w-full", "w-2/3", "w-full", "w-3/4"]} />
      </div>
      <div className="absolute inset-x-0 bottom-0 flex justify-center -space-x-2">
        {PEOPLE.map((person) => (
          <Avatar key={person.id} person={person} size="lg" />
        ))}
      </div>
    </div>
  );
}

export function Intro() {
  const { actions } = useStory();
  const tour = useTour();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-full flex-col justify-center gap-7 px-6 py-8">
      <Composition />
      <div>
        <p className="text-sm font-medium text-ink-muted">{KICKER}</p>
        <h1 className="mt-2 text-2xl font-medium">{TITLE}</h1>
        <p className="mt-3 text-base text-ink">
          {SENTENCE_ONE} {SENTENCE_TWO}
        </p>
        <p className="mt-3 text-sm text-ink-muted">
          Clara helps her mother, Stevie. Her brother Sam is visiting. All made up.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Button onClick={tour.start}>Take the 3-minute tour</Button>
        <Button
          variant="secondary"
          onClick={() => {
            // Exploring starts after the invite: the patient has accepted.
            actions.explore();
            navigate("/home");
          }}
        >
          Explore freely
        </Button>
        <p className="mt-1 text-center text-sm text-ink-muted">{HOW_TO}</p>
      </div>
    </div>
  );
}
