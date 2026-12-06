import { TOUR_LENGTH } from "../content/tour";
import { FAMILY_ITEMS } from "../data/family";
import { PEOPLE, SPACE_OWNER_ID } from "../data/people";
import type { PaperId, PersonId, RecordType, SharingChoices } from "../lib/types";
import { defaultSharing, suggestedChoices } from "../lib/visibility";

// The story state and how it changes. Plain data and a pure reducer, so it
// can be unit-tested without React. story.tsx wraps it in a context.

/** Who is looking at the app. Sam reads over Clara's shoulder, so he is never a viewer. */
export type ViewerId = "clara" | "stevie";

/** "stevie" is the shared space. "own" is Clara's own, empty in this prototype. */
export type SpaceId = "stevie" | "own";

export type FeedbackValue = "good" | "bad";

/** What a person said was wrong with a response. Kept for the session and sent nowhere. */
export type FeedbackDetail = { reason: string | null; note: string };

/** A family-reported item is shown until the family takes it back. */
export type FamilyStatus = "reported" | "withdrawn";

/** Where Clara's invite link has got to. "Accepted" is the separate `accepted` flag. */
export type InviteStatus = "not-sent" | "sent" | "opened";

export type StoryState = {
  viewerId: ViewerId;
  spaceId: SpaceId;
  /** True once Stevie has accepted the invite and owns the space. */
  accepted: boolean;
  /** The one link Clara texts to Stevie. */
  invite: InviteStatus;
  /** The patient's choices. Hidden papers and hidden medicines live in here. */
  sharing: SharingChoices;
  /** Medicine names a person has confirmed, by ingredient. */
  confirmedNames: string[];
  /** By family item id. */
  familyStatus: Record<string, FamilyStatus>;
  /** Good or bad response given, by the id of the thing rated (such as "summary"). */
  feedback: Record<string, FeedbackValue>;
  /** What was wrong, by the same id. Only a bad response has one. */
  feedbackDetail: Record<string, FeedbackDetail>;
  explainMode: boolean;
  /** 1 to 6 while on the guided tour. Null when exploring freely. */
  tourStep: number | null;
};

export type StoryAction =
  | { type: "set-viewer"; viewerId: ViewerId }
  | { type: "set-space"; spaceId: SpaceId }
  | { type: "send-invite" }
  | { type: "open-invite" }
  | { type: "accept" }
  | { type: "explore" }
  | { type: "set-sharing"; personId: PersonId; recordType: RecordType; shared: boolean }
  | { type: "share-suggested"; personId: PersonId }
  | { type: "remove-person"; personId: PersonId }
  | { type: "set-paper-hidden"; paperId: PaperId; hidden: boolean }
  | { type: "set-ingredient-hidden"; ingredient: string; hidden: boolean }
  | { type: "confirm-name"; ingredient: string }
  | { type: "set-family-status"; itemId: string; status: FamilyStatus }
  | { type: "give-feedback"; targetId: string; value: FeedbackValue; detail?: FeedbackDetail }
  | { type: "set-explain-mode"; on: boolean }
  | { type: "set-tour-step"; step: number | null }
  | { type: "restart" };

export function initialStory(): StoryState {
  return {
    viewerId: "clara",
    spaceId: "stevie",
    accepted: false,
    invite: "not-sent",
    sharing: defaultSharing(PEOPLE, SPACE_OWNER_ID),
    confirmedNames: [],
    familyStatus: Object.fromEntries(FAMILY_ITEMS.map((item) => [item.id, "reported" as const])),
    feedback: {},
    feedbackDetail: {},
    explainMode: true,
    tourStep: null,
  };
}

function withOrWithout<T>(list: T[], item: T, include: boolean): T[] {
  const rest = list.filter((entry) => entry !== item);
  return include ? [...rest, item] : rest;
}

