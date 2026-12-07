<script setup lang="ts">
import type { Notification } from '../types'
import NotificationItem from './NotificationItem.vue'
defineProps<{ items: Notification[]; pendingId: string; busy: boolean }>()
defineEmits<{ read: [id: string] }>()
</script>
<template>
  <div class="notification-list">
    <NotificationItem
      v-for="item in items"
      :key="item.id"
      :item="item"
      :pending="pendingId === item.id"
      :busy="busy"
      @read="$emit('read', $event)"
    />
  </div>
</template>
