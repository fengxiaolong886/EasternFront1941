<script setup lang="ts">
import type { HistoricalImage } from "./data";

defineProps<{ images: HistoricalImage[] }>();
const base = import.meta.env.BASE_URL;
</script>

<template>
  <section v-if="images.length" class="ef-history-images" aria-label="历史影像与地图">
    <figure v-for="image in images" :key="image.id">
      <a :href="image.source" target="_blank" rel="noopener noreferrer">
        <img
          :src="base + 'scenarios/images/ef-' + image.id + '.webp'"
          :alt="image.title"
          loading="lazy"
          decoding="async"
        />
      </a>
      <figcaption>
        <div class="ef-image-heading">
          <strong>{{ image.title }}</strong><small>{{ image.date }}</small>
        </div>
        <p>{{ image.description }}</p>
        <a :href="image.source" target="_blank" rel="noopener noreferrer"
          >{{ image.credit }} ↗</a
        >
        <span> · </span>
        <a
          v-if="image.licenseUrl"
          :href="image.licenseUrl"
          target="_blank"
          rel="noopener noreferrer"
          >{{ image.license }}</a
        >
        <span v-else>{{ image.license }}</span>
        <span> · 缩放预览</span>
      </figcaption>
    </figure>
  </section>
</template>
