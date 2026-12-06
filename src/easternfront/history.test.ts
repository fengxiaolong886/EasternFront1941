import { describe, expect, it } from "vitest";
import {
  dateAt,
  dayAt,
  groupLossSeries,
  lastRecord,
  strengthAsOf,
  visibleLosses,
  type Strength,
  type Loss,
} from "./history";

it("retains reports and estimates alongside verified strength without replacing it", () => {
  const verified: Strength = {
    name: "坦克",
    kind: "装备",
    value: 25,
    date: "1941-06-22",
    grade: "A",
    source: "a",
    locator: "33",
  };
  const unconfirmed: Strength = {
    ...verified,
    value: 50,
    date: "1941-06-23",
    grade: "U",
    uncertainty: "unconfirmed",
  };
  const estimate: Strength = {
    ...verified,
    name: "汽车",
    value: 72,
    date: "1941-06-24",
    grade: "C",
    uncertainty: "estimate",
  };
  expect(strengthAsOf([verified, unconfirmed, estimate], "1941-06-24")).toEqual({
    current: [verified, estimate],
    archive: [unconfirmed],
  });
  expect(strengthAsOf([verified, unconfirmed, estimate], "1941-06-22")).toEqual({
    current: [verified],
    archive: [],
  });
});

describe("historical dates and evidence", () => {
  it("keeps the full inclusive range across the year boundary", () => {
    expect(dateAt(0)).toBe("1941-06-22");
    expect(dateAt(dayAt("1942-01-07"))).toBe("1942-01-07");
    expect(dateAt(999)).toBe("1942-01-07");
  });
  it("returns only a dated observation on or before the requested date", () => {
    const records = [{ date: "1941-07-20" }, { date: "1941-06-22" }];
    expect(lastRecord(records, "1941-07-19")).toEqual(records[1]);
    expect(lastRecord(records, "1941-06-21")).toBeUndefined();
  });
  it("shows only fully elapsed loss intervals and preserves distinct series", () => {
    const base = {
      start: "1941-06-22",
      end: "1941-07-31",
      country: "德国",
      campaign: "全东线",
      level: "战区",
      category: "人员",
      metric: "阵亡",
      basis: "报告",
      count: "1",
      source: "a",
      locator: "1",
      grade: "B",
      estimate: "否",
      note: "",
      id: "a",
    };
    const later = { ...base, end: "1941-08-31", id: "b" };
    expect(visibleLosses([base, later], "1941-08-01", {})).toEqual([base]);
    expect(visibleLosses([base], "1941-08-01", { category: "装备" })).toEqual([]);
  });
});

it("groups compatible monthly losses without mixing other definitions or cumulative totals", () => {
  const july: Loss = {
    id: "july",
    start: "1941-07-01",
    end: "1941-07-31",
    country: "德国",
    campaign: "东线",
    level: "战区",
    category: "装备",
    metric: "飞机报废",
    basis: "战报统计",
    period: "monthly",
    count: "30",
    source: "a",
    locator: "表 1",
    grade: "B",
    estimate: "否",
    note: "",
  };
  const august = { ...july, id: "august", start: "1941-08-01", end: "1941-08-31" };
  const alternate = { ...august, id: "alt", basis: "含情况不明" };
  const otherTable = { ...august, id: "other", source: "b" };
  const cumulative = { ...july, id: "cumulative", period: undefined };
  expect(groupLossSeries([august, july, alternate, otherTable, cumulative])).toEqual([
    [july, august],
    [alternate],
    [otherTable],
    [cumulative],
  ]);
});
