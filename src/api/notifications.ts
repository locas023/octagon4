import { api } from './client'
import type { NotificationPage, Counts, Notification, Category } from '../types'
export const getNotifications = (query: URLSearchParams, signal?: AbortSignal) =>
  api<NotificationPage>('/notifications?' + query, { signal })
export const getCounts = () => api<Counts>('/notifications/counts')
export const readNotification = (id: string) =>
  api<{ notification: Notification; counts: Counts }>(
    `/notifications/${encodeURIComponent(id)}/read`,
    { method: 'POST', body: '{}' }
  )
export const readAll = () =>
  api<{ updated: number; counts: Counts }>('/notifications/read-all', {
    method: 'POST',
    body: '{}'
  })
export const createNotification = (input: {
  category: Category
  title: string
  text: string
  targetId: string | null
}) =>
  api<{ created: boolean; message?: string; notification?: Notification }>('/notifications', {
    method: 'POST',
    body: JSON.stringify(input)
  })
