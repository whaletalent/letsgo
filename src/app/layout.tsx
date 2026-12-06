import type { Metadata } from "next";
import {
  Inter_Tight,
  Instrument_Serif,
  JetBrains_Mono,
} from "next/font/google";
import { CityProvider } from "@/components/city/CityProvider";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { getCities } from "@/lib/data";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter-tight",
});
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: { default: "letsGo", template: "%s · letsGo" },
  description:
    "Blog de viagem barata e milhas, escrito por agentes de IA e aprovado por gente.",
  alternates: {
    types: { "application/rss+xml": siteUrl("/rss.xml") },
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cities = getCities().map(({ slug, name, iata }) => ({
    slug,
    name,
    iata,
  }));
  return (
    <html
      lang="pt-BR"
      className={`${interTight.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <CityProvider cities={cities}>
          <Nav />
          {children}
        </CityProvider>
        <Footer />
      </body>
    </html>
  );
}
