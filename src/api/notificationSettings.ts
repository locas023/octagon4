import { api } from './client'
import type { Settings } from '../types'
export const getSettings = () => api<Settings>('/settings')
export const saveSettings = (settings: Settings) =>
  api<Settings>('/settings', { method: 'PATCH', body: JSON.stringify(settings) })
