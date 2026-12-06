<script setup lang="ts">
import {
  terminationAt,
  terminationGlyph,
  unitTerminationLabel,
  type Unit,
} from "./history";
defineProps<{
  units: Unit[];
  byParent: Record<string, Unit[]>;
  selected?: string;
  expanded: Set<string>;
  depth: number;
  date: string;
  positionedUnits?: ReadonlySet<string>;
  estimatedUnits?: ReadonlySet<string>;
}>();
const emit = defineEmits<{ select: [id: string]; toggle: [id: string] }>();
</script>

<template>
  <ul class="ef-tree">
    <li v-for="unit in units" :key="unit.id">
      <div class="ef-tree-row" :style="{ '--depth': depth }">
        <button
          v-if="byParent[unit.id]?.length"
          class="ef-disclosure"
          type="button"
          :aria-expanded="expanded.has(unit.id)"
          :aria-label="(expanded.has(unit.id) ? '折叠 ' : '展开 ') + unit.name"
          @click="emit('toggle', unit.id)"
        >
          {{ expanded.has(unit.id) ? "▾" : "▸" }}
        </button>
        <span v-else class="ef-disclosure" aria-hidden="true">·</span>
        <button
          class="ef-tree-name"
          type="button"
          :aria-current="selected === unit.id ? 'true' : undefined"
          @click="emit('select', unit.id)"
        >
          {{ unit.name }}
          <span
            v-if="positionedUnits"
            class="ef-tree-position"
            :class="{
              'ef-tree-position-known': positionedUnits.has(unit.id),
              'ef-tree-position-estimate': estimatedUnits?.has(unit.id),
            }"
          >
            {{
              positionedUnits.has(unit.id)
                ? "有位置"
                : estimatedUnits?.has(unit.id)
                  ? "战区推定"
                  : "位置待核"
            }}
          </span>
          <span v-if="terminationAt(unit, date)" class="ef-tree-ended">
            {{ terminationGlyph(unit.termination!.status) }}
            {{ unitTerminationLabel[unit.termination!.status] }}
          </span>
        </button>
      </div>
      <UnitTree
        v-if="expanded.has(unit.id) && byParent[unit.id]?.length"
        :units="byParent[unit.id]!"
        :by-parent="byParent"
        :selected="selected"
        :expanded="expanded"
        :depth="depth + 1"
        :date="date"
        :positioned-units="positionedUnits"
        :estimated-units="estimatedUnits"
        @select="emit('select', $event)"
        @toggle="emit('toggle', $event)"
      />
    </li>
  </ul>
</template>
