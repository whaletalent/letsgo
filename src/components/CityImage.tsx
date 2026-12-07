import { Picture } from "@/components/Picture";
import { cityPhoto } from "@/lib/photos";

// A city or destination photo, or the labelled placeholder while a slug
// has none.
export function CityImage({
  slug,
  name,
  ...rest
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
  return (
    <Picture
      src={photo?.src}
      alt={photo?.alt ?? name}
      label={`Foto · ${name}`}
      {...rest}
    />
  );
}
