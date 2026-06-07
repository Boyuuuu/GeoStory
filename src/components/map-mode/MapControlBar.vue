<script setup>
import { computed } from 'vue'

const props = defineProps({
  cursor: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['reset'])

const longitudeText = computed(() =>
  props.cursor ? props.cursor.longitude.toFixed(6) : '—',
)

const latitudeText = computed(() =>
  props.cursor ? props.cursor.latitude.toFixed(6) : '—',
)
</script>

<template>
  <header class="map-control-bar">
    <div class="map-control-bar-inner">
      <button
        type="button"
        class="control-btn"
        title="Reset to overview (Home)"
        @click="emit('reset')"
      >
        Overview
      </button>

      <div class="cursor-coords">
        <span class="coord-item">
          <span class="coord-label">Lon </span>
          <span class="coord-value">{{ longitudeText }}</span>
        </span>
        <span class="coord-item">
          <span class="coord-label"> |     Lat </span>
          <span class="coord-value">{{ latitudeText }}</span>
        </span>
      </div>
    </div>
  </header>
</template>

<style scoped>
.map-control-bar {
  display: flex;
  align-items: center;
  height: 52px;
  padding: 0 20px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
  flex-shrink: 0;
}

.map-control-bar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 16px;
}

.control-btn {
  padding: 6px 16px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text);
  background: var(--surface);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
  flex-shrink: 0;
}

.control-btn:hover {
  color: var(--text-h);
  background: var(--bg);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.cursor-coords {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
  font-size: 13px;
}

.coord-item {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.coord-label {
  color: var(--text);
  flex-shrink: 0;
}

.coord-value {
  font-family: ui-monospace, Consolas, monospace;
  color: var(--text-h);
  white-space: nowrap;
}
</style>
