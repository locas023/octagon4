<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { categories, type Settings } from '../types'
import { getSettings, saveSettings } from '../api/notificationSettings'
import { errorMessage } from '../api/client'
import { notify } from '../state'
import AppIcon from '../components/AppIcon.vue'
const draft = ref<Settings>(),
  saved = ref<Settings>(),
  loading = ref(true),
  pending = ref(false),
  error = ref('')
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(saved.value))
async function load() {
  loading.value = true
  error.value = ''
  try {
    saved.value = await getSettings()
    draft.value = { ...saved.value }
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    loading.value = false
  }
}
async function save() {
  if (!draft.value) return
  pending.value = true
  error.value = ''
  try {
    saved.value = await saveSettings({ ...draft.value })
    draft.value = { ...saved.value }
    notify('Настройки уведомлений сохранены')
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    pending.value = false
  }
}
onMounted(load)
</script>
<template>
  <div class="page settings-page">
    <div class="page-heading">
      <div>
        <div class="eyebrow">МЕНЬШЕ ШУМА, БОЛЬШЕ СМЫСЛА</div>
        <h1 tabindex="-1">Настройки уведомлений</h1>
        <p>Выберите события, о которых хотите узнавать.</p>
      </div>
    </div>
    <div class="settings-layout">
      <section class="settings-card">
        <header>
          <h2>Ваши категории</h2>
          <p>Управляйте будущими уведомлениями в центре событий.</p>
        </header>
        <div v-if="loading" class="state-panel" role="status">Загрузка настроек…</div>
        <div v-else-if="!draft" class="state-panel" role="alert">
          <h2>Не удалось загрузить настройки</h2>
          <p>{{ error }}</p>
          <button class="button secondary" @click="load">Повторить загрузку</button>
        </div>
        <form v-else @submit.prevent="save">
          <div v-for="c in categories" :key="c.id" class="setting-row">
            <div class="category-icon" :class="'tone-' + c.id">
              <AppIcon :name="c.icon" :size="23" />
            </div>
            <div>
              <label :for="'setting-' + c.id">{{ c.label }}</label>
              <p :id="'hint-' + c.id">{{ c.description }}</p>
            </div>
            <input
              :id="'setting-' + c.id"
              v-model="draft[c.id]"
              type="checkbox"
              role="switch"
              class="switch"
              :aria-describedby="'hint-' + c.id"
              :disabled="pending"
            />
          </div>
          <div class="settings-footer">
            <p role="status">
              {{ dirty ? 'Есть несохранённые изменения' : 'Все изменения сохранены' }}
            </p>
            <div>
              <button
                v-if="dirty"
                class="button secondary"
                type="button"
                :disabled="pending"
                @click="draft = { ...saved! }"
              >
                Отменить</button
              ><button class="button primary" :disabled="!dirty || pending">
                {{ pending ? 'Сохраняем…' : 'Сохранить настройки' }}
              </button>
            </div>
          </div>
          <p v-if="error" class="inline-error" role="alert">{{ error }}</p>
        </form>
      </section>
      <aside class="settings-aside">
        <span class="state-icon"><AppIcon name="bell" :size="28" /></span>
        <h2>История останется с вами</h2>
        <p>
          Отключение категории остановит новые уведомления этого типа. Уже полученные сохранятся —
          их по-прежнему можно открыть и прочитать.
        </p>
        <div class="note-divider" />
        <h3>Всё внутри приложения</h3>
        <p>
          Эти настройки относятся к центру уведомлений. SMS, email и push на устройство не
          отправляются.
        </p>
      </aside>
    </div>
  </div>
</template>
