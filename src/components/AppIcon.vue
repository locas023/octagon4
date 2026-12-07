<script setup lang="ts">
withDefaults(defineProps<{ name: string; size?: number }>(), { size: 20 })
const paths: Record<string, string> = {
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  settings: 'M9 4h6l1 3 3 1 1 5-3 2-1 4H8l-1-4-3-2 1-5 3-1z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  shield: 'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z M8 12l3 3 5-6',
  task: 'M9 4h6M8 3H5v18h14V3h-3M8 13l3 3 5-6',
  message: 'M21 11a8 8 0 0 1-8 8H7l-4 3v-6a8 8 0 1 1 18-5z M8 10h8M8 14h5',
  speaker: 'm4 10 14-6v16L4 14z M4 10H2v4h2M6 15l2 6h3l-2-5M21 9v6',
  check: 'm5 12 4 4L19 6',
  double: 'm2 12 4 4L16 6m-5 9 3 3L24 8',
  plus: 'M12 5v14M5 12h14',
  refresh: 'M20 6v5h-5M4 18v-5h5M19 11a7 7 0 0 0-12-5M5 13a7 7 0 0 0 12 5',
  logout: 'M9 4H4v16h5M12 12h9m-4-4 4 4-4 4',
  close: 'm6 6 12 12M18 6 6 18',
  link: 'm10 13 4-4M8 15l-2 2a3 3 0 0 1-4-4l5-5a3 3 0 0 1 4 0m2 1 2-2a3 3 0 0 1 4 4l-5 5a3 3 0 0 1-4 0',
  inbox: 'M4 4h16l2 13H2zM2 17v4h20v-4h-7l-2 2h-2l-2-2z',
  clock: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  chevron: 'm9 6 6 6-6 6',
  spark: 'm12 3 2 6 7 3-7 2-2 7-2-7-7-2 7-3z'
}
</script>
<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name] || paths.bell" />
  </svg>
</template>
