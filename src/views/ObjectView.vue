<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { api, ApiError, errorMessage } from '../api/client'
import AppIcon from '../components/AppIcon.vue'
const route = useRoute(),
  data = ref<{ title: string; body: string }>(),
  loading = ref(true),
  error = ref(''),
  missing = ref(false)
let controller: AbortController | undefined
async function load() {
  controller?.abort()
  const current = new AbortController()
  controller = current
  loading.value = true
  error.value = ''
  data.value = undefined
  missing.value = false
  try {
    const result = await api<{ title: string; body: string }>(
      '/objects/' + encodeURIComponent(String(route.params.id)),
      { signal: current.signal }
    )
    if (controller === current) data.value = result
  } catch (cause) {
    if (current.signal.aborted) return
    missing.value = cause instanceof ApiError && cause.status === 404
    error.value = errorMessage(cause)
  } finally {
    if (controller === current) loading.value = false
  }
}
watch(() => route.params.id, load, { immediate: true })
onUnmounted(() => controller?.abort())
</script>
<template>
  <div class="page object-page">
    <RouterLink to="/notifications" class="text-action">К центру уведомлений</RouterLink>
    <section v-if="loading" class="state-panel" role="status">Загрузка связанного раздела…</section>
    <section
      v-else-if="error"
      class="state-panel object-card"
      :role="missing ? undefined : 'alert'"
    >
      <span class="state-icon"><AppIcon name="link" :size="30" /></span>
      <h1 tabindex="-1">
        {{ missing ? 'Связанный раздел недоступен' : 'Не удалось открыть раздел' }}
      </h1>
      <p>
        {{
          missing
            ? 'Объект мог быть удалён или доступ к нему ограничен. Само уведомление осталось в вашей истории.'
            : error
        }}
      </p>
      <RouterLink v-if="missing" to="/notifications" class="button primary"
        >Вернуться к уведомлениям</RouterLink
      ><button v-else class="button secondary" @click="load">Повторить загрузку</button>
    </section>
    <section v-else-if="data" class="object-card">
      <span class="eyebrow">СВЯЗАННОЕ СОБЫТИЕ</span>
      <h1 tabindex="-1">{{ data.title }}</h1>
      <p class="object-body">{{ data.body }}</p>
      <div class="object-foot">
        <AppIcon name="shield" :size="18" />Этот раздел доступен только вашему аккаунту.
      </div>
    </section>
  </div>
</template>
