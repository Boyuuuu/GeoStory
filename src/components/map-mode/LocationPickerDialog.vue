<script setup>
import { nextTick, onUnmounted, ref, watch } from 'vue'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MAP_DEFAULTS, MAP_STYLE } from '../../config/map.js'
import { searchLocations } from '../../api/geocode.js'

const open = defineModel('open', { type: Boolean, default: false })

const props = defineProps({
  longitude: {
    type: [Number, String],
    default: '',
  },
  latitude: {
    type: [Number, String],
    default: '',
  },
})

const emit = defineEmits(['confirm'])

const mapContainer = ref(null)
const searchQuery = ref('')
const searchResults = ref([])
const searching = ref(false)
const searchError = ref('')
const selectedLng = ref(null)
const selectedLat = ref(null)

let map = null
let marker = null
let resizeObserver = null
let searchTimer = null

function parseInitialCoordinate(value) {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(value)
  return Number.isNaN(number) ? null : number
}

function syncSelectedFromProps() {
  selectedLng.value = parseInitialCoordinate(props.longitude)
  selectedLat.value = parseInitialCoordinate(props.latitude)
}

function updateMarker() {
  if (!map || selectedLng.value === null || selectedLat.value === null) {
    marker?.remove()
    marker = null
    return
  }

  const lngLat = [selectedLng.value, selectedLat.value]
  if (!marker) {
    marker = new maplibregl.Marker({ color: '#2563eb' })
      .setLngLat(lngLat)
      .addTo(map)
  } else {
    marker.setLngLat(lngLat)
  }
}

function setSelection(longitude, latitude, { fly = true } = {}) {
  selectedLng.value = longitude
  selectedLat.value = latitude
  updateMarker()

  if (fly && map) {
    map.flyTo({
      center: [longitude, latitude],
      zoom: Math.max(map.getZoom(), 12),
      duration: 700,
    })
  }
}

function handleMapClick(event) {
  setSelection(event.lngLat.lng, event.lngLat.lat, { fly: false })
}

async function runSearch() {
  const query = searchQuery.value.trim()
  if (!query) {
    searchResults.value = []
    searchError.value = ''
    return
  }

  searching.value = true
  searchError.value = ''

  try {
    searchResults.value = await searchLocations(query)
    if (searchResults.value.length === 0) {
      searchError.value = 'No locations found'
    }
  } catch {
    searchResults.value = []
    searchError.value = 'Failed to search locations'
  } finally {
    searching.value = false
  }
}

function scheduleSearch() {
  window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(runSearch, 350)
}

function selectSearchResult(result) {
  setSelection(result.longitude, result.latitude)
  searchResults.value = []
  searchError.value = ''
}

function confirmSelection() {
  if (selectedLng.value === null || selectedLat.value === null) {
    searchError.value = 'Click the map or choose a search result'
    return
  }

  emit('confirm', {
    longitude: selectedLng.value,
    latitude: selectedLat.value,
  })
  open.value = false
}

function closePicker() {
  open.value = false
}

function onBackdropClick(event) {
  if (event.target === event.currentTarget) closePicker()
}

function initMap() {
  if (!mapContainer.value || map) return

  const center =
    selectedLng.value !== null && selectedLat.value !== null
      ? [selectedLng.value, selectedLat.value]
      : MAP_DEFAULTS.center

  map = new maplibregl.Map({
    container: mapContainer.value,
    style: MAP_STYLE,
    center,
    zoom: selectedLng.value !== null ? 12 : MAP_DEFAULTS.zoom,
    minZoom: MAP_DEFAULTS.minZoom,
    maxZoom: MAP_DEFAULTS.maxZoom,
    antialias: true,
  })

  map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), 'top-right')
  map.on('click', handleMapClick)
  map.on('load', () => {
    updateMarker()
    map?.resize()
  })

  resizeObserver = new ResizeObserver(() => map?.resize())
  resizeObserver.observe(mapContainer.value)
}

function destroyMap() {
  marker?.remove()
  marker = null
  resizeObserver?.disconnect()
  resizeObserver = null
  map?.remove()
  map = null
}

