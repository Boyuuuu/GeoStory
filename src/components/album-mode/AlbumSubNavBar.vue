<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { fetchPhotosBatch, getPhotoThumbnailUrl } from '../../api/photo.js'
import { fetchTravels } from '../../api/travel.js'
import { fetchRoles } from '../../api/role.js'
import {
  createDefaultPhotoFilter,
  normalizePhotoFilter,
} from '../../utils/photoFilter.js'

const props = defineProps({
  collapsed: {
    type: Boolean,
    default: false,
  },
  activeFilter: {
    type: Object,
    default: () => createDefaultPhotoFilter(),
  },
})

const emit = defineEmits(['filter-change'])

const scrollRef = ref(null)
const filterCategory = ref('travel')
const travelAlbums = ref([])
const roleAlbums = ref([])
const isDragging = ref(false)
let dragStartX = 0
let dragScrollLeft = 0
let dragMoved = false
let pointerDownTarget = null

const normalizedFilter = computed(() => normalizePhotoFilter(props.activeFilter))

const albums = computed(() =>
  filterCategory.value === 'travel' ? travelAlbums.value : roleAlbums.value,
)

function isTravelItemActive(item) {
  const filter = normalizedFilter.value

  if (item.type === 'all') {
    return filter.travel === 'all'
  }
  if (item.type === 'uncategorized') {
    return filter.travel === 'uncategorized'
  }
  if (item.type === 'travel') {
    return filter.travel === item.name
  }
  return false
}

function isRoleItemActive(item) {
  const filter = normalizedFilter.value

  if (item.type === 'all') {
    return !filter.roleUncategorized && filter.roleNames.length === 0
  }
  if (item.type === 'role-uncategorized') {
    return filter.roleUncategorized
  }
  if (item.type === 'role') {
    return filter.roleNames.includes(item.name)
  }
  return false
}

function isItemActive(item) {
  if (filterCategory.value === 'travel') {
    return isTravelItemActive(item)
  }
  return isRoleItemActive(item)
}

function buildAlbumItem(item) {
  return {
    ...item,
    coverUrl: item.coverId ? getPhotoThumbnailUrl(item.coverId) : null,
  }
}

async function loadTravelAlbums() {
  const [travels, allPreview, uncategorizedPreview] = await Promise.all([
    fetchTravels().catch(() => []),
    fetchPhotosBatch(0, 1).catch(() => ({ items: [] })),
    fetchPhotosBatch(0, 1, { travel: 'uncategorized' }).catch(() => ({ items: [] })),
  ])

  travelAlbums.value = [
    buildAlbumItem({
      key: 'all',
      type: 'all',
      label: 'All',
      coverId: allPreview.items[0]?.id ?? null,
    }),
    buildAlbumItem({
      key: 'uncategorized',
      type: 'uncategorized',
      label: 'Uncategorized',
      coverId: uncategorizedPreview.items[0]?.id ?? null,
    }),
    ...travels.map((travel) => {
      const coverId = Array.isArray(travel.photoid) ? travel.photoid[0] : null
      return buildAlbumItem({
        key: `travel:${travel.name}`,
        type: 'travel',
        name: travel.name,
        label: travel.name,
        coverId,
      })
    }),
  ]
}

async function loadRoleAlbums() {
  const [roles, allPreview, uncategorizedPreview] = await Promise.all([
    fetchRoles().catch(() => []),
    fetchPhotosBatch(0, 1).catch(() => ({ items: [] })),
    fetchPhotosBatch(0, 1, { roleUncategorized: true }).catch(() => ({ items: [] })),
  ])

  roleAlbums.value = [
    buildAlbumItem({
      key: 'all',
      type: 'all',
      label: 'All',
      coverId: allPreview.items[0]?.id ?? null,
    }),
    buildAlbumItem({
      key: 'role-uncategorized',
      type: 'role-uncategorized',
      label: 'Uncategorized',
      coverId: uncategorizedPreview.items[0]?.id ?? null,
    }),
    ...roles.map((role) => {
      const coverId = Array.isArray(role.photoid) ? role.photoid[0] : null
      return buildAlbumItem({
        key: `role:${role.name}`,
        type: 'role',
        name: role.name,
        label: role.name,
        coverId,
      })
    }),
  ]
}

async function loadAlbums() {
  await Promise.all([loadTravelAlbums(), loadRoleAlbums()])
}

function emitFilter(next) {
  emit('filter-change', normalizePhotoFilter(next))
}

function selectTravelItem(item) {
  const next = { ...normalizedFilter.value }

  if (item.type === 'all') {
    next.travel = 'all'
  } else if (item.type === 'uncategorized') {
    next.travel = 'uncategorized'
  } else if (item.type === 'travel') {
    next.travel = item.name
  }

  emitFilter(next)
}

function selectRoleItem(item) {
  const next = { ...normalizedFilter.value }

  if (item.type === 'all') {
    next.roleNames = []
    next.roleUncategorized = false
    emitFilter(next)
    return
  }

  if (item.type === 'role-uncategorized') {
    next.roleUncategorized = !next.roleUncategorized
    emitFilter(next)
    return
  }

  if (item.type === 'role') {
    const names = [...next.roleNames]
    const index = names.indexOf(item.name)
    if (index >= 0) {
      names.splice(index, 1)
    } else {
      names.push(item.name)
    }
    next.roleNames = names
    emitFilter(next)
  }
}

function selectAlbumItem(item) {
  if (filterCategory.value === 'travel') {
    selectTravelItem(item)
    return
  }
  selectRoleItem(item)
}

function switchCategory(category) {
  filterCategory.value = category
  scrollRef.value?.scrollTo({ left: 0, behavior: 'auto' })
}

