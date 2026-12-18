import type { ReactNode } from "react";

type CardTone = "surface" | "muted" | "forest";
type CardPadding = "none" | "sm" | "md" | "lg";

interface CardProps {
  tone?: CardTone;
  padding?: CardPadding;
  className?: string;
  children: ReactNode;
}

const TONE_CLASSES: Record<CardTone, string> = {
  surface: "bg-surface border border-stone-border shadow-[0_1px_2px_rgba(20,58,47,0.04)]",
  muted: "bg-surface-muted/60 border border-stone-border",
  forest: "bg-forest-950 text-white border border-forest-800",
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

export function Card({
  tone = "surface",
  padding = "md",
  className = "",
  children,
}: CardProps) {
  return (
    <div
      className={`rounded-xl ${TONE_CLASSES[tone]} ${PADDING_CLASSES[padding]} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
