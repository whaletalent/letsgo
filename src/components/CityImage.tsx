import { Placeholder } from "@/components/Placeholder";
import { withBase } from "@/lib/format";
import { cityPhoto } from "@/lib/photos";

// A city or destination photo, or the labelled placeholder while a slug
// has none. Same box as Placeholder, so layouts don't change.
export function CityImage({
  slug,
  name,
  ratio = "4/3",
  round = false,
  decorative = false,
  eager = false,
  className = "",
}: {
  slug: string;
  name: string;
  ratio?: string;
  round?: boolean;
  decorative?: boolean;
  eager?: boolean;
  className?: string;
}) {
  const photo = cityPhoto(slug);
  if (!photo) {
    return (
      <Placeholder
        label={`Foto · ${name}`}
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
        src={withBase(photo.src)}
        alt={decorative ? "" : photo.alt}
        width={1200}
        height={800}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="size-full object-cover"
      />
    </div>
  );
}
