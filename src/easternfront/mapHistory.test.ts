import { symbolCode, unitAt, unitTerminationLabel, type Unit } from "./history";
import { describe, expect, it } from "vitest";
import {
  frontForDate,
  nextFrontDate,
  subordinateUnitIds,
  unitBadge,
  unitVisibleAtZoom,
} from "./mapHistory";
describe("front line snapshots", () => {
  const frames = [{ date: "1941-06-22" }, { date: "1941-08-25" }, { date: "1941-12-05" }];
  it("carries the recorded line through a gap without reading future positions", () => {
    expect(frontForDate(frames, "1941-06-21")).toEqual({});
    expect(frontForDate(frames, "1941-08-24")).toEqual({ current: frames[0] });
    expect(frontForDate(frames, "1941-08-26")).toEqual({
      current: frames[1],
      previous: frames[0],
    });
  });
  it("advances only to strictly later archival dates and stops at the last one", () => {
    expect(nextFrontDate(frames, "1941-08-01")).toBe("1941-08-25");
    expect(nextFrontDate(frames, "1941-12-05")).toBeUndefined();
  });
  it("uses Chinese echelons and identifies each side and its branch", () => {
    expect(
      unitBadge({
        name: "第2装甲集群",
        level: "装甲集群",
        role: "装甲",
        country: "德国",
      }),
    ).toEqual({ title: "2", echelon: "装甲集群", role: "armour", side: "axis" });
    expect(
      unitBadge({ name: "第16集团军", level: "集团军", role: "步兵", country: "苏联" }),
    ).toEqual({ title: "16", echelon: "集团军", role: "infantry", side: "soviet" });
    expect(
      unitBadge({ name: "第8机械化军", level: "军", role: "机械化", country: "苏联" })
        .echelon,
    ).toBe("军");
  });
  it("reveals lower echelons as the viewer zooms and resolves nested subordinates", () => {
    expect(unitVisibleAtZoom("团", 6)).toBe(false);
    expect(unitVisibleAtZoom("团", 7.2)).toBe(true);
    expect(unitVisibleAtZoom("师", 6.2)).toBe(true);
    expect(unitVisibleAtZoom("旅", 6.2)).toBe(false);
    expect(unitVisibleAtZoom("旅", 6.7)).toBe(true);
    expect(
      subordinateUnitIds(
        [
          { id: "army" },
          { id: "corps", parent: "army" },
          { id: "division", parent: "corps" },
          { id: "other" },
        ],
        "army",
      ),
    ).toEqual(new Set(["corps", "division"]));
  });
});

it("labels the air and naval branches and clears an earlier chain of command", () => {
  const corps: Unit = {
    id: "air",
    name: "第8航空军",
    level: "军",
    role: "航空兵",
    country: "德国",
    date: "1941-06-22",
    parent: "fleet",
    source: "archive",
    locator: "RL 8",
    grade: "B",
    changes: [
      {
        date: "1941-12-01",
        parent: "",
        source: "archive",
        locator: "RL 8",
        grade: "B",
        detail: "独立代管",
      },
    ],
  };
  const fleet: Unit = {
    ...corps,
    name: "红旗波罗的海舰队",
    level: "舰队",
    role: "海军",
    country: "苏联",
  };
  expect(unitBadge(corps).role).toBe("aviation");
  expect(unitBadge(fleet)).toMatchObject({ title: "波罗的海", role: "naval" });
  expect(symbolCode(corps).slice(4, 6)).toBe("01");
  expect(symbolCode(fleet).slice(4, 6)).toBe("30");
  expect(unitAt(corps, "1941-11-30").parent).toBe("fleet");
  expect(unitAt(corps, "1941-12-01").parent).toBeUndefined();
});

it("shows individual ship names and keeps ship markers for closer zoom levels", () => {
  const ship: Unit = {
    id: "kirov",
    name: "基洛夫号轻巡洋舰",
    level: "舰艇",
    role: "海军",
    country: "苏联",
    date: "1941-06-22",
    source: "archive",
    locator: "舰历",
    grade: "B",
  };
  expect(unitBadge(ship)).toMatchObject({ title: "基洛夫号", role: "naval" });
  expect(symbolCode(ship).slice(4, 6)).toBe("30");
  expect(unitVisibleAtZoom("舰艇", 5)).toBe(false);
  expect(unitVisibleAtZoom("舰艇", 7)).toBe(true);
  expect(unitTerminationLabel.sunk).toBe("沉没");
});
