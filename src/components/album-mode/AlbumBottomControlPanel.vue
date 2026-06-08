<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { updatePhoto } from '../../api/photo.js'
import { fetchTravels } from '../../api/travel.js'
import { fetchRoles } from '../../api/role.js'
import RoleMultiSelect from './RoleMultiSelect.vue'

const props = defineProps({
  collapsed: {
    type: Boolean,
    default: false,
  },
  photo: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['updated'])

const displayMode = ref('brief')
const isEditing = ref(false)
const isSaving = ref(false)
const error = ref('')
const travelOptions = ref([])
const travels = ref([])
const roleOptions = ref([])

function findTravelByName(name) {
  if (!name) return null
  return travels.value.find((travel) => travel.name === name) ?? null
}

function resolveCoordinates(photo) {
  const travel = findTravelByName(photo?.fromtravel)
  return {
    lon: photo?.lon ?? travel?.lon ?? null,
    lat: photo?.lat ?? travel?.lat ?? null,
  }
}

function applyTravelDefaults(targetForm, travel, photo) {
  if (!travel) return

  targetForm.lon = photo?.lon ?? travel.lon ?? ''
  targetForm.lat = photo?.lat ?? travel.lat ?? ''
  targetForm.traveltime = toDatetimeLocal(photo?.traveltime ?? travel.time)
}

function formatRoleList(roles) {
  if (!Array.isArray(roles) || roles.length === 0) return '—'
  return roles.join(', ')
}

const allFields = computed(() => {
  if (!props.photo) return []

  const coords = resolveCoordinates(props.photo)

  return [
    { key: 'id', label: 'ID', value: props.photo.id, detailedOnly: true },
    { key: 'photoname', label: 'Photo Name', value: formatValue(props.photo.photoname) },
    { key: 'lon', label: 'Longitude', value: formatValue(coords.lon) },
    { key: 'lat', label: 'Latitude', value: formatValue(coords.lat) },
    { key: 'importtime', label: 'Import Time', value: formatTime(props.photo.importtime) },
    { key: 'fromtravel', label: 'From Travel', value: formatValue(props.photo.fromtravel) },
    { key: 'role', label: 'Role', value: formatRoleList(props.photo.role) },
    { key: 'traveltime', label: 'Travel Time', value: formatTime(props.photo.traveltime ?? findTravelByName(props.photo.fromtravel)?.time) },
    { key: 'filepath', label: 'File Path', value: props.photo.filepath, detailedOnly: true },
    { key: 'notes', label: 'Notes', value: formatValue(props.photo.notes) },
  ]
})

const editForm = reactive({
  photoname: '',
  lon: '',
  lat: '',
  fromtravel: '',
  roles: [],
  traveltime: '',
  notes: '',
})

const visibleFields = computed(() => {
  if (displayMode.value === 'detailed') {
    return allFields.value
  }
  return allFields.value.filter((field) => !field.detailedOnly)
})

function formatValue(value) {
  if (value === null || value === undefined || value === '') {
    return '—'
  }
  return String(value)
}

function formatTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

function toDatetimeLocal(value) {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
    return value.slice(0, 16)
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (num) => String(num).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function resetEditForm() {
  if (!props.photo) return

  editForm.photoname = props.photo.photoname ?? ''
  editForm.fromtravel = props.photo.fromtravel ?? ''
  editForm.roles = Array.isArray(props.photo.role) ? [...props.photo.role] : []
  editForm.notes = props.photo.notes ?? ''

  const travel = findTravelByName(editForm.fromtravel)
  if (travel) {
    applyTravelDefaults(editForm, travel, props.photo)
  } else {
    editForm.lon = props.photo.lon ?? ''
    editForm.lat = props.photo.lat ?? ''
    editForm.traveltime = toDatetimeLocal(props.photo.traveltime)
  }
}

async function loadTravels() {
  try {
    const items = await fetchTravels()
    travels.value = items
    travelOptions.value = items.map((travel) => travel.name).filter(Boolean)
  } catch {
    travels.value = []
    travelOptions.value = []
  }
}

async function loadRoles() {
  try {
    const items = await fetchRoles()
    roleOptions.value = items.map((role) => role.name).filter(Boolean)
  } catch {
    roleOptions.value = []
  }
}

function startEdit() {
  if (!props.photo) return
  resetEditForm()
  isEditing.value = true
  error.value = ''
}

function cancelEdit() {
  isEditing.value = false
  error.value = ''
}

async function saveEdit() {
  if (!props.photo || isSaving.value) return

  isSaving.value = true
  error.value = ''

  try {
    const updated = await updatePhoto(props.photo.id, {
      photoname: editForm.photoname,
      lon: editForm.lon === '' ? null : editForm.lon,
      lat: editForm.lat === '' ? null : editForm.lat,
      fromtravel: editForm.fromtravel || null,
      role: editForm.roles,
      traveltime: editForm.traveltime || null,
      notes: editForm.notes,
    })
    isEditing.value = false
    emit('updated', updated)
  } catch (saveError) {
    error.value = saveError.message || 'Failed to save photo'
  } finally {
    isSaving.value = false
  }
}

watch(
  () => editForm.fromtravel,
  (name) => {
    if (!isEditing.value) return

    const travel = findTravelByName(name)
    if (travel) {
      editForm.lon = travel.lon ?? ''
      editForm.lat = travel.lat ?? ''
      editForm.traveltime = toDatetimeLocal(travel.time)
      return
    }

    if (!name) {
      editForm.lon = props.photo?.lon ?? ''
      editForm.lat = props.photo?.lat ?? ''
      editForm.traveltime = toDatetimeLocal(props.photo?.traveltime)
    }
  },
)

watch(
  () => props.photo?.id,
  () => {
    isEditing.value = false
    error.value = ''
    resetEditForm()
  },
)

watch(
  () => props.collapsed,
  (collapsed) => {
    if (!collapsed) {
      if (travelOptions.value.length === 0) {
        loadTravels()
      }
      if (roleOptions.value.length === 0) {
        loadRoles()
      }
    }
  },
  { immediate: true },
)

defineExpose({ loadTravels, loadRoles })
</script>

<template>
  <div class="bottom-control-panel" :class="{ collapsed }">
    <div v-if="!collapsed" class="panel-body">
      <div class="panel-header">
        <h2 class="panel-title">Control Panel</h2>
        <div v-if="photo" class="panel-actions">
          <button
            type="button"
            class="action-btn"
            :class="{ active: displayMode === 'brief' }"
            @click="displayMode = 'brief'"
          >
            Brief
          </button>
          <button
            type="button"
            class="action-btn"
            :class="{ active: displayMode === 'detailed' }"
            @click="displayMode = 'detailed'"
          >
            Detailed
          </button>
          <button
            v-if="!isEditing"
            type="button"
            class="action-btn action-btn-primary"
            @click="startEdit"
          >
            Edit
          </button>
        </div>
      </div>

      <div v-if="photo && isEditing" class="edit-form">
        <label class="edit-field">
          <span class="edit-label">Photo Name</span>
          <input v-model="editForm.photoname" type="text" class="edit-input" />
        </label>

        <div class="edit-row">
          <label class="edit-field">
            <span class="edit-label">Longitude</span>
            <input v-model="editForm.lon" type="text" inputmode="decimal" class="edit-input" />
          </label>
          <label class="edit-field">
            <span class="edit-label">Latitude</span>
            <input v-model="editForm.lat" type="text" inputmode="decimal" class="edit-input" />
          </label>
        </div>

        <label class="edit-field">
          <span class="edit-label">From Travel</span>
          <select v-model="editForm.fromtravel" class="edit-input">
            <option value="">— None —</option>
            <option v-for="name in travelOptions" :key="name" :value="name">
              {{ name }}
            </option>
          </select>
        </label>

        <div class="edit-field">
          <span class="edit-label">Role</span>
          <RoleMultiSelect v-model="editForm.roles" :options="roleOptions" :disabled="isSaving" />
        </div>

        <label class="edit-field">
          <span class="edit-label">Travel Time</span>
          <input v-model="editForm.traveltime" type="datetime-local" class="edit-input" />
        </label>

        <label class="edit-field">
          <span class="edit-label">Notes</span>
          <textarea v-model="editForm.notes" rows="2" class="edit-input edit-textarea" />
        </label>

        <div class="edit-actions">
          <button type="button" class="action-btn" :disabled="isSaving" @click="cancelEdit">
            Cancel
          </button>
          <button
            type="button"
            class="action-btn action-btn-primary"
            :disabled="isSaving"
            @click="saveEdit"
          >
            {{ isSaving ? 'Saving…' : 'Save' }}
          </button>
        </div>
      </div>

      <div v-else-if="photo" class="photo-meta">
        <div v-for="field in visibleFields" :key="field.key" class="meta-row">
          <span class="meta-label">{{ field.label }}</span>
          <span class="meta-value">{{ field.value }}</span>
        </div>
      </div>

      <p v-else class="empty-text">Select a photo to view details</p>

      <p v-if="error" class="error-text">{{ error }}</p>
    </div>
  </div>
</template>

<style scoped>
.bottom-control-panel {
  height: 100%;
  border-top: 1px solid var(--border);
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

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
}

.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-h);
}

