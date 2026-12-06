const BRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const MILES = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
export const INT = new Intl.NumberFormat("pt-BR");
const LONG_DATE = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

// Absolute URLs, mailto links and in-page anchors are never prefixed.
const PASSTHROUGH = /^(?:https?:|mailto:|#)/i;

// Lower-cases and strips accents, for accent-insensitive matching.
export function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function slugify(text: string): string {
  return fold(text)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatBRL(value: number): string {
  return BRL.format(value);
}

export function formatMiles(n: number): string {
  if (n < 1000) return String(n);
  return `${MILES.format(n / 1000)} mil`;
}

export function formatDate(iso: string): string {
  return LONG_DATE.format(new Date(iso));
}

export function withBase(path: string): string {
  if (PASSTHROUGH.test(path)) return path;
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return `${base}${path}`;
}

// Parses a pt-BR number: "." is a thousands separator (only in groups of
// exactly 3 digits), "," the decimal mark. Ambiguous or invalid text gives NaN.
export function parseBRNumber(text: string): number {
  const t = text.trim();
  const m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/.exec(t);
  if (!m) return NaN;
  const n = Number(`${m[1].replace(/\./g, "")}${m[2] ? `.${m[2]}` : ""}`);
  return Number.isFinite(n) ? n : NaN;
}

const COUNT_WORDS = [
  "",
  "Um",
  "Dois",
  "Três",
  "Quatro",
  "Cinco",
  "Seis",
  "Sete",
  "Oito",
  "Nove",
  "Dez",
];

// Spells 1-10 in pt-BR ("Quatro"); anything else falls back to digits.
export function countWord(n: number): string {
  return Number.isInteger(n) && n >= 1 && n <= 10 ? COUNT_WORDS[n] : String(n);
}
