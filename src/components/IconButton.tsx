import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "title" | "children"> & {
  /** The spoken name: what the button does, and to what. */
  label: string;
  /** The tooltip: one word. */
  title: string;
  icon: LucideIcon;
};

/** A small round icon action (D36). Icon only, so the row stays light. The spoken name and the tooltip say what it does. */
export function IconButton({ label, title, icon: Icon, className = "", ...rest }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title}
      className={`inline-flex size-tap shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface text-ink transition-colors hover:bg-surface-soft ${className}`}
      {...rest}
    >
      <Icon aria-hidden="true" className="size-4" strokeWidth={2} />
    </button>
  );
}
