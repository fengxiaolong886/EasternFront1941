<script setup lang="ts">
import { computed, ref } from "vue";
import equipmentJson from "../../data/eastern-front-1941/equipment.json";
import equipmentPhotos from "../../data/eastern-front-1941/equipment-gallery.json";
import EquipmentGallery, { type EquipmentPhoto } from "./EquipmentGallery.vue";
import { evidenceGrades } from "./history";

interface EquipmentSpec {
  value: string;
  source: number;
  note?: string;
  grade?: string;
}
interface EquipmentModel {
  id: string;
  category: string;
  country: string;
  name: string;
  variant: string;
  note?: string;
  sources: { title: string; url: string }[];
  specs: Partial<Record<string, EquipmentSpec>>;
}
const equipment: EquipmentModel[] = equipmentJson;
const galleries: Record<string, EquipmentPhoto[]> = equipmentPhotos;
const categories = [...new Set(equipment.map((model) => model.category))];
const category = ref(categories[0] ?? "");
const axisId = ref("");
const sovietId = ref("");
const models = computed(() =>
  equipment.filter((model) => model.category === category.value),
);
const axisModels = computed(() =>
  models.value.filter((model) => model.country !== "苏联"),
);
const sovietModels = computed(() =>
  models.value.filter((model) => model.country === "苏联"),
);
const chosen = computed(() => [
  axisModels.value.find((model) => model.id === axisId.value),
  sovietModels.value.find((model) => model.id === sovietId.value),
]);
const rows = computed(() => {
  const titles = new Set(
    chosen.value.flatMap((model) => Object.keys(model?.specs ?? {})),
  );
  return [...titles].map((title) => ({
    title,
    cells: chosen.value.map((model) => {
      const spec = model?.specs[title];
      return spec && { spec, source: model?.sources[spec.source] };
    }),
  }));
});

function chooseCategory(value: string) {
  category.value = value;
  axisId.value = axisModels.value[0]?.id ?? "";
  sovietId.value = sovietModels.value[0]?.id ?? "";
}
chooseCategory(category.value);
</script>

