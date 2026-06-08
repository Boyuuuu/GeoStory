<script setup>
defineProps({
  collapsed: {
    type: Boolean,
    default: false,
  },
})
</script>

<template>
  <aside class="upload-panel" :class="{ collapsed }">
    <div v-if="!collapsed" class="panel-body">
      <h2 class="panel-title">Control Panel</h2>
    </div>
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

.collapsed {
  border-right: 1px solid var(--border);
}
</style>
