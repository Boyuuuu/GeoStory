<script setup>
const mode = defineModel({ type: String, default: 'map' })
</script>

<template>
  <header class="navbar">
    <div class="navbar-brand">GeoStory</div>
    <nav class="navbar-tabs">
      <button
        type="button"
        class="tab"
        :class="{ active: mode === 'map' }"
        @click="mode = 'map'"
      >
        Map
      </button>
      <button
        type="button"
        class="tab"
        :class="{ active: mode === 'time' }"
        @click="mode = 'time'"
      >
        Time
      </button>
      <button
        type="button"
        class="tab"
        :class="{ active: mode === 'album' }"
        @click="mode = 'album'"
      >
        Album
      </button>
    </nav>
  </header>
</template>

<style scoped>
.navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 52px;
  padding: 0 20px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
  flex-shrink: 0;
}

.navbar-brand {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-h);
  letter-spacing: -0.02em;
}

.navbar-tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 8px;
  background: var(--surface);
}

.tab {
  padding: 6px 16px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text);
  background: transparent;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.tab:hover {
  color: var(--text-h);
}

.tab.active {
  color: var(--text-h);
  background: var(--bg);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
</style>
