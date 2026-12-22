<template>
  <template v-for="entry in entries" :key="entry.to || entry.label">
    <details v-if="entry.children" class="navigation-section" :open="hasActiveChild(entry) || undefined">
      <summary class="navigation-heading">
        <span>{{ entry.label }}</span><span class="navigation-arrow" aria-hidden="true">⌄</span>
      </summary>
      <div class="navigation-children">
        <router-link v-for="link in entry.children" :key="link.to" :to="link.to"
          class="navigation-link" :class="{ active: route.path === link.to }"
          :aria-current="route.path === link.to ? 'page' : undefined">
          {{ link.label }}
        </router-link>
      </div>
    </details>
    <router-link v-else :to="entry.to" class="navigation-link"
      :class="{ active: route.path === entry.to }"
      :aria-current="route.path === entry.to ? 'page' : undefined">
      {{ entry.label }}
    </router-link>
  </template>
</template>

<script setup>
import { useRoute } from 'vue-router'

defineProps({ entries: { type: Array, required: true } })
const route = useRoute()
const hasActiveChild = entry => entry.children.some(link => link.to === route.path)
</script>

<style scoped>
.navigation-section { margin-bottom: 2px; }
.navigation-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; cursor: pointer; list-style: none; padding: 7px 10px; color: #374151; font-size: 13px; font-weight: 600; border-radius: 6px; }
.navigation-heading::-webkit-details-marker { display: none; }
.navigation-heading:hover, .navigation-link:hover { background: #f3f4f6; }
.navigation-heading:focus-visible, .navigation-link:focus-visible { outline: 2px solid #4f46e5; outline-offset: -2px; }
.navigation-arrow { color: #6b7280; transition: transform .15s; }
details[open] > .navigation-heading .navigation-arrow { transform: rotate(180deg); }
.navigation-children { margin-left: 12px; padding-left: 8px; border-left: 1px solid #e5e7eb; }
.navigation-link { display: block; padding: 7px 10px; border-radius: 6px; color: #4b5563; font-size: 13px; line-height: 1.3; overflow-wrap: anywhere; }
.navigation-link.active { background: #f3f4f6; color: #111827; font-weight: 600; }
</style>
