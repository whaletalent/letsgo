"use client";

import Link from "next/link";
import { useCity } from "@/components/city/CityProvider";
import { CopyFeed } from "@/components/city/CopyFeed";
import { siteUrl } from "@/lib/site";
import { WRAP } from "./SectionHead";

export function RssBlock() {
  const { city, cities, setCity } = useCity();
  return (
    <section id="rss" className={`${WRAP} pb-[clamp(72px,9vw,140px)]`}>
      <div className="flex flex-col gap-7 rounded-[36px] bg-accent p-[clamp(28px,4vw,56px)] text-ink">
        <p className="mono text-xs uppercase">
          Feeds por cidade · sem cadastro
        </p>
        <h2 className="serif text-[clamp(40px,5vw,76px)] leading-[0.95]">
          Siga só o que sai da sua cidade.
        </h2>
        <div className="flex max-w-[360px] flex-col gap-1.5">
          <label htmlFor="rss-city" className="text-sm font-semibold">
            Saindo de
          </label>
          <select
            id="rss-city"
            value={city.slug}
            onChange={(e) => setCity(e.target.value)}
            className="h-[52px] rounded-2xl bg-paper px-3.5 text-base"
          >
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <CopyFeed url={siteUrl(`/rss/${city.slug}.xml`)} />
        <p className="max-w-[52ch] text-[15px] leading-normal">
          Cole no seu leitor de RSS. Nenhum e-mail fica guardado, porque não
          pedimos nenhum.
        </p>
        <Link
          href={`/saindo-de/${city.slug}/#rss`}
          className="btn flex h-14 items-center self-start rounded-full bg-ink px-7 text-base font-semibold text-paper hover:text-paper"
        >
          Ver a página de {city.name}
        </Link>
      </div>
    </section>
  );
}
