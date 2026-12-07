import { ref } from 'vue'
import { api } from './api/client'
import type { User, Counts } from './types'
export const user = ref<User | null>(null),
  counts = ref<Counts | null>(null),
  toast = ref('')
let boot: Promise<void> | undefined,
  timer: ReturnType<typeof setTimeout>,
  countsVersion = 0
export function setCounts(value: Counts) {
  countsVersion++
  counts.value = value
}
export function counterVersion() {
  return countsVersion
}
export function notify(message: string) {
  toast.value = message
  clearTimeout(timer)
  timer = setTimeout(() => (toast.value = ''), 7000)
}
export function initialize() {
  return (boot ??= api<{ user: User }>('/auth/me')
    .then((data) => {
      user.value = data.user
    })
    .catch(() => {
      user.value = null
    }))
}
export function clearSession() {
  countsVersion++
  user.value = null
  counts.value = null
  toast.value = ''
}
