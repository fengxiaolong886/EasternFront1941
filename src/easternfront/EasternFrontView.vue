<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  ref,
  useTemplateRef,
  watch,
} from "vue";
import { useTitle } from "@vueuse/core";
import { useRoute, useRouter } from "vue-router";
import {
  campaigns,
  commanders,
  fronts,
  historicalImages,
  maps,
  overlays,
  sourceById,
  sources,
  units,
} from "./data";
import {
  dateAt,
  dayAt,
  firstDate,
  lastDate,
  lastDay,
  lastRecord,
  strengthAsOf,
  terminationAt,
  unitAt,
  terminationGlyph,
  unitTerminationLabel,
} from "./history";
import { frontForDate, nextFrontDate, subordinateUnitIds } from "./mapHistory";
import { estimatedPositions, groupEstimates } from "./estimatedPositions";
import {
  knownPositions,
  isOlderPosition,
  movementDates,
  recentMovements,
  recentPositionDays,
  unitPosition,
} from "./movements";
import EvidenceLink from "./EvidenceLink.vue";
import CommanderPortrait from "./CommanderPortrait.vue";
import DetailTabs from "./DetailTabs.vue";
import HistoricalImages from "./HistoricalImages.vue";
import HistoricalMap from "./HistoricalMap.vue";
import LossesPanel from "./LossesPanel.vue";
import StrengthReference from "./StrengthReference.vue";
import UnitOverview from "./UnitOverview.vue";
import UnitTree from "./UnitTree.vue";

const ForcesPage = defineAsyncComponent(() => import("./ForcesPage.vue"));
const EquipmentPage = defineAsyncComponent(() => import("./EquipmentPage.vue"));

useTitle("东线 1941 · Eastern Front 1941", {
  restoreOnUnmount: (originalTitle) => originalTitle,
});
const route = useRoute();
const router = useRouter();
const panel = computed(() =>
  route.name === "eastern-losses"
    ? "losses"
    : route.name === "eastern-sources"
      ? "sources"
      : route.name === "eastern-forces"
        ? "forces"
        : route.name === "eastern-equipment"
          ? "equipment"
          : "map",
);
const offset = ref(0);
const date = computed(() => dateAt(offset.value));
const validDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  value >= firstDate &&
  value <= lastDate &&
  dateAt(dayAt(value)) === value;
