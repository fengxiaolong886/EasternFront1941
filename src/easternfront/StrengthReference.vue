<script setup lang="ts">
import { computed } from "vue";
import { units } from "./data";
import type { Unit } from "./history";
import EvidenceLink from "./EvidenceLink.vue";
import { strengthReferences } from "./strengthReference";

const props = defineProps<{
  unit?: Unit;
  kind: string;
  date: string;
  hasRecords?: boolean;
}>();
const byId = new Map(units.map((unit) => [unit.id, unit]));
const references = computed(() =>
  strengthReferences(props.unit, props.kind, props.date, byId),
);
</script>

<template>
  <template v-if="references.length">
    <p v-if="!hasRecords" class="ef-subtle">该部队实报待核。可参考下列资料。</p>
    <details
      v-for="reference in references"
      :key="reference.title"
      class="ef-strength-reference"
      :open="!hasRecords"
    >
      <summary>{{ reference.title }}</summary>
      <p v-for="[name, count] in reference.rows" :key="name">
        <span>{{ name }}</span><strong>{{ count }}</strong>
      </p>
      <EvidenceLink :evidence="reference.evidence" />
    </details>
  </template>
  <p v-else-if="!hasRecords" class="ef-subtle">
    该部队实报待核，目前也缺少适用的估算依据。
  </p>
</template>

<style scoped>
.ef-strength-reference {
  margin-top: 9px;
  padding: 7px 9px;
  border-left: 2px solid #a28650;
  background: #f5efe1;
}
.ef-strength-reference summary {
  font-weight: 650;
}
.ef-strength-reference p {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.ef-strength-reference .ef-evidence {
  margin-top: 6px;
}
</style>
