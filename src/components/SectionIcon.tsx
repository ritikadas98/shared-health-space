import { CalendarDays, HeartPulse, Pill, Stethoscope } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { SectionKind } from "../content/sections";

// Soft tints only. Never red, amber or green: on medical content they read
// as severity or as a result (D18, D12). Teal is kept for source chips.
const SECTIONS: Record<SectionKind, { icon: LucideIcon; tone: string }> = {
  conditions: { icon: HeartPulse, tone: "bg-section-blue-tint text-section-blue-ink" },
  medicines: { icon: Pill, tone: "bg-section-violet-tint text-section-violet-ink" },
  events: { icon: CalendarDays, tone: "bg-section-sand-tint text-section-sand-ink" },
  doctors: { icon: Stethoscope, tone: "bg-section-slate-tint text-section-slate-ink" },
};

/** A small tinted tile with the section's icon. Decorative: the heading beside it carries the name. */
export function SectionIcon({ kind, size = "md" }: { kind: SectionKind; size?: "sm" | "md" }) {
  const { icon: Icon, tone } = SECTIONS[kind];
  const sizeClass = size === "sm" ? "size-7 rounded-lg" : "size-9 rounded-xl";
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center ${sizeClass} ${tone}`}>
      <Icon className={size === "sm" ? "size-4" : "size-5"} strokeWidth={1.75} />
    </span>
  );
}
