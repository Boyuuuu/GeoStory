<script setup>
import { ref } from 'vue'
import { createTravel } from '../../api/travel.js'
import JournalImportDialog from './JournalImportDialog.vue'

defineProps({
  collapsed: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['import', 'pick-from-map'])

const dialogOpen = ref(false)
const dialogRef = ref(null)
const submitting = ref(false)

async function handleImport(data) {
  submitting.value = true
  try {
    const entry = await createTravel(data)
    emit('import', entry)
    dialogRef.value?.close()
  } catch (error) {
    dialogOpen.value = true
    dialogRef.value?.setError(error.message || 'Failed to save travel entry')
  } finally {
    submitting.value = false
  }
}

function handlePickFromMap() {
  emit('pick-from-map')
}

function hideForPick() {
  dialogRef.value?.hideForPick()
}

function showAfterPick() {
  dialogRef.value?.showAfterPick()
}

function setCoordinates(longitude, latitude) {
  dialogRef.value?.setCoordinates(longitude, latitude)
}

defineExpose({ hideForPick, showAfterPick, setCoordinates })
</script>

<template>
  <aside class="upload-panel" :class="{ collapsed }">
    <div v-if="!collapsed" class="panel-body">
      <h2 class="panel-title">Control Panel</h2>
      <button type="button" class="import-btn" @click="dialogOpen = true">
        Import Travel Journal
      </button>
    </div>

    <JournalImportDialog
      ref="dialogRef"
      v-model:open="dialogOpen"
      :submitting="submitting"
      @submit="handleImport"
      @pick-from-map="handlePickFromMap"
    />
  </aside>
</template>

<style scoped>
.upload-panel {
  height: 100%;
  border-right: 1px solid var(--border);
  background: var(--bg);
  overflow: hidden;
}

.panel-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: 100%;
  padding: 16px;
  box-sizing: border-box;
}

.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-h);
}

.import-btn {
  width: 100%;
  padding: 10px 16px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  background: var(--accent);
  cursor: pointer;
  transition: filter 0.15s;
}

.import-btn:hover {
  filter: brightness(1.05);
}

.collapsed {
  border-right: 1px solid var(--border);
}
</style>
