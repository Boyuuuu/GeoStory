<script setup></script>

<template>
  <header class="album-sub-nav">
    <div class="album-sub-nav-inner">
      <span class="sub-nav-label">Album</span>
    </div>
  </header>
</template>

<style scoped>
.album-sub-nav {
  display: flex;
  align-items: center;
  height: 52px;
  padding: 0 20px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
  flex-shrink: 0;
}

.album-sub-nav-inner {
  display: flex;
  align-items: center;
  width: 100%;
}

.sub-nav-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--text);
}
</style>
