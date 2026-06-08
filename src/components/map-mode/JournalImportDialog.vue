<script setup>
import { reactive, ref } from 'vue'
import { searchLocations } from '../../api/geocode.js'
import LocationPickerDialog from './LocationPickerDialog.vue'

const open = defineModel('open', { type: Boolean, default: false })

defineProps({
  submitting: {
    type: Boolean,
    default: false,
  },
  allowPickFromMap: {
    type: Boolean,
    default: true,
  },
})

const emit = defineEmits(['submit'])

const locationPickerOpen = ref(false)
const locationSearchQuery = ref('')
const locationSearchResults = ref([])
const locationSearching = ref(false)
const locationSearchError = ref('')

const form = reactive({
  name: '',
  longitude: '',
  latitude: '',
  time: '',
  remark: '',
})

const error = ref('')

function resetForm() {
  form.name = ''
  form.longitude = ''
  form.latitude = ''
  form.time = ''
  form.remark = ''
  error.value = ''
  locationSearchQuery.value = ''
  locationSearchResults.value = []
  locationSearchError.value = ''
}

function close() {
  open.value = false
  resetForm()
}

function hideForPick() {
  open.value = false
  error.value = ''
}

function showAfterPick() {
  open.value = true
}

function setCoordinates(longitude, latitude) {
  form.longitude = longitude.toFixed(6)
  form.latitude = latitude.toFixed(6)
  error.value = ''
  locationSearchError.value = ''
}

async function runLocationSearch() {
  const query = locationSearchQuery.value.trim()
  if (!query) {
    locationSearchResults.value = []
    locationSearchError.value = ''
    return
  }

  locationSearching.value = true
  locationSearchError.value = ''

  try {
    locationSearchResults.value = await searchLocations(query)
    if (locationSearchResults.value.length === 0) {
      locationSearchError.value = 'No locations found'
    }
  } catch {
    locationSearchResults.value = []
    locationSearchError.value = 'Failed to search locations'
  } finally {
    locationSearching.value = false
  }
}

function applyLocationSearchResult(result) {
  setCoordinates(result.longitude, result.latitude)
  if (!form.name.trim() && result.label) {
    form.name = result.label.split(',')[0].trim()
  }
  locationSearchResults.value = []
  locationSearchError.value = ''
}

function openLocationPicker() {
  error.value = ''
  locationPickerOpen.value = true
}

function handleLocationPicked({ longitude, latitude }) {
  setCoordinates(longitude, latitude)
}

function requestPickFromMap() {
  openLocationPicker()
}

function setError(message) {
  error.value = message
}

function validate() {
  const name = form.name.trim()
  const lng = Number(form.longitude)
  const lat = Number(form.latitude)

  if (!name) {
    error.value = 'Please enter a name'
    return null
  }
  if (form.longitude === '' || form.latitude === '') {
    error.value = 'Please enter longitude and latitude'
    return null
  }
  if (Number.isNaN(lng) || Number.isNaN(lat)) {
    error.value = 'Coordinates must be valid numbers'
    return null
  }
  if (lng < -180 || lng > 180) {
    error.value = 'Longitude must be between -180 and 180'
    return null
  }
  if (lat < -90 || lat > 90) {
    error.value = 'Latitude must be between -90 and 90'
    return null
  }
  if (!form.time) {
    error.value = 'Please enter a time'
    return null
  }

  return {
    name,
    longitude: lng,
    latitude: lat,
    time: form.time,
    remark: form.remark.trim(),
  }
}

function handleSubmit() {
  const data = validate()
  if (!data) return

  emit('submit', data)
}

function onBackdropClick(event) {
  if (event.target === event.currentTarget) close()
}

