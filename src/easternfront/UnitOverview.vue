<script setup lang="ts">
import { evidenceUncertainty, type Commander, type Strength } from "./history";

defineProps<{
  officer?: Commander;
  ended?: boolean;
  personnel?: Strength;
  equipment?: Strength;
}>();

const number = new Intl.NumberFormat("zh-CN");

function qualification(record: Strength) {
  const uncertainty = evidenceUncertainty(record);
  if (uncertainty === "unconfirmed") return " · 待证";
  if (uncertainty === "estimate") return " · 估计";
  return "";
}
</script>

<template>
  <dl class="ef-unit-overview">
    <div>
      <dt>{{ ended ? "终结前指挥官" : "指挥官" }}</dt>
      <dd v-if="officer">
        <strong>{{ officer.name }}</strong>
        <small>{{ officer.rank }} · {{ officer.start }}</small>
      </dd>
      <dd v-else class="ef-subtle">任职资料待核</dd>
    </div>
    <div
      v-for="[kind, record] in [
        ['人员', personnel],
        ['装备', equipment],
      ] as const"
      :key="kind"
    >
      <dt>{{ kind }}</dt>
      <dd v-if="record">
        <span class="ef-overview-count">
          <span>{{ record.name }}</span>
          <strong>{{ number.format(record.value) }}</strong>
        </span>
        <small>
          {{ record.dateBasis === "reference" ? "资料基准日 " : "记录于 "
          }}{{ record.date }}{{ qualification(record) }}
        </small>
      </dd>
      <dd v-else class="ef-subtle">实报待核</dd>
    </div>
  </dl>
</template>

<style scoped>
.ef-unit-overview {
  margin: 0;
}
.ef-unit-overview > div {
  display: grid;
  grid-template-columns: 5em minmax(0, 1fr);
  gap: 6px;
  padding-block: 8px;
}
.ef-unit-overview > div + div {
  border-top: 1px solid var(--ef-border);
}
.ef-unit-overview dt {
  color: var(--ef-muted);
}
.ef-unit-overview dd {
  margin: 0;
}
.ef-unit-overview small {
  display: block;
  margin-top: 1px;
  color: var(--ef-muted);
  font-size: 12px;
}
.ef-overview-count {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 8px;
}
.ef-overview-count strong {
  font-variant-numeric: tabular-nums;
}
</style>
