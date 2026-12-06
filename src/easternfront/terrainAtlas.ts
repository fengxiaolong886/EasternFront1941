import type {
  ExpressionSpecification,
  ImageSourceSpecification,
  LayerSpecification,
  SourceSpecification,
} from "maplibre-gl";
import { MAPTERHORN_ELEVATION_SOURCE } from "@/modules/maplibreview/mapTerrain";

export const elevationBands = [
  { minimum: -12000, label: "低于 100 米", color: "#f6efd7" },
  { minimum: 100, label: "100–200 米", color: "#ebd8a9" },
  { minimum: 200, label: "200–400 米", color: "#d8bc89" },
  { minimum: 400, label: "400–800 米", color: "#bd9264" },
  { minimum: 800, label: "800–1500 米", color: "#966a4c" },
  { minimum: 1500, label: "1500 米以上", color: "#684b42" },
] as const;

export function elevationBandFor(meters: number | null) {
  if (meters === null || !Number.isFinite(meters)) return;
  const next = elevationBands.findIndex(({ minimum }) => minimum > meters);
  return next === -1
    ? elevationBands[elevationBands.length - 1]
    : elevationBands[next - 1];
}

export const elevationRamp = [
  "interpolate",
  ["linear"],
  ["elevation"],
  elevationBands[0].minimum,
  elevationBands[0].color,
  ...elevationBands
    .slice(1)
    .flatMap((band, i) => [
      band.minimum - 10,
      elevationBands[i]!.color,
      band.minimum,
      band.color,
    ]),
] as ExpressionSpecification;

export const terrainExamples = [
  {
    name: "东欧平原",
    center: [34.7, 52.35],
    zoom: 7.2,
    detail: "杰斯纳河一带。河谷两侧可见低地与较缓的分水岭。",
  },
  {
    name: "波列西耶",
    center: [27.15, 52.05],
    zoom: 7.2,
    detail: "普里皮亚季河沿线。低平地势上分布着林地和湿地。",
  },
  {
    name: "喀尔巴阡山",
    center: [24.5, 48.35],
    zoom: 7.65,
    detail: "乌克兰喀尔巴阡山脉。棕色山脊、背阴坡和较浅的谷地相间。",
  },
] as const;

export const coverLayers = ["atlas-cover", "atlas-woodland", "atlas-wetlands"] as const;
const coverBounds: ImageSourceSpecification["coordinates"] = [
  [17, 64],
  [49, 64],
  [49, 42],
  [17, 42],
];
export const coverPalette = {
  forest: "#497647",
  wetland: "#40938c",
  water: "#a9c6cb",
} as const;
const atlasDem: SourceSpecification = { ...MAPTERHORN_ELEVATION_SOURCE, maxzoom: 10 };

export const terrainSources: Record<string, SourceSpecification> = {
  "atlas-elevation-dem": atlasDem,
  "atlas-shadow-dem": { ...atlasDem },
  "atlas-regional-cover": {
    type: "image",
    url: import.meta.env.BASE_URL + "scenarios/images/eastern-front-cover.webp",
    coordinates: coverBounds,
  },
};

export const elevationLayers: LayerSpecification[] = [
  {
    id: "atlas-height",
    type: "color-relief",
    source: "atlas-elevation-dem",
    paint: { "color-relief-color": elevationRamp },
  },
  {
    id: "atlas-cover",
    type: "raster",
    source: "atlas-regional-cover",
    paint: {
      "raster-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.78, 8, 0.5, 10, 0],
    },
  },
];

export const atlasHillshade: LayerSpecification = {
  id: "atlas-hillshade",
  type: "hillshade",
  source: "atlas-shadow-dem",
  paint: {
    "hillshade-exaggeration": 0.58,
    "hillshade-illumination-anchor": "map",
    "hillshade-illumination-direction": 315,
    "hillshade-shadow-color": "#76614c",
    "hillshade-highlight-color": "#fffae8",
    "hillshade-accent-color": "#a69470",
  },
};
