import { csvParse } from "d3-dsv";
import unitsJson from "../../data/eastern-front-1941/units.json";
import eventsJson from "../../data/eastern-front-1941/historical-events.json";
import commandersJson from "../../data/eastern-front-1941/commanders.json";
import sourcesJson from "../../data/eastern-front-1941/sources.json";
import mapsJson from "../../data/eastern-front-1941/maps/index.json";
import imagesJson from "../../data/eastern-front-1941/media.json";
import frontsJson from "../../data/eastern-front-1941/maps/fronts.json";
import type { FrontFrame } from "./mapHistory";
import overlaysJson from "../../data/eastern-front-1941/maps/overlays.json";
import rawLosses from "../../data/eastern-front-1941/losses.csv?raw";
import type { Campaign, Commander, Evidence, Loss, Source, Unit } from "./history";

export const units = unitsJson as Unit[];
export const campaigns = eventsJson as Campaign[];
export const commanders = commandersJson as Commander[];
export interface HistoricalImage {
  id: string;
  title: string;
  description: string;
  date: string;
  campaigns: string[];
  units?: string[];
  source: string;
  credit: string;
  license: string;
  licenseUrl?: string;
}
export const historicalImages: HistoricalImage[] = imagesJson;
export const sources = sourcesJson as Source[];
export const sourceById = Object.fromEntries(
  sources.map((source) => [source.id, source]),
);
export const maps = mapsJson as (Evidence & {
  id: string;
  title: string;
  url: string;
  registered?: string;
  bounds?: [number, number, number, number];
})[];
export const overlays = overlaysJson as (Evidence & {
  id: string;
  date: string;
  end: string;
  title: string;
  geometry: GeoJSON.LineString | GeoJSON.Polygon;
})[];
export const fronts = frontsJson as FrontFrame[];
export const losses: Loss[] = csvParse(rawLosses, (row) => ({
  id: row.id!,
  start: row.start!,
  end: row.end!,
  country: row.country!,
  campaign: row.campaign!,
  level: row.level!,
  unit: row.unit || undefined,
  category: row.category!,
  metric: row.metric!,
  basis: row.basis!,
  period: row.period === "monthly" ? "monthly" : undefined,
  count: row.count!,
  source: row.source!,
  locator: row.locator!,
  grade: row.grade!,
  estimate: row.estimate!,
  note: row.note!,
}));
