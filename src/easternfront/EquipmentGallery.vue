<script setup lang="ts">
import { computed, ref } from "vue";

export interface EquipmentPhoto {
  file: string;
  caption: string;
  source: string;
  author: string;
  license: string;
  licenseUrl?: string;
}

const props = defineProps<{ name: string; photos: readonly EquipmentPhoto[] }>();
const index = ref(0);
const photo = computed(() => props.photos[index.value]);
const imageUrl = (file: string) => import.meta.env.BASE_URL + "equipment-gallery/" + file;
</script>

<template>
  <div v-if="photo" class="ef-equipment-gallery" role="group" :aria-label="name + '图集'">
    <figure>
      <a
        class="ef-equipment-frame"
        :href="imageUrl(photo.file)"
        target="_blank"
        rel="noopener noreferrer"
      >
        <img :src="imageUrl(photo.file)" :alt="name + ' · ' + photo.caption" />
        <span class="sr-only">（打开大图）</span>
      </a>
      <figcaption aria-live="polite">
        <span>{{ photo.caption }}</span>
        <small>
          {{ photo.author }} ·
          <a
            v-if="photo.licenseUrl"
            :href="photo.licenseUrl"
            target="_blank"
            rel="noopener noreferrer"
            >{{ photo.license }}</a
          >
          <template v-else>{{ photo.license }}</template>
          · <a :href="photo.source" target="_blank" rel="noopener noreferrer">原图档案</a>
        </small>
      </figcaption>
    </figure>
    <div class="ef-equipment-thumbnails" aria-label="选择图片">
      <button
        v-for="(item, imageIndex) in photos"
        :key="item.file"
        type="button"
        :aria-label="'第 ' + (imageIndex + 1) + ' 张 · ' + item.caption"
        :aria-pressed="index === imageIndex"
        @click="index = imageIndex"
      >
        <img :src="imageUrl(item.file)" alt="" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.ef-equipment-gallery {
  display: grid;
  gap: 7px;
  margin-top: 4px;
}
.ef-equipment-gallery figure {
  min-width: 0;
  margin: 0;
}
.ef-equipment-frame {
  display: grid;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: #242c29;
}
.ef-equipment-frame img,
.ef-equipment-thumbnails img {
  width: 100%;
  height: 100%;
  min-height: 0;
  object-fit: contain;
}
.ef-equipment-gallery figcaption {
  padding-block: 6px 0;
  overflow-wrap: anywhere;
  font-size: 12px;
}
.ef-equipment-gallery small {
  display: block;
  color: var(--ef-muted);
  font-size: 10px;
}
.ef-equipment-thumbnails {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.ef-app .ef-equipment-thumbnails button {
  flex: 0 0 clamp(40px, 7vw, 76px);
  aspect-ratio: 1.45;
  padding: 2px;
  overflow: hidden;
  background: #e6e2d6;
}
.ef-app .ef-equipment-thumbnails button[aria-pressed="true"] {
  border-color: var(--ef-green);
  box-shadow: inset 0 0 0 1px var(--ef-green);
}
</style>
