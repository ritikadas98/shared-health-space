import { Check, MessageSquareText, RotateCw, Send, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { personColor } from "../lib/personColor";
import type { Person } from "../lib/types";
import { useStory } from "../state/story";
import { useTour } from "../state/useTour";

// Screen 3. One link by text, with both names filled in. The link opens
// straight to the accept screen, and the patient owns the space on accepting
//. The same route shows Clara's side or Stevie's, by who is viewing.

const HELPER_ID = "clara";
const EXPIRY_NOTE = "Links expire after 7 days.";

/** The guided tour's step here. Each tap it asks for is marked in turn. */
const TOUR_STEP = 2;

/** The words of the text message. Both names are filled in, so nobody has to guess who it is from. */
function messageText(helper: Person, patient: Person): string {
  return `${helper.firstName} invited you to ${patient.firstName}'s health space in ChatGPT. Tap to accept.`;
}

function Page({ kicker, children }: { kicker?: string; children: ReactNode }) {
  return (
    <div className="space-y-5 px-4 py-5">
      {kicker && <p className="text-sm font-medium text-ink-muted">{kicker}</p>}
      {children}
    </div>
  );
}

/** A drawn text message, as it lands on the patient's phone. */
function TextMessage({ helper, patient }: { helper: Person; patient: Person }) {
  return (
    <figure className="rounded-card border border-line bg-surface p-4">
      <figcaption className="flex items-center gap-2 text-xs text-ink-muted">
        <MessageSquareText aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={2} />
        Text message to {patient.fullName}
      </figcaption>
      <blockquote className="ml-auto mt-3 w-fit max-w-[17rem] rounded-2xl rounded-br-md bg-surface-sunk px-3.5 py-2.5 text-base text-ink">
        {messageText(helper, patient)}
      </blockquote>
    </figure>
  );
}

type StepState = "done" | "waiting";

/** Sent, opened, accepted. Neutral on purpose: done is ink, waiting is an outline. */
function StatusSteps({ steps }: { steps: { label: string; note: string; state: StepState }[] }) {
  return (
    <ol aria-label="Invite status" className="grid grid-cols-3 gap-2 tight:grid-cols-1">
      {steps.map((step, index) => (
        <li key={step.label} data-state={step.state} className="relative flex flex-col items-center text-center">
          {index > 0 && (
            <span
              aria-hidden="true"
              className={`absolute right-1/2 top-3.5 mr-4 h-px w-[calc(100%-1.5rem)] tight:hidden ${step.state === "done" ? "bg-ink" : "bg-line-strong"}`}
            />
          )}
          <span
            aria-hidden="true"
            className={`relative inline-flex size-7 items-center justify-center rounded-full border text-xs font-medium ${
              step.state === "done" ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-ink-muted"
            }`}
          >
            {step.state === "done" ? <Check className="size-4" strokeWidth={2.5} /> : index + 1}
          </span>
          <span className={`mt-1.5 text-sm ${step.state === "done" ? "font-medium text-ink" : "text-ink-muted"}`}>
            {step.label}
            <span className="sr-only">{step.state === "done" ? ": done" : ": not yet"}</span>
          </span>
          {step.note && <span className="text-xs text-ink-muted">{step.note}</span>}
        </li>
      ))}
    </ol>
  );
}

/** A note in a person's colour, saying whose phone the screen is showing. */
function PhoneOf({ person }: { person: Person }) {
  const color = personColor(person.id);
  return (
    <p className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${color.fill} ${color.text}`}>
      <Smartphone aria-hidden="true" className="size-3.5" strokeWidth={2} />
      {person.firstName}'s phone
    </p>
  );
}

function ClaraSide({ helper, patient }: { helper: Person; patient: Person }) {
  const { state, actions } = useStory();
  const tour = useTour();
  const navigate = useNavigate();
  const [resends, setResends] = useState(0);
  const sent = state.invite !== "not-sent";
  const opened = state.invite === "opened";

  const goToSummary = () => {
    if (tour.step === TOUR_STEP) tour.next();
    else navigate("/home");
  };

  return (
    <Page>
      <div>
        <h1 className="text-xl font-medium">Invite {patient.firstName}</h1>
        <p className="mt-1 text-base text-ink-muted">
          One link, by text. She taps it and accepts.
        </p>
      </div>

      <TextMessage helper={helper} patient={patient} />

      {!sent && (
        <Button className="w-full" onClick={actions.sendInvite} {...tour.target(TOUR_STEP, true, `Send the link to ${patient.firstName}`)}>
          <Send aria-hidden="true" className="size-4" strokeWidth={2} />
          Send the link to {patient.firstName}
        </Button>
      )}

      {sent && (
        <Card>
          <StatusSteps
            steps={[
              { label: "Sent", note: "", state: "done" },
              { label: "Opened", note: opened ? "On her phone" : "", state: opened ? "done" : "waiting" },
              { label: "Accepted", note: state.accepted ? "She owns it" : "", state: state.accepted ? "done" : "waiting" },
            ]}
          />
          <p role="status" className="mt-4 text-sm text-ink">
            {state.accepted
              ? `${patient.firstName} accepted. She owns the space now.`
              : opened
                ? `${patient.firstName} opened the link. She has not accepted yet.`
                : resends > 0
                  ? `Sent again to ${patient.firstName}. The earlier link no longer works.`
                  : `Sent to ${patient.firstName}. Waiting for her to open it.`}
          </p>
          {!state.accepted && (
            <>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Button variant="secondary" size="sm" onClick={() => setResends((count) => count + 1)}>
                  <RotateCw aria-hidden="true" className="size-4" strokeWidth={2} />
                  Resend
                </Button>
                <p className="text-xs text-ink-muted">{EXPIRY_NOTE}</p>
              </div>
              <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
                <Avatar person={patient} size="md" />
                <Button
                  size="sm"
                  className="min-h-tap"
                  onClick={() => actions.setViewer("stevie")}
                  {...tour.target(TOUR_STEP, true, `Now open it on ${patient.firstName}'s phone`)}
                >
                  <Smartphone aria-hidden="true" className="size-4" strokeWidth={2} />
                  Switch to {patient.firstName}'s phone
                </Button>
              </div>
            </>
          )}
        </Card>
      )}

      {!state.accepted && (
        <p className="rounded-xl bg-surface-soft px-3 py-2.5 text-sm text-ink">
          Until {patient.firstName} accepts, these are your own notes. Nothing is shared in her name.
        </p>
      )}

      {state.accepted && (
        <Button className="w-full" onClick={goToSummary} {...tour.target(TOUR_STEP, true, `Go to ${patient.firstName}'s summary`)}>
          Go to {patient.firstName}'s summary
        </Button>
      )}
    </Page>
  );
}

