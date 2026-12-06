<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { losses } from "./data";
import {
  dayAt,
  firstDate,
  groupLossSeries,
  lastDate,
  visibleLosses,
  type Loss,
} from "./history";
import EvidenceLink from "./EvidenceLink.vue";

const keys = {
  country: "国家",
  campaign: "战役",
  level: "部队层级",
  unit: "部队",
  category: "类别",
  metric: "指标",
  basis: "统计口径",
} as const;
const filter = reactive({
  country: "",
  campaign: "",
  level: "",
  unit: "",
  category: "",
  metric: "",
  basis: "",
});
const props = defineProps<{ through?: string }>();
const start = ref(firstDate);
const end = ref(props.through ?? lastDate);
const selected = ref("");
const rows = computed(() => visibleLosses(losses, end.value, filter, start.value));
const options = (key: keyof typeof keys) => [
  ...new Set(
    losses.map((row) => row[key]).filter((value): value is string => Boolean(value)),
  ),
];
const groups = computed(() => groupLossSeries(rows.value));
const formatter = new Intl.NumberFormat("zh-CN");
const count = (row: Loss) => Number(row.count);
function graph(series: Loss[]) {
  const max = Math.max(...series.map(count), 1);
  const minDay = dayAt(series[0]!.end);
  const span = Math.max(1, dayAt(series.at(-1)!.end) - minDay);
  return series.map((row) => ({
    row,
    x: 42 + ((dayAt(row.end) - minDay) / span) * 280,
    y: 81 - (count(row) / max) * 62,
  }));
}
function reveal(id: string) {
  selected.value = id;
  requestAnimationFrame(() => {
    const row = document.getElementById("loss-" + id);
    row?.scrollIntoView({ block: "nearest" });
    row?.focus({ preventScroll: true });
  });
}
</script>

<template>
  <section class="ef-losses" aria-label="战争损耗">
    <h2>战争损耗</h2>
    <p>
      各图使用各自刻度。月度数值为当月记录，同起始日的连续记录按各截止日展示。日期筛选只显示完整落入区间的记录。
    </p>
    <div class="ef-filters">
      <label
        >记录起始日 <input v-model="start" type="date" :min="firstDate" :max="end"
      /></label>
      <label
        >记录截止日 <input v-model="end" type="date" :min="start" :max="lastDate"
      /></label>
      <button
        type="button"
        @click="
          start = firstDate;
          end = lastDate;
          Object.keys(keys).forEach((key) => (filter[key as keyof typeof keys] = ''));
        "
      >
        重置筛选
      </button>
      <label v-for="(label, key) in keys" :key="key"
        >{{ label }}
        <select v-model="filter[key]" :aria-label="label">
          <option value="">全部</option>
          <option v-for="option in options(key)" :key="option">{{ option }}</option>
        </select>
      </label>
    </div>
    <p role="status">
      {{ rows.length ? rows.length + " 条史料记录" : "该条件下暂无史料记录。" }}
    </p>
    <div class="ef-charts">
      <article v-for="series in groups" :key="series[0].id" class="ef-chart">
        <h3>{{ series[0].country }} · {{ series[0].metric }}</h3>
        <p>
          {{ series[0].campaign
          }}<template v-if="series[0].unit"> · {{ series[0].unit }}</template> ·
          {{ series[0].basis }}
        </p>
        <svg
          v-if="series.length > 1"
          viewBox="0 0 360 108"
          role="img"
          :aria-label="
            series[0].metric + (series[0].period === 'monthly' ? '月度记录' : '累计记录')
          "
        >
          <path d="M42 12V81H327" stroke="currentColor" opacity=".35" fill="none" />
          <polyline
            :points="
              graph(series)
                .map((item) => item.x + ',' + item.y)
                .join(' ')
            "
            stroke="var(--ef-accent)"
            fill="none"
            stroke-width="2"
          />
          <template v-for="{ row, x, y } in graph(series)" :key="row.id">
            <circle :cx="x" :cy="y" r="5" fill="var(--ef-accent)" />
            <text
              :x="x"
              :y="y - 7"
              text-anchor="middle"
              font-size="10"
              fill="currentColor"
            >
              {{ formatter.format(count(row)) }}
            </text>
            <text :x="x" y="99" text-anchor="middle" font-size="10" fill="currentColor">
              {{ row.period === "monthly" ? row.end.slice(0, 7) : row.end.slice(5) }}
            </text>
          </template>
        </svg>
        <div class="ef-chart-records">
          <button
            v-for="row in series"
            :key="row.id"
            type="button"
            @click="reveal(row.id)"
          >
            {{ row.end }} · {{ formatter.format(count(row)) }}
          </button>
        </div>
      </article>
    </div>
    <div v-if="rows.length" class="ef-table-wrap">
      <table>
        <thead>
          <tr>
            <th>统计区间</th>
            <th>国家</th>
            <th>战役与层级</th>
            <th>指标</th>
            <th>数值</th>
            <th>口径和来源</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in rows"
            :id="'loss-' + row.id"
            :key="row.id"
            tabindex="-1"
            :class="{ 'ef-highlight': selected === row.id }"
          >
            <td>{{ row.start }} 至 {{ row.end }}</td>
            <td>{{ row.country }}</td>
            <td>{{ row.campaign }} · {{ row.unit || row.level }}</td>
            <td>{{ row.metric }}</td>
            <td>{{ formatter.format(count(row)) }}</td>
            <td>
              {{ row.basis
              }}<EvidenceLink :evidence="{ ...row, estimate: row.estimate === '是' }" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
