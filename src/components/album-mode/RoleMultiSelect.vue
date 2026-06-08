<script setup>
const selected = defineModel({ type: Array, default: () => [] })

defineProps({
  options: {
    type: Array,
    default: () => [],
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  emptyText: {
    type: String,
    default: 'No roles available',
  },
})
</script>

<template>
  <div class="role-multi-select" :class="{ disabled }">
    <p class="role-hint">Click to select multiple roles</p>
    <div v-if="options.length" class="role-options">
      <label v-for="name in options" :key="name" class="role-option">
        <input
          v-model="selected"
          type="checkbox"
          :value="name"
          :disabled="disabled"
        />
        <span class="role-option-label">{{ name }}</span>
      </label>
    </div>
    <p v-else class="role-empty">{{ emptyText }}</p>
  </div>
</template>

<style scoped>
.role-multi-select {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.role-multi-select.disabled {
  opacity: 0.6;
  pointer-events: none;
}

.role-hint {
  margin: 0;
  font-size: 11px;
  color: var(--text);
}

.role-options {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 120px;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg);
  overflow-y: auto;
}

.role-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 2px;
  font-size: 13px;
  color: var(--text-h);
  cursor: pointer;
  user-select: none;
}

.role-option:hover {
  color: var(--accent);
}

.role-option input {
  flex-shrink: 0;
  margin: 0;
  cursor: pointer;
}

.role-option-label {
  line-height: 1.3;
  word-break: break-word;
}

.role-empty {
  margin: 0;
  padding: 8px;
  border: 1px dashed var(--border);
  border-radius: 8px;
  font-size: 12px;
  color: var(--text);
  text-align: center;
}
</style>
