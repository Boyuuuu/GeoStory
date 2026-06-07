<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MAP_DEFAULTS, MAP_STYLE } from '../../config/map.js'

const props = defineProps({
  picking: {
    type: Boolean,
    default: false,
  },
  journals: {
    type: Array,
    default: () => [],
  },
})

const emit = defineEmits(['location-picked', 'cursor-move'])

const mapContainer = ref(null)
let map = null
let resizeObserver = null
let popup = null
let mapLoaded = false
let journalMarkers = []

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function showJournalPopup(journal) {
  popup?.remove()
  popup = new maplibregl.Popup({ closeButton: true, maxWidth: '260px' })
    .setLngLat([journal.lon, journal.lat])
    .setHTML(
      `<div class="journal-popup">
        <strong>${escapeHtml(journal.name)}</strong>
        <div>${escapeHtml(journal.time)}</div>
        ${journal.notes ? `<p>${escapeHtml(journal.notes)}</p>` : ''}
      </div>`,
    )
    .addTo(map)
}

function createJournalMarkerElement(journal) {
  const root = document.createElement('div')
  root.className = 'journal-marker'

  if (journal.coverImage) {
    const imageWrap = document.createElement('div')
    imageWrap.className = 'journal-marker-image-wrap'

    const image = document.createElement('img')
    image.className = 'journal-marker-image'
    image.src = journal.coverImage
    image.alt = journal.name
    image.loading = 'lazy'

    imageWrap.appendChild(image)
    root.appendChild(imageWrap)
  }

  const dot = document.createElement('button')
  dot.type = 'button'
  dot.className = 'journal-marker-dot'
  dot.setAttribute('aria-label', journal.name)
  root.appendChild(dot)

  root.addEventListener('click', (event) => {
    event.stopPropagation()
    if (!props.picking) {
      showJournalPopup(journal)
    }
  })

  return root
}

function updateMarkerPointerEvents() {
  journalMarkers.forEach(({ element }) => {
    element.style.pointerEvents = props.picking ? 'none' : 'auto'
  })
}

function clearJournalMarkers() {
  journalMarkers.forEach(({ marker }) => marker.remove())
  journalMarkers = []
}

function syncJournalMarkers() {
  if (!map || !mapLoaded) return

  clearJournalMarkers()

  props.journals.forEach((journal) => {
    const element = createJournalMarkerElement(journal)
    const marker = new maplibregl.Marker({ element, anchor: 'bottom' })
      .setLngLat([journal.lon, journal.lat])
      .addTo(map)

    journalMarkers.push({ marker, element })
  })

  updateMarkerPointerEvents()
}

function resetView() {
  map?.flyTo({
    center: MAP_DEFAULTS.center,
    zoom: MAP_DEFAULTS.zoom,
    pitch: MAP_DEFAULTS.pitch,
    bearing: MAP_DEFAULTS.bearing,
    duration: 800,
  })
}

function handleMapClick(event) {
  if (!props.picking) return

  emit('location-picked', {
    longitude: event.lngLat.lng,
    latitude: event.lngLat.lat,
  })
}

function handleMouseMove(event) {
  emit('cursor-move', {
    longitude: event.lngLat.lng,
    latitude: event.lngLat.lat,
  })
}

function handleMouseLeave() {
  emit('cursor-move', null)
}

function updatePickCursor(active) {
  if (!map) return
  map.getCanvas().style.cursor = active ? 'crosshair' : ''
}

function onKeyDown(event) {
  if (event.key !== 'Home') return
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
    return
  }
  event.preventDefault()
  resetView()
}

watch(
  () => props.picking,
  (active) => {
    updatePickCursor(active)
    updateMarkerPointerEvents()
  },
)

watch(
  () => props.journals,
  () => syncJournalMarkers(),
  { deep: true },
)

onMounted(() => {
  map = new maplibregl.Map({
    container: mapContainer.value,
    style: MAP_STYLE,
    center: MAP_DEFAULTS.center,
    zoom: MAP_DEFAULTS.zoom,
    minZoom: MAP_DEFAULTS.minZoom,
    maxZoom: MAP_DEFAULTS.maxZoom,
    pitch: MAP_DEFAULTS.pitch,
    bearing: MAP_DEFAULTS.bearing,
    antialias: true,
  })

  map.addControl(
    new maplibregl.NavigationControl({ visualizePitch: true }),
    'top-right',
  )
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 100 }), 'bottom-left')

  map.on('load', () => {
    mapLoaded = true
    syncJournalMarkers()
  })

  map.on('click', handleMapClick)
  map.on('mousemove', handleMouseMove)
  mapContainer.value.addEventListener('mouseleave', handleMouseLeave)

  resizeObserver = new ResizeObserver(() => map?.resize())
  resizeObserver.observe(mapContainer.value)

  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
  mapContainer.value?.removeEventListener('mouseleave', handleMouseLeave)
  clearJournalMarkers()
  popup?.remove()
  resizeObserver?.disconnect()
  map?.remove()
  map = null
})

defineExpose({ resetView })
</script>

<template>
  <div ref="mapContainer" class="map-view" :class="{ picking }" />
</template>

<style scoped>
.map-view {
  width: 100%;
  height: 100%;
  background: #e8e8e8;
}

.map-view.picking {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
</style>

<style>
.journal-marker {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.journal-marker-image-wrap {
  position: relative;
  z-index: 1;
  margin-bottom: 6px;
  line-height: 0;
}

.journal-marker-image {
  display: block;
  width: 52px;
  height: 52px;
  object-fit: cover;
  border: 2px solid #ffffff;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.22);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
  transform-origin: bottom center;
}

.journal-marker-image-wrap:hover {
  z-index: 20;
}

.journal-marker-image-wrap:hover .journal-marker-image {
  transform: scale(1.55);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
}

.journal-marker-dot {
  width: 12px;
  height: 12px;
  padding: 0;
  border: 2px solid #ffffff;
  border-radius: 50%;
  background: #2563eb;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.28);
  cursor: pointer;
}

.journal-popup {
  font-size: 13px;
  line-height: 1.5;
  color: #111827;
}

.journal-popup strong {
  display: block;
  margin-bottom: 4px;
  font-size: 14px;
}

.journal-popup p {
  margin: 8px 0 0;
  color: #4b5563;
}
</style>
