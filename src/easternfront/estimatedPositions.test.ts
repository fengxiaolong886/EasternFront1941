import { expect, it } from "vitest";
import { estimatedPositions } from "./estimatedPositions";
import { dateAt, firstDate, lastDay, type Unit } from "./history";
import { units } from "./data";

const formation = (id: string, parent?: string): Unit => ({
  id,
  parent,
  name: id,
  country: "苏联",
  level: "师",
  role: "步兵",
  source: "archive",
  locator: "p. 5",
  grade: "B",
  date: firstDate,
});
const record = {
  date: firstDate,
  place: "旧战区",
  point: [24, 55] as [number, number],
  source: "archive",
  locator: "p. 6",
  grade: "B",
};

it("preserves individual findings and otherwise uses the nearest documented formation", () => {
  const opened = estimatedPositions(
    [
      formation("front"),
      { ...formation("army", "front"), observations: [record] },
      formation("corps", "army"),
      formation("division", "corps"),
      formation("other", "front"),
    ],
    firstDate,
  );
  expect(opened.has("army")).toBe(false);
  expect(opened.get("division")).toMatchObject({
    basis: { id: "army" },
    scope: { id: "army" },
    record,
  });
  expect(opened.get("other")).toMatchObject({
    basis: { id: "army" },
    scope: { id: "front" },
  });
  expect(opened.get("front")?.record.point).toEqual([24, 55]);
});

it("uses historical affiliations after transfer and excludes future observations", () => {
  const army: Unit = {
    ...formation("army", "old"),
    observations: [record, { ...record, date: "1941-08-01", point: [26, 57] }],
    changes: [{ ...record, date: "1941-06-25", parent: "new", detail: "转隶" }],
  };
  const estimates = estimatedPositions(
    [formation("old"), formation("new"), army],
    "1941-06-26",
  );
  expect(estimates.get("old")).toMatchObject({ historical: true, record });
  expect(estimates.get("new")).toMatchObject({ historical: false, record });
});

it("retains documented estimates and leaves standalone units without evidence unlocated", () => {
  const unlocatedRoots = ["s51"];
  for (let offset = 0; offset <= lastDay; offset++) {
    const date = dateAt(offset);
    const estimates = estimatedPositions(units, date);
    const unrecorded = units.filter(
      (unit) =>
        unit.date <= date &&
        !unit.observations?.some((position) => position.date <= date),
    );
    expect(
      unrecorded.filter((unit) => !estimates.has(unit.id)).map((unit) => unit.id),
    ).toEqual(date < "1941-09-30" ? [] : unlocatedRoots);
    expect([...estimates.values()].every((item) => item.record.date <= date)).toBe(true);
  }
});
