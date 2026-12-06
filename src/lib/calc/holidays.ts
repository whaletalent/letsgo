export type HolidayKind = "feriado" | "ponto facultativo";

export type Holiday = {
  date: string;
  name: string;
  kind: HolidayKind;
  weekday: number;
  bridge: 0 | 1;
  daysOff: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function iso(ms: number): string {
  const d = new Date(ms);
  const y = String(d.getUTCFullYear()).padStart(4, "0");
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function utcMs(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day);
}

/** Easter Sunday (Gregorian), anonymous algorithm (Meeus/Jones/Butcher). */
export function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(utcMs(year, month, day));
}

type Entry = {
  name: string;
  kind: HolidayKind;
  date: (year: number) => number;
};

const FIXED = (month: number, day: number) => (year: number) =>
  utcMs(year, month, day);

const EASTER_MS = (year: number, offset: number) => {
  const [y, m, d] = easter(year).split("-").map(Number);
  return utcMs(y, m, d) + offset * DAY_MS;
};

const ENTRIES: Entry[] = [
  { name: "Confraternização Universal", kind: "feriado", date: FIXED(1, 1) },
  {
    name: "Carnaval",
    kind: "ponto facultativo",
    date: (y) => EASTER_MS(y, -47),
  },
  { name: "Sexta-feira Santa", kind: "feriado", date: (y) => EASTER_MS(y, -2) },
  { name: "Tiradentes", kind: "feriado", date: FIXED(4, 21) },
  { name: "Dia do Trabalho", kind: "feriado", date: FIXED(5, 1) },
  { name: "Corpus Christi", kind: "feriado", date: (y) => EASTER_MS(y, 60) },
  { name: "Independência do Brasil", kind: "feriado", date: FIXED(9, 7) },
  { name: "Nossa Senhora Aparecida", kind: "feriado", date: FIXED(10, 12) },
  { name: "Finados", kind: "feriado", date: FIXED(11, 2) },
  { name: "Proclamação da República", kind: "feriado", date: FIXED(11, 15) },
  {
    name: "Dia Nacional de Zumbi e da Consciência Negra",
    kind: "feriado",
    date: FIXED(11, 20),
  },
  { name: "Natal", kind: "feriado", date: FIXED(12, 25) },
];

/** Days off in the run containing a holiday: weekend, the holiday, and its bridge. */
function daysOffFor(weekday: number): number {
  switch (weekday) {
    case 0:
    case 6:
      return 2;
    case 1:
    case 5:
      return 3;
    case 3:
      return 1;
    default:
      return 4; // Tuesday or Thursday: bridge day included
  }
}

/** National holidays and ponto facultativo for a year, sorted by date. */
export function holidays(year: number): Holiday[] {
  return ENTRIES.map((entry) => {
    const ms = entry.date(year);
    const weekday = new Date(ms).getUTCDay();
    const bridge: 0 | 1 = weekday === 2 || weekday === 4 ? 1 : 0;
    return {
      date: iso(ms),
      name: entry.name,
      kind: entry.kind,
      weekday,
      bridge,
      daysOff: daysOffFor(weekday),
    };
  }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
