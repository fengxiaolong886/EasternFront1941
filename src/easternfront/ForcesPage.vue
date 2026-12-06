<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { commanders, units } from "./data";
import {
  dateAt,
  dayAt,
  evidenceGrades,
  evidenceUncertainty,
  firstDate,
  lastDate,
  strengthAsOf,
  terminationAt,
  unitAt,
  terminationGlyph,
  unitTerminationLabel,
  type Evidence,
  type Unit,
} from "./history";
import EvidenceLink from "./EvidenceLink.vue";
import CommanderPortrait from "./CommanderPortrait.vue";
import DetailTabs from "./DetailTabs.vue";
import StrengthReference from "./StrengthReference.vue";
import UnitOverview from "./UnitOverview.vue";
import UnitTree from "./UnitTree.vue";

const props = defineProps<{ date: string }>();
const emit = defineEmits<{ "update:date": [value: string] }>();
const query = ref("");
const expanded = ref(new Set<string>());
const searchCollapsed = ref(new Set<string>());
const selected = ref<string>();
const numbers = new Intl.NumberFormat("zh-CN");
const detailTabs = [
  { id: "overview", label: "概览" },
  { id: "command", label: "指挥官" },
  { id: "personnel", label: "人员" },
  { id: "equipment", label: "装备" },
  { id: "sources", label: "史料" },
];
const sides = [
  { name: "轴心国", countries: ["德国", "罗马尼亚"], class: "axis" },
  { name: "苏联", countries: ["苏联"], class: "soviet" },
];
const datedUnits = computed(() =>
  units.filter((unit) => unit.date <= props.date).map((unit) => unitAt(unit, props.date)),
);
const byId = computed(() => new Map(datedUnits.value.map((unit) => [unit.id, unit])));
const textQuery = computed(() =>
  query.value.trim().normalize("NFKC").toLocaleLowerCase(),
);
const matches = computed(() =>
  textQuery.value
    ? datedUnits.value.filter((unit) =>
        [
          unit.name,
          unit.country,
          unit.role,
          unit.level,
          ...commanders
            .filter((person) => person.unit === unit.id && person.start <= props.date)
            .map((person) => person.name),
        ].some((value) =>
          value.normalize("NFKC").toLocaleLowerCase().includes(textQuery.value),
        ),
      )
    : datedUnits.value,
);

const lineage = computed(() => {
  const shown = new Set<string>();
  const branches = new Set<string>();
  for (const unit of matches.value) {
    let entry: Unit | undefined = unit;
    while (entry && !shown.has(entry.id)) {
      shown.add(entry.id);
      if (entry.parent) branches.add(entry.parent);
      entry = entry.parent ? byId.value.get(entry.parent) : undefined;
    }
  }
  return { shown, branches };
});
const tree = computed(() => {
  const grouped: Record<string, Unit[]> = {};
  for (const unit of datedUnits.value) {
    if (!lineage.value.shown.has(unit.id)) continue;
    const key = unit.parent && byId.value.has(unit.parent) ? unit.parent : unit.country;
    (grouped[key] ??= []).push(unit);
  }
  return grouped;
});
const openNodes = computed(() =>
  textQuery.value
    ? new Set(
        [...expanded.value, ...lineage.value.branches].filter(
          (id) => !searchCollapsed.value.has(id),
        ),
      )
    : expanded.value,
);
const activeUnit = computed(() =>
  selected.value ? byId.value.get(selected.value) : undefined,
);
const termination = computed(() => terminationAt(activeUnit.value, props.date));
const asOf = computed(() => termination.value?.date ?? props.date);
const appointments = computed(() =>
  commanders
    .filter(
      (person) => person.unit === activeUnit.value?.id && person.start <= asOf.value,
    )
    .sort((a, b) => b.start.localeCompare(a.start)),
);
const latestAppointments = computed(() =>
  termination.value
    ? []
    : appointments.value.filter((person) =>
        person.end === person.start
          ? person.start === asOf.value
          : !person.end || person.end >= asOf.value,
      ),
);
const priorAppointments = computed(() =>
  appointments.value.filter((person) => !latestAppointments.value.includes(person)),
);
function label(evidence: Evidence) {
  const uncertainty = evidenceUncertainty(evidence);
  if (uncertainty === "unconfirmed") return "未证实或有争议";
  const grade = evidenceGrades[evidence.grade] ?? "可信度未定";
  return uncertainty === "estimate" && evidence.grade !== "C" ? grade + " · 估计" : grade;
}

