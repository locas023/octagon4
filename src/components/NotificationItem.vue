<script setup lang="ts">
import type { Notification } from '../types'
import { categories } from '../types'
import AppIcon from './AppIcon.vue'
import { computed } from 'vue'
const props = defineProps<{ item: Notification; pending: boolean; busy: boolean }>()
defineEmits<{ read: [id: string] }>()
const category = computed(() => categories.find((c) => c.id === props.item.category)!)
const date = computed(() =>
  new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(props.item.createdAt))
)
</script>
<template>
  <article class="notification" :class="{ 'notification--new': !item.readAt }">
    <div class="category-icon" :class="'tone-' + item.category">
      <AppIcon :name="category.icon" :size="22" />
    </div>
    <div class="notification-content">
      <div class="notification-meta">
        <span class="category-label" :class="'text-' + item.category">{{
          category.label
        }}</span><span class="meta-separator">·</span
        ><time :datetime="item.createdAt">{{ date }}</time
        ><span class="read-label" :class="{ fresh: !item.readAt }">{{
          item.readAt ? 'Прочитано' : 'Новое'
        }}</span>
      </div>
      <h2>{{ item.title }}</h2>
      <p>{{ item.text }}</p>
      <div class="notification-actions">
        <RouterLink v-if="item.target" :to="item.target" class="text-action"
          ><AppIcon name="link" :size="16" />Открыть связанный раздел<span class="sr-only"
            >: {{ item.title }}</span
          ></RouterLink
        ><button
          v-if="!item.readAt"
          class="text-action mark-read"
          :disabled="busy"
          :aria-label="`Отметить прочитанным: ${item.title}`"
          @click="$emit('read', item.id)"
        >
          <AppIcon name="check" :size="17" />{{ pending ? 'Сохраняем…' : 'Отметить прочитанным' }}
        </button>
      </div>
    </div>
  </article>
</template>
