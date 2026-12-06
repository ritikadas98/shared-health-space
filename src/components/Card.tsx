import type { ReactNode } from "react";

type CardProps = {
  children: ReactNode;
  /** plain: white with a thin warm-grey border. soft: warm grey, no border. */
  tone?: "plain" | "soft";
  className?: string;
};

/** A soft rounded container. No shadow: borders and grey carry the structure. */
export function Card({ children, tone = "plain", className = "" }: CardProps) {
  const toneClass = tone === "soft" ? "bg-surface-soft" : "border border-line bg-surface";
  return <div className={`rounded-card p-4 ${toneClass} ${className}`}>{children}</div>;
}