function cleanupPointerListeners() {
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', onWindowPointerUp)
  window.removeEventListener('pointercancel', onWindowPointerUp)
}

function onWindowPointerMove(event) {
  if (!scrollRef.value) return

  const delta = event.pageX - dragStartX
  if (!dragMoved && Math.abs(delta) > 8) {
    dragMoved = true
    isDragging.value = true
  }
  if (!dragMoved) return

  event.preventDefault()
  scrollRef.value.scrollLeft = dragScrollLeft - delta
}

function onWindowPointerUp() {
  cleanupPointerListeners()

  if (!dragMoved && pointerDownTarget) {
    const itemEl = pointerDownTarget.closest('.album-item')
    const key = itemEl?.dataset.key
    if (key) {
      const item = albums.value.find((entry) => entry.key === key)
      if (item) {
        selectAlbumItem(item)
      }
    }
  }

  isDragging.value = false
  pointerDownTarget = null
  dragMoved = false
}

function onPointerDown(event) {
  if (!scrollRef.value || event.button !== 0) return

  pointerDownTarget = event.target
  dragMoved = false
  isDragging.value = false
  dragStartX = event.pageX
  dragScrollLeft = scrollRef.value.scrollLeft

  cleanupPointerListeners()
  window.addEventListener('pointermove', onWindowPointerMove)
  window.addEventListener('pointerup', onWindowPointerUp)
  window.addEventListener('pointercancel', onWindowPointerUp)
}

function onWheel(event) {
  if (!scrollRef.value) return

  const absX = Math.abs(event.deltaX)
  const absY = Math.abs(event.deltaY)

  if (absX > absY) {
    scrollRef.value.scrollLeft += event.deltaX
    event.preventDefault()
    return
  }

  if (event.shiftKey && absY > 0) {
    scrollRef.value.scrollLeft += event.deltaY
    event.preventDefault()
    return
  }

  event.preventDefault()
}

onMounted(() => {
  loadAlbums()
})

onUnmounted(() => {
  cleanupPointerListeners()
})

defineExpose({ loadAlbums })
</script>

<template>
  <header v-if="!collapsed" class="album-sub-nav" @wheel="onWheel">
      <div class="filter-tabs-wrap">
        <div class="filter-tabs">
          <button
            type="button"
            class="filter-tab"
            :class="{ active: filterCategory === 'travel' }"
            @click="switchCategory('travel')"
          >
            Travel
          </button>
          <button
            type="button"
            class="filter-tab"
            :class="{ active: filterCategory === 'role' }"
            @click="switchCategory('role')"
          >
            Role
          </button>
        </div>
      </div>

      <div
        ref="scrollRef"
        class="album-strip"
        :class="{ dragging: isDragging }"
        @pointerdown="onPointerDown"
      >
        <button
          v-for="item in albums"
          :key="item.key"
          type="button"
          class="album-item"
          :class="{ active: isItemActive(item) }"
          :data-key="item.key"
        >
          <div class="album-cover-wrap">
            <img
              v-if="item.coverUrl"
              :src="item.coverUrl"
              :alt="item.label"
              class="album-cover"
              draggable="false"
              loading="lazy"
              decoding="async"
            />
            <div v-else class="album-cover album-cover-placeholder">
              <span>{{ item.label.slice(0, 1) }}</span>
            </div>
          </div>
          <span class="album-label">{{ item.label }}</span>
        </button>
      </div>
  </header>
</template>

<style scoped>
.album-sub-nav {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  height: 84px;
  padding: 8px 16px 6px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
  overflow: hidden;
  overscroll-behavior: none;
}

.filter-tabs-wrap {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 56px;
}

.filter-tabs {
  display: flex;
  flex-direction: column;
  width: 48px;
  height: 48px;
  border: 2px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  background: var(--surface);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  box-sizing: border-box;
  transition: border-color 0.15s;
}

.filter-tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
  padding: 0 2px;
  border: none;
  font-size: 9px;
  font-weight: 600;
  line-height: 1.1;
  color: var(--text);
  background: transparent;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.filter-tab + .filter-tab {
  border-top: 1px solid var(--border);
}

.filter-tab:hover {
  color: var(--text-h);
  background: var(--bg);
}

.filter-tab.active {
  color: var(--text-h);
  background: var(--bg);
}

.filter-tabs:has(.filter-tab.active) {
  border-color: var(--accent);
}

.album-strip {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  overscroll-behavior-y: none;
  cursor: grab;
  user-select: none;
  touch-action: pan-x;
  scrollbar-width: none;
  -ms-overflow-style: none;
  padding: 2px 0 4px;
}

.album-strip::-webkit-scrollbar {
  display: none;
}

.album-strip.dragging {
  cursor: grabbing;
}

.album-item {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 56px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}

.album-cover-wrap {
  position: relative;
  width: 48px;
  height: 48px;
  border-radius: 8px;
  overflow: hidden;
  background: var(--surface);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.album-cover-wrap::after {
  content: '';
  position: absolute;
  inset: 0;
  border: 2px solid transparent;
  border-radius: inherit;
  box-sizing: border-box;
  pointer-events: none;
  z-index: 2;
  transition: border-color 0.15s;
}

.album-item.active .album-cover-wrap::after {
  border-color: var(--accent);
}

.album-item:hover {
  z-index: 2;
}

.album-item:hover .album-cover-wrap {
  transform: scale(1.15);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.14);
}

.album-cover {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.album-cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-h);
  background: linear-gradient(135deg, var(--surface), var(--bg));
}

.album-label {
  width: 100%;
  font-size: 10px;
  font-weight: 500;
  color: var(--text);
  text-align: center;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.album-item.active .album-label {
  color: var(--text-h);
  font-weight: 600;
}
</style>
