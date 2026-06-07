<script setup>
import { computed } from 'vue'
import { getPhotoFullUrl } from '../../api/photo.js'

const props = defineProps({
  photo: {
    type: Object,
    default: null,
  },
})

const imageUrl = computed(() => (props.photo ? getPhotoFullUrl(props.photo.id) : null))
</script>

<template>
  <div class="main-display">
    <img
      v-if="imageUrl"
      :src="imageUrl"
      :alt="photo.photoname"
      class="full-image"
    />
    <p v-else class="placeholder">Select a photo to preview</p>
  </div>
</template>

<style scoped>
.main-display {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  background: var(--surface);
  color: var(--text);
  overflow: hidden;
}

.full-image {
  display: block;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.placeholder {
  margin: 0;
  font-size: 14px;
}
</style>
