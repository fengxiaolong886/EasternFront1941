<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue";
import { useResizeObserver, useThrottleFn } from "@vueuse/core";
import {
  Marker,
  LngLatBounds,
  type ExpressionSpecification,
  type GeoJSONSource,
  type Map,
} from "maplibre-gl";
import MaplibreMap from "@/modules/maplibreview/MaplibreMap.vue";
import { terrainElevationMeters } from "@/modules/maplibreview/mapTerrain";
import { useTerrainStore } from "@/stores/terrainStore";
import {
  terminationAt,
  terminationGlyph,
  unitTerminationLabel,
  type Campaign,
  type Point,
  type Unit,
  type UnitTermination,
} from "./history";
import { maps, overlays } from "./data";
import { theaterAtlas } from "./atlas";
import {
  coverLayers,
  coverPalette,
  elevationBandFor,
  elevationBands,
  terrainExamples,
} from "./terrainAtlas";
import { isOlderPosition, recentMovements, unitPosition } from "./movements";
import {
  echelonPriority,
  unitBadge,
  unitVisibleAtZoom,
  type FrontFrame,
} from "./mapHistory";
import { placeMapMarker, type MarkerBounds } from "./markerLayout";
import type { EstimateGroup, PositionEstimate } from "./estimatedPositions";

const props = defineProps<{
  units: Unit[];
  events: Campaign[];
  date: string;
  selected?: string;
  showOverlay: boolean;
  showScan: boolean;
  front?: FrontFrame;
  previousFront?: FrontFrame;
  showMovement: boolean;
  showOlderPositions: boolean;
  showAllEchelons: boolean;
  subordinates: ReadonlySet<string>;
  estimates: ReadonlyMap<string, PositionEstimate>;
  estimateGroups: ReadonlyMap<string, EstimateGroup>;
  showEstimates: boolean;
}>();
const emit = defineEmits<{
  select: [id: string];
  event: [id: string];
  estimate: [keys: string[]];
}>();
const map = shallowRef<Map>();
const mapElement = useTemplateRef("mapElement");
useResizeObserver(mapElement, () => map.value?.resize());
const zoom = ref(4.45);
const webglError = ref(false);
const hasTerrainPreference = localStorage.getItem("terrainEnabled") !== null;
const terrain = useTerrainStore();
if (!hasTerrainPreference) terrain.terrainEnabled = true;
const theater = { center: [28.4, 51.9], zoom: 4.45, rotation: 0 };
const markers = new globalThis.Map<
  string,
  { marker: Marker; symbol?: string; point: Point }
>();
const showCover = ref(true);
const sampledMeters = ref<number | null>(null);
const sampleBand = computed(() => elevationBandFor(sampledMeters.value));
const sampleLabel = computed(() => {
  if (sampledMeters.value === null) return "—";
  return Math.round(sampledMeters.value).toLocaleString("zh-CN") + " 米";
});
const area = shallowRef<(typeof terrainExamples)[number]>();
const legendOpen = ref(false);

const sampleAt = useThrottleFn((point: Point) => {
  sampledMeters.value =
    map.value && !terrain.terrainError ? terrainElevationMeters(map.value, point) : null;
}, 100);

function sampleCenter() {
  const center = map.value?.getCenter();
  if (center) sampleAt([center.lng, center.lat]);
}

function applyCoverVisibility() {
  for (const id of coverLayers) {
    if (map.value?.getLayer(id)) {
      map.value.setLayoutProperty(id, "visibility", showCover.value ? "visible" : "none");
    }
  }
}
watch(showCover, applyCoverVisibility);
watch(
  () => terrain.terrainEnabled,
  () => {
    sampledMeters.value = null;
  },
);

const scan = maps.find((item) => item.id === "wp19")!;

