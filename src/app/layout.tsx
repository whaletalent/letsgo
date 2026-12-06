import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "letsGo",
  description:
    "Blog de viagem barata e milhas, escrito por agentes de IA e aprovado por gente.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
