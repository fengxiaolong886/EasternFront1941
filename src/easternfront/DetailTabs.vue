<script setup lang="ts">
import { ref, useId, useTemplateRef } from "vue";

const props = defineProps<{
  label: string;
  tabs: { id: string; label: string }[];
}>();
const emit = defineEmits<{ change: [] }>();
const active = ref(props.tabs[0]?.id);
const list = useTemplateRef("list");
const prefix = useId();

function select(id: string, focus = false) {
  const index = props.tabs.findIndex((tab) => tab.id === id);
  if (index === -1) return;
  if (focus) (list.value?.children.item(index) as HTMLElement | null)?.focus();
  if (active.value === id) return;
  active.value = id;
  emit("change");
}

function navigate(event: KeyboardEvent, index: number) {
  const last = props.tabs.length - 1;
  const target: Partial<Record<string, number>> = {
    ArrowLeft: index === 0 ? last : index - 1,
    ArrowRight: index === last ? 0 : index + 1,
    Home: 0,
    End: last,
  };
  const next = target[event.key];
  if (next === undefined) return;
  event.preventDefault();
  select(props.tabs[next]!.id, true);
}
</script>

<template>
  <div class="ef-detail-tabs">
    <div ref="list" class="ef-tab-list" role="tablist" :aria-label="label">
      <button
        v-for="(tab, index) in tabs"
        :id="prefix + '-tab-' + tab.id"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="active === tab.id"
        :aria-controls="prefix + '-panel-' + tab.id"
        :tabindex="active === tab.id ? 0 : -1"
        @click="select(tab.id)"
        @keydown="navigate($event, index)"
      >
        {{ tab.label }}
      </button>
    </div>
    <div
      v-for="tab in tabs"
      :id="prefix + '-panel-' + tab.id"
      :key="tab.id"
      class="ef-tab-panel"
      role="tabpanel"
      :aria-labelledby="prefix + '-tab-' + tab.id"
      :hidden="active !== tab.id"
      tabindex="0"
    >
      <slot v-if="active === tab.id" :active="tab.id" :select-tab="select" />
    </div>
  </div>
</template>

<style scoped>
.ef-detail-tabs {
  --ef-tab-background: #fffdf8;
  margin-top: 9px;
}
.ef-tab-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0 2px;
  background: var(--ef-tab-background);
  border-bottom: 1px solid var(--ef-border);
}
.ef-app .ef-tab-list button {
  flex: 1 0 auto;
  min-height: 40px;
  padding: 5px 7px;
  border: 0;
  border-bottom: 2px solid transparent;
  border-radius: 0;
  background: transparent;
  color: var(--ef-muted);
  font-weight: 600;
  white-space: nowrap;
}
.ef-app .ef-tab-list button:hover {
  background: #f4f2e8;
  color: var(--ef-ink);
}
.ef-app .ef-tab-list button[aria-selected="true"] {
  border-bottom-color: #4e6a58;
  background: #edf0e7;
  color: #304c3d;
  font-weight: 750;
}
.ef-app .ef-tab-list button:focus-visible {
  outline-offset: -3px;
}
.ef-tab-panel {
  padding-block: 12px;
}
</style>
