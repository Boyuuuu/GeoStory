<script setup>
import { ref } from 'vue'
import AlbumSubNavBar from './AlbumSubNavBar.vue'
import AlbumDisplaySidebar from './AlbumDisplaySidebar.vue'
import AlbumMainDisplay from './AlbumMainDisplay.vue'
import AlbumBottomControlPanel from './AlbumBottomControlPanel.vue'

const leftCollapsed = ref(false)
const bottomCollapsed = ref(false)
const selectedPhoto = ref(null)
const sidebarRef = ref(null)

function toggleLeftPanel() {
  leftCollapsed.value = !leftCollapsed.value
}

function toggleBottomPanel() {
  bottomCollapsed.value = !bottomCollapsed.value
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
}
</script>

<template>
  <div class="album-dashboard">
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
        @select="handlePhotoSelect"
        @deleted="handlePhotosDeleted"
      />
    </div>

    <div class="album-column">
      <AlbumSubNavBar />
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
            :collapsed="bottomCollapsed"
            :photo="selectedPhoto"
            @updated="handlePhotoUpdate"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.album-dashboard {
  display: flex;
  height: 100%;
  overflow: hidden;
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
