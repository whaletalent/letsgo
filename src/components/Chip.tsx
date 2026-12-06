import type { ReactNode } from "react";

export function Chip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`chip h-10 rounded-full border px-4 text-sm font-medium ${
        pressed
          ? "border-ink bg-ink text-paper"
          : "border-ink/15 bg-transparent text-ink"
      }`}
    >
      {children}
    </button>
  );
}
