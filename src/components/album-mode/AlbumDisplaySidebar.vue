<script setup>
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import {
  BATCH_SIZE,
  deletePhotos,
  fetchPhotosBatch,
  getPhotoThumbnailUrl,
  importPhotos,
  isImageFile,
} from '../../api/photo.js'

defineProps({
  collapsed: {
    type: Boolean,
    default: false,
  },
  selectedPhotoId: {
    type: String,
    default: null,
  },
})

const emit = defineEmits(['imported', 'select', 'deleted'])

const isDragging = ref(false)
const isImporting = ref(false)
const isDeleting = ref(false)
const isSelectMode = ref(false)
const selectedIds = ref([])
const error = ref('')
const fileInputRef = ref(null)

const displayedPhotos = ref([])
const photoOffset = ref(0)
const hasMorePhotos = ref(true)
const loadingPhotos = ref(false)
const loadSentinelRef = ref(null)
const galleryScrollRef = ref(null)
let loadObserver = null

function openFilePicker() {
  if (isImporting.value) return
  fileInputRef.value?.click()
}

async function loadMorePhotos(reset = false) {
  if (loadingPhotos.value) return
  if (!reset && !hasMorePhotos.value) return

  loadingPhotos.value = true
  error.value = ''

  try {
    const offset = reset ? 0 : photoOffset.value
    const data = await fetchPhotosBatch(offset, BATCH_SIZE)

    if (reset) {
      displayedPhotos.value = data.items
    } else {
      displayedPhotos.value.push(...data.items)
    }

    photoOffset.value = offset + data.items.length
    hasMorePhotos.value = data.hasMore
  } catch (loadError) {
    error.value = loadError.message || 'Failed to load photos'
  } finally {
    loadingPhotos.value = false
  }
}

async function refreshPhotos() {
  photoOffset.value = 0
  hasMorePhotos.value = true
  await loadMorePhotos(true)
  await nextTick()
  loadObserver?.disconnect()
  setupLoadObserver()
}

async function handleFiles(fileList) {
  const files = [...fileList].filter(isImageFile)
  if (files.length === 0) {
    error.value = 'Please drop supported image files'
    return
  }

  isImporting.value = true
  error.value = ''

  try {
    const entries = await importPhotos(files)
    emit('imported', entries)
    await refreshPhotos()
  } catch (importError) {
    error.value = importError.message || 'Failed to import photos'
  } finally {
    isImporting.value = false
  }
}

function setupLoadObserver() {
  if (!loadSentinelRef.value || !galleryScrollRef.value) return

  loadObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        loadMorePhotos()
      }
    },
    { root: galleryScrollRef.value, threshold: 0.1 },
  )

  loadObserver.observe(loadSentinelRef.value)
}

function onDragEnter(event) {
  event.preventDefault()
  isDragging.value = true
}

function onDragOver(event) {
  event.preventDefault()
  isDragging.value = true
}

function onDragLeave(event) {
  event.preventDefault()
  isDragging.value = false
}

async function onDrop(event) {
  event.preventDefault()
  isDragging.value = false
  await handleFiles(event.dataTransfer?.files ?? [])
}

function onFileChange(event) {
  handleFiles(event.target.files ?? [])
  event.target.value = ''
}

function selectPhoto(photo) {
  if (isSelectMode.value) {
    togglePhotoSelection(photo.id)
    return
  }
  emit('select', photo)
}

function togglePhotoSelection(id) {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter((item) => item !== id)
  } else {
    selectedIds.value = [...selectedIds.value, id]
  }
}

function enterSelectMode() {
  isSelectMode.value = true
  selectedIds.value = []
  error.value = ''
}

function cancelSelectMode() {
  isSelectMode.value = false
  selectedIds.value = []
}

async function confirmDelete() {
  if (selectedIds.value.length === 0 || isDeleting.value) return

  const count = selectedIds.value.length
  const confirmed = window.confirm(`Delete ${count} selected photo${count > 1 ? 's' : ''}?`)
  if (!confirmed) return

  isDeleting.value = true
  error.value = ''

  try {
    const result = await deletePhotos(selectedIds.value)
    emit('deleted', result.deletedIds)
    cancelSelectMode()
    await refreshPhotos()
  } catch (deleteError) {
    error.value = deleteError.message || 'Failed to delete photos'
  } finally {
    isDeleting.value = false
  }
}

function isPhotoChecked(id) {
  return selectedIds.value.includes(id)
}

function updatePhotoInList(updated) {
  const index = displayedPhotos.value.findIndex((photo) => photo.id === updated.id)
  if (index !== -1) {
    displayedPhotos.value[index] = updated
  }
}

defineExpose({ updatePhotoInList })

onMounted(async () => {
  await loadMorePhotos(true)
  await nextTick()
  setupLoadObserver()
})

onUnmounted(() => {
  loadObserver?.disconnect()
})
</script>

