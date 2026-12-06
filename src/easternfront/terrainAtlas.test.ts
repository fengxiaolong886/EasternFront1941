import { describe, expect, it } from "vitest";
import { elevationBandFor, elevationRamp } from "./terrainAtlas";

describe("terrain atlas", () => {
  it("classifies actual metres at a shared legend boundary", () => {
    expect(elevationBandFor(-5)?.label).toBe("低于 100 米");
    expect(elevationBandFor(100)?.label).toBe("100–200 米");
    expect(elevationBandFor(800)?.label).toBe("800–1500 米");
    expect(elevationBandFor(2000)?.label).toBe("1500 米以上");
    expect(elevationBandFor(null)).toBeUndefined();
  });

  it("keeps DEM color stops ascending and aligned to the legend", () => {
    const thresholds = elevationRamp.slice(3).filter((_, index) => index % 2 === 0);
    expect(thresholds).toContain(100);
    expect(thresholds).toEqual([...thresholds].sort((a, b) => Number(a) - Number(b)));
  });
});
