<script setup>
import { reactive, ref } from 'vue'

const open = defineModel('open', { type: Boolean, default: false })

defineProps({
  submitting: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['submit'])

const form = reactive({
  name: '',
  remark: '',
})

const error = ref('')

function resetForm() {
  form.name = ''
  form.remark = ''
  error.value = ''
}

function close() {
  open.value = false
  resetForm()
}

function setError(message) {
  error.value = message
}

function validate() {
  const name = form.name.trim()

  if (!name) {
    error.value = 'Please enter a name'
    return null
  }
  return {
    name,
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

defineExpose({ setError, resetForm, close })
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="dialog-backdrop" @click="onBackdropClick">
      <div class="dialog" role="dialog" aria-labelledby="role-import-title">
        <header class="dialog-header">
          <h2 id="role-import-title" class="dialog-title">Import Role</h2>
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
              placeholder="e.g. Photographer"
              class="field-input"
            />
          </label>

          <label class="field">
            <span class="field-label">Notes</span>
            <textarea
              v-model="form.remark"
              rows="3"
              placeholder="Record role details or notes…"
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
