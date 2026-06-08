<script setup>
import { onMounted, ref } from 'vue'
import { fetchTravels } from '../../api/travel.js'
import UploadPanel from './UploadPanel.vue'
import MapControlBar from './MapControlBar.vue'
import MapView from './MapView.vue'

const panelCollapsed = ref(false)
const mapViewRef = ref(null)
const travelEntries = ref([])
const mapCursor = ref(null)

function togglePanel() {
  panelCollapsed.value = !panelCollapsed.value
}

function resetMapView() {
  mapViewRef.value?.resetView()
}

function handleCursorMove(cursor) {
  mapCursor.value = cursor
}

onMounted(async () => {
  try {
    travelEntries.value = await fetchTravels()
  } catch {
    travelEntries.value = []
  }
})
</script>

<template>
  <div class="map-dashboard">
    <div class="sidebar" :class="{ collapsed: panelCollapsed }">
      <button
        type="button"
        class="collapse-btn"
        :title="panelCollapsed ? 'Expand panel' : 'Collapse panel'"
        @click="togglePanel"
      >
        {{ panelCollapsed ? '›' : '‹' }}
      </button>
      <UploadPanel :collapsed="panelCollapsed" />
    </div>
    <div class="map-column">
      <MapControlBar :cursor="mapCursor" @reset="resetMapView" />
      <div class="map-view-wrap">
        <MapView
          ref="mapViewRef"
          :journals="travelEntries"
          @cursor-move="handleCursorMove"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.map-dashboard {
  display: flex;
  height: 100%;
  overflow: hidden;
}

.sidebar {
  position: relative;
  flex: 0 0 20%;
  min-width: 200px;
  max-width: 320px;
  transition: flex-basis 0.2s ease, min-width 0.2s ease;
}

.sidebar.collapsed {
  flex: 0 0 40px;
  min-width: 40px;
  max-width: 40px;
}

.collapse-btn {
  position: absolute;
  top: 12px;
  right: -12px;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 50%;
  font-size: 14px;
  line-height: 1;
  color: var(--text);
  background: var(--bg);
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.collapse-btn:hover {
  color: var(--text-h);
  border-color: var(--accent-border);
}

.map-column {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.map-view-wrap {
  flex: 1;
  min-height: 0;
  position: relative;
}
</style>