<template>
  <main class="ef-compare">
    <header class="ef-compare-heading">
      <h1>装备对比</h1>
      <p>已收录 {{ equipment.length }} 个型号。选择同类装备，对照图片、参数和出处。</p>
    </header>

    <nav class="ef-compare-types" aria-label="装备类别">
      <button
        v-for="type in categories"
        :key="type"
        type="button"
        :aria-pressed="category === type"
        @click="chooseCategory(type)"
      >
        {{ type }}
      </button>
    </nav>

    <section class="ef-compare-selectors" aria-label="选择型号">
      <div class="ef-compare-model ef-compare-axis">
        <label for="ef-equipment-axis">轴心国装备</label>
        <select id="ef-equipment-axis" v-model="axisId">
          <option v-for="model in axisModels" :key="model.id" :value="model.id">
            {{ model.name }} · {{ model.variant }}
          </option>
        </select>
        <EquipmentGallery
          v-if="chosen[0]"
          :key="chosen[0].id"
          :name="chosen[0].name"
          :photos="galleries[chosen[0].id] ?? []"
        />
        <p v-if="chosen[0]?.note">{{ chosen[0].note }}</p>
      </div>
      <div class="ef-compare-model ef-compare-soviet">
        <label for="ef-equipment-soviet">苏军装备</label>
        <select id="ef-equipment-soviet" v-model="sovietId">
          <option v-for="model in sovietModels" :key="model.id" :value="model.id">
            {{ model.name }} · {{ model.variant }}
          </option>
        </select>
        <EquipmentGallery
          v-if="chosen[1]"
          :key="chosen[1].id"
          :name="chosen[1].name"
          :photos="galleries[chosen[1].id] ?? []"
        />
        <p v-if="chosen[1]?.note">{{ chosen[1].note }}</p>
      </div>
    </section>

    <table v-if="rows.length" class="ef-compare-metrics" aria-label="装备参数对照">
      <thead>
        <tr>
          <th scope="col">参数</th>
          <th v-for="(model, index) in chosen" :key="index" scope="col">
            {{ model?.name ?? "暂无型号" }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.title">
          <th scope="row">{{ row.title }}</th>
          <td v-for="(cell, index) in row.cells" :key="index">
            <template v-if="cell">
              <strong>{{ cell.spec.value }}</strong>
              <a
                v-if="cell.source"
                :href="cell.source.url"
                :title="cell.source.title"
                :aria-label="`${row.title}来源：${cell.source.title}`"
                target="_blank"
                rel="noopener noreferrer"
                >来源 ↗</a
              >
              <small
                v-if="cell.spec.grade === 'C' || cell.spec.grade === 'U'"
                class="ef-confidence"
                :class="
                  cell.spec.grade === 'C'
                    ? 'ef-confidence-estimate'
                    : 'ef-confidence-unconfirmed'
                "
              >
                {{ cell.spec.grade }} · {{ evidenceGrades[cell.spec.grade] }}
              </small>
              <small v-if="cell.spec.note">{{ cell.spec.note }}</small>
            </template>
            <span v-else class="ef-compare-missing">暂无资料</span>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else>该类别暂未收录参数。</p>
    <p class="ef-compare-footnote">
      各项参数以表中型号和来源所列条件为准。同型号的不同批次、载荷与测试条件可能产生不同数值。
    </p>
  </main>
</template>

<style scoped>
.ef-compare {
  max-width: 1040px;
  margin-inline: auto;
  padding: clamp(18px, 4vw, 48px);
}
.ef-compare-heading h1 {
  margin: 0 0 4px;
  font:
    700 clamp(26px, 4vw, 40px)/1.25 Georgia,
    "Songti SC",
    "SimSun",
    serif;
}
.ef-compare-heading p,
.ef-compare-footnote,
.ef-compare-missing {
  color: var(--ef-muted);
}
.ef-compare-types {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-block: 22px 14px;
}
.ef-compare-types button[aria-pressed="true"] {
  color: #fffdf6;
  background: var(--ef-green);
  border-color: var(--ef-green);
}
.ef-compare-selectors {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 18px;
}
.ef-compare-model {
  min-width: 0;
  display: grid;
  align-content: start;
  gap: 6px;
  padding: 12px;
  border: 1px solid var(--ef-border);
  border-top: 3px solid #49647a;
  border-radius: 4px;
  background: #fffdf7;
}
.ef-compare-soviet {
  border-top-color: #954e40;
}
.ef-compare-model label {
  color: var(--ef-muted);
  font-size: 12px;
  font-weight: 700;
}
.ef-compare-model select {
  width: 100%;
  min-width: 0;
}
.ef-compare-model p,
.ef-compare-footnote {
  font-size: 12px;
}
.ef-compare-metrics {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  text-align: left;
  font-variant-numeric: tabular-nums;
  background: #fffdf7;
}
.ef-compare-metrics :is(th, td) {
  border-bottom: 1px solid var(--ef-border);
  padding: 9px 12px;
  vertical-align: top;
  overflow-wrap: anywhere;
}
.ef-compare-metrics thead {
  background: #ebeee5;
}
.ef-compare-metrics th:first-child {
  width: 24%;
}
.ef-compare-metrics tbody tr:nth-child(even) {
  background: #f4f3e9;
}
.ef-compare-metrics td strong {
  display: block;
  font-size: 15px;
  line-height: 1.35;
}
.ef-compare-metrics td a,
.ef-compare-metrics td small {
  display: block;
  margin-top: 3px;
  font-size: 11px;
}
.ef-compare-footnote {
  padding-top: 12px;
}
@media (max-width: 560px) {
  .ef-compare {
    padding: 18px 12px 28px;
  }
  .ef-compare-model,
  .ef-compare-metrics :is(th, td) {
    padding: 7px 6px;
  }
  .ef-compare-selectors {
    gap: 8px;
  }
  .ef-compare-metrics :is(th, td),
  .ef-compare-model select {
    font-size: 12px;
  }
  .ef-compare-metrics td strong {
    font-size: 13px;
  }
}
</style>