const strengthGroups = computed(() =>
  ["人员", "装备"].map((kind) => {
    const { current, archive } = strengthAsOf(
      activeUnit.value?.strength?.filter((record) => record.kind === kind),
      asOf.value,
    );
    return { kind, latest: current, history: archive };
  }),
);

function changeDate(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return;
  const day = event.target.value;
  if (day >= firstDate && day <= lastDate && dateAt(dayAt(day)) === day)
    emit("update:date", day);
  else event.target.value = props.date;
}

function toggle(id: string) {
  if (textQuery.value && lineage.value.branches.has(id)) {
    if (searchCollapsed.value.has(id)) searchCollapsed.value.delete(id);
    else searchCollapsed.value.add(id);
    return;
  }
  if (expanded.value.has(id)) expanded.value.delete(id);
  else expanded.value.add(id);
}

function selectUnit(id: string) {
  selected.value = id;
  let ancestor = byId.value.get(id)?.parent;
  while (ancestor) {
    expanded.value.add(ancestor);
    ancestor = byId.value.get(ancestor)?.parent;
  }
}

function roots() {
  return new Set(datedUnits.value.filter((unit) => !unit.parent).map((unit) => unit.id));
}

watch(
  datedUnits,
  () => {
    if (activeUnit.value) return;
    const primary =
      datedUnits.value.find((unit) => unit.id === "gn") ?? datedUnits.value[0];
    selected.value = primary?.id;
  },
  { immediate: true },
);
watch(textQuery, () => searchCollapsed.value.clear());
expanded.value = roots();
</script>