defineExpose({ hideForPick, showAfterPick, setCoordinates, setError, resetForm, close })
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="dialog-backdrop" @click="onBackdropClick">
      <div class="dialog" role="dialog" aria-labelledby="journal-import-title">
        <header class="dialog-header">
          <h2 id="journal-import-title" class="dialog-title">Import Travel Journal</h2>
          <button type="button" class="dialog-close" aria-label="Close" @click="close">
            ×
          </button>
        </header>

        <form class="dialog-body" @submit.prevent="handleSubmit">
          <label class="field">
            <span class="field-label">Name</span>
            <input
              v-model="form.name"
              type="text"
              placeholder="e.g. Summer trip to Kyoto"
              class="field-input"
            />
          </label>

          <div class="field">
            <span class="field-label">Coordinates</span>
            <div v-if="allowPickFromMap" class="location-search-row">
              <input
                v-model="locationSearchQuery"
                type="text"
                class="field-input"
                placeholder="Search city, place, or address…"
                @keydown.enter.prevent="runLocationSearch"
              />
              <button
                type="button"
                class="search-btn"
                :disabled="locationSearching"
                @click="runLocationSearch"
              >
                {{ locationSearching ? '…' : 'Search' }}
              </button>
            </div>
            <ul v-if="locationSearchResults.length" class="location-results">
              <li v-for="(result, index) in locationSearchResults" :key="`${result.label}-${index}`">
                <button type="button" class="location-result-btn" @click="applyLocationSearchResult(result)">
                  {{ result.label }}
                </button>
              </li>
            </ul>
            <p v-if="locationSearchError" class="field-hint field-hint-error">{{ locationSearchError }}</p>
            <div class="coord-row">
              <label class="coord-field">
                <span class="coord-sublabel">Longitude</span>
                <input
                  v-model="form.longitude"
                  type="text"
                  inputmode="decimal"
                  placeholder="116.4074"
                  class="field-input"
                />
              </label>
              <label class="coord-field">
                <span class="coord-sublabel">Latitude</span>
                <input
                  v-model="form.latitude"
                  type="text"
                  inputmode="decimal"
                  placeholder="39.9042"
                  class="field-input"
                />
              </label>
            </div>
            <button
              v-if="allowPickFromMap"
              type="button"
              class="pick-btn"
              @click="requestPickFromMap"
            >
              Pick from Map
            </button>
          </div>

          <label class="field">
            <span class="field-label">Time</span>
            <input v-model="form.time" type="datetime-local" class="field-input" />
          </label>

          <label class="field">
            <span class="field-label">Notes</span>
            <textarea
              v-model="form.remark"
              rows="3"
              placeholder="Record your thoughts or impressions…"
              class="field-input field-textarea"
            />
          </label>

          <p v-if="error" class="field-error">{{ error }}</p>

          <footer class="dialog-footer">
            <button type="button" class="btn btn-secondary" :disabled="submitting" @click="close">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary" :disabled="submitting">
              {{ submitting ? 'Importing…' : 'Import' }}
            </button>
          </footer>
        </form>
      </div>
    </div>

    <LocationPickerDialog
      v-model:open="locationPickerOpen"
      :longitude="form.longitude"
      :latitude="form.latitude"
      @confirm="handleLocationPicked"
    />
  </Teleport>
</template>

<style scoped>
.dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.4);
}

.dialog {
  width: 100%;
  max-width: 420px;
  border-radius: 12px;
  background: var(--bg);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
}

.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}

.dialog-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-h);
}

.dialog-close {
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

.dialog-close:hover {
  color: var(--text-h);
  background: var(--surface);
}

.dialog-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-h);
}

.coord-row {
  display: flex;
  gap: 8px;
}

.location-search-row {
  display: flex;
  gap: 8px;
}

.search-btn {
  flex-shrink: 0;
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-h);
  background: var(--surface);
  cursor: pointer;
}

.search-btn:hover:not(:disabled) {
  border-color: var(--accent-border);
}

.search-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.location-results {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 120px;
  overflow-y: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
}

.location-result-btn {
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

.location-results li:last-child .location-result-btn {
  border-bottom: none;
}

.location-result-btn:hover {
  background: var(--bg);
}

.field-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text);
}

.field-hint-error {
  color: #dc2626;
}

.coord-field {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.coord-sublabel {
  font-size: 12px;
  color: var(--text);
}

.field-input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  font-family: inherit;
  color: var(--text-h);
  background: var(--bg);
  transition: border-color 0.15s;
}

.field-input:focus {
  outline: none;
  border-color: var(--accent);
}

.pick-btn {
  margin-top: 2px;
  padding: 7px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-h);
  background: var(--surface);
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}

.pick-btn:hover {
  border-color: var(--accent-border);
  background: var(--bg);
}

.field-textarea {
  resize: vertical;
  min-height: 72px;
}

.field-error {
  margin: 0;
  font-size: 13px;
  color: #dc2626;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
}

.btn {
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  color: var(--text);
  background: var(--surface);
}

.btn-secondary:hover:not(:disabled) {
  color: var(--text-h);
}

.btn-primary {
  color: #fff;
  background: var(--accent);
}

.btn-primary:hover:not(:disabled) {
  filter: brightness(1.05);
}
</style>