const playbackSpeed = ref(2);
type PlaybackMode = "days" | "fronts" | "movements";
const mode = ref<PlaybackMode>();
const compareFronts = ref(true);
const showOverlay = ref(true);
const showScan = ref(false);
const showMovement = ref(true);
const showOlderPositions = ref(true);
const showAllEchelons = ref(false);
const wideDetail = ref(false);
const showEstimates = ref(true);
const unitSearch = ref("");
const expanded = ref(new Set(["gn", "gc", "gs", "snw", "sw", "ssw", "so", "ss"]));
const unitId = ref<string>();
const selectedEstimateKeys = ref<string[]>([]);
const followedUnitId = ref<string>();
const campaignId = ref(campaigns[0]!.id);
const map = useTemplateRef("map");
const detailPanel = useTemplateRef("detail-panel");
const unitTabs = [
  { id: "overview", label: "概览" },
  { id: "organization", label: "编制" },
  { id: "command", label: "指挥官" },
  { id: "personnel", label: "人员" },
  { id: "equipment", label: "装备" },
  { id: "movement", label: "轨迹" },
  { id: "sources", label: "史料" },
];
const estimateTabs = [
  { id: "units", label: "部队" },
  { id: "sources", label: "史料" },
];
const campaignTabs = [
  { id: "overview", label: "概览" },
  { id: "movements", label: "动态" },
  { id: "images", label: "影像" },
  { id: "sources", label: "史料" },
];
const currentUnits = computed(() =>
  units.filter((unit) => unit.date <= date.value).map((unit) => unitAt(unit, date.value)),
);
const byParent = computed(() =>
  currentUnits.value.reduce<Record<string, typeof units>>((grouped, unit) => {
    (grouped[unit.parent ?? unit.country] ??= []).push(unit);
    return grouped;
  }, {}),
);
const unit = computed(() => currentUnits.value.find((u) => u.id === unitId.value));
const subordinates = computed(() => subordinateUnitIds(currentUnits.value, unitId.value));
const estimates = computed(() => estimatedPositions(units, date.value));
const estimateGroups = computed(() =>
  groupEstimates(currentUnits.value, estimates.value),
);
const activeEstimateGroups = computed(() =>
  showEstimates.value
    ? selectedEstimateKeys.value.flatMap((key) => {
        const group = estimateGroups.value.get(key);
        return group ? [group] : [];
      })
    : [],
);
const estimate = computed(() =>
  unitId.value ? estimates.value.get(unitId.value) : undefined,
);
const estimatedUnits = computed(
  () => new Set(showEstimates.value ? estimates.value.keys() : []),
);
const positionedUnits = computed(
  () =>
    new Set(
      currentUnits.value
        .filter((entry) => unitPosition(entry, date.value, true))
        .map((entry) => entry.id),
    ),
);
const subordinatePositions = computed(() =>
  currentUnits.value.flatMap((entry) => {
    if (!subordinates.value.has(entry.id)) return [];
    const record = unitPosition(entry, date.value, showOlderPositions.value);
    const inferred = showEstimates.value
      ? estimates.value.get(entry.id)?.record
      : undefined;
    const point = (record ?? inferred)?.point;
    return point ? [point] : [];
  }),
);
const termination = computed(() => terminationAt(unit.value, date.value));
const archiveDate = computed(() => termination.value?.date ?? date.value);
const observation = computed(
  () => unit.value && unitPosition(unit.value, date.value, true),
);
const positions = computed(() =>
  knownPositions(unit.value?.observations, archiveDate.value),
);
const allMovementDates = movementDates(units);
const selectedMovementDates = computed(() =>
  movementDates(units.filter((entry) => entry.id === unitId.value)),
);
const routeDates = computed(() =>
  followedUnitId.value ? selectedMovementDates.value : allMovementDates,
);
const latestMoves = computed(() =>
  recentMovements(currentUnits.value, date.value).slice(0, 5),
);
const availableCampaigns = computed(() =>
  campaigns.filter((event) => event.date <= date.value),
);
const recentCampaign = computed(() => lastRecord(availableCampaigns.value, date.value));
const campaign = computed(
  () =>
    availableCampaigns.value.find((c) => c.id === campaignId.value) ??
    recentCampaign.value,
);
const unitImages = computed(() =>
  historicalImages.filter(
    (image) => image.units?.includes(unitId.value ?? "") && image.date <= date.value,
  ),
);
const campaignImages = computed(() =>
  historicalImages.filter((image) => image.campaigns.includes(campaign.value?.id ?? "")),
);
const officers = computed(() =>
  termination.value
    ? []
    : commanders.filter(
        (c) =>
          c.unit === unit.value?.id &&
          c.start <= date.value &&
          (!c.end || c.end >= date.value),
      ),
);
const oldOfficers = computed(() =>
  commanders
    .filter(
      (c) =>
        c.unit === unit.value?.id &&
        (termination.value ? c.start <= archiveDate.value : c.end && c.end < date.value),
    )
    .sort((a, b) => b.start.localeCompare(a.start)),
);
const detailKey = computed(
  () =>
    unitId.value ?? (activeEstimateGroups.value.length ? "estimate" : campaign.value?.id),
);
watch(detailKey, resetDetailScroll);
const frontFrame = computed(() => frontForDate(fronts, date.value));
const activeOverlay = computed(() =>
  overlays.filter(
    (item) =>
      item.geometry.type === "Polygon" &&
      item.date <= date.value &&
      item.end >= date.value,
  ),
);
const observedCount = computed(
  () => currentUnits.value.filter((u) => lastRecord(u.observations, date.value)).length,
);
const endedCount = computed(
  () => currentUnits.value.filter((entry) => terminationAt(entry, date.value)).length,
);
const countries = computed(() => [
  ...new Set(currentUnits.value.map((unit) => unit.country)),
]);
const matches = computed(() => {
  const query = unitSearch.value.trim().toLocaleLowerCase();
  if (!query) return [];
  return currentUnits.value.filter((item) => {
    const ended = terminationAt(item, date.value);
    return [
      item.name,
      item.country,
      item.level,
      item.role,
      ended ? "终结 " + unitTerminationLabel[ended.status] : "",
    ].some((value) => value.toLocaleLowerCase().includes(query));
  });
});
const number = new Intl.NumberFormat("zh-CN");
const strength = computed(() => strengthAsOf(unit.value?.strength, archiveDate.value));

