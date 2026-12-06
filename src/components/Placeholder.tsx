export function Placeholder({
  label,
  ratio = "4/3",
  round = false,
  decorative = false,
  className = "",
}: {
  label: string;
  ratio?: string;
  round?: boolean;
  // Inside a link the photo adds nothing to its name: hide it from AT.
  decorative?: boolean;
  className?: string;
}) {
  const a11y = decorative
    ? { "aria-hidden": true as const }
    : { role: "img", "aria-label": label };
  return (
    <div
      {...a11y}
      className={`ph ${round ? "rounded-full" : "rounded-2xl"} ${className}`}
      style={{ aspectRatio: ratio }}
    >
      <span className="ph-in" aria-hidden="true">
        {label}
      </span>
    </div>
  );
}