export function storyReducer(state: StoryState, action: StoryAction): StoryState {
  switch (action.type) {
    case "set-viewer":
      // Stevie has one space, her own, which is the shared one.
      return { ...state, viewerId: action.viewerId, spaceId: "stevie" };
    case "set-space":
      return { ...state, spaceId: state.viewerId === "stevie" ? "stevie" : action.spaceId };
    case "send-invite":
      return state.invite === "not-sent" ? { ...state, invite: "sent" } : state;
    case "open-invite":
      // A link can only be opened once it has been sent.
      return state.invite === "sent" ? { ...state, invite: "opened" } : state;
    case "accept":
      // Accepting means the link was opened, however the story got here.
      return { ...state, accepted: true, invite: "opened" };
    case "explore":
      // A reviewer skipping the tour starts after the invite, so no screen is waiting on it.
      return { ...state, tourStep: null, accepted: true, invite: "opened" };
    case "set-sharing": {
      const current = state.sharing.byPerson[action.personId];
      if (!current) return state;
      return {
        ...state,
        sharing: {
          ...state.sharing,
          byPerson: {
            ...state.sharing.byPerson,
            [action.personId]: { ...current, [action.recordType]: action.shared },
          },
        },
      };
    }
    case "share-suggested":
      // Back to the suggested preset for one person. Someone not in the space stays out.
      if (!state.sharing.byPerson[action.personId]) return state;
      return {
        ...state,
        sharing: { ...state.sharing, byPerson: { ...state.sharing.byPerson, [action.personId]: suggestedChoices() } },
      };
    case "remove-person": {
      const byPerson = { ...state.sharing.byPerson };
      delete byPerson[action.personId];
      return { ...state, sharing: { ...state.sharing, byPerson } };
    }
    case "set-paper-hidden":
      return {
        ...state,
        sharing: {
          ...state.sharing,
          hiddenPaperIds: withOrWithout(state.sharing.hiddenPaperIds, action.paperId, action.hidden),
        },
      };
    case "set-ingredient-hidden":
      return {
        ...state,
        sharing: {
          ...state.sharing,
          hiddenIngredients: withOrWithout(state.sharing.hiddenIngredients, action.ingredient, action.hidden),
        },
      };
    case "confirm-name":
      return { ...state, confirmedNames: withOrWithout(state.confirmedNames, action.ingredient, true) };
    case "set-family-status":
      return { ...state, familyStatus: { ...state.familyStatus, [action.itemId]: action.status } };
    case "give-feedback": {
      // A new rating replaces the old one, and what was said about the old one goes with it.
      const feedbackDetail = { ...state.feedbackDetail };
      delete feedbackDetail[action.targetId];
      if (action.value === "bad" && action.detail) feedbackDetail[action.targetId] = action.detail;
      return { ...state, feedback: { ...state.feedback, [action.targetId]: action.value }, feedbackDetail };
    }
    case "set-explain-mode":
      return { ...state, explainMode: action.on };
    case "set-tour-step": {
      if (action.step === null) return { ...state, tourStep: null };
      const step = Math.min(Math.max(Math.round(action.step), 1), TOUR_LENGTH);
      return { ...state, tourStep: step };
    }
    case "restart":
      // The story starts again. Explain mode is the reviewer's own setting, so it stays.
      return { ...initialStory(), explainMode: state.explainMode };
  }
}

const STORAGE_KEY = "shared-health-space.story.v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads the saved story. Anything missing or malformed falls back to the start. */
export function loadStory(storage: Pick<Storage, "getItem"> | undefined): StoryState {
  const fresh = initialStory();
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return fresh;
    const saved: unknown = JSON.parse(raw);
    if (!isRecord(saved)) return fresh;
    const sharing = saved.sharing;
    const sharingOk =
      isRecord(sharing) &&
      isRecord(sharing.byPerson) &&
      Array.isArray(sharing.hiddenPaperIds) &&
      Array.isArray(sharing.hiddenIngredients);
    return {
      viewerId: saved.viewerId === "stevie" ? "stevie" : "clara",
      spaceId: saved.spaceId === "own" && saved.viewerId !== "stevie" ? "own" : "stevie",
      accepted: saved.accepted === true,
      invite:
        saved.accepted === true || saved.invite === "opened" ? "opened" : saved.invite === "sent" ? "sent" : "not-sent",
      sharing: sharingOk ? (sharing as SharingChoices) : fresh.sharing,
      confirmedNames: Array.isArray(saved.confirmedNames)
        ? saved.confirmedNames.filter((name): name is string => typeof name === "string")
        : fresh.confirmedNames,
      familyStatus: isRecord(saved.familyStatus)
        ? { ...fresh.familyStatus, ...(saved.familyStatus as Record<string, FamilyStatus>) }
        : fresh.familyStatus,
      feedback: isRecord(saved.feedback) ? (saved.feedback as Record<string, FeedbackValue>) : fresh.feedback,
      feedbackDetail: isRecord(saved.feedbackDetail)
        ? (saved.feedbackDetail as Record<string, FeedbackDetail>)
        : fresh.feedbackDetail,
      explainMode: saved.explainMode !== false,
      tourStep:
        typeof saved.tourStep === "number" && saved.tourStep >= 1 && saved.tourStep <= TOUR_LENGTH
          ? Math.round(saved.tourStep)
          : null,
    };
  } catch {
    return fresh;
  }
}

export function saveStory(storage: Pick<Storage, "setItem"> | undefined, state: StoryState): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be full or switched off. The story still works for this page load.
  }
}