function values(kind: string) {
  return strength.value.current.filter((record) => record.kind === kind);
}
function earlierValues(kind: string) {
  return strength.value.archive.filter((record) => record.kind === kind);
}
function resetDetailScroll() {
  if (detailPanel.value) detailPanel.value.scrollTop = 0;
}
function setDate(value: string) {
  if (validDate(value)) offset.value = dayAt(value);
}
function jumpToDate(value: string) {
  mode.value = undefined;
  setDate(value);
}
function changeForcesDate(value: string) {
  if (!validDate(value)) return;
  jumpToDate(value);
  void router.replace({ name: "eastern-forces", query: { ...route.query, date: value } });
}
function showPosition(item: (typeof positions.value)[number]) {
  jumpToDate(item.date);
  map.value?.focus(item.point);
}
function step(amount: number) {
  offset.value = Math.min(lastDay, Math.max(0, offset.value + amount));
}
function selectUnit(id: string) {
  if (followedUnitId.value && followedUnitId.value !== id) mode.value = undefined;
  unitId.value = id;
  selectedEstimateKeys.value = [];
  let entry = currentUnits.value.find((u) => u.id === id);
  const visited = new Set<string>();
  while (entry && !visited.has(entry.id)) {
    visited.add(entry.id);
    expanded.value.add(entry.id);
    entry = currentUnits.value.find((u) => u.id === entry?.parent);
  }
  const point =
    observation.value ?? (showEstimates.value ? estimate.value?.record : undefined);
  if (point) map.value?.focus(point.point);
}
function openEstimateGroup(keys: string[]) {
  mode.value = undefined;
  unitId.value = undefined;
  selectedEstimateKeys.value = keys;
  const first = activeEstimateGroups.value[0];
  if (first) map.value?.focus(first.record.point);
}
function toggleUnit(id: string) {
  if (expanded.value.has(id)) expanded.value.delete(id);
  else expanded.value.add(id);
}
function selectEvent(id: string, jump: boolean) {
  const event = campaigns.find((item) => item.id === id);
  if (!event) return;
  if (jump) jumpToDate(event.date);
  if (followedUnitId.value) mode.value = undefined;
  campaignId.value = event.id;
  unitId.value = undefined;
  selectedEstimateKeys.value = [];
  map.value?.focus(event.point);
}
function nextMovementDate() {
  return routeDates.value.find((value) => value > date.value);
}
function showMovementFrame(value: string) {
  setDate(value);
  if (followedUnitId.value) {
    const entry = units.find((item) => item.id === followedUnitId.value);
    const point = entry && unitPosition(entry, value, true);
    if (point)
      map.value?.focus(
        point.point,
        entry?.level === "师" || entry?.level === "军" ? 7 : 5.2,
      );
  }
}
function togglePlay(kind: PlaybackMode, follow?: string) {
  if (mode.value === kind && followedUnitId.value === follow) {
    mode.value = undefined;
    return;
  }
  followedUnitId.value = follow;
  if (kind === "fronts") {
    showOverlay.value = true;
    unitId.value = undefined;
    map.value?.reset();
    if (!nextFrontDate(fronts, date.value)) offset.value = 0;
  } else if (kind === "movements") {
    const first = routeDates.value[0];
    if (!first) return;
    showMovement.value = true;
    if (!follow) {
      unitId.value = undefined;
      map.value?.reset();
    }
    if (date.value < first || !nextMovementDate()) showMovementFrame(first);
  } else if (offset.value === lastDay) {
    offset.value = 0;
  }
  mode.value = kind;
}
function jumpToFront(value: string) {
  mode.value = undefined;
  showOverlay.value = true;
  setDate(value);
  map.value?.reset();
}
let timer: number | undefined;
watch([mode, playbackSpeed, followedUnitId], ([play, speed]) => {
  window.clearInterval(timer);
  if (play === "days") timer = window.setInterval(() => step(1), 1000 / speed);
  if (play === "fronts")
    timer = window.setInterval(() => {
      const next = nextFrontDate(fronts, date.value);
      if (next) setDate(next);
      if (!next || !nextFrontDate(fronts, next)) mode.value = undefined;
    }, 1400);
  if (play === "movements")
    timer = window.setInterval(() => {
      const next = nextMovementDate();
      if (next) showMovementFrame(next);
      if (!next || !nextMovementDate()) mode.value = undefined;
    }, 1300);
});
watch(offset, (value) => {
  if (value === lastDay) mode.value = undefined;
  campaignId.value = recentCampaign.value?.id ?? "";
});
watch(mode, (value) => {
  if (!value) followedUnitId.value = undefined;
});
watch(panel, (value) => {
  if (value !== "map") mode.value = undefined;
});
watch(
  () => route.query.date,
  (value) => {
    if (typeof value === "string") setDate(value);
  },
  { immediate: true },
);
onBeforeUnmount(() => window.clearInterval(timer));
function openLossesForDate() {
  void router.push({ name: "eastern-losses", query: { date: date.value } });
}
</script>