<template>
  <aside class="display-sidebar" :class="{ collapsed }">
    <div v-if="!collapsed" class="panel-body">
      <h2 class="panel-title">Album</h2>

      <button
        type="button"
        class="drop-zone"
        :class="{ dragging: isDragging, importing: isImporting }"
        :disabled="isImporting"
        @click="openFilePicker"
        @dragenter="onDragEnter"
        @dragover="onDragOver"
        @dragleave="onDragLeave"
        @drop="onDrop"
      >
        <span class="drop-title">Import Photos</span>
        <span class="drop-hint">Drag images here or click to browse</span>
        <span class="drop-hint">Single or batch import supported</span>
      </button>

      <input
        ref="fileInputRef"
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/bmp"
        multiple
        class="file-input"
        @change="onFileChange"
      />

      <div class="panel-toolbar">
        <template v-if="isSelectMode">
          <button
            type="button"
            class="toolbar-btn toolbar-btn-danger"
            :disabled="selectedIds.length === 0 || isDeleting"
            @click="confirmDelete"
          >
            {{ isDeleting ? 'Deleting…' : `Delete (${selectedIds.length})` }}
          </button>
          <button
            type="button"
            class="toolbar-btn"
            :disabled="isDeleting"
            @click="cancelSelectMode"
          >
            Cancel
          </button>
        </template>
        <button
          v-else
          type="button"
          class="toolbar-btn"
          :disabled="isImporting || displayedPhotos.length === 0"
          @click="enterSelectMode"
        >
          Select
        </button>
      </div>

      <p v-if="isImporting" class="status-text">Importing…</p>

      <div ref="galleryScrollRef" class="gallery-scroll">
        <div v-if="displayedPhotos.length" class="photo-grid">
          <button
            v-for="photo in displayedPhotos"
            :key="photo.id"
            type="button"
            class="photo-item"
            :class="{
              selected: !isSelectMode && photo.id === selectedPhotoId,
              checked: isSelectMode && isPhotoChecked(photo.id),
            }"
            @click="selectPhoto(photo)"
          >
            <div class="photo-thumb-wrap">
              <span v-if="isSelectMode && isPhotoChecked(photo.id)" class="photo-check">✓</span>
              <img
                :src="getPhotoThumbnailUrl(photo.id)"
                :alt="photo.photoname"
                class="photo-thumb"
                loading="lazy"
                decoding="async"
              />
            </div>
          </button>
        </div>

        <p v-else-if="!loadingPhotos" class="empty-text">No photos yet</p>

        <div ref="loadSentinelRef" class="load-sentinel">
          <span v-if="loadingPhotos" class="status-text">Loading…</span>
        </div>
      </div>

      <p v-if="error" class="error-text">{{ error }}</p>
    </div>
  </aside>
</template>

<style scoped>
.display-sidebar {
  height: 100%;
  border-right: 1px solid var(--border);
  background: var(--bg);
  overflow: hidden;
}

.panel-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 16px;
  box-sizing: border-box;
}

.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-h);
  flex-shrink: 0;
}

.panel-toolbar {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.toolbar-btn {
  flex: 1;
  padding: 7px 12px;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-h);
  background: var(--surface);
  cursor: pointer;
  transition: background 0.15s, filter 0.15s;
}

.toolbar-btn:hover:not(:disabled) {
  background: var(--bg);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.toolbar-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.toolbar-btn-danger {
  color: #fff;
  background: #dc2626;
}

.toolbar-btn-danger:hover:not(:disabled) {
  filter: brightness(1.05);
  box-shadow: none;
}

.drop-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  min-height: 120px;
  padding: 16px 12px;
  border: 1px dashed var(--border);
  border-radius: 8px;
  background: transparent;
  color: var(--text);
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
  flex-shrink: 0;
}

.drop-zone:hover,
.drop-zone.dragging {
  border-color: var(--accent-border);
  background: var(--surface);
}

.drop-zone.importing {
  opacity: 0.7;
  cursor: wait;
}

.drop-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-h);
}

.drop-hint {
  font-size: 12px;
  text-align: center;
  line-height: 1.4;
}

.file-input {
  display: none;
}

.gallery-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 2px;
}

.photo-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}

.photo-item {
  aspect-ratio: 1;
  min-width: 0;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}

.photo-item.selected .photo-thumb-wrap {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.photo-item.checked .photo-thumb-wrap {
  outline: 2px solid #dc2626;
  outline-offset: 1px;
}

.photo-check {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  background: #dc2626;
}

.photo-thumb-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 6px;
  overflow: hidden;
  background: var(--surface);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.photo-thumb {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.25s ease, box-shadow 0.25s ease;
  transform-origin: center center;
}

.photo-thumb-wrap:hover {
  position: relative;
  z-index: 2;
  overflow: visible;
}

.photo-thumb-wrap:hover .photo-thumb {
  transform: scale(1.35);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
  border-radius: 6px;
}

.load-sentinel {
  display: flex;
  justify-content: center;
  min-height: 24px;
  padding: 8px 0 4px;
}

.status-text {
  margin: 0;
  font-size: 12px;
  color: var(--text);
}

.empty-text {
  margin: 0;
  font-size: 12px;
  color: var(--text);
  text-align: center;
}

.error-text {
  margin: 0;
  font-size: 12px;
  color: #dc2626;
  flex-shrink: 0;
}

.collapsed {
  border-right: 1px solid var(--border);
}
</style>