watch(open, async (visible) => {
  if (visible) {
    syncSelectedFromProps()
    searchQuery.value = ''
    searchResults.value = []
    searchError.value = ''
    await nextTick()
    initMap()
    map?.resize()
    return
  }

  destroyMap()
})

watch(
  () => [props.longitude, props.latitude],
  () => {
    if (open.value) {
      syncSelectedFromProps()
      updateMarker()
    }
  },
)

onUnmounted(() => {
  window.clearTimeout(searchTimer)
  destroyMap()
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="picker-backdrop" @click="onBackdropClick">
      <div class="picker-dialog" role="dialog" aria-labelledby="location-picker-title">
        <header class="picker-header">
          <h2 id="location-picker-title" class="picker-title">Pick Location</h2>
          <button type="button" class="picker-close" aria-label="Close" @click="closePicker">×</button>
        </header>

        <div class="picker-search">
          <input
            v-model="searchQuery"
            type="text"
            class="picker-search-input"
            placeholder="Search city, place, or address…"
            @input="scheduleSearch"
            @keydown.enter.prevent="runSearch"
          />
          <button type="button" class="picker-search-btn" :disabled="searching" @click="runSearch">
            {{ searching ? 'Searching…' : 'Search' }}
          </button>
        </div>

        <ul v-if="searchResults.length" class="picker-results">
          <li v-for="(result, index) in searchResults" :key="`${result.label}-${index}`">
            <button type="button" class="picker-result-btn" @click="selectSearchResult(result)">
              {{ result.label }}
            </button>
          </li>
        </ul>

        <div ref="mapContainer" class="picker-map" />

        <p class="picker-coords">
          <template v-if="selectedLng !== null && selectedLat !== null">
            {{ selectedLng.toFixed(6) }}, {{ selectedLat.toFixed(6) }}
          </template>
          <template v-else>Click the map or search to choose coordinates</template>
        </p>

        <p v-if="searchError" class="picker-error">{{ searchError }}</p>

        <footer class="picker-footer">
          <button type="button" class="btn btn-secondary" @click="closePicker">Cancel</button>
          <button type="button" class="btn btn-primary" @click="confirmSelection">Use Location</button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.picker-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.45);
}

.picker-dialog {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 720px;
  max-height: calc(100vh - 40px);
  border-radius: 12px;
  background: var(--bg);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.18);
  overflow: hidden;
}

.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid var(--border);
}

.picker-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-h);
}

.picker-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 6px;
  font-size: 20px;
  line-height: 1;
  color: var(--text);
  background: transparent;
  cursor: pointer;
}

.picker-close:hover {
  color: var(--text-h);
  background: var(--surface);
}

.picker-search {
  display: flex;
  gap: 8px;
  padding: 12px 18px 0;
}

.picker-search-input {
  flex: 1;
  min-width: 0;
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  font-family: inherit;
  color: var(--text-h);
  background: var(--bg);
}

.picker-search-input:focus {
  outline: none;
  border-color: var(--accent);
}

.picker-search-btn {
  flex-shrink: 0;
  padding: 8px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-h);
  background: var(--surface);
  cursor: pointer;
}

.picker-search-btn:hover:not(:disabled) {
  border-color: var(--accent-border);
}

.picker-search-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.picker-results {
  list-style: none;
  margin: 8px 18px 0;
  padding: 0;
  max-height: 140px;
  overflow-y: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
}

.picker-result-btn {
  width: 100%;
  padding: 8px 12px;
  border: none;
  border-bottom: 1px solid var(--border);
  font-size: 13px;
  text-align: left;
  color: var(--text-h);
  background: transparent;
  cursor: pointer;
}

.picker-results li:last-child .picker-result-btn {
  border-bottom: none;
}

.picker-result-btn:hover {
  background: var(--bg);
}

.picker-map {
  height: 360px;
  margin: 12px 18px 0;
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
  background: #e8e8e8;
}

.picker-coords {
  margin: 10px 18px 0;
  font-size: 12px;
  color: var(--text);
}

.picker-error {
  margin: 6px 18px 0;
  font-size: 12px;
  color: #dc2626;
}

.picker-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 14px 18px 18px;
}

.btn {
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.btn-secondary {
  color: var(--text);
  background: var(--surface);
}

.btn-primary {
  color: #fff;
  background: var(--accent);
}
</style>
