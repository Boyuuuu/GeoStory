<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { fetchTravels } from '../../api/travel.js'
import UploadPanel from './UploadPanel.vue'
import MapControlBar from './MapControlBar.vue'
import MapView from './MapView.vue'

const panelCollapsed = ref(false)
const mapViewRef = ref(null)
const uploadPanelRef = ref(null)
const travelEntries = ref([])
const isPickingLocation = ref(false)
const mapCursor = ref(null)

function togglePanel() {
  panelCollapsed.value = !panelCollapsed.value
}

function resetMapView() {
  mapViewRef.value?.resetView()
}

async function handleTravelImport(entry) {
  try {
    travelEntries.value = await fetchTravels()
  } catch {
    travelEntries.value.push(entry)
  }
}

function startLocationPick() {
  isPickingLocation.value = true
  uploadPanelRef.value?.hideForPick()
}

function finishLocationPick(longitude, latitude) {
  isPickingLocation.value = false
  uploadPanelRef.value?.setCoordinates(longitude, latitude)
  uploadPanelRef.value?.showAfterPick()
}

function cancelLocationPick() {
  if (!isPickingLocation.value) return
  isPickingLocation.value = false
  uploadPanelRef.value?.showAfterPick()
}

function handleLocationPicked({ longitude, latitude }) {
  if (!isPickingLocation.value) return
  finishLocationPick(longitude, latitude)
}

function handleCursorMove(cursor) {
  mapCursor.value = cursor
}

function onKeyDown(event) {
  if (event.key === 'Escape') {
    cancelLocationPick()
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeyDown)
  try {
    travelEntries.value = await fetchTravels()
  } catch {
    travelEntries.value = []
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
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
      <UploadPanel
        ref="uploadPanelRef"
        :collapsed="panelCollapsed"
        @import="handleTravelImport"
        @pick-from-map="startLocationPick"
      />
    </div>
    <div class="map-column">
      <MapControlBar :cursor="mapCursor" @reset="resetMapView" />
      <div class="map-view-wrap">
        <MapView
          ref="mapViewRef"
          :picking="isPickingLocation"
          :journals="travelEntries"
          @location-picked="handleLocationPicked"
          @cursor-move="handleCursorMove"
        />
        <div v-if="isPickingLocation" class="pick-hint">
          Click the map to pick coordinates · Esc to cancel
        </div>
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

.pick-hint {
  position: absolute;
  top: 12px;
  left: 50%;
  z-index: 5;
  transform: translateX(-50%);
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-h);
  background: var(--bg);
  border: 1px solid var(--border);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  pointer-events: none;
}
</style>
