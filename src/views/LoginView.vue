<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, errorMessage } from '../api/client'
import { user } from '../state'
import type { User } from '../types'
import AppIcon from '../components/AppIcon.vue'
const email = ref('anna@signal.demo'),
  password = ref('SignalDemo2026!'),
  pending = ref(false),
  error = ref(''),
  router = useRouter()
function selectDemo(account: 'anna' | 'ivan') {
  email.value = `${account}@signal.demo`
  password.value = 'SignalDemo2026!'
}
async function login() {
  pending.value = true
  error.value = ''
  try {
    const result = await api<{ user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.value, password: password.value })
    })
    user.value = result.user
    await router.replace('/notifications')
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <div class="login-page">
    <section class="login-story">
      <div class="brand">
        <span class="brand-icon"><AppIcon name="bell" :size="24" /></span>сигнал<span
          class="brand-dot"
          >.</span
        >
      </div>
      <div class="login-story-content">
        <span class="eyebrow">ВАЖНОЕ НЕ ТЕРЯЕТСЯ</span>
        <h1 tabindex="-1">События рядом.<br />Фокус — на главном.</h1>
        <p>Задачи, обсуждения и новости команды.<br />В одном спокойном пространстве.</p>
        <div class="login-preview">
          <span class="category-icon tone-comments"><AppIcon name="message" :size="25" /></span>
          <div>
            <small>КОММЕНТАРИИ · ТОЛЬКО ЧТО</small><strong>Вас упомянули в обсуждении</strong
            ><span>Всё нужное — уже здесь.</span>
          </div>
          <span class="preview-dot" />
        </div>
      </div>
      <p class="login-credit">Центр уведомлений · Octagon</p>
    </section>
    <section class="login-form-area">
      <form class="login-form" @submit.prevent="login">
        <span class="eyebrow">РАДЫ ВАС ВИДЕТЬ</span>
        <h2>Войти в пространство</h2>
        <p>Ваши уведомления уже ждут вас.</p>
        <label
          >Электронная почта<input
            v-model="email"
            type="email"
            required
            autocomplete="username"
            :disabled="pending" /></label
        ><label
          >Пароль<input
            v-model="password"
            type="password"
            required
            autocomplete="current-password"
            :disabled="pending"
        /></label>
        <p v-if="error" class="inline-error" role="alert">{{ error }}</p>
        <button class="button primary login-submit" :disabled="pending">
          {{ pending ? 'Входим…' : 'Войти' }}
        </button>
        <div class="demo-accounts">
          <strong>Попробуйте демо</strong>
          <p>Два независимых аккаунта для проверки приватности.</p>
          <div>
            <button
              type="button"
              class="demo-person"
              :class="{ chosen: email === 'anna@signal.demo' }"
              :disabled="pending"
              @click="selectDemo('anna')"
            >
              <span class="avatar">АС</span><span>Анна</span></button
            ><button
              type="button"
              class="demo-person"
              :class="{ chosen: email === 'ivan@signal.demo' }"
              :disabled="pending"
              @click="selectDemo('ivan')"
            >
              <span class="avatar peach">ИП</span><span>Иван</span>
            </button>
          </div>
          <small>Общий демо-пароль: <code>SignalDemo2026!</code></small>
        </div>
      </form>
    </section>
  </div>
</template>
