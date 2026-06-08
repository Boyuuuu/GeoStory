<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  BATCH_SIZE,
  batchUpdatePhotosFromTravel,
  batchUpdatePhotosFromRole,
  deletePhotos,
  fetchPhotosBatch,
  getPhotoThumbnailUrl,
  importPhotos,
  isImageFile,
} from '../../api/photo.js'
import { fetchTravels, createTravel } from '../../api/travel.js'
import { fetchRoles, createRole } from '../../api/role.js'
import JournalImportDialog from '../map-mode/JournalImportDialog.vue'
import RoleImportDialog from './RoleImportDialog.vue'
import RoleMultiSelect from './RoleMultiSelect.vue'
import {
  createDefaultPhotoFilter,
  formatPhotoFilterSummary,
  normalizePhotoFilter,
  photoFilterKey,
} from '../../utils/photoFilter.js'

const props = defineProps({
  collapsed: {
    type: Boolean,
    default: false,
  },
  selectedPhotoId: {
    type: String,
    default: null,
  },
  photoFilter: {
    type: Object,
    default: () => createDefaultPhotoFilter(),
  },
})

const emit = defineEmits(['imported', 'select', 'deleted', 'batch-updated', 'travel-imported', 'role-imported', 'photos-changed'])

const isDragging = ref(false)
const isImporting = ref(false)
const isDeleting = ref(false)
const isUpdatingTravel = ref(false)
const isUpdatingRole = ref(false)
const isSelectMode = ref(false)
const travelDialogOpen = ref(false)
const travelDialogRef = ref(null)
const isImportingTravel = ref(false)
const roleDialogOpen = ref(false)
const roleDialogRef = ref(null)
const isImportingRole = ref(false)
const selectedIds = ref([])
const batchFromTravel = ref('')
const batchRoles = ref([])
const travelOptions = ref([])
const roleOptions = ref([])
const error = ref('')
const fileInputRef = ref(null)

const displayedPhotos = ref([])
const photoOffset = ref(0)
const hasMorePhotos = ref(true)
const loadingPhotos = ref(false)
const loadSentinelRef = ref(null)
const galleryScrollRef = ref(null)
let loadObserver = null
let fetchGeneration = 0

const filterSummary = computed(() => formatPhotoFilterSummary(props.photoFilter))
const totalFilteredCount = ref(null)

const resultCountLabel = computed(() => {
  if (loadingPhotos.value && displayedPhotos.value.length === 0) {
    return 'Loading filtered photos…'
  }
  if (totalFilteredCount.value === null) {
    return filterSummary.value
  }
  return `${filterSummary.value} · ${totalFilteredCount.value} photo${totalFilteredCount.value === 1 ? '' : 's'}`
})

function openFilePicker() {
  if (isImporting.value) return
  fileInputRef.value?.click()
}

