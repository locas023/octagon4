<script setup lang="ts">
import { onMounted, onUnmounted, watch, nextTick, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from './components/AppIcon.vue'
import UnreadCounter from './components/UnreadCounter.vue'
import { user, toast, clearSession, notify, setCounts, counterVersion } from './state'
import { getCounts } from './api/notifications'
import { api, ApiError, errorMessage } from './api/client'
const route = useRoute(),
  router = useRouter(),
  loggingOut = ref(false)
let timer: ReturnType<typeof setInterval>
async function refresh() {
  if (user.value && !document.hidden) {
    const version = counterVersion()
    try {
      const result = await getCounts()
      if (version === counterVersion()) setCounts(result)
    } catch {
      /* A foreground action provides retry; the next poll can recover. */
    }
  }
}
function expired() {
  clearSession()
  router.replace('/login')
}
async function logout() {
  loggingOut.value = true
  try {
    await api('/auth/logout', { method: 'POST', body: '{}' })
    clearSession()
    await router.replace('/login')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) expired()
    else notify(errorMessage(error))
  } finally {
    loggingOut.value = false
  }
}
watch(() => user.value?.id, refresh)
watch(
  () => route.path,
  async () => {
    await nextTick()
    document.querySelector<HTMLElement>('main h1')?.focus()
  }
)
onMounted(() => {
  refresh()
  timer = setInterval(refresh, 30_000)
  window.addEventListener('session-expired', expired)
  document.addEventListener('visibilitychange', refresh)
})
onUnmounted(() => {
  clearInterval(timer)
  window.removeEventListener('session-expired', expired)
  document.removeEventListener('visibilitychange', refresh)
})
</script>
<template>
  <a class="skip-link" href="#main">Перейти к содержимому</a>
  <div v-if="user" class="app-layout">
    <aside class="sidebar">
      <RouterLink to="/notifications" class="brand"
        ><span class="brand-icon"><AppIcon name="bell" :size="24" /></span>сигнал<span
          class="brand-dot"
          >.</span
        ></RouterLink
      >
      <div class="workspace">
        <div class="workspace-icon">O</div>
        <div><strong>Octagon</strong><span>Рабочее пространство</span></div>
      </div>
      <p class="nav-caption">ЛИЧНОЕ</p>
      <nav aria-label="Основная навигация">
        <RouterLink to="/notifications" class="nav-link"
          ><AppIcon name="inbox" />Уведомления<UnreadCounter /></RouterLink
        ><RouterLink to="/settings" class="nav-link"
          ><AppIcon name="settings" />Настройки</RouterLink
        >
      </nav>
      <div class="sidebar-note">
        <AppIcon name="spark" :size="23" /><strong>Только важное.<br />В удобном ритме.</strong>
        <p>Вы решаете, какие события заслуживают внимания.</p>
        <RouterLink to="/settings">Настроить уведомления</RouterLink>
      </div>
      <div class="account">
        <span class="avatar">{{
          user.name
            .split(' ')
            .map((s) => s[0])
            .join('')
        }}</span>
        <div>
          <strong>{{ user.name }}</strong><span>{{ user.email }}</span>
        </div>
        <button
          class="icon-button"
          :disabled="loggingOut"
          aria-label="Выйти из аккаунта"
          @click="logout"
        >
          <AppIcon name="logout" :size="19" />
        </button>
      </div>
    </aside>
    <div class="main-layout">
      <header class="topbar">
        <div>
          <span class="breadcrumb">Рабочее пространство</span><span class="slash">/</span
          ><span>{{ route.meta.title }}</span>
        </div>
        <span class="demo-tag">Демо-пространство</span>
      </header>
      <main id="main"><RouterView /></main>
      <footer class="footer">
        <span>Сигнал · Центр уведомлений</span><span>Важное всегда рядом</span>
      </footer>
    </div>
  </div>
  <main v-else id="main" class="login-main"><RouterView /></main>
  <div class="toast" role="status" aria-live="polite">
    <template v-if="toast"
      ><AppIcon name="check" :size="19" /><span>{{ toast }}</span
      ><button class="icon-button" aria-label="Закрыть сообщение" @click="toast = ''">
        <AppIcon name="close" :size="17" /></button
    ></template>
  </div>
</template>
