import { Placeholder } from "@/components/Placeholder";
import { withBase } from "@/lib/format";

// A pre-sized image from public/, in the same box as Placeholder. With no
// src it falls back to the labelled placeholder, so layouts never change.
export function Picture({
  src,
  alt,
  label,
  ratio = "4/3",
  round = false,
  decorative = false,
  eager = false,
  className = "",
}: {
  src?: string;
  alt: string;
  label: string;
  ratio?: string;
  round?: boolean;
  decorative?: boolean;
  eager?: boolean;
  className?: string;
}) {
  if (!src) {
    return (
      <Placeholder
        label={label}
        ratio={ratio}
        round={round}
        decorative={decorative}
        className={className}
      />
    );
  }
  return (
    <div
      className={`photo overflow-hidden ${round ? "rounded-full" : "rounded-2xl"} ${className}`}
      style={{ aspectRatio: ratio }}
    >
      {/* Static export: no image optimizer, the files are pre-sized. */}
      <img
        src={withBase(src)}
        alt={decorative ? "" : alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="size-full object-cover"
      />
    </div>
  );
}
