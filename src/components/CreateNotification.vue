<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { categories, type Category } from '../types'
import { api, errorMessage } from '../api/client'
import { createNotification } from '../api/notifications'
import AppIcon from './AppIcon.vue'
const emit = defineEmits<{ created: [message: string]; close: [] }>()
const dialog = ref<HTMLDialogElement>(),
  title = ref(''),
  text = ref(''),
  category = ref<Category>('system'),
  targetId = ref(''),
  objects = ref<{ id: string; title: string }[]>([]),
  pending = ref(false),
  error = ref('')
onMounted(async () => {
  dialog.value?.showModal()
  try {
    objects.value = await api('/objects')
  } catch (cause) {
    error.value = errorMessage(cause)
  }
})
async function submit() {
  pending.value = true
  error.value = ''
  try {
    const result = await createNotification({
      category: category.value,
      title: title.value,
      text: text.value,
      targetId: targetId.value || null
    })
    emit('created', result.created ? 'Уведомление создано' : result.message!)
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <dialog
    ref="dialog"
    aria-labelledby="create-title"
    @close="emit('close')"
    @cancel="pending && $event.preventDefault()"
  >
    <div class="dialog-head">
      <div>
        <span class="eyebrow">НОВОЕ СОБЫТИЕ</span>
        <h2 id="create-title">Создать уведомление</h2>
      </div>
      <button
        class="icon-button"
        aria-label="Закрыть окно"
        :disabled="pending"
        @click="dialog?.close()"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <p class="muted">Уведомление появится в вашем центре, если категория включена в настройках.</p>
    <form class="form-stack" @submit.prevent="submit">
      <div>
        <label for="create-category">Категория</label
        ><select id="create-category" v-model="category" :disabled="pending">
          <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.label }}</option>
        </select>
      </div>
      <label
        >Заголовок<input
          v-model="title"
          required
          maxlength="120"
          :disabled="pending"
          placeholder="Что произошло?" /></label
      ><label
        >Текст уведомления<textarea
          v-model="text"
          required
          maxlength="2000"
          rows="3"
          :disabled="pending"
          placeholder="Добавьте подробности события"
        /></label
      ><label
        >Связанный раздел <span class="muted">(необязательно)</span
        ><select v-model="targetId" :disabled="pending">
          <option value="">Без ссылки</option>
          <option v-for="object in objects" :key="object.id" :value="object.id">
            {{ object.title }}
          </option>
        </select></label
      >
      <p v-if="error" class="error-text" role="alert">{{ error }}</p>
      <div class="dialog-actions">
        <button class="button secondary" type="button" :disabled="pending" @click="dialog?.close()">
          Отмена</button
        ><button class="button primary" :disabled="pending">
          {{ pending ? 'Создаём…' : 'Создать' }}
        </button>
      </div>
    </form>
  </dialog>
</template>
