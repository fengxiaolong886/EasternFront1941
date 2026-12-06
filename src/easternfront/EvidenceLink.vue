<script setup lang="ts">
import { computed } from "vue";
import { sourceById } from "./data";
import { evidenceGrades, evidenceUncertainty, type Evidence } from "./history";
const props = defineProps<{ evidence: Evidence }>();
const certainty = computed(() => evidenceUncertainty(props.evidence));
</script>

<template>
  <div class="ef-evidence">
    <a
      :href="sourceById[evidence.source]?.url"
      target="_blank"
      rel="noopener noreferrer"
      >{{ sourceById[evidence.source]?.title }}</a
    >
    <span>{{ evidence.locator }}</span>
    <span class="ef-confidence" :class="certainty && 'ef-confidence-' + certainty">
      {{ evidence.grade }} · {{ evidenceGrades[evidence.grade] || "可信度待核" }}
      <template v-if="certainty === 'estimate' && evidence.grade !== 'C'">
        · 估算或概略</template
      >
      <template v-if="evidence.uncertainty === 'unconfirmed'"> · 未证实的转述</template>
    </span>
    <span v-if="evidence.note">{{ evidence.note }}</span>
  </div>
</template>
