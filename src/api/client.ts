export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message)
  }
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch('/api' + path, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers }
  })
  const result = await response
    .json()
    .catch(() => ({ message: 'Не удалось прочитать ответ сервера' }))
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/'))
      window.dispatchEvent(new Event('session-expired'))
    throw new ApiError(result.message || 'Ошибка запроса', response.status)
  }
  return result as T
}
export const errorMessage = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : 'Нет связи с сервером. Проверьте подключение и повторите попытку.'