<template>
  <main class="forces-page" aria-labelledby="forces-title">
    <header class="forces-header">
      <div>
        <h1 id="forces-title">部队编制</h1>
        <p>按日期查阅双方的指挥关系、人员与装备档案。</p>
      </div>
      <label class="forces-date"
        >档案日期
        <input
          type="date"
          :min="firstDate"
          :max="lastDate"
          :value="date"
          @change="changeDate"
        />
      </label>
    </header>
    <div class="forces-filters">
      <label
        >搜索编制
        <input v-model="query" type="search" placeholder="部队、国家或指挥官姓名" />
      </label>
      <button
        type="button"
        :disabled="!!textQuery"
        @click="expanded = new Set(datedUnits.map((u) => u.id))"
      >
        展开全部
      </button>
      <button type="button" :disabled="!!textQuery" @click="expanded = new Set()">
        折叠全部
      </button>
    </div>
    <p v-if="textQuery" class="forces-results" aria-live="polite">
      找到 {{ matches.length }} 支部队。
    </p>
    <div class="forces-layout">
      <div class="forces-trees">
        <section
          v-for="side in sides"
          :key="side.name"
          class="forces-side"
          :class="side.class"
        >
          <header>
            <h2>{{ side.name }}</h2>
            <small
              >{{
                matches.filter((unit) => side.countries.includes(unit.country)).length
              }}
              支部队</small
            >
          </header>
          <div v-for="country in side.countries" :key="country" class="forces-country">
            <h3 v-if="side.countries.length > 1">{{ country }}</h3>
            <UnitTree
              v-if="tree[country]?.length"
              :units="tree[country]!"
              :by-parent="tree"
              :selected="selected"
              :expanded="openNodes"
              :depth="0"
              :date="date"
              @toggle="toggle"
              @select="selectUnit"
            />
            <p v-else>该日期或搜索条件下无条目。</p>
          </div>
        </section>
      </div>
      <article
        v-if="activeUnit"
        :key="activeUnit.id"
        class="forces-detail"
        aria-label="部队档案"
      >
        <header class="forces-unit-header">
          <small
            >{{ activeUnit.country }} · {{ activeUnit.level }} ·
            {{ activeUnit.role }}</small
          >
          <h2>{{ activeUnit.name }}</h2>
          <p v-if="activeUnit.parent && byId.has(activeUnit.parent)">
            上级
            <button
              class="forces-link"
              type="button"
              @click="selectUnit(activeUnit.parent!)"
            >
              {{ byId.get(activeUnit.parent)?.name }}
            </button>
          </p>
          <p v-if="termination" class="forces-end">
            {{ terminationGlyph(termination.status) }}
            {{ unitTerminationLabel[termination.status] }} · {{ termination.date }}
          </p>
        </header>
        <DetailTabs v-slot="{ active }" :tabs="detailTabs" label="部队档案栏目">
          <UnitOverview
            v-if="active === 'overview'"
            :officer="
              latestAppointments[0] ?? (termination ? priorAppointments[0] : undefined)
            "
            :ended="!!termination"
            :personnel="strengthGroups[0]?.latest[0]"
            :equipment="strengthGroups[1]?.latest[0]"
          />
          <section v-if="active === 'command'">
            <p v-if="!appointments.length">任职资料待核。</p>
            <p v-else-if="!latestAppointments.length && !termination">
              本日的任职资料待核。可查阅早期记录。
            </p>
            <div
              v-for="person in latestAppointments"
              :key="person.name + person.start"
              class="forces-person"
            >
              <strong>{{ person.name }}</strong> <span>{{ person.rank }}</span>
              <p>
                {{ person.start
                }}<template v-if="person.end && person.end !== person.start">
                  至 {{ person.end }}</template
                >
              </p>
              <p>{{ person.bio }}</p>
              <CommanderPortrait :officer="person" />
              <EvidenceLink :evidence="person" />
            </div>
            <details v-if="priorAppointments.length" :open="!!termination">
              <summary>
                {{ termination ? "终结前的任职记录" : "早期任职记录" }}（{{
                  priorAppointments.length
                }}）
              </summary>
              <div
                v-for="person in priorAppointments"
                :key="person.name + person.start"
                class="forces-person"
              >
                <strong>{{ person.name }}</strong> <span>{{ person.rank }}</span>
                <p>
                  {{ person.start
                  }}<template v-if="person.end && person.end !== person.start">
                    至 {{ person.end }}</template
                  >
                </p>
                <p>{{ person.bio }}</p>
                <CommanderPortrait :officer="person" />
                <EvidenceLink :evidence="person" />
              </div>
            </details>
          </section>
          <template v-for="group in strengthGroups" :key="group.kind">
            <section
              v-if="active === (group.kind === '人员' ? 'personnel' : 'equipment')"
            >
              <ul v-if="group.latest.length" class="forces-strength">
                <li v-for="record in group.latest" :key="record.name">
                  <details>
                    <summary>
                      <span
                        ><strong>{{ record.name }}</strong>
                        <small
                          >{{ record.dateBasis === "reference" ? "资料基准日 " : ""
                          }}{{ record.date }} · {{ label(record) }}</small
                        >
                      </span>
                      <b>{{ numbers.format(record.value) }}</b>
                    </summary>
                    <EvidenceLink :evidence="record" />
                  </details>
                </li>
              </ul>
              <StrengthReference
                :unit="activeUnit"
                :kind="group.kind"
                :date="asOf"
                :has-records="!!group.latest.length"
              />
              <details v-if="group.history.length" class="forces-older">
                <summary>其他档案与不同说法（{{ group.history.length }}）</summary>
                <div
                  v-for="record in group.history"
                  :key="record.name + record.date + record.source"
                  class="forces-person"
                >
                  <strong>{{ record.name }} · {{ numbers.format(record.value) }}</strong>
                  <p>
                    {{ record.dateBasis === "reference" ? "资料基准日 " : ""
                    }}{{ record.date }} · {{ label(record) }}
                  </p>
                  <EvidenceLink :evidence="record" />
                </div>
              </details>
            </section>
          </template>
          <section v-if="active === 'sources'">
            <h3>编制来源</h3>
            <EvidenceLink :evidence="activeUnit" />
            <EvidenceLink v-if="termination" :evidence="termination" />
          </section>
        </DetailTabs>
      </article>
    </div>
  </main>
</template>