<template>
  <div class="ef-app" lang="zh-CN">
    <header class="ef-header">
      <RouterLink class="ef-brand" :to="{ name: 'eastern-front' }"
        ><b>东线 1941</b><span>Eastern Front 1941</span></RouterLink
      >
      <nav aria-label="主导航">
        <RouterLink
          :to="{ name: 'eastern-front', query: { date } }"
          :aria-current="panel === 'map' ? 'page' : undefined"
          >战场地图</RouterLink
        >
        <RouterLink
          :to="{ name: 'eastern-forces', query: { date } }"
          :aria-current="panel === 'forces' ? 'page' : undefined"
          >部队编制</RouterLink
        >
        <RouterLink
          :to="{ name: 'eastern-equipment', query: { date } }"
          :aria-current="panel === 'equipment' ? 'page' : undefined"
          >装备对比</RouterLink
        >
        <RouterLink
          :to="{ name: 'eastern-losses' }"
          :aria-current="panel === 'losses' ? 'page' : undefined"
          >战争损耗</RouterLink
        >
        <RouterLink
          :to="{ name: 'eastern-sources', query: { date } }"
          :aria-current="panel === 'sources' ? 'page' : undefined"
          >史料目录</RouterLink
        >
      </nav>
      <RouterLink class="ef-editor" to="/scenario/demo-eastern-front-1941"
        >打开 ORBAT 编辑器 ↗</RouterLink
      >
    </header>

    <template v-if="panel === 'map'">
      <main class="ef-workspace" :class="{ 'ef-workspace-wide': wideDetail }">
        <aside class="ef-sidebar">
          <h2>军事编制</h2>
          <p class="ef-subtle">
            {{ currentUnits.length }} 个编制条目 · {{ observedCount }} 个累计有位置记录
            <template v-if="showEstimates"> · {{ estimates.size }} 个战区推定</template>
            <template v-if="endedCount"> · {{ endedCount }} 个已终结</template>
          </p>
          <label class="ef-unit-search">
            <span>搜索部队</span
            ><input v-model="unitSearch" type="search" placeholder="名称、国家或类型" />
          </label>
          <div v-if="unitSearch.trim()" class="ef-unit-matches">
            <p v-if="!matches.length">该日期没有符合条件的编制记录。</p>
            <button
              v-for="entry in matches"
              :key="entry.id"
              type="button"
              @click="selectUnit(entry.id)"
            >
              {{ entry.name
              }}<small
                >{{ entry.country }} · {{ entry.level
                }}<template v-if="terminationAt(entry, date)"> · 已终结</template></small
              >
            </button>
          </div>
          <section
            v-for="country in unitSearch.trim() ? [] : countries"
            :key="country"
            class="ef-country"
          >
            <h3 :class="country === '苏联' ? 'ef-soviet' : 'ef-german'">{{ country }}</h3>
            <UnitTree
              :units="byParent[country] ?? []"
              :by-parent="byParent"
              :selected="unitId"
              :expanded="expanded"
              :date="date"
              :depth="0"
              @select="selectUnit"
              @toggle="toggleUnit"
            />
          </section>
        </aside>

        <section class="ef-map-container" aria-label="三维战场地图">
          <HistoricalMap
            ref="map"
            :units="currentUnits"
            :events="availableCampaigns"
            :date="date"
            :selected="unitId"
            :show-overlay="showOverlay"
            :front="frontFrame.current"
            :previous-front="compareFronts ? frontFrame.previous : undefined"
            :show-scan="showScan"
            :show-movement="showMovement"
            :show-older-positions="showOlderPositions"
            :show-all-echelons="showAllEchelons"
            :subordinates="subordinates"
            :estimates="estimates"
            :estimate-groups="estimateGroups"
            :show-estimates="showEstimates"
            @select="selectUnit"
            @estimate="openEstimateGroup"
            @event="selectEvent($event, false)"
          />
          <details class="ef-overlay-toggle">
            <summary>地图图层</summary>
            <div class="ef-layer-options">
              <label><input v-model="showOverlay" type="checkbox" /> 战线与包围圈</label>
              <label v-if="showOverlay"
                ><input v-model="compareFronts" type="checkbox" /> 对照上一快照</label
              >
              <label
                ><input v-model="showScan" type="checkbox" /> 配准史图 · 西点第 19
                图</label
              >
              <label><input v-model="showMovement" type="checkbox" /> 部队移动方向</label>
              <label :title="`保留超过 ${recentPositionDays} 天未更新的最后已知位置`"
                ><input v-model="showOlderPositions" type="checkbox" />
                显示较早位置</label
              >
              <label title="在全战区视角也显示有位置档案的军、师、旅、团、营">
                <input v-model="showAllEchelons" type="checkbox" /> 显示下级军标
              </label>
              <label title="按最近可考的编制关系和部署记录归入战区">
                <input v-model="showEstimates" type="checkbox" /> 显示推定位置
              </label>
            </div>
          </details>
          <div v-if="showOverlay && frontFrame.current" class="ef-front-status">
            <div :key="frontFrame.current.id" class="ef-front-heading">
              <span>战线快照 · {{ frontFrame.current.date }}</span>
              <strong :title="frontFrame.current.note">{{ frontFrame.current.title }}</strong>
              <span v-if="frontFrame.current.estimate">估计战线</span>
            </div>
            <span v-if="date !== frontFrame.current.date">沿用这一期史料</span>
            <a
              :href="
                frontFrame.current.mapUrl || sourceById[frontFrame.current.source]?.url
              "
              target="_blank"
              rel="noopener noreferrer"
              >查看史料 ↗</a
            >
          </div>
        </section>

        <aside ref="detail-panel" class="ef-detail" aria-label="战场资料">
          <div class="ef-detail-tools">
            <button
              type="button"
              :aria-pressed="wideDetail"
              @click="wideDetail = !wideDetail"
            >
              {{ wideDetail ? "恢复栏宽" : "加宽资料栏" }}
            </button>
          </div>
          <div :key="detailKey">
            <template v-if="unit">
              <div class="ef-detail-top">
                <span>{{ unit.country }} · {{ unit.level }}</span
                ><button
                  type="button"
                  @click="
                    mode = undefined;
                    unitId = undefined;
                  "
                >
                  返回事件
                </button>
              </div>
              <h2>{{ unit.name }}</h2>
              <p>
                {{ unit.role
                }}<template v-if="unit.parent">
                  ·
                  <button
                    class="ef-inline"
                    type="button"
                    @click="selectUnit(unit.parent!)"
                  >
                    {{ currentUnits.find((u) => u.id === unit?.parent)?.name }}
                  </button></template
                >
              </p>
              <p v-if="termination" class="ef-brief-status">
                {{ terminationGlyph(termination.status) }}
                {{ unitTerminationLabel[termination.status] }} · {{ termination.date }}
              </p>
              <p class="ef-location-brief" v-if="observation || estimate">
                <strong>{{ observation?.place ?? estimate?.record.place }}</strong>
                <small>{{
                  observation ? "位置记录 " + observation.date : "C · 战区推定"
                }}</small>
              </p>
              <p v-else class="ef-subtle">位置待核</p>
              <DetailTabs
                v-slot="{ active, selectTab }"
                :tabs="unitTabs"
                label="部队资料"
                @change="resetDetailScroll"
              >
                <template v-if="active === 'overview'">
                  <UnitOverview
                    :officer="officers[0] ?? (termination ? oldOfficers[0] : undefined)"
                    :ended="!!termination"
                    :personnel="values('人员')[0]"
                    :equipment="values('装备')[0]"
                  />
                  <section v-if="byParent[unit.id]?.length" class="ef-overview-branch">
                    <h3>直属部队</h3>
                    <ul>
                      <li v-for="entry in byParent[unit.id]!.slice(0, 3)" :key="entry.id">
                        <button
                          class="ef-inline"
                          type="button"
                          @click="selectUnit(entry.id)"
                        >
                          {{ entry.name }}
                        </button>
                      </li>
                    </ul>
                    <button type="button" @click="selectTab('organization', true)">
                      查看下级编制（{{ subordinates.size }}）
                    </button>
                  </section>
                </template>
                <section v-if="active === 'sources' && termination">
                  <h3>编制终结依据</h3>
                  <EvidenceLink :evidence="termination" />
                  <template
                    v-if="
                      termination.administrativeEnd &&
                      termination.administrativeEnd.date <= date
                    "
                  >
                    <p>正式撤销编制 {{ termination.administrativeEnd.date }}</p>
                    <EvidenceLink :evidence="termination.administrativeEnd" />
                  </template>
                </section>
                <section
                  v-if="active === 'organization' && byParent[unit.id]?.length"
                  class="ef-subordinate-branch"
                >
                  <div class="ef-subordinate-heading">
                    <h3>下级部队</h3>
                    <button
                      v-if="subordinatePositions.length"
                      type="button"
                      @click="map?.focusUnits(subordinatePositions)"
                    >
                      定位下级
                    </button>
                  </div>
                  <p class="ef-subtle">
                    {{ subordinates.size }} 个下级单位 ·
                    {{ subordinatePositions.length }} 个在地图显示
                  </p>
                  <UnitTree
                    :units="byParent[unit.id]!"
                    :by-parent="byParent"
                    :selected="unitId"
                    :expanded="expanded"
                    :depth="0"
                    :date="date"
                    :positioned-units="positionedUnits"
                    :estimated-units="estimatedUnits"
                    @select="selectUnit"
                    @toggle="toggleUnit"
                  />
                </section>
                <section v-if="active === 'sources' && (observation || estimate)">
                  <h3>位置依据</h3>
                  <template v-if="observation">
                    <p>{{ observation.place }} · 记录于 {{ observation.date }}</p>
                    <p v-if="termination" class="ef-subtle">
                      地图标记保留在最后有据位置。
                    </p>
                    <p
                      v-else-if="isOlderPosition(observation.date, date)"
                      class="ef-subtle"
                    >
                      最后已知位置，所选日期的部署仍待核实。
                    </p>
                    <EvidenceLink :evidence="observation" />
                  </template>
                  <div v-else-if="estimate" class="ef-inferred-detail">
                    <p>
                      <span class="ef-confidence ef-confidence-estimate"
                        >C · 战区推定</span
                      >
                      {{ estimate.record.place }}
                    </p>
                    <p>
                      按{{ estimate.historical ? "历史隶属关系下的" : ""
                      }}{{ estimate.scope.name }}辖区归位。依据{{ estimate.basis.name }}于
                      {{ estimate.record.date }} 的部署记录。
                    </p>
                    <p class="ef-subtle">
                      适合查看编制在战区中的大致分布。该部队的具体驻地仍待核。
                    </p>
                    <EvidenceLink :evidence="estimate.record" />
                  </div>
                </section>
                <section v-if="active === 'movement'">
                  <h3>{{ termination ? "位置与结局" : "移动过程" }}</h3>
                  <button
                    v-if="selectedMovementDates.length > 1"
                    type="button"
                    @click="togglePlay('movements', unit.id)"
                  >
                    {{ followedUnitId ? "暂停本部队" : "播放本部队" }}
                  </button>
                  <ol class="ef-move-log">
                    <li v-for="item in positions" :key="item.date">
                      <button class="ef-inline" type="button" @click="showPosition(item)">
                        <time :datetime="item.date">{{ item.date }}</time>
                        {{ item.place }}
                      </button>
                      <EvidenceLink :evidence="item" />
                    </li>
                  </ol>
                  <p v-if="positions.length > 1" class="ef-subtle">
                    箭头连接已收录地点。沿途路线和每日行程仍待查证。
                  </p>
                  <p v-else class="ef-subtle">截至所选日期的移动过程待核。</p>
                </section>
                <section v-if="active === 'sources' && unitImages.length">
                  <h3>历史影像</h3>
                  <HistoricalImages :images="unitImages" />
                </section>
                <section v-if="active === 'command'">
                  <p v-if="!officers.length && !termination">所选日期的任职资料待核。</p>
                  <p v-if="termination && !oldOfficers.length">终结前的任职资料待核。</p>
                  <div v-for="officer in officers" :key="officer.name">
                    <strong>{{ officer.name }}</strong>
                    <p>
                      {{ officer.rank }} · {{ officer.start
                      }}{{
                        officer.end
                          ? officer.end === officer.start
                            ? "（当日档案）"
                            : " 至 " + officer.end
                          : "（已核记录起点）"
                      }}
                    </p>
                    <p>{{ officer.bio }}</p>
                    <CommanderPortrait :officer="officer" />
                    <EvidenceLink :evidence="officer" />
                  </div>
                  <details v-if="oldOfficers.length" :open="!!termination">
                    <summary>
                      {{ termination ? "终结前的任职记录" : "较早的任职记录" }}
                    </summary>
                    <div
                      v-for="officer in oldOfficers"
                      :key="officer.name + officer.start"
                    >
                      <p>
                        {{ officer.name }} · {{ officer.rank }} · {{ officer.start
                        }}<template v-if="officer.end && officer.end !== officer.start">
                          至 {{ officer.end }}</template
                        >
                      </p>
                      <p>{{ officer.bio }}</p>
                      <EvidenceLink :evidence="officer" />
                    </div>
                  </details>
                </section>
                <template v-for="kind in ['人员', '装备']" :key="kind">
                  <section
                    v-if="active === (kind === '人员' ? 'personnel' : 'equipment')"
                  >
                    <p v-if="termination && values(kind).length" class="ef-subtle">
                      部队终结前的档案数值。
                    </p>
                    <div
                      v-for="record in values(kind)"
                      :key="record.name"
                      class="ef-strength"
                    >
                      <p>
                        <b>{{ record.name }}</b><strong>{{
                          number.format(record.value)
                        }}</strong>
                      </p>
                      <small
                        >{{ record.dateBasis === "reference" ? "资料基准日" : "记录于" }}
                        {{ record.date }}</small
                      >
                      <EvidenceLink :evidence="record" />
                    </div>
                    <StrengthReference
                      :unit="unit"
                      :kind="kind"
                      :date="archiveDate"
                      :has-records="!!values(kind).length"
                    />
                    <details v-if="earlierValues(kind).length">
                      <summary>其他{{ kind }}档案与不同说法</summary>
                      <div
                        v-for="record in earlierValues(kind)"
                        :key="record.date + record.name + record.source"
                        class="ef-strength"
                      >
                        <p>
                          <b>{{ record.name }}</b><strong>{{
                            number.format(record.value)
                          }}</strong>
                        </p>
                        <small
                          >{{
                            record.dateBasis === "reference" ? "资料基准日" : "记录于"
                          }}
                          {{ record.date }}</small
                        >
                        <EvidenceLink :evidence="record" />
                      </div>
                    </details>
                  </section>
                </template>
                <section v-if="active === 'organization'">
                  <h3>编制与变化</h3>
                  <p>编制来源日期 {{ unit.date }}</p>
                  <div
                    v-for="change in (unit.changes ?? []).filter(
                      (entry) => entry.date <= date,
                    )"
                    :key="change.date"
                  >
                    <p>{{ change.date }} · {{ change.detail }}</p>
                    <EvidenceLink :evidence="change" />
                  </div>
                </section>
                <section v-if="active === 'sources'">
                  <h3>编制来源</h3>
                  <EvidenceLink :evidence="unit" />
                </section>
                <section
                  v-if="
                    active === 'organization' &&
                    unit.supply?.some((report) => report.date <= archiveDate)
                  "
                >
                  <h3>补给档案</h3>
                  <div
                    v-for="report in unit.supply.filter(
                      (record) => record.date <= archiveDate,
                    )"
                    :key="report.date + report.source"
                  >
                    <p>{{ report.date }} · {{ report.detail }}</p>
                    <EvidenceLink :evidence="report" />
                  </div>
                </section>
              </DetailTabs>
            </template>
            <template v-else-if="activeEstimateGroups.length">
              <div class="ef-detail-top">
                <span class="ef-confidence ef-confidence-estimate">C · 战区推定</span>
                <button type="button" @click="selectedEstimateKeys = []">返回事件</button>
              </div>
              <h2>战区推定部队</h2>
              <DetailTabs
                v-slot="{ active }"
                :tabs="estimateTabs"
                label="战区推定资料"
                @change="resetDetailScroll"
              >
                <section
                  v-for="group in activeEstimateGroups"
                  :key="group.key"
                  class="ef-estimate-members"
                >
                  <h3>{{ group.record.place }} · {{ group.units.length }} 支</h3>
                  <template v-if="active === 'sources'">
                    <p>
                      依据{{ group.basis.name }}于 {{ group.record.date }} 的部署记录。
                    </p>
                    <EvidenceLink :evidence="group.record" />
                  </template>
                  <ul v-else>
                    <li v-for="entry in group.units" :key="entry.id">
                      <button type="button" @click="selectUnit(entry.id)">
                        <b>{{ entry.name }}</b><small
                          >{{ entry.country }} · {{ entry.level }}</small
                        >
                      </button>
                    </li>
                  </ul>
                </section>
              </DetailTabs>
            </template>
            <template v-else-if="campaign">
              <div class="ef-detail-top">
                <span>历史事件</span
                ><time :datetime="campaign.date">{{ campaign.date }}</time>
              </div>
              <h2>{{ campaign.title }}</h2>
              <DetailTabs
                v-slot="{ active }"
                :tabs="campaignTabs"
                label="战役资料"
                @change="resetDetailScroll"
              >
                <template v-if="active === 'overview'">
                  <p>{{ campaign.detail }}</p>
                  <section v-if="campaign.units?.length">
                    <h3>已录入的相关部队</h3>
                    <ul>
                      <li v-for="id in campaign.units" :key="id">
                        <button class="ef-inline" type="button" @click="selectUnit(id)">
                          {{ currentUnits.find((entry) => entry.id === id)?.name }}
                        </button>
                      </li>
                    </ul>
                  </section>
                  <button class="ef-loss-link" type="button" @click="openLossesForDate">
                    查看截至本日的损耗
                  </button>
                </template>
                <section v-if="active === 'movements'">
                  <h3>近期部队移动</h3>
                  <p v-if="!latestMoves.length" class="ef-subtle">近期移动记录待核。</p>
                  <ul v-else class="ef-move-log">
                    <li v-for="{ unit: entry, from, to } in latestMoves" :key="entry.id">
                      <button
                        class="ef-inline"
                        type="button"
                        @click="selectUnit(entry.id)"
                      >
                        {{ entry.country }} · {{ entry.name }}
                      </button>
                      <p>{{ from.place }} → {{ to.place }}</p>
                      <small>{{ from.date }} 至 {{ to.date }}</small>
                    </li>
                  </ul>
                </section>
                <template v-if="active === 'images'">
                  <HistoricalImages
                    v-if="campaignImages.length"
                    :images="campaignImages"
                  />
                  <p v-else class="ef-subtle">该战役的影像仍待收录。</p>
                </template>
                <section v-if="active === 'sources'">
                  <h3>战役来源</h3>
                  <EvidenceLink :evidence="campaign" />
                  <template v-if="showOverlay">
                    <template v-if="frontFrame.current">
                      <p>
                        {{ frontFrame.current.title }} · {{ frontFrame.current.date }}
                      </p>
                      <EvidenceLink :evidence="frontFrame.current" />
                    </template>
                    <div v-for="overlay in activeOverlay" :key="overlay.id">
                      <p>{{ overlay.title }}</p>
                      <EvidenceLink :evidence="overlay" />
                    </div>
                  </template>
                  <p v-if="showScan" class="ef-subtle">
                    第 19 图覆盖 6 月 22 日至 8 月 25
                    日。叠加图用地名配准，仅供战区尺度对照。
                  </p>
                  <ul class="ef-map-links">
                    <li v-for="item in maps" :key="item.id">
                      <a :href="item.url" target="_blank" rel="noopener noreferrer"
                        >{{ item.title }} ↗</a
                      >
                    </li>
                  </ul>
                </section>
              </DetailTabs>
            </template>
          </div>
        </aside>
      </main>
      <section class="ef-timeline" aria-label="历史时间轴">
        <div class="ef-controls">
          <button type="button" class="ef-front-play" @click="togglePlay('fronts')">
            {{ mode === "fronts" ? "暂停战线" : "播放战线" }}
          </button>
          <button type="button" @click="togglePlay('days')">
            {{ mode === "days" ? "暂停逐日" : "逐日播放" }}
          </button>
          <button type="button" @click="togglePlay('movements')">
            {{ mode === "movements" && !followedUnitId ? "暂停部队" : "播放部队" }}
          </button>
          <button
            type="button"
            :disabled="offset === 0"
            @click="step(-1)"
            aria-label="前一天"
          >
            ‹
          </button>
          <button
            type="button"
            :disabled="offset === lastDay"
            @click="step(1)"
            aria-label="后一天"
          >
            ›
          </button>
          <label
            >查看日期
            <input
              type="date"
              :value="date"
              :min="firstDate"
              :max="lastDate"
              @change="jumpToDate(($event.target as HTMLInputElement).value)"
          /></label>
          <label
            >速度
            <select v-model.number="playbackSpeed">
              <option :value="1">1 日/秒</option>
              <option :value="2">2 日/秒</option>
              <option :value="5">5 日/秒</option>
              <option :value="10">10 日/秒</option>
            </select></label
          >
        </div>
        <div v-if="showOverlay" class="ef-front-dates" aria-label="战线快照日期">
          <button
            v-for="frame in fronts"
            :key="frame.id"
            type="button"
            :title="frame.title"
            :aria-label="'战线快照 ' + frame.date + ' ' + frame.title"
            :aria-current="frame.id === frontFrame.current?.id ? 'date' : undefined"
            @click="jumpToFront(frame.date)"
          >
            {{ frame.date.slice(5) }}
          </button>
        </div>
        <div class="ef-range">
          <input
            v-model.number="offset"
            type="range"
            :min="0"
            :max="lastDay"
            aria-label="历史时间轴日期"
            :aria-valuetext="date"
            @input="mode = undefined"
          />
          <div class="ef-campaigns">
            <button
              v-for="event in campaigns"
              :key="event.id"
              type="button"
              :class="{ 'ef-active-event': campaign?.id === event.id }"
              :title="event.date"
              @click="selectEvent(event.id, true)"
            >
              {{ event.title }}
            </button>
          </div>
        </div>
      </section>
    </template>

    <ForcesPage
      v-else-if="panel === 'forces'"
      :date="date"
      @update:date="changeForcesDate"
    />
    <EquipmentPage v-else-if="panel === 'equipment'" />
    <LossesPanel
      v-else-if="panel === 'losses'"
      :key="String(route.query.date)"
      :through="
        typeof route.query.date === 'string' && validDate(route.query.date)
          ? route.query.date
          : undefined
      "
    />
    <main v-else class="ef-sources">
      <h2>史料目录</h2>
      <p>可信度 A 为原始档案，B 为可靠研究或汇编，C 为估算，U 为未知或存在较大争议。</p>
      <article v-for="source in sources" :key="source.id">
        <h3>
          <a :href="source.url" target="_blank" rel="noopener noreferrer"
            >{{ source.title }} ↗</a
          >
        </h3>
        <p>{{ source.kind }} · {{ source.note }}</p>
      </article>
    </main>
  </div>
</template>

<style src="./eastern-front.css"></style>
