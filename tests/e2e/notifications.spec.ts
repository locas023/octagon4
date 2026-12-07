import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
async function login(page: import('@playwright/test').Page) {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Уведомления', exact: false })).toBeVisible()
}
test('filter state survives reload, pagination works, single read is server-backed', async ({
  page
}) => {
  await login(page)
  await page
    .getByRole('navigation', { name: 'Категории уведомлений' })
    .getByRole('button', { name: 'Комментарии', exact: false })
    .click()
  await expect(page).toHaveURL(/category=comments/)
  await page.reload()
  await expect(page.locator('.notification')).toHaveCount(4)
  await expect(page.locator('.notification .category-label').first()).toHaveText('Комментарии')
  const first = page
    .locator('.notification')
    .filter({ has: page.getByRole('button', { name: /Отметить прочитанным/ }) })
    .first()
  const title = await first.locator('h2').textContent()
  await first.getByRole('button', { name: /Отметить прочитанным/ }).click()
  await expect(
    page
      .locator('.notification')
      .filter({ has: page.getByRole('heading', { name: title!, exact: true }) })
      .getByText('Прочитано', { exact: true })
  ).toBeVisible()
  await page.reload()
  await expect(
    page
      .locator('.notification')
      .filter({ has: page.getByRole('heading', { name: title!, exact: true }) })
      .getByText('Прочитано', { exact: true })
  ).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Категории уведомлений' })
    .getByRole('button', { name: 'Все категории', exact: false })
    .click()
  await page.getByRole('button', { name: 'Далее', exact: true }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByText('Страница 2 из 3', { exact: false })).toBeVisible()
})
test('settings persist and suppress creation without deleting history', async ({ page }) => {
  await login(page)
  await page
    .getByRole('navigation', { name: 'Основная навигация' })
    .getByRole('link', { name: 'Настройки', exact: true })
    .click()
  const toggle = page.getByRole('switch', { name: 'Объявления', exact: true })
  await toggle.uncheck()
  await page.getByRole('button', { name: 'Сохранить настройки', exact: true }).click()
  await expect(page.getByText('Все изменения сохранены', { exact: true })).toBeVisible()
  await page.reload()
  await expect(toggle).not.toBeChecked()
  await page
    .getByRole('link', { name: /Уведомления/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Создать уведомление', exact: true }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Создать уведомление' })
  await dialog.getByLabel('Категория', { exact: true }).selectOption('announcements')
  await dialog.getByLabel('Заголовок', { exact: true }).fill('Не должно появиться')
  await dialog.getByLabel('Текст уведомления', { exact: true }).fill('Отключённая категория')
  await dialog.getByRole('button', { name: 'Создать', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Категория отключена' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Не должно появиться', exact: true })).toHaveCount(
    0
  )
  await page.goto('/settings')
  await toggle.check()
  await page.getByRole('button', { name: 'Сохранить настройки', exact: true }).click()
  await expect(page.getByText('Все изменения сохранены', { exact: true })).toBeVisible()
})
test('creation, linked object, missing link, and read-all empty state', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Создать уведомление', exact: true }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Создать уведомление' }),
    title = 'Проверка ' + crypto.randomUUID()
  await dialog.getByLabel('Заголовок', { exact: true }).fill(title)
  await dialog.getByLabel('Текст уведомления', { exact: true }).fill('Событие из браузерного теста')
  await dialog.getByLabel(/Связанный раздел/).selectOption('anna-0')
  await dialog.getByRole('button', { name: 'Создать', exact: true }).click()
  const card = page
    .locator('.notification')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
  await expect(card).toBeVisible()
  await card.getByRole('link', { name: /Открыть связанный раздел/ }).click()
  await expect(
    page.getByRole('heading', { name: 'Дизайн центра уведомлений', exact: true })
  ).toBeVisible()
  await page.goto('/objects/anna-11')
  await expect(
    page.getByRole('heading', { name: 'Связанный раздел недоступен', exact: true })
  ).toBeVisible()
  await page.getByRole('link', { name: 'Вернуться к уведомлениям', exact: true }).click()
  await page.getByRole('button', { name: 'Отметить все прочитанными', exact: true }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Все уведомления отмечены прочитанными' })
  ).toBeVisible()
  await page.getByRole('button', { name: /^Непрочитанные/ }).click()
  await expect(page.getByRole('heading', { name: 'Всё прочитано', exact: true })).toBeVisible()
})
test('loading, API error with retry, keyboard dialog and mobile layout', async ({ page }) => {
  await login(page)
  await page.route('**/api/notifications?**', async (route) => {
    await new Promise((r) => setTimeout(r, 500))
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Временная ошибка API' })
    })
  })
  await page.getByRole('button', { name: 'Обновить уведомления' }).click()
  await expect(page.getByRole('status', { name: 'Загрузка уведомлений' })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Не удалось загрузить уведомления' })
  ).toBeVisible()
  await page.unroute('**/api/notifications?**')
  await page.getByRole('button', { name: 'Повторить загрузку' }).click()
  await expect(page.locator('.notification').first()).toBeVisible()
  const create = page.getByRole('button', { name: 'Создать уведомление', exact: true }).first()
  await create.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(create).toBeFocused()
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})
test('accessibility on notifications, settings, creation dialog and login', async ({ page }) => {
  await login(page)
  for (const path of ['/notifications', '/settings']) {
    await page.goto(path)
    await expect(page.locator('h1')).toBeVisible()
    if (path === '/settings') await expect(page.getByRole('switch').first()).toBeVisible()
    else await expect(page.locator('.notification').first()).toBeVisible()
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
        .violations
    ).toEqual([])
  }
  await page.goto('/notifications')
  await page.getByRole('button', { name: 'Создать уведомление', exact: true }).first().click()
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations
  ).toEqual([])
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Выйти из аккаунта' }).click()
  await expect(page).toHaveURL(/login/)
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations
  ).toEqual([])
})

test('a delayed counter response cannot overwrite a confirmed read-all', async ({ page }) => {
  await login(page)
  await page.request.post('/api/notifications', {
    data: { category: 'system', title: 'Counter regression', text: 'Unread event' }
  })
  await page.reload()
  await expect(page.locator('.notification').first()).toBeVisible()
  let release!: () => void, captured!: () => void
  const gate = new Promise<void>((resolve) => {
      release = resolve
    }),
    ready = new Promise<void>((resolve) => {
      captured = resolve
    })
  await page.route('**/api/notifications/counts', async (route) => {
    const response = await route.fetch()
    captured()
    await gate
    await route.fulfill({ response })
  })
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await ready
  try {
    await page.getByRole('button', { name: 'Отметить все прочитанными', exact: true }).click()
    await expect(page.locator('.nav-link .count')).toHaveText('0')
    const finished = page.waitForResponse('**/api/notifications/counts')
    release()
    await finished
    await expect(page.locator('.nav-link .count')).toHaveText('0')
  } finally {
    release()
  }
})