<style scoped>
.forces-page {
  width: min(100%, 1460px);
  margin: 0 auto;
  padding: clamp(1rem, 3vw, 2.5rem);
}
.forces-header {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
  border-bottom: 1px solid #a7a093;
  padding-bottom: 1rem;
}
.forces-header h1 {
  font-size: clamp(1.85rem, 4vw, 2.8rem);
  margin: 0;
}
.forces-header p,
.forces-detail p {
  margin: 0.35rem 0;
  color: #625b50;
}
.forces-date,
.forces-filters label {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  font-weight: 650;
}
.forces-page input {
  background: #fffdf6;
  border: 1px solid #a69f91;
  color: #2d302a;
  padding: 0.45rem 0.55rem;
  border-radius: 4px;
  max-width: 100%;
}
.forces-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  padding: 1rem 0;
}
.forces-filters input {
  width: min(16rem, 55vw);
  font-weight: 400;
}
.forces-filters button {
  padding: 0.35rem 0.65rem;
}
.forces-results {
  margin: 0 0 0.75rem;
}
.forces-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(22rem, 1.16fr);
  gap: 1rem;
  align-items: start;
}
.forces-trees {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.7rem;
}
.forces-side,
.forces-detail {
  min-width: 0;
  border: 1px solid #c7c0b0;
  background: #fbf8ee;
  border-radius: 0.3rem;
  overflow: clip;
}
.forces-side header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.25rem;
  padding: 0.6rem 0.7rem;
  background: #e7ebec;
  color: #264e69;
}
.forces-side {
  max-height: min(68vh, 47rem);
  overflow: auto;
}
.forces-side > header {
  position: sticky;
  top: 0;
  z-index: 1;
}
.forces-side.soviet header {
  background: #f1e5dd;
  color: #913b38;
}
.forces-side h2,
.forces-country h3 {
  margin: 0;
  font-weight: 700;
}
.forces-side h2 {
  font-size: 1.05rem;
}
.forces-country {
  padding: 0.55rem 0.5rem;
}
.forces-country h3 {
  margin: 0 0.35rem;
  padding-bottom: 0.2rem;
  font-size: 0.78rem;
  color: #645e56;
  border-bottom: 1px solid #dad2c0;
}
.forces-country :deep(.ef-tree-name) {
  white-space: normal;
  text-align: left;
  line-height: 1.3;
  padding-block: 0.2rem;
  overflow-wrap: anywhere;
}
.forces-country :deep(.ef-tree-row) {
  padding-inline-start: calc(min(var(--depth), 5) * 0.45rem);
}
.forces-detail header {
  padding: 0.8rem 1rem;
}
.forces-unit-header {
  background: #eae6d7;
}
.forces-unit-header h2 {
  margin: 0.25rem 0;
  font-size: 1.45rem;
}
.forces-unit-header .forces-end {
  color: #913b38;
  font-weight: 700;
}
.forces-detail :deep(.ef-detail-tabs) {
  --ef-tab-background: #fbf8ee;
  margin-top: 0;
}
.forces-detail :deep(.ef-tab-list) {
  padding-inline: 0.75rem;
}
.forces-detail :deep(.ef-tab-panel) {
  padding-inline: 1rem;
}
.forces-link {
  text-decoration: underline;
  text-underline-offset: 2px;
}
.forces-detail summary {
  cursor: pointer;
}
.forces-person {
  padding: 0.45rem 0;
}
.forces-person span,
.forces-person p,
.forces-strength small {
  color: #625b50;
}
.forces-strength {
  list-style: none;
  margin: 0;
  padding: 0;
}
.forces-strength li + li {
  border-top: 1px solid #e5ddce;
}
.forces-strength summary {
  display: flex;
  justify-content: space-between;
  align-items: start;
  gap: 0.8rem;
  padding: 0.38rem 0;
}
.forces-strength summary b {
  font-variant-numeric: tabular-nums;
  text-align: right;
  padding-right: 0.2rem;
}
.forces-strength summary small {
  display: block;
}
.forces-strength details[open] {
  padding-bottom: 0.5rem;
}
.forces-strength details > :deep(.ef-evidence) {
  margin-left: 0.55rem;
}
.forces-older {
  margin-top: 0.65rem;
}
@media (max-width: 850px) {
  .forces-layout {
    grid-template-columns: 1fr;
  }
  .forces-side {
    max-height: 36vh;
  }
}
@media (max-width: 480px) {
  .forces-page {
    padding: 0.75rem;
  }
  .forces-trees {
    gap: 0.4rem;
  }
  .forces-side header {
    flex-wrap: wrap;
  }
}
</style>
