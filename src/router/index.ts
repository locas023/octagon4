import { createRouter, createWebHistory } from 'vue-router'
import { initialize, user } from '../state'
export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/notifications' },
    { path: '/login', component: () => import('../views/LoginView.vue'), meta: { title: 'Вход' } },
    {
      path: '/notifications',
      component: () => import('../views/NotificationsView.vue'),
      meta: { title: 'Уведомления' }
    },
    {
      path: '/settings',
      component: () => import('../views/NotificationSettingsView.vue'),
      meta: { title: 'Настройки' }
    },
    {
      path: '/objects/:id',
      component: () => import('../views/ObjectView.vue'),
      meta: { title: 'Связанное событие' }
    },
    {
      path: '/:pathMatch(.*)*',
      component: () => import('../views/NotFoundView.vue'),
      meta: { title: 'Страница не найдена' }
    }
  ],
  scrollBehavior: () => ({ top: 0 })
})
router.beforeEach(async (to) => {
  await initialize()
  if (!user.value && to.path !== '/login') return '/login'
  if (user.value && to.path === '/login') return '/notifications'
})
router.afterEach((to) => {
  document.title = `${to.meta.title || 'Уведомления'} · Сигнал`
})