function StevieSide({ helper, patient }: { helper: Person; patient: Person }) {
  const { state, actions } = useStory();
  const tour = useTour();
  const navigate = useNavigate();
  const [later, setLater] = useState(false);
  const sent = state.invite !== "not-sent";

  useEffect(() => {
    // Looking at this screen is Stevie opening the link.
    if (state.invite === "sent") actions.openInvite();
  }, [state.invite, actions]);

  const backToHelper = (
    <Button
      variant="secondary"
      className="w-full"
      onClick={() => {
        // On the tour, the invite is done once she accepts: back on the helper's phone, the summary is next.
        if (tour.step === TOUR_STEP && state.accepted) tour.next();
        else actions.setViewer("clara");
      }}
      {...tour.target(TOUR_STEP, !sent || state.accepted, `Go back to ${helper.firstName}'s phone`)}
    >
      <Smartphone aria-hidden="true" className="size-4" strokeWidth={2} />
      Switch back to {helper.firstName}'s phone
    </Button>
  );

  if (!sent && !state.accepted) {
    return (
      <Page>
        <PhoneOf person={patient} />
        <div>
          <h1 className="text-xl font-medium">Nothing to accept yet</h1>
          <p className="mt-1 text-base text-ink-muted">
            {helper.firstName} has not sent you a link. Switch to her phone to send one.
          </p>
        </div>
        {backToHelper}
      </Page>
    );
  }

  if (state.accepted) {
    return (
      <Page>
        <PhoneOf person={patient} />
        <div>
          <h1 className="text-xl font-medium">This space is yours now</h1>
          <p role="status" className="mt-1 text-base text-ink-muted">
            {helper.firstName} can help, and you choose what she sees.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-card border border-line bg-surface p-4">
          <Avatar person={patient} size="md" />
          <span className="min-w-0">
            <span className="block text-base font-medium">{patient.fullName}</span>
            <span className="block text-sm text-ink-muted">Owner</span>
          </span>
        </div>
        <div className="space-y-2">
          <Button
            className="w-full"
            onClick={() => {
              // She stays on her own phone, so the tour moves on without switching back.
              if (tour.step === TOUR_STEP) actions.setTourStep(TOUR_STEP + 1);
              navigate("/home");
            }}
          >
            Go to my summary
          </Button>
          {backToHelper}
        </div>
      </Page>
    );
  }

  return (
    <Page kicker={`From ${helper.firstName}'s link`}>
      <PhoneOf person={patient} />
      <div className="flex items-center -space-x-2">
        <Avatar person={helper} size="lg" />
        <Avatar person={patient} size="lg" />
      </div>
      <div>
        <h1 className="text-2xl font-medium">Accept {helper.firstName}'s space for you</h1>
        <p className="mt-2 text-base text-ink">
          {helper.firstName} started a health space for you. If you accept, you own it.
        </p>
      </div>
      <ul className="space-y-2 rounded-card border border-line bg-surface p-4 text-sm text-ink">
        <li className="flex gap-2">
          <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2.25} />
          You can hide a record or remove a person at any time.
        </li>
        <li className="flex gap-2">
          <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2.25} />
          Nothing is shared in your name until you accept.
        </li>
      </ul>
      <div className="space-y-2">
        <Button className="w-full" onClick={actions.accept} {...tour.target(TOUR_STEP, true, `Accept, as ${patient.firstName}`)}>
          Accept
        </Button>
        <Button variant="secondary" className="w-full" onClick={() => setLater(true)}>
          Decide later
        </Button>
        <p role="status" className="text-center text-xs text-ink-muted">
          {later ? `Nothing has changed, and you can accept later. ${EXPIRY_NOTE}` : EXPIRY_NOTE}
        </p>
      </div>
    </Page>
  );
}

export function Invite() {
  const { state } = useStory();
  const helper = getPerson(HELPER_ID);
  const patient = getPerson(SPACE_OWNER_ID);
  return state.viewerId === SPACE_OWNER_ID ? (
    <StevieSide helper={helper} patient={patient} />
  ) : (
    <ClaraSide helper={helper} patient={patient} />
  );
}