async function loadMorePhotos(reset = false) {
  if (loadingPhotos.value && !reset) return
  if (!reset && !hasMorePhotos.value) return

  const generation = reset ? ++fetchGeneration : fetchGeneration
  loadingPhotos.value = true
  error.value = ''

  try {
    const offset = reset ? 0 : photoOffset.value
    const filter = normalizePhotoFilter(props.photoFilter)
    const data = await fetchPhotosBatch(offset, BATCH_SIZE, filter)

    if (generation !== fetchGeneration) return

    if (reset) {
      displayedPhotos.value = data.items
      totalFilteredCount.value = data.total
      galleryScrollRef.value?.scrollTo({ top: 0, behavior: 'auto' })
    } else {
      displayedPhotos.value.push(...data.items)
    }

    photoOffset.value = offset + data.items.length
    hasMorePhotos.value = data.hasMore
  } catch (loadError) {
    if (generation !== fetchGeneration) return
    error.value = loadError.message || 'Failed to load photos'
  } finally {
    if (generation === fetchGeneration) {
      loadingPhotos.value = false
    }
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
    emit('photos-changed')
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
  batchFromTravel.value = ''
  batchRoles.value = []
  error.value = ''
  loadTravels()
  loadRoles()
}

function cancelSelectMode() {
  isSelectMode.value = false
  selectedIds.value = []
  batchFromTravel.value = ''
  batchRoles.value = []
}

async function loadTravels() {
  try {
    const travels = await fetchTravels()
    travelOptions.value = travels.map((travel) => travel.name).filter(Boolean)
  } catch {
    travelOptions.value = []
  }
}

async function loadRoles() {
  try {
    const roles = await fetchRoles()
    roleOptions.value = roles.map((role) => role.name).filter(Boolean)
  } catch {
    roleOptions.value = []
  }
}

async function handleTravelImport(data) {
  isImportingTravel.value = true
  error.value = ''

  try {
    const entry = await createTravel(data)
    await loadTravels()
    emit('travel-imported', entry)
    travelDialogRef.value?.close()
  } catch (importError) {
    travelDialogOpen.value = true
    travelDialogRef.value?.setError(importError.message || 'Failed to save travel entry')
  } finally {
    isImportingTravel.value = false
  }
}

async function handleRoleImport(data) {
  isImportingRole.value = true
  error.value = ''

  try {
    await createRole(data)
    await loadRoles()
    emit('role-imported')
    roleDialogRef.value?.close()
  } catch (importError) {
    roleDialogOpen.value = true
    roleDialogRef.value?.setError(importError.message || 'Failed to save role entry')
  } finally {
    isImportingRole.value = false
  }
}

async function applyBatchFromTravel() {
  if (selectedIds.value.length === 0 || isUpdatingTravel.value) return

  isUpdatingTravel.value = true
  error.value = ''

  try {
    const result = await batchUpdatePhotosFromTravel(selectedIds.value, batchFromTravel.value || null)
    emit('batch-updated', result.updated)
    emit('photos-changed')
    cancelSelectMode()
    await refreshPhotos()
  } catch (updateError) {
    error.value = updateError.message || 'Failed to update From Travel'
  } finally {
    isUpdatingTravel.value = false
  }
}

async function applyBatchRoles() {
  if (selectedIds.value.length === 0 || isUpdatingRole.value) return

  isUpdatingRole.value = true
  error.value = ''

  try {
    const result = await batchUpdatePhotosFromRole(selectedIds.value, batchRoles.value)
    emit('batch-updated', result.updated)
    emit('photos-changed')
    cancelSelectMode()
    await refreshPhotos()
  } catch (updateError) {
    error.value = updateError.message || 'Failed to update roles'
  } finally {
    isUpdatingRole.value = false
  }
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
    emit('photos-changed')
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

function updatePhotosInList(updatedPhotos) {
  for (const updated of updatedPhotos) {
    updatePhotoInList(updated)
  }
}

defineExpose({ updatePhotoInList, updatePhotosInList, refreshPhotos })

watch(
  () => photoFilterKey(props.photoFilter),
  async () => {
    cancelSelectMode()
    await refreshPhotos()
  },
  { flush: 'post' },
)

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
      <div v-if="!isSelectMode" class="import-section">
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
          <span class="drop-hint">Drag or click to browse</span>
        </button>

        <div class="top-actions-row">
          <button
            type="button"
            class="top-action-btn top-action-btn-accent"
            :disabled="isImporting || displayedPhotos.length === 0"
            @click="enterSelectMode"
          >
            Select
          </button>
          <button
            type="button"
            class="top-action-btn"
            :disabled="isImportingTravel"
            @click="travelDialogOpen = true"
          >
            Import Travel
          </button>
          <button
            type="button"
            class="top-action-btn"
            :disabled="isImportingRole"
            @click="roleDialogOpen = true"
          >
            Import Role
          </button>
        </div>
      </div>

      <input
        ref="fileInputRef"
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/bmp"
        multiple
        class="file-input"
        @change="onFileChange"
      />

      <div v-if="isSelectMode" class="select-mode-panel">
        <div class="batch-travel-bar">
          <label class="batch-travel-field">
            <span class="batch-travel-label">From Travel</span>
            <select
              v-model="batchFromTravel"
              class="batch-travel-select"
              :disabled="isUpdatingTravel || isUpdatingRole || isDeleting"
            >
              <option value="">— None —</option>
              <option v-for="name in travelOptions" :key="name" :value="name">
                {{ name }}
              </option>
            </select>
          </label>
          <button
            type="button"
            class="toolbar-btn toolbar-btn-primary"
            :disabled="selectedIds.length === 0 || isUpdatingTravel || isUpdatingRole || isDeleting"
            @click="applyBatchFromTravel"
          >
            {{ isUpdatingTravel ? 'Applying…' : `Apply (${selectedIds.length})` }}
          </button>
        </div>

        <div class="batch-travel-bar">
          <div class="batch-travel-field">
            <span class="batch-travel-label">Role</span>
            <RoleMultiSelect
              v-model="batchRoles"
              :options="roleOptions"
              :disabled="isUpdatingTravel || isUpdatingRole || isDeleting"
            />
          </div>
          <button
            type="button"
            class="toolbar-btn toolbar-btn-primary"
            :disabled="selectedIds.length === 0 || isUpdatingTravel || isUpdatingRole || isDeleting"
            @click="applyBatchRoles"
          >
            {{ isUpdatingRole ? 'Applying…' : `Apply (${selectedIds.length})` }}
          </button>
        </div>

        <div class="select-mode-toolbar">
          <button
            type="button"
            class="toolbar-btn toolbar-btn-danger"
            :disabled="selectedIds.length === 0 || isDeleting || isUpdatingTravel || isUpdatingRole"
            @click="confirmDelete"
          >
            {{ isDeleting ? 'Deleting…' : `Delete (${selectedIds.length})` }}
          </button>
          <button
            type="button"
            class="toolbar-btn"
            :disabled="isDeleting || isUpdatingTravel || isUpdatingRole"
            @click="cancelSelectMode"
          >
            Cancel
          </button>
        </div>
      </div>

      <p v-if="isImporting" class="status-text">Importing…</p>

      <p class="sidebar-filter-bar">{{ resultCountLabel }}</p>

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

        <p v-else-if="!loadingPhotos" class="empty-text">No photos in this album</p>

        <div ref="loadSentinelRef" class="load-sentinel">
          <span v-if="loadingPhotos" class="status-text">Loading…</span>
        </div>
      </div>

      <p v-if="error" class="error-text">{{ error }}</p>
    </div>

    <JournalImportDialog
      ref="travelDialogRef"
      v-model:open="travelDialogOpen"
      :submitting="isImportingTravel"
      @submit="handleTravelImport"
    />

    <RoleImportDialog
      ref="roleDialogRef"
      v-model:open="roleDialogOpen"
      :submitting="isImportingRole"
      @submit="handleRoleImport"
    />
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
  gap: 10px;
  height: 100%;
  min-height: 0;
  padding: 16px;
  box-sizing: border-box;
}

.import-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

.top-actions-row {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.top-action-btn {
  flex: 1;
  min-width: 0;
  padding: 8px 6px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.25;
  text-align: center;
  color: var(--text-h);
  background: var(--surface);
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, filter 0.15s;
}

.top-action-btn:hover:not(:disabled) {
  background: var(--bg);
  border-color: var(--accent-border);
}

.top-action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.top-action-btn-accent {
  color: #fff;
  background: var(--accent);
  border-color: transparent;
}

.top-action-btn-accent:hover:not(:disabled) {
  filter: brightness(1.05);
  background: var(--accent);
}

.select-mode-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

.select-mode-toolbar {
  display: flex;
  gap: 8px;
}

.select-mode-toolbar .toolbar-btn {
  flex: 1;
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

.toolbar-btn-primary {
  color: #fff;
  background: var(--accent);
}

.toolbar-btn-primary:hover:not(:disabled) {
  filter: brightness(1.05);
}

.batch-travel-bar {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  flex-shrink: 0;
}

.batch-travel-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.batch-travel-label {
  font-size: 11px;
  font-weight: 500;
  color: var(--text-h);
}

.batch-travel-select {
  width: 100%;
  padding: 7px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 12px;
  font-family: inherit;
  color: var(--text-h);
  background: var(--bg);
  box-sizing: border-box;
}

.batch-travel-select:focus {
  outline: none;
  border-color: var(--accent);
}

.batch-travel-bar .toolbar-btn-primary {
  flex: 0 0 auto;
  min-width: 96px;
}

.drop-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 100%;
  min-height: 52px;
  padding: 10px 12px;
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

.sidebar-filter-bar {
  margin: 0;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--text-h);
  background: var(--surface);
  flex-shrink: 0;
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
