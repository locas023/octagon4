export type Category = 'system' | 'changes' | 'comments' | 'announcements'
export type Settings = Record<Category, boolean>
export interface User {
  id: string
  name: string
  email: string
}
export interface Notification {
  id: string
  category: Category
  title: string
  text: string
  createdAt: string
  readAt: string | null
  target: string | null
}
export interface Counts {
  total: number
  unread: number
  categories: Record<Category, { total: number; unread: number }>
}
export interface NotificationPage {
  items: Notification[]
  total: number
  page: number
  pages: number
  pageSize: number
  counts: Counts
}
export const categories: { id: Category; label: string; description: string; icon: string }[] = [
  {
    id: 'system',
    label: 'Системные',
    description: 'Состояние сервисов, обслуживание и безопасность аккаунта.',
    icon: 'shield'
  },
  {
    id: 'changes',
    label: 'Изменения',
    description: 'Назначения, статусы и сроки ваших задач.',
    icon: 'task'
  },
  {
    id: 'comments',
    label: 'Комментарии',
    description: 'Ответы, упоминания и новые сообщения в обсуждениях.',
    icon: 'message'
  },
  {
    id: 'announcements',
    label: 'Объявления',
    description: 'Новости продукта, обновления и важные события команды.',
    icon: 'speaker'
  }
]
