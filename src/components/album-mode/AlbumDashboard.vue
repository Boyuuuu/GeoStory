<script setup>
import { ref } from 'vue'
import AlbumSubNavBar from './AlbumSubNavBar.vue'
import AlbumDisplaySidebar from './AlbumDisplaySidebar.vue'
import AlbumMainDisplay from './AlbumMainDisplay.vue'
import AlbumBottomControlPanel from './AlbumBottomControlPanel.vue'
import {
  createDefaultPhotoFilter,
  normalizePhotoFilter,
  photoMatchesFilter,
} from '../../utils/photoFilter.js'

const leftCollapsed = ref(false)
const bottomCollapsed = ref(false)
const subNavCollapsed = ref(false)
const photoFilter = ref(createDefaultPhotoFilter())
const selectedPhoto = ref(null)
const sidebarRef = ref(null)
const bottomPanelRef = ref(null)
const subNavRef = ref(null)

function handlePhotosChanged() {
  subNavRef.value?.loadAlbums()
}

function handleTravelImported() {
  bottomPanelRef.value?.loadTravels()
  subNavRef.value?.loadAlbums()
}

function handleRoleImported() {
  bottomPanelRef.value?.loadRoles()
  subNavRef.value?.loadAlbums()
}

function handleFilterChange(filter) {
  photoFilter.value = normalizePhotoFilter(filter)
  if (selectedPhoto.value && !photoMatchesFilter(selectedPhoto.value, photoFilter.value)) {
    selectedPhoto.value = null
  }
}

function toggleLeftPanel() {
  leftCollapsed.value = !leftCollapsed.value
}

function toggleBottomPanel() {
  bottomCollapsed.value = !bottomCollapsed.value
}

function toggleSubNav() {
  subNavCollapsed.value = !subNavCollapsed.value
}

function handlePhotoSelect(photo) {
  selectedPhoto.value = photo
}

function handlePhotoUpdate(updated) {
  selectedPhoto.value = updated
  sidebarRef.value?.updatePhotoInList(updated)
}

function handlePhotosDeleted(deletedIds) {
  if (selectedPhoto.value && deletedIds.includes(selectedPhoto.value.id)) {
    selectedPhoto.value = null
  }
  subNavRef.value?.loadAlbums()
}

function handleBatchPhotoUpdate(updatedPhotos) {
  if (selectedPhoto.value) {
    const match = updatedPhotos.find((photo) => photo.id === selectedPhoto.value.id)
    if (match) {
      selectedPhoto.value = match
    }
  }
  sidebarRef.value?.updatePhotosInList(updatedPhotos)
  subNavRef.value?.loadAlbums()
}
</script>

<template>
  <div class="album-dashboard">
    <div class="sub-nav-panel" :class="{ collapsed: subNavCollapsed }">
      <button
        type="button"
        class="collapse-btn-subnav"
        :title="subNavCollapsed ? 'Expand sub navigation' : 'Collapse sub navigation'"
        @click="toggleSubNav"
      >
        {{ subNavCollapsed ? '∨' : '∧' }}
      </button>
      <AlbumSubNavBar
        ref="subNavRef"
        :collapsed="subNavCollapsed"
        :active-filter="photoFilter"
        @filter-change="handleFilterChange"
      />
    </div>

    <div class="album-body">
      <div class="sidebar" :class="{ collapsed: leftCollapsed }">
        <button
          type="button"
          class="collapse-btn-left"
          :title="leftCollapsed ? 'Expand panel' : 'Collapse panel'"
          @click="toggleLeftPanel"
        >
          {{ leftCollapsed ? '›' : '‹' }}
        </button>
        <AlbumDisplaySidebar
          ref="sidebarRef"
          :collapsed="leftCollapsed"
          :selected-photo-id="selectedPhoto?.id ?? null"
          :photo-filter="photoFilter"
          @select="handlePhotoSelect"
          @deleted="handlePhotosDeleted"
          @batch-updated="handleBatchPhotoUpdate"
          @travel-imported="handleTravelImported"
          @role-imported="handleRoleImported"
          @photos-changed="handlePhotosChanged"
        />
      </div>

      <div class="album-column">
        <div class="album-content">
          <div class="main-display-wrap">
            <AlbumMainDisplay :photo="selectedPhoto" />
          </div>
          <div class="bottom-panel" :class="{ collapsed: bottomCollapsed }">
            <button
              type="button"
              class="collapse-btn-bottom"
              :title="bottomCollapsed ? 'Expand panel' : 'Collapse panel'"
              @click="toggleBottomPanel"
            >
              {{ bottomCollapsed ? '∧' : '∨' }}
            </button>
            <AlbumBottomControlPanel
              ref="bottomPanelRef"
              :collapsed="bottomCollapsed"
              :photo="selectedPhoto"
              @updated="handlePhotoUpdate"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.album-dashboard {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.album-body {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.sub-nav-panel {
  position: relative;
  flex-shrink: 0;
  transition: min-height 0.2s ease;
  min-height: 84px;
  overflow: hidden;
}

.sub-nav-panel.collapsed {
  min-height: 0;
}

.collapse-btn-subnav {
  position: absolute;
  bottom: -12px;
  left: 50%;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 50%;
  font-size: 12px;
  line-height: 1;
  color: var(--text);
  background: var(--bg);
  cursor: pointer;
  transform: translateX(-50%);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.collapse-btn-subnav:hover {
  color: var(--text-h);
  border-color: var(--accent-border);
}

.sidebar {
  position: relative;
  flex: 0 0 40%;
  min-width: 240px;
  max-width: 520px;
  transition: flex-basis 0.2s ease, min-width 0.2s ease, max-width 0.2s ease;
}

.sidebar.collapsed {
  flex: 0 0 40px;
  min-width: 40px;
  max-width: 40px;
}

.collapse-btn-left {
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

.collapse-btn-left:hover {
  color: var(--text-h);
  border-color: var(--accent-border);
}

.album-column {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.album-content {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.main-display-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.bottom-panel {
  position: relative;
  flex: 0 0 240px;
  min-height: 40px;
  transition: flex-basis 0.2s ease;
}

.bottom-panel.collapsed {
  flex: 0 0 40px;
}

.collapse-btn-bottom {
  position: absolute;
  top: -12px;
  left: 50%;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 50%;
  font-size: 12px;
  line-height: 1;
  color: var(--text);
  background: var(--bg);
  cursor: pointer;
  transform: translateX(-50%);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.collapse-btn-bottom:hover {
  color: var(--text-h);
  border-color: var(--accent-border);
}
</style>