function redrawMarkers() {
  const current = map.value;
  if (!current) return;
  const shown = new Set<string>();
  const counters: {
    marker: Marker;
    point: Point;
    priority: number;
    estimate: boolean;
  }[] = [];
  function markerAt(
    key: string,
    point: Point,
    name: string,
    cls: string,
    click: () => void,
    badge?: ReturnType<typeof unitBadge>,
    positionDate?: string,
    ended?: UnitTermination,
    estimateLabel?: string,
  ) {
    shown.add(key);
    let entry = markers.get(key);
    const moved = entry && (entry.point[0] !== point[0] || entry.point[1] !== point[1]);
    if (!entry) {
      const button = document.createElement("button");
      button.type = "button";
      button.addEventListener("click", click);
      entry = {
        marker: new Marker({ element: button }).setLngLat(point).addTo(current!),
        point,
      };
      markers.set(key, entry);
    }
    const element = entry.marker.getElement();
    if (badge || estimateLabel) {
      const selected = cls === "ef-marker-selected";
      counters.push({
        marker: entry.marker,
        point,
        priority: selected ? 10 : badge ? echelonPriority(badge.echelon) : -1,
        estimate: !badge,
      });
    }
    if (moved) entry.marker.setLngLat(point);
    entry.point = point;
    element.classList.add("ef-marker");
    for (const modifier of ["ef-marker-selected", "ef-marker-carried", "ef-marker-event"])
      element.classList.toggle(modifier, cls === modifier);
    element.classList.toggle(
      "ef-marker-old",
      !ended && Boolean(positionDate && isOlderPosition(positionDate, props.date)),
    );
    element.classList.toggle("ef-marker-ended", !!ended);
    if (badge) {
      element.classList.add("ef-unit-marker", "ef-marker-" + badge.side);
      element.setAttribute("aria-pressed", String(cls === "ef-marker-selected"));
    }
    element.classList.toggle("ef-marker-estimate", !!estimateLabel);
    element.classList.toggle("ef-marker-estimate-group", !!estimateLabel && !badge);
    if (moved || positionDate !== props.date)
      element.classList.toggle(
        "ef-marker-arrived",
        !!moved && !estimateLabel && positionDate === props.date,
      );
    element.title = name;
    element.setAttribute("aria-label", name);
    element.setAttribute("data-record-date", positionDate ?? "");
    element.setAttribute("data-marker-key", key);
    if (ended) element.dataset.unitStatus = ended.status;
    else delete element.dataset.unitStatus;
    const symbol = badge
      ? [badge.title, badge.echelon, badge.role, ended?.status, estimateLabel].join("|")
      : (estimateLabel ?? "event");
    if (entry.symbol !== symbol) {
      entry.symbol = symbol;
      if (!badge) {
        if (estimateLabel) {
          const count = document.createElement("span");
          count.className = "ef-estimate-count";
          count.textContent = estimateLabel;
          element.replaceChildren(count);
        } else element.textContent = "◆";
      } else {
        const counter = document.createElement("span");
        counter.className = "ef-counter";
        counter.classList.toggle(
          "ef-counter-command",
          echelonPriority(badge.echelon) === 5,
        );
        const icon = document.createElement("span");
        icon.className = "ef-counter-icon ef-counter-icon-" + badge.role;
        const label = document.createElement("span");
        label.className = "ef-counter-label";
        const title = document.createElement("span");
        title.className = "ef-counter-title";
        title.textContent = badge.title;
        const echelon = document.createElement("span");
        echelon.className = "ef-counter-echelon";
        echelon.textContent = badge.echelon;
        label.append(title, echelon);
        counter.append(icon, label);
        if (ended || estimateLabel) {
          const end = document.createElement("span");
          end.className = "ef-counter-status";
          end.textContent = ended ? terminationGlyph(ended.status) : "估";
          counter.append(end);
        }
        element.replaceChildren(counter);
      }
    }
  }

  for (const unit of props.units) {
    if (
      !props.showAllEchelons &&
      unit.id !== props.selected &&
      !props.subordinates.has(unit.id) &&
      !unitVisibleAtZoom(unit.level, zoom.value)
    )
      continue;
    const ended = terminationAt(unit, props.date);
    const record = unitPosition(
      unit,
      props.date,
      props.showOlderPositions || unit.id === props.selected,
    );
    if (record)
      markerAt(
        "unit:" + unit.id,
        record.point,
        unit.country +
          " · " +
          unit.name +
          (ended ? " · " + unitTerminationLabel[ended.status] + " " + ended.date : "") +
          " · 位置记录 " +
          record.date,
        unit.id === props.selected
          ? "ef-marker-selected"
          : record.date < props.date
            ? "ef-marker-carried"
            : "",
        () => emit("select", unit.id),
        unitBadge(unit),
        record.date,
        ended,
      );
    else if (props.showEstimates && unit.id === props.selected) {
      const estimate = props.estimates.get(unit.id);
      if (estimate)
        markerAt(
          "inferred:" + unit.id,
          estimate.record.point,
          unit.name +
            " · 战区推定 · 依据" +
            estimate.basis.name +
            " " +
            estimate.record.date,
          "ef-marker-selected",
          () => emit("select", unit.id),
          unitBadge(unit),
          estimate.record.date,
          ended,
          "估",
        );
    }
  }
  if (props.showEstimates) {
    const clusters: { groups: EstimateGroup[]; x: number; y: number }[] = [];
    for (const group of props.estimateGroups.values()) {
      const { x, y } = current.project(group.record.point);
      const cluster = clusters.find(
        (item) => Math.abs(item.x - x) < 53 && Math.abs(item.y - y) < 32,
      );
      if (cluster) cluster.groups.push(group);
      else clusters.push({ groups: [group], x, y });
    }
    for (const { groups } of clusters) {
      const first = groups[0]!;
      const keys = groups.map((group) => group.key);
      const count = groups.reduce((sum, group) => sum + group.units.length, 0);
      const title =
        (groups.length > 1 ? "邻近战区" : first.record.place) +
        " · 推定 " +
        count +
        " 支部队";
      markerAt(
        "estimate-group:" + keys.join("|"),
        first.record.point,
        title,
        "",
        () => emit("estimate", keys),
        undefined,
        first.record.date,
        undefined,
        "+" + count,
      );
    }
  }
  for (const event of props.events)
    markerAt("event:" + event.id, event.point, event.title, "ef-marker-event", () =>
      emit("event", event.id),
    );
  for (const [key, entry] of markers) {
    if (shown.has(key)) continue;
    entry.marker.remove();
    markers.delete(key);
  }
  const occupied: MarkerBounds[] = [];
  const viewport = {
    x: 0,
    y: 0,
    width: current.getCanvas().clientWidth,
    height: current.getCanvas().clientHeight,
  };
  const placements = counters
    .sort((a, b) => b.priority - a.priority)
    .map(({ marker, point, estimate }) => {
      const element = marker.getElement();
      const offset = placeMapMarker(
        current.project(point),
        element.offsetWidth,
        element.offsetHeight,
        occupied,
        estimate,
        viewport,
      );
      return { marker, element, offset };
    });
  for (const {
    marker,
    element,
    offset: [x, y],
  } of placements) {
    const previous = marker.getOffset();
    if (x === previous.x && y === previous.y) continue;
    marker.setOffset([x, y]);
    element.classList.toggle("ef-marker-offset", x !== 0 || y !== 0);
    element.style.setProperty("--ef-leader-length", Math.hypot(x, y) + "px");
    element.style.setProperty("--ef-leader-angle", Math.atan2(-y, -x) + "rad");
    element.style.setProperty("--ef-anchor-x", -x + "px");
    element.style.setProperty("--ef-anchor-y", -y + "px");
  }
}
function redrawOverlays() {
  const current = map.value;
  if (!current) return;
  const segments = props.showMovement
    ? recentMovements(props.units, props.date, props.selected)
    : [];
  const source = current.getSource<GeoJSONSource>("ef-history");
  source?.setData({
    type: "FeatureCollection",
    features: [
      ...(
        [
          ["previous", props.previousFront],
          ["front", props.front],
        ] as const
      ).flatMap(([kind, frame]) =>
        props.showOverlay && frame
          ? [{ type: "Feature" as const, properties: { kind }, geometry: frame.geometry }]
          : [],
      ),
      ...(props.showOverlay
        ? overlays
            .filter(
              (overlay) =>
                overlay.geometry.type === "Polygon" &&
                overlay.date <= props.date &&
                overlay.end >= props.date,
            )
            .map((overlay) => ({
              type: "Feature" as const,
              properties: { kind: "pocket" },
              geometry: overlay.geometry,
            }))
        : []),
      ...segments.flatMap(({ unit, from, to }) => {
        const properties = {
          side: unit.country === "苏联" ? "soviet" : "axis",
          selected: unit.id === props.selected,
          background: !!props.selected && unit.id !== props.selected,
          dated: to.date === props.date,
          unitId: unit.id,
        };
        return [
          {
            type: "Feature" as const,
            properties: { ...properties, kind: "track" },
            geometry: {
              type: "LineString" as const,
              coordinates: [from.point, to.point],
            },
          },
          {
            type: "Feature" as const,
            properties: { ...properties, kind: "departure" },
            geometry: { type: "Point" as const, coordinates: from.point },
          },
        ];
      }),
    ],
  });
}

