<script setup lang="ts">
import { counts } from '../state'
</script>
<template>
  <span v-if="counts" class="count" :aria-label="`Непрочитанных: ${counts.unread}`">{{
    counts.unread
  }}</span>
</template>
