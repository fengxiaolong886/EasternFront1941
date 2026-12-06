import { describe, expect, it } from "vitest";
import { strengthReferences } from "./strengthReference";
import { firstDate, type Unit } from "./history";

const unit: Unit = {
  id: "soviet-division",
  country: "苏联",
  name: "步兵师",
  role: "步兵",
  level: "师",
  parent: "army",
  date: firstDate,
  source: "test",
  locator: "test",
  grade: "B",
};
const units = new Map([
  ["army", { ...unit, id: "army", parent: "snw" }],
  ["snw", { ...unit, id: "snw" }],
]);

describe("historical strength references", () => {
  it("uses opening district arithmetic only on the opening date and changes the reference table on issue dates", () => {
    expect(
      strengthReferences(unit, "人员", firstDate, units).map(
        (entry) => entry.rows[0]![1],
      ),
    ).toEqual(["约 8,800–9,000 人", "14,483 人"]);
    expect(strengthReferences(unit, "人员", "1941-07-28", units)[0]?.rows[0]?.[1]).toBe(
      "14,483 人",
    );
    expect(strengthReferences(unit, "人员", "1941-07-29", units)[0]?.rows[0]?.[1]).toBe(
      "10,790 人",
    );
    expect(strengthReferences(unit, "人员", "1941-12-06", units)[0]?.rows[0]?.[1]).toBe(
      "约 11,700 人",
    );
  });

  it("uses type-specific templates and leaves unsupported formations empty", () => {
    expect(
      strengthReferences({ ...unit, role: "山地步兵" }, "装备", firstDate, units)[0]
        ?.rows,
    ).toContainEqual(["45 毫米反坦克炮", "8 门"]);
    expect(
      strengthReferences(
        { ...unit, level: "军", role: "机械化" },
        "装备",
        firstDate,
        units,
      )[0]?.rows,
    ).toContainEqual(["编制坦克", "1,031 辆"]);
    expect(
      strengthReferences({ ...unit, level: "团" }, "人员", "1941-07-29", units)[0]?.rows,
    ).toContainEqual(["编制人数", "2,695 人"]);
    expect(
      strengthReferences({ ...unit, level: "集团军" }, "人员", firstDate, units),
    ).toEqual([]);
  });
});