function onReady(current: Map) {
  map.value = current;
  zoom.value = current.getZoom();
  current.on("zoomend", () => {
    zoom.value = current.getZoom();
  });
  current.on("mousemove", ({ lngLat }) => sampleAt([lngLat.lng, lngLat.lat]));
  current.getCanvas().addEventListener("pointerleave", sampleCenter);
  current.on("moveend", sampleCenter);
  current.on("moveend", redrawMarkers);
  current.on("idle", () => {
    if (sampledMeters.value === null) sampleCenter();
  });
  const addHistory = () => {
    applyCoverVisibility();
    if (current.getSource("ef-history")) return;
    const [west, south, east, north] = scan.bounds!;
    current.addSource("ef-west-point-19", {
      type: "image",
      url: import.meta.env.BASE_URL + scan.registered!.slice(1),
      coordinates: [
        [west, north],
        [east, north],
        [east, south],
        [west, south],
      ],
    });
    current.addLayer(
      {
        id: "ef-west-point-19",
        type: "raster",
        source: "ef-west-point-19",
        layout: { visibility: props.showScan ? "visible" : "none" },
        paint: { "raster-opacity": 0.61 },
      },
      "atlas-cities",
    );
    current.addSource("ef-history", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
    current.addLayer({
      id: "ef-pocket",
      type: "fill",
      source: "ef-history",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": "#a64e31", "fill-opacity": 0.22 },
    });
    current.addLayer(
      {
        id: "ef-previous-front",
        type: "line",
        source: "ef-history",
        filter: ["==", ["get", "kind"], "previous"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#414d51",
          "line-opacity": 0.53,
          "line-width": 2.6,
          "line-dasharray": [2, 2],
        },
      },
      "atlas-cities",
    );
    current.addLayer(
      {
        id: "ef-front-halo",
        type: "line",
        source: "ef-history",
        filter: ["==", ["get", "kind"], "front"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#ffe5b5", "line-opacity": 0.91, "line-width": 8.4 },
      },
      "atlas-cities",
    );
    current.addLayer(
      {
        id: "ef-front",
        type: "line",
        source: "ef-history",
        filter: ["==", ["get", "kind"], "front"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#88382d", "line-width": 4.2 },
      },
      "atlas-cities",
    );
    const routeColor: ExpressionSpecification = [
      "case",
      ["==", ["get", "side"], "soviet"],
      "#a22f39",
      "#235578",
    ];
    for (const [side, color] of [
      ["soviet", "#a22f39"],
      ["axis", "#235578"],
    ]) {
      const icon = document.createElement("canvas");
      icon.width = 52;
      icon.height = 42;
      const ctx = icon.getContext("2d");
      if (!ctx || current.hasImage("ef-move-" + side)) continue;
      ctx.beginPath();
      ctx.moveTo(4, 5);
      ctx.lineTo(48, 21);
      ctx.lineTo(4, 37);
      ctx.lineTo(17, 21);
      ctx.closePath();
      ctx.lineJoin = "round";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "#fff5d8";
      ctx.fillStyle = color!;
      ctx.stroke();
      ctx.fill();
      current.addImage("ef-move-" + side, ctx.getImageData(0, 0, 36, 36), {
        pixelRatio: 2,
      });
    }
    current.addLayer(
      {
        id: "ef-pocket-outline",
        type: "line",
        source: "ef-history",
        filter: ["==", ["get", "kind"], "pocket"],
        paint: { "line-color": "#a64e31", "line-width": 2.3, "line-dasharray": [2, 1.6] },
      },
      "atlas-cities",
    );
    current.addLayer(
      {
        id: "ef-track-casing",
        type: "line",
        source: "ef-history",
        filter: ["==", ["get", "kind"], "track"],
        paint: {
          "line-color": "#fff9e9",
          "line-width": ["case", ["get", "selected"], 10, 6.6],
          "line-opacity": ["case", ["get", "background"], 0.48, 0.93],
        },
      },
      "atlas-cities",
    );
    current.addLayer(
      {
        id: "ef-track",
        type: "line",
        source: "ef-history",
        filter: ["==", ["get", "kind"], "track"],
        paint: {
          "line-color": routeColor,
          "line-width": ["case", ["get", "selected"], 5.6, 3.8],
          "line-opacity": [
            "case",
            ["get", "background"],
            0.38,
            ["any", ["get", "selected"], ["get", "dated"]],
            1,
            0.81,
          ],
          "line-dasharray": [2.8, 1.05],
        },
      },
      "atlas-cities",
    );
    current.addLayer(
      {
        id: "ef-track-departure",
        type: "circle",
        source: "ef-history",
        filter: ["==", ["get", "kind"], "departure"],
        paint: {
          "circle-radius": 3,
          "circle-color": "#fff9e9",
          "circle-stroke-color": routeColor,
          "circle-stroke-width": 1.5,
          "circle-opacity": ["case", ["get", "background"], 0.5, 1],
          "circle-stroke-opacity": ["case", ["get", "background"], 0.5, 1],
        },
      },
      "atlas-cities",
    );
    current.addLayer(
      {
        id: "ef-track-arrow",
        type: "symbol",
        source: "ef-history",
        filter: ["==", ["get", "kind"], "track"],
        layout: {
          "symbol-placement": "line-center",
          "icon-image": ["concat", "ef-move-", ["get", "side"]],
          "icon-size": ["case", ["get", "selected"], 1.2, 0.94],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "icon-rotation-alignment": "map",
          "icon-keep-upright": false,
        },
        paint: { "icon-opacity": ["case", ["get", "background"], 0.47, 1] },
      },
      "atlas-cities",
    );
    redrawMarkers();
    redrawOverlays();
  };
  current.on("click", "ef-track-arrow", (event) => {
    const id = event.features?.[0]?.properties.unitId;
    if (typeof id === "string") emit("select", id);
  });
  current.on("style.load", addHistory);
  if (current.isStyleLoaded()) addHistory();
  if (terrain.terrainEnabled) current.easeTo({ pitch: 46, duration: 0 });
}

watch(
  () => props.showScan,
  (visible) => {
    if (map.value?.getLayer("ef-west-point-19")) {
      map.value.setLayoutProperty(
        "ef-west-point-19",
        "visibility",
        visible ? "visible" : "none",
      );
    }
  },
);

function focus(point: Point, minimumZoom = 5.2) {
  map.value?.easeTo({
    center: point,
    zoom: Math.max(zoom.value, minimumZoom),
    duration: 550,
  });
}

function focusUnits(points: Point[]) {
  if (!points.length) return;
  const [first] = points;
  if (points.every(([x, y]) => x === first![0] && y === first![1])) {
    focus(first!, 7.2);
    return;
  }
  const bounds = new LngLatBounds();
  points.forEach((point) => bounds.extend(point));
  map.value?.fitBounds(bounds, { padding: 58, maxZoom: 8.5, duration: 550 });
}

function reset() {
  area.value = undefined;
  map.value?.easeTo({
    center: [28.4, 51.9],
    zoom: theater.zoom,
    bearing: 0,
    pitch: terrain.terrainEnabled ? 46 : 0,
  });
}

async function toggleTerrain() {
  terrain.terrainEnabled = !terrain.terrainEnabled;
  await nextTick();
  map.value?.easeTo({ pitch: terrain.terrainEnabled ? 46 : 0, duration: 600 });
}

function showTerrainExample(example: (typeof terrainExamples)[number]) {
  area.value = example;
  terrain.terrainEnabled = true;
  map.value?.easeTo({
    center: [example.center[0], example.center[1]],
    zoom: example.zoom,
    pitch: 53,
    bearing: 0,
    duration: 760,
  });
}

const supportsWebGL =
  typeof document !== "undefined" &&
  Boolean(document.createElement("canvas").getContext("webgl2"));
if (!supportsWebGL) webglError.value = true;
watch(
  () => [
    props.units,
    props.events,
    props.date,
    props.selected,
    props.showOlderPositions,
    props.showAllEchelons,
    props.subordinates,
    props.estimates,
    props.estimateGroups,
    props.showEstimates,
    zoom.value,
  ],
  redrawMarkers,
);
watch(
  () => [
    props.date,
    props.units,
    props.selected,
    props.showOverlay,
    props.front,
    props.previousFront,
    props.showMovement,
  ],
  redrawOverlays,
);
onBeforeUnmount(() => {
  map.value?.getCanvas().removeEventListener("pointerleave", sampleCenter);
  for (const entry of markers.values()) entry.marker.remove();
  markers.clear();
});
defineExpose({ focus, focusUnits, reset });
</script>

<template>
  <div ref="mapElement" class="ef-map">
    <MaplibreMap
      v-if="!webglError"
      class="ef-map-surface"
      basemap-id="eastern-front-atlas"
      :style-spec="theaterAtlas"
      projection="mercator"
      :initial-view="theater"
      @ready="onReady"
    />
    <p v-else class="ef-map-error" role="status">
      当前浏览器无法启动 WebGL 2。编制、事件和统计资料仍可浏览。
    </p>
    <div v-if="!webglError" class="ef-map-actions">
      <button type="button" :aria-pressed="terrain.terrainEnabled" @click="toggleTerrain">
        3D 地形
      </button>
      <button type="button" @click="reset">全战区</button>
    </div>
    <span v-if="terrain.terrainError" class="ef-map-alert" role="status"
      >在线高程暂不可用</span
    >
    <details
      v-if="!webglError"
      class="ef-terrain-panel"
      :open="legendOpen"
      @toggle="legendOpen = ($event.currentTarget as HTMLDetailsElement).open"
    >
      <summary>地形图例</summary>
      <div class="ef-terrain-panel-content">
        <div class="ef-height-title">
          <span>海拔 · 浅低深高</span>
          <span
            v-if="terrain.terrainEnabled"
            class="ef-height-readout"
            :title="sampleBand ? '海拔高程带：' + sampleBand.label : '等待可用高程数据'"
            >{{ sampleLabel }}</span
          >
        </div>
        <ul class="ef-elevation-key">
          <li v-for="band in elevationBands" :key="band.minimum">
            <i :style="{ backgroundColor: band.color }"></i>{{ band.label }}
          </li>
        </ul>
        <div class="ef-cover-key">
          <span><i :style="{ backgroundColor: coverPalette.forest }"></i>林地</span>
          <span><i :style="{ backgroundColor: coverPalette.wetland }"></i>湿地</span>
          <span><i :style="{ backgroundColor: coverPalette.water }"></i>水体</span>
        </div>
        <label class="ef-cover-setting"
          ><input v-model="showCover" type="checkbox" /> 显示林地和湿地（现代覆盖）</label
        >
        <a
          v-if="showCover"
          class="ef-cover-credit"
          href="https://doi.org/10.5281/zenodo.7254221"
          title="© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium"
          target="_blank"
          rel="noopener noreferrer"
          >ESA WorldCover 2021 · 数据来源</a
        >
        <label v-if="terrain.terrainEnabled" class="ef-height-scale">
          3D 垂直比例
          <select
            :value="terrain.exaggeration"
            @change="
              terrain.setExaggeration(Number(($event.target as HTMLSelectElement).value))
            "
          >
            <option
              v-if="![1, 2.5, 4].includes(terrain.exaggeration)"
              :value="terrain.exaggeration"
            >
              {{ terrain.exaggeration }} 倍
            </option>
            <option :value="1">1 倍</option>
            <option :value="2.5">2.5 倍</option>
            <option :value="4">4 倍</option>
          </select>
        </label>
        <div class="ef-terrain-examples" aria-label="地形示例">
          <button
            v-for="example in terrainExamples"
            :key="example.name"
            type="button"
            :aria-pressed="area?.name === example.name"
            @click="showTerrainExample(example)"
          >
            {{ example.name }}
          </button>
        </div>
        <p v-if="area" class="ef-terrain-area">{{ area.detail }}</p>
      </div>
    </details>
    <details class="ef-map-legend">
      <summary>地图图例</summary>
      <div class="ef-legend-items">
        <span class="ef-legend-faction ef-legend-axis">轴心国</span>
        <span class="ef-legend-faction ef-legend-soviet">苏联</span>
        <span>◆ 历史事件</span>
        <span v-if="showOverlay && front" class="ef-legend-line">所示战线</span>
        <span
          v-if="showOverlay && previousFront"
          class="ef-legend-line ef-legend-previous"
          >上一快照</span
        >
        <span v-if="showMovement">▶ 有据地点间的移动方向</span>
        <span v-if="showEstimates" class="ef-estimate-key">战区推定部队数</span>
        <span v-if="showOlderPositions" class="ef-legend-faction ef-legend-old"
          >较早位置</span
        >
        <span
          v-if="
            units.some((unit) => {
              const record = terminationAt(unit, date);
              return record && record.status !== 'withdrawn';
            })
          "
          class="ef-legend-ended"
          >× 被歼、沉没或撤编</span
        >
        <span
          v-if="units.some((unit) => terminationAt(unit, date)?.status === 'withdrawn')"
          class="ef-legend-ended"
          >↗ 调离东线</span
        >
        <span v-if="showScan">史图 © 西点数字历史中心</span>
      </div>
    </details>
  </div>
</template>