.panel-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.action-btn {
  padding: 5px 12px;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text);
  background: var(--surface);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.action-btn:hover:not(:disabled) {
  color: var(--text-h);
}

.action-btn.active {
  color: var(--text-h);
  background: var(--bg);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.action-btn-primary {
  color: #fff;
  background: var(--accent);
}

.action-btn-primary:hover:not(:disabled) {
  filter: brightness(1.05);
}

.action-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.photo-meta,
.edit-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  min-height: 0;
}

.meta-row {
  display: grid;
  grid-template-columns: 110px 1fr;
  gap: 12px;
  align-items: start;
  font-size: 13px;
}

.meta-label {
  color: var(--text);
  font-weight: 500;
}

.meta-value {
  color: var(--text-h);
  word-break: break-all;
}

.edit-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.edit-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.edit-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-h);
}

.edit-input {
  width: 100%;
  padding: 6px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 13px;
  font-family: inherit;
  color: var(--text-h);
  background: var(--bg);
  box-sizing: border-box;
}

.edit-input:focus {
  outline: none;
  border-color: var(--accent);
}

.edit-textarea {
  resize: vertical;
  min-height: 56px;
}

.edit-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
}

.empty-text {
  margin: 0;
  font-size: 13px;
  color: var(--text);
}

.error-text {
  margin: 0;
  font-size: 12px;
  color: #dc2626;
  flex-shrink: 0;
}
</style>
