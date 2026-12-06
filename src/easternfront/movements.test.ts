import { describe, expect, it } from "vitest";
import {
  knownPositions,
  movementDates,
  movementSegments,
  unitPosition,
  visiblePosition,
} from "./movements";
import { terminationAt, type Observation, type Unit } from "./history";
const evidence = { source: "test", locator: "map", grade: "B" };
const point = (date: string, lon: number): Observation => ({
  ...evidence,
  date,
  point: [lon, 54],
  place: date,
});
const a = point("1941-06-22", 20);
const b = point("1941-07-19", 28);
const c = point("1941-09-08", 32);
const unit: Unit = {
  ...evidence,
  id: "unit",
  name: "第一集团军",
  country: "苏联",
  level: "集团军",
  role: "步兵",
  date: a.date,
  observations: [c, a, b],
};

describe("documented troop movement", () => {
  it("uses archival positions in order and cuts off later records", () => {
    expect(knownPositions(unit.observations, "1941-07-19")).toEqual([a, b]);
    expect(movementSegments(unit, "1941-07-18")).toEqual([]);
    expect(
      movementSegments(unit, "1941-07-19").map(({ from, to }) => [from.point, to.point]),
    ).toEqual([[a.point, b.point]]);
  });
  it("can suppress old markers without changing the last observation", () => {
    expect(visiblePosition([a], "1941-08-25", false)).toBeUndefined();
    expect(visiblePosition([a], "1941-08-25", true)).toBe(a);
    expect(visiblePosition([a, b], "1941-07-20", false)).toBe(b);
  });
  it("plays only recorded changes, preserving an initial frame", () => {
    const still = { ...unit, observations: [a, point("1941-07-01", 20)] };
    expect(movementDates([unit, still])).toEqual([a.date, b.date, c.date]);
    expect(movementDates([still])).toEqual([]);
  });
  it("keeps an ended formation at its last documented position, even with old markers hidden", () => {
    const termination = { ...evidence, date: "1941-08-01", status: "destroyed" as const };
    const ended = { ...unit, termination };
    expect(terminationAt(ended, "1941-07-31")).toBeUndefined();
    expect(terminationAt(ended, termination.date)).toBe(termination);
    expect(unitPosition(ended, "1941-08-31", false)).toEqual(b);
    expect(unitPosition(ended, "1941-08-31", true)).toEqual(b);
    expect(
      unitPosition({ ...ended, observations: [] }, "1941-08-31", true),
    ).toBeUndefined();
    expect(movementDates([ended])).toEqual([a.date, b.date, termination.date]);
  });
});
