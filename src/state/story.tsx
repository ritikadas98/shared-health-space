import { createContext, useContext, useEffect, useMemo, useReducer } from "react";
import type { Dispatch, ReactNode } from "react";
import { FAMILY_ITEMS } from "../data/family";
import { PAPERS } from "../data/papers";
import { SPACE_OWNER_ID } from "../data/people";
import type { PaperId, PersonId, RecordType, View } from "../lib/types";
import { getView } from "../lib/visibility";
import { loadStory, saveStory, storyReducer } from "./storyReducer";
import type { FamilyStatus, FeedbackDetail, FeedbackValue, SpaceId, StoryAction, StoryState, ViewerId } from "./storyReducer";

// One story state for the whole app, kept in sessionStorage so a refresh
// does not lose the place. Screens read what a person can see through
// useView, which goes through getView. They never filter papers themselves.

export type StoryActions = {
  setViewer: (viewerId: ViewerId) => void;
  setSpace: (spaceId: SpaceId) => void;
  sendInvite: () => void;
  openInvite: () => void;
  accept: () => void;
  /** Leave or skip the tour, with the patient already accepted. */
  explore: () => void;
  setSharing: (personId: PersonId, recordType: RecordType, shared: boolean) => void;
  /** Back to "Share everything except private notes" for one person. */
  shareSuggested: (personId: PersonId) => void;
  removePerson: (personId: PersonId) => void;
  setPaperHidden: (paperId: PaperId, hidden: boolean) => void;
  setIngredientHidden: (ingredient: string, hidden: boolean) => void;
  confirmName: (ingredient: string) => void;
  setFamilyStatus: (itemId: string, status: FamilyStatus) => void;
  /** A bad response can carry what was wrong. Nothing is sent anywhere. */
  giveFeedback: (targetId: string, value: FeedbackValue, detail?: FeedbackDetail) => void;
  setExplainMode: (on: boolean) => void;
  setTourStep: (step: number | null) => void;
  /** Restart story: back to the beginning. */
  restart: () => void;
};

type StoryContextValue = { state: StoryState; actions: StoryActions };

const StoryContext = createContext<StoryContextValue | null>(null);

function sessionStore(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.sessionStorage;
  } catch {
    return undefined;
  }
}

function makeActions(dispatch: Dispatch<StoryAction>): StoryActions {
  return {
    setViewer: (viewerId) => dispatch({ type: "set-viewer", viewerId }),
    setSpace: (spaceId) => dispatch({ type: "set-space", spaceId }),
    sendInvite: () => dispatch({ type: "send-invite" }),
    openInvite: () => dispatch({ type: "open-invite" }),
    accept: () => dispatch({ type: "accept" }),
    explore: () => dispatch({ type: "explore" }),
    setSharing: (personId, recordType, shared) => dispatch({ type: "set-sharing", personId, recordType, shared }),
    shareSuggested: (personId) => dispatch({ type: "share-suggested", personId }),
    removePerson: (personId) => dispatch({ type: "remove-person", personId }),
    setPaperHidden: (paperId, hidden) => dispatch({ type: "set-paper-hidden", paperId, hidden }),
    setIngredientHidden: (ingredient, hidden) => dispatch({ type: "set-ingredient-hidden", ingredient, hidden }),
    confirmName: (ingredient) => dispatch({ type: "confirm-name", ingredient }),
    setFamilyStatus: (itemId, status) => dispatch({ type: "set-family-status", itemId, status }),
    giveFeedback: (targetId, value, detail) => dispatch({ type: "give-feedback", targetId, value, detail }),
    setExplainMode: (on) => dispatch({ type: "set-explain-mode", on }),
    setTourStep: (step) => dispatch({ type: "set-tour-step", step }),
    restart: () => dispatch({ type: "restart" }),
  };
}

export function StoryProvider({ children, initial }: { children: ReactNode; initial?: StoryState }) {
  const [state, dispatch] = useReducer(storyReducer, initial, (given) => given ?? loadStory(sessionStore()));
  const actions = useMemo(() => makeActions(dispatch), []);

  useEffect(() => {
    saveStory(sessionStore(), state);
  }, [state]);

  const value = useMemo(() => ({ state, actions }), [state, actions]);
  return <StoryContext.Provider value={value}>{children}</StoryContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStory(): StoryContextValue {
  const value = useContext(StoryContext);
  if (!value) throw new Error("useStory must be used inside a StoryProvider");
  return value;
}

/** What the current viewer can see. The only way screens should read papers. */
// eslint-disable-next-line react-refresh/only-export-components
export function useView(): View {
  const { state } = useStory();
  return useMemo(
    () =>
      getView({
        papers: PAPERS,
        sharing: state.sharing,
        viewerId: state.viewerId,
        ownerId: SPACE_OWNER_ID,
        // An item the family took back is gone for everyone.
        familyItems: FAMILY_ITEMS.filter((item) => state.familyStatus[item.id] !== "withdrawn"),
      }),
    [state.sharing, state.viewerId, state.familyStatus],
  );
}
