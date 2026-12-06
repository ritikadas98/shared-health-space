import { RotateCcw, Route } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useStory } from "../state/story";
import { useTour } from "../state/useTour";
import { Button } from "./Button";
import { ViewerSwitch } from "./ViewerSwitch";

/** Screens 4 and 14 sit outside the guided tour, so the menu and the panel lead to them. */
const PRIVACY_LINKS = [
  { to: "/people/sharing", label: "Who sees what" },
  { to: "/people/two-views", label: "Two views" },
];

type StoryControlsProps = {
  /** Lets the menu close itself after an action. */
  onDone?: () => void;
  /** The slim strip: the controls alone, with no notes under them. */
  compact?: boolean;
};

/**
 * The controls that steer the story: who is viewing, the guided tour, and
 * Restart story. Shown in the explain panel on a laptop and in the menu on a
 * phone.
 */
export function StoryControls({ onDone, compact = false }: StoryControlsProps) {
  const { actions } = useStory();
  const tour = useTour();
  /** A jump to a privacy screen from outside the tour skips the invite, so the screen is not waiting on it. */
  const jump = () => {
    if (tour.step === null) actions.explore();
    onDone?.();
  };
  const navigate = useNavigate();

  const tourButton = (
    <Button
      variant="secondary"
      size="sm"
      className={compact ? "w-full" : "mt-2"}
      onClick={() => {
        if (tour.step === null) tour.start();
        else tour.end();
        onDone?.();
      }}
    >
      <Route aria-hidden="true" className="size-4" strokeWidth={2} />
      {tour.step === null ? "Start the tour" : "End the tour"}
    </Button>
  );

  const restartButton = (
    <Button
      variant="secondary"
      size="sm"
      className={compact ? "w-full" : ""}
      onClick={() => {
        actions.restart();
        navigate("/intro");
        onDone?.();
      }}
    >
      <RotateCcw aria-hidden="true" className="size-4" strokeWidth={2} />
      Restart story
    </Button>
  );

  if (compact) {
    return (
      <div className="space-y-3">
        <ViewerSwitch />
        <div className="space-y-2">
          {tourButton}
          {restartButton}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ViewerSwitch />

      <div>
        <p className="text-sm font-medium text-ink">Guided tour</p>
        <p className="mt-0.5 text-xs text-ink-muted">
          {tour.step === null ? "Six steps, about 3 minutes." : `You are on step ${tour.step} of ${tour.total}.`}
        </p>
        {tourButton}
      </div>

      <nav aria-label={onDone ? "Privacy screens, in the menu" : "Privacy screens"}>
        <p className="text-sm font-medium text-ink">Privacy</p>
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {PRIVACY_LINKS.map((link) => (
            <li key={link.to}>
              <Link to={link.to} onClick={jump} className="inline-flex min-h-8 items-center rounded text-sm text-ink underline underline-offset-2">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4">
        {restartButton}
        <Link to="/preview" onClick={onDone} className="inline-flex min-h-8 items-center rounded text-sm text-ink underline underline-offset-2">
          Components preview
        </Link>
      </div>
    </div>
  );
}
