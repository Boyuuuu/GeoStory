<script setup>
import { ref } from 'vue'
import Navbar from './components/Navbar.vue'
import MapDashboard from './components/map-mode/MapDashboard.vue'
import TimeTimeline from './components/time-mode/TimeTimeline.vue'
import AlbumView from './components/album-mode/AlbumView.vue'

const mode = ref('map')
</script>

<template>
  <div class="app-shell">
    <Navbar v-model="mode" />
    <main class="app-main">
      <MapDashboard v-if="mode === 'map'" />
      <TimeTimeline v-else-if="mode === 'time'" />
      <AlbumView v-else-if="mode === 'album'" />
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

.app-main {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
</style>
