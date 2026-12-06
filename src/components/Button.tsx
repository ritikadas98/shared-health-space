import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** primary: black and fully rounded. secondary: outline. ghost: no border, for quiet actions. */
  variant?: "primary" | "secondary" | "ghost";
  size?: "md" | "sm";
};

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";

const VARIANTS = {
  primary: "bg-ink text-white hover:bg-ink/85 active:bg-ink/75",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-surface-soft active:bg-surface-sunk",
  ghost: "text-ink hover:bg-surface-sunk active:bg-surface-sunk",
} as const;

const SIZES = {
  md: "min-h-tap px-5 text-base",
  sm: "min-h-9 px-3.5 text-sm",
} as const;

export function Button({ variant = "primary", size = "md", type = "button", className = "", ...rest }: ButtonProps) {
  return <button type={type} className={`${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`} {...rest} />;
}
