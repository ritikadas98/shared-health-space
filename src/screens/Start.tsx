import { HeartHandshake, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Button } from "../components/Button";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { useStory } from "../state/story";
import { useTour } from "../state/useTour";

// Screen 2. Either side can start a space (D27).

type Choice = "self" | "other";

/** The guided tour's step here. */
const TOUR_STEP = 1;

const CHOICES: { id: Choice; label: string; hint: string; icon: LucideIcon }[] = [
  { id: "self", label: "For myself", hint: "I can invite people who help me.", icon: UserRound },
  { id: "other", label: "For someone I help", hint: "I start it. They own it once they accept.", icon: HeartHandshake },
];

export function Start() {
  const { actions } = useStory();
  const tour = useTour();
  const navigate = useNavigate();
  const group = useId();
  const [choice, setChoice] = useState<Choice | null>(null);
  const patient = getPerson(SPACE_OWNER_ID);

  const onContinue = () => {
    if (choice === "self") {
      // The story is about Stevie's space, so this path ends the tour and shows Clara's own.
      actions.setTourStep(null);
      actions.setSpace("own");
      navigate("/home");
      return;
    }
    actions.setSpace("stevie");
    if (tour.step === TOUR_STEP) tour.next();
    else navigate("/people/invite");
  };

  return (
    <div className="flex min-h-full flex-col gap-6 px-5 py-8">
      <div>
        <p className="text-sm font-medium text-ink-muted">Start a space</p>
        <h1 className="mt-2 text-2xl font-medium">Who is this space for?</h1>
        <p className="mt-2 text-base text-ink-muted">You are Clara. You look after your mother.</p>
      </div>

      <fieldset>
        <legend className="sr-only">Who is this space for?</legend>
        <div className="space-y-3">
          {CHOICES.map((option) => (
            <label key={option.id} className="block cursor-pointer">
              <input
                type="radio"
                name={group}
                value={option.id}
                checked={choice === option.id}
                onChange={() => setChoice(option.id)}
                className="peer sr-only"
              />
              <span
                {...tour.target(TOUR_STEP, option.id === "other" && choice !== "other", 'Pick "For someone I help"')}
                className="flex items-center gap-3 rounded-card border border-line bg-surface p-4 transition-colors hover:border-line-strong peer-checked:border-ink peer-checked:shadow-[inset_0_0_0_1px_theme(colors.ink.DEFAULT)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink"
              >
                <span aria-hidden="true" className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-soft text-ink">
                  <option.icon className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{option.label}</span>
                  <span className="block text-sm text-ink-muted">{option.hint}</span>
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div aria-live="polite">
        {choice === "other" && (
          <div>
            <label htmlFor={`${group}-who`} className="block text-sm font-medium">
              Who do you help?
            </label>
            <div className="mt-2 flex items-center gap-3 rounded-card border border-line-strong bg-surface px-3 py-2">
              <Avatar person={patient} size="md" />
              <input
                id={`${group}-who`}
                type="text"
                readOnly
                value={`${patient.fullName}, my mother`}
                aria-describedby={`${group}-who-hint`}
                className="min-h-9 min-w-0 flex-1 rounded bg-transparent text-base text-ink"
              />
            </div>
            <p id={`${group}-who-hint`} className="mt-2 text-sm text-ink-muted">
              Filled in for this story. Next, you send {patient.firstName} one link.
            </p>
          </div>
        )}
        {choice === "self" && (
          <p className="rounded-card bg-surface-soft p-4 text-sm text-ink">
            Your own space is empty in this story. Pick "For someone I help" to follow it.
          </p>
        )}
      </div>

      <div className="mt-auto">
        <Button className="w-full" disabled={choice === null} onClick={onContinue} {...tour.target(TOUR_STEP, choice === "other", "Tap Continue")}>
          {choice === "self" ? "Open my own space" : "Continue"}
        </Button>
      </div>
    </div>
  );
}
