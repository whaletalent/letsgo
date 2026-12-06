export function Placeholder({
  label,
  ratio = "4/3",
  round = false,
  className = "",
}: {
  label: string;
  ratio?: string;
  round?: boolean;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`ph ${round ? "rounded-full" : "rounded-2xl"} ${className}`}
      style={{ aspectRatio: ratio }}
    >
      <span className="ph-in" aria-hidden="true">
        {label}
      </span>
    </div>
  );
}
