<script setup lang="ts">
import { computed, ref, watch, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import NotificationList from '../components/NotificationList.vue'
import CreateNotification from '../components/CreateNotification.vue'
import { categories, type NotificationPage } from '../types'
import { getNotifications, readNotification, readAll } from '../api/notifications'
import { errorMessage } from '../api/client'
import { counts, notify, user, setCounts } from '../state'
const route = useRoute(),
  router = useRouter(),
  data = ref<NotificationPage>(),
  loading = ref(true),
  error = ref(''),
  pendingId = ref(''),
  allPending = ref(false),
  creating = ref(false)
const category = computed(() => String(route.query.category || 'all')),
  status = computed(() => String(route.query.status || 'all'))
const chosenCategory = computed(() => categories.find((c) => c.id === category.value))
const busy = computed(() => Boolean(pendingId.value) || allPending.value)
let controller: AbortController | undefined,
  requestNumber = 0
async function load() {
  controller?.abort()
  controller = new AbortController()
  const current = ++requestNumber
  loading.value = true
  error.value = ''
  const query = new URLSearchParams({
    category: category.value,
    status: status.value,
    page: String(route.query.page || 1)
  })
  try {
    const result = await getNotifications(query, controller.signal)
    if (current !== requestNumber) return
    data.value = result
    setCounts(result.counts)
    if (result.page !== Number(route.query.page || 1))
      await router.replace({
        query: { ...route.query, page: result.page > 1 ? String(result.page) : undefined }
      })
  } catch (cause) {
    if (
      current === requestNumber &&
      !(cause instanceof DOMException && cause.name === 'AbortError')
    )
      error.value = errorMessage(cause)
  } finally {
    if (current === requestNumber) loading.value = false
  }
}
function filter(key: string, value: string) {
  router.replace({
    query: { ...route.query, [key]: value === 'all' ? undefined : value, page: undefined }
  })
}
async function markRead(id: string) {
  if (busy.value) return
  pendingId.value = id
  try {
    const result = await readNotification(id)
    setCounts(result.counts)
    if (data.value)
      data.value.items = data.value.items.map((item) =>
        item.id === id ? result.notification : item
      )
    await load()
    notify('Уведомление отмечено прочитанным')
  } catch (cause) {
    notify(errorMessage(cause))
  } finally {
    pendingId.value = ''
  }
}
async function markAll() {
  if (busy.value) return
  allPending.value = true
  try {
    const result = await readAll()
    setCounts(result.counts)
    await load()
    notify(
      result.updated ? 'Все уведомления отмечены прочитанными' : 'Непрочитанных уведомлений нет'
    )
  } catch (cause) {
    notify(errorMessage(cause))
  } finally {
    allPending.value = false
  }
}
async function created(message: string) {
  creating.value = false
  await router.replace('/notifications')
  await load()
  notify(message)
}
watch(() => route.fullPath, load, { immediate: true })
onUnmounted(() => {
  requestNumber++
  controller?.abort()
})
</script>
<template>
  <div class="page notifications-page">
    <div class="page-heading">
      <div>
        <div class="eyebrow">ВАШЕ ВНИМАНИЕ — ВАШИ ПРАВИЛА</div>
        <h1 tabindex="-1">
          Уведомления<span class="heading-count" v-if="counts">{{ counts.total }}</span>
        </h1>
        <p>Все важные события — в одном месте.</p>
      </div>
      <button class="button primary" @click="creating = true">
        <AppIcon name="plus" :size="18" />Создать уведомление
      </button>
    </div>
    <div class="overview-strip">
      <div class="overview-message">
        <span class="overview-icon"><AppIcon name="bell" :size="23" /></span>
        <div>
          <strong>{{
            counts?.unread ? `${counts.unread} новых уведомлений` : 'Вы ничего не пропустили'
          }}</strong><span>{{
            counts?.unread
              ? 'Посмотрите, что произошло, пока вы были заняты.'
              : 'Новые события появятся здесь.'
          }}</span>
        </div>
      </div>
      <RouterLink to="/settings" class="text-action"
        >Настроить категории<AppIcon name="settings" :size="17"
      /></RouterLink>
    </div>
    <div class="content-grid">
      <section class="feed" aria-label="Центр уведомлений">
        <div class="feed-toolbar">
          <div class="segmented" aria-label="Статус чтения">
            <button
              :aria-pressed="status === 'all'"
              :class="{ selected: status === 'all' }"
              @click="filter('status', 'all')"
            >
              Все</button
            ><button
              :aria-pressed="status === 'unread'"
              :class="{ selected: status === 'unread' }"
              @click="filter('status', 'unread')"
            >
              Непрочитанные<span v-if="counts">{{ counts.unread }}</span>
            </button>
          </div>
          <button
            class="text-action read-all"
            title="Во всех категориях"
            :disabled="busy || !counts?.unread"
            @click="markAll"
          >
            <AppIcon name="double" :size="19" />{{
              allPending ? 'Сохраняем…' : 'Отметить все прочитанными'
            }}
          </button>
        </div>
        <div class="list-heading">
          <span
            >{{ chosenCategory?.label || 'Все категории'
            }}<span v-if="data" class="muted"> · {{ data.total }}</span></span
          ><button
            class="icon-button"
            :disabled="loading"
            aria-label="Обновить уведомления"
            @click="load"
          >
            <AppIcon name="refresh" :size="18" />
          </button>
        </div>
        <div v-if="error" class="state-panel" role="alert">
          <span class="state-icon error"><AppIcon name="refresh" :size="28" /></span>
          <h2>Не удалось загрузить уведомления</h2>
          <p>{{ error }}</p>
          <button class="button secondary" @click="load">Повторить загрузку</button
          ><button
            v-if="category !== 'all' || status !== 'all'"
            class="text-action"
            @click="router.replace('/notifications')"
          >
            Сбросить фильтры
          </button>
        </div>
        <div
          v-else-if="loading"
          class="skeleton-list"
          role="status"
          aria-label="Загрузка уведомлений"
        >
          <span class="sr-only">Загрузка уведомлений…</span>
          <div v-for="n in 3" :key="n" class="skeleton-row">
            <span />
            <div><i /><i /><i /></div>
          </div>
        </div>
        <template v-else-if="data?.items.length"
          ><NotificationList
            :items="data.items"
            :pending-id="pendingId"
            :busy="busy"
            @read="markRead"
          />
          <nav class="pagination" aria-label="Страницы уведомлений">
            <span
              >Страница {{ data.page }} из {{ data.pages
              }}<span class="muted"> · Всего {{ data.total }}</span></span
            >
            <div>
              <button
                class="button small secondary"
                :disabled="data.page === 1 || busy"
                @click="router.replace({ query: { ...route.query, page: String(data.page - 1) } })"
              >
                Назад</button
              ><button
                class="button small secondary"
                :disabled="data.page === data.pages || busy"
                @click="router.replace({ query: { ...route.query, page: String(data.page + 1) } })"
              >
                Далее
              </button>
            </div>
          </nav></template
        >
        <div v-else class="state-panel">
          <span class="state-icon"
            ><AppIcon :name="status === 'unread' ? 'double' : 'inbox'" :size="30"
          /></span>
          <h2>{{ status === 'unread' ? 'Всё прочитано' : 'Пока тихо' }}</h2>
          <p>
            {{
              status === 'unread'
                ? 'Непрочитанных уведомлений с выбранными фильтрами нет.'
                : 'Здесь появятся новые события выбранной категории.'
            }}
          </p>
          <button
            v-if="status === 'unread'"
            class="button secondary"
            @click="filter('status', 'all')"
          >
            Показать все уведомления</button
          ><button v-else class="button secondary" @click="creating = true">
            Создать уведомление
          </button>
        </div>
      </section>
      <aside class="feed-aside">
        <section class="category-panel">
          <h2>Категории</h2>
          <nav aria-label="Категории уведомлений">
            <button
              class="category-link"
              :class="{ active: category === 'all' }"
              :aria-pressed="category === 'all'"
              @click="filter('category', 'all')"
            >
              <AppIcon name="inbox" /><span>Все категории</span
              ><b>{{ counts?.total || 0 }}</b></button
            ><button
              v-for="c in categories"
              :key="c.id"
              class="category-link"
              :class="{ active: category === c.id }"
              :aria-pressed="category === c.id"
              @click="filter('category', c.id)"
            >
              <AppIcon :name="c.icon" /><span>{{ c.label }}</span
              ><b>{{ counts?.categories[c.id].total || 0 }}</b>
            </button>
          </nav>
          <p>
            Фильтр меняет только список.<br />Для новых событий —
            <RouterLink to="/settings">настройки</RouterLink>.
          </p>
        </section>
        <section class="quiet-card">
          <AppIcon name="shield" :size="25" />
          <h2>Личное остаётся личным</h2>
          <p>Здесь только ваши уведомления. Данные других участников недоступны.</p>
          <span>{{ user?.name.split(' ')[0] }}, это ваше пространство</span>
        </section>
      </aside>
    </div>
    <CreateNotification v-if="creating" @close="creating = false" @created="created" />
  </div>
</template>
