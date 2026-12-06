<script setup lang="ts">
import type { Commander } from "./history";

defineProps<{ officer: Commander }>();
const base = import.meta.env.BASE_URL;
</script>

<template>
  <figure v-if="officer.photo" class="ef-commander-portrait">
    <img
      :src="officer.photo.startsWith('/') ? base + officer.photo.slice(1) : officer.photo"
      :alt="officer.name"
      loading="lazy"
    />
    <figcaption>
      <a :href="officer.photoSource" target="_blank" rel="noopener noreferrer">
        {{ officer.photoCredit || "照片来源" }}
      </a>
    </figcaption>
  </figure>
</template>

<style scoped>
.ef-commander-portrait {
  margin: 8px 0;
}
.ef-commander-portrait img {
  display: block;
  width: auto;
  max-width: 100%;
  max-height: 240px;
}
.ef-commander-portrait figcaption {
  margin-top: 4px;
  font-size: 12px;
}
</style>
