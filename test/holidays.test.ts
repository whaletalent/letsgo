import assert from "node:assert/strict";
import { test } from "node:test";
import { easter, holidays } from "../src/lib/calc/holidays";

function byName(year: number, name: string) {
  const found = holidays(year).find((h) => h.name === name);
  assert.ok(found, `${name} missing in ${year}`);
  return found;
}

test("easter: anonymous Gregorian algorithm", () => {
  assert.equal(easter(2026), "2026-04-05");
  assert.equal(easter(2027), "2027-03-28");
  assert.equal(easter(2028), "2028-04-16");
});

test("holidays 2027: moveable dates derived from Easter", () => {
  assert.equal(byName(2027, "Carnaval").date, "2027-02-09");
  assert.equal(byName(2027, "Sexta-feira Santa").date, "2027-03-26");
  assert.equal(byName(2027, "Corpus Christi").date, "2027-05-27");
});

test("holidays 2028: Carnaval crosses the leap day", () => {
  assert.equal(byName(2028, "Carnaval").date, "2028-02-29");
});

test("holidays 2027: 12 entries sorted by date with pt-BR names", () => {
  const list = holidays(2027);
  assert.equal(list.length, 12);
  const dates = list.map((h) => h.date);
  assert.deepEqual([...dates].sort(), dates);
  assert.deepEqual(
    list.map((h) => h.name),
    [
      "Confraternização Universal",
      "Carnaval",
      "Sexta-feira Santa",
      "Tiradentes",
      "Dia do Trabalho",
      "Corpus Christi",
      "Independência do Brasil",
      "Nossa Senhora Aparecida",
      "Finados",
      "Proclamação da República",
      "Dia Nacional de Zumbi e da Consciência Negra",
      "Natal",
    ],
  );
});

test("holidays: every date is a 'YYYY-MM-DD' string", () => {
  for (const h of holidays(2027)) {
    assert.match(h.date, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("holidays: kind is ponto facultativo only for Carnaval", () => {
  const list = holidays(2027);
  for (const h of list) {
    const expected = h.name === "Carnaval" ? "ponto facultativo" : "feriado";
    assert.equal(h.kind, expected, h.name);
  }
  assert.equal(byName(2027, "Corpus Christi").kind, "feriado");
});

test("holidays: Tiradentes 2027 is a Wednesday, no bridge", () => {
  const h = byName(2027, "Tiradentes");
  assert.equal(h.date, "2027-04-21");
  assert.equal(h.weekday, 3);
  assert.equal(h.bridge, 0);
  assert.equal(h.daysOff, 1);
});

test("holidays: Corpus Christi 2027 is a Thursday with bridge", () => {
  const h = byName(2027, "Corpus Christi");
  assert.equal(h.weekday, 4);
  assert.equal(h.bridge, 1);
  assert.equal(h.daysOff, 4);
});

test("holidays: daysOff per weekday class", () => {
  // Monday -> Sat, Sun, Mon = 3
  const mon = byName(2027, "Proclamação da República");
  assert.equal(mon.date, "2027-11-15");
  assert.equal(mon.weekday, 1);
  assert.equal(mon.bridge, 0);
  assert.equal(mon.daysOff, 3);

  // Tuesday -> Sat, Sun, Mon (bridge), Tue = 4
  const tue = byName(2027, "Independência do Brasil");
  assert.equal(tue.date, "2027-09-07");
  assert.equal(tue.weekday, 2);
  assert.equal(tue.bridge, 1);
  assert.equal(tue.daysOff, 4);

  // Thursday -> Thu, Fri (bridge), Sat, Sun = 4
  assert.equal(byName(2027, "Dia do Trabalho").weekday, 6);
  const thu = byName(2027, "Corpus Christi");
  assert.equal(thu.daysOff, 4);

  // Friday -> Fri, Sat, Sun = 3
  const fri = byName(2027, "Sexta-feira Santa");
  assert.equal(fri.weekday, 5);
  assert.equal(fri.bridge, 0);
  assert.equal(fri.daysOff, 3);

  // Saturday -> Sat, Sun = 2
  const sat = byName(2027, "Dia Nacional de Zumbi e da Consciência Negra");
  assert.equal(sat.date, "2027-11-20");
  assert.equal(sat.weekday, 6);
  assert.equal(sat.bridge, 0);
  assert.equal(sat.daysOff, 2);

  // Sunday -> Sat, Sun = 2
  const sun = byName(2026, "Proclamação da República");
  assert.equal(sun.date, "2026-11-15");
  assert.equal(sun.weekday, 0);
  assert.equal(sun.bridge, 0);
  assert.equal(sun.daysOff, 2);
});
