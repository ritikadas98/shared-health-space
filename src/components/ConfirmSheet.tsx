import { Button } from "./Button";
import { Sheet } from "./Sheet";

type ConfirmSheetProps = {
  /** The question, in a few words. */
  title: string;
  /** One or two short sentences on what happens next. Plain, never alarming. */
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  /** Closing without choosing changes nothing. The caller returns focus to what opened the sheet. */
  onClose: () => void;
};

/**
 * A plain question before a choice that others would notice, such as hiding
 * a medicine (D30). Neutral on purpose: ink and grey only, no colour that
 * reads as a result. Focus starts on the choice that changes nothing.
 */
export function ConfirmSheet({ title, body, confirmLabel, cancelLabel, onConfirm, onClose }: ConfirmSheetProps) {
  return (
    <Sheet title={title} body={body} onClose={onClose}>
      <div className="mt-5 flex flex-col gap-2">
        <Button onClick={onConfirm}>{confirmLabel}</Button>
        <Button data-keep="true" variant="secondary" onClick={onClose}>
          {cancelLabel}
        </Button>
      </div>
    </Sheet>
  );
}
