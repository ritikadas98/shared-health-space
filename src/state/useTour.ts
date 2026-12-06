import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { TOUR_LENGTH, TOUR_RECAP_ROUTE, TOUR_STEPS } from "../content/tour";
import { useStory } from "./story";

const INVITE_STEP = 2;
const HELPER_ID = "clara";

/** The guided tour: where it is, and how to move through it. */
export function useTour() {
  const { state, actions } = useStory();
  const navigate = useNavigate();
  const step = state.tourStep;
  const viewerId = state.viewerId;

  const goTo = useCallback(
    (next: number) => {
      const target = TOUR_STEPS[next - 1];
      if (!target) return;
      actions.setTourStep(next);
      navigate(target.route);
    },
    [actions, navigate],
  );

  const start = useCallback(() => goTo(1), [goTo]);

  const end = useCallback(() => actions.setTourStep(null), [actions]);

  const next = useCallback(() => {
    if (step === null) return;
    if (step >= TOUR_LENGTH) {
      // The last step ends on the recap. From the recap, the tour is over and the summary is next.
      if (document.querySelector("[data-tour-recap]")) {
        end();
        navigate("/home");
      } else navigate(TOUR_RECAP_ROUTE);
    } else {
      // The story after the invite is told from the helper's phone.
      if (step === INVITE_STEP && viewerId !== HELPER_ID) actions.setViewer(HELPER_ID);
      goTo(step + 1);
    }
  }, [step, end, goTo, navigate, viewerId, actions]);

  const back = useCallback(() => {
    if (step === null) return;
    if (step <= 1) {
      // Back from the first step leaves the tour and returns to the intro.
      end();
      navigate("/intro");
    } else goTo(step - 1);
  }, [step, end, goTo, navigate]);

  /**
   * Marks the one element to tap for a step. Spread it on that element:
   * the mark is only there while the tour is on that step and `on` holds.
   * `hint` is the few words the tour bar shows while this is the thing to tap.
   */
  const target = (mine: number, on = true, hint?: string): { "data-tour-target"?: number; "data-tour-hint"?: string } =>
    step === mine && on ? { "data-tour-target": mine, "data-tour-hint": hint } : {};

  return {
    step,
    target,
    total: TOUR_LENGTH,
    current: step === null ? null : (TOUR_STEPS[step - 1] ?? null),
    isLast: step === TOUR_LENGTH,
    start,
    next,
    back,
    end,
  };
}
