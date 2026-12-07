import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { createApp } from '../server/app.mjs'
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
const app = createApp({ dbPath: ':memory:' })
app.server.listen(0, '127.0.0.1')
await once(app.server, 'listening')
const base = `http://127.0.0.1:${app.server.address().port}`,
  browser = await chromium.launch({ channel: process.env.CI ? 'chromium' : 'msedge' }),
  results = []
await mkdir('docs/screenshots', { recursive: true })
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } }),
    page = await context.newPage()
  await page.goto(base + '/login')
  await page.getByRole('button', { name: 'Войти', exact: true }).waitFor()
  await page.screenshot({ path: 'docs/screenshots/login.png', fullPage: true })
  await context.request.post(base + '/api/auth/login', {
    data: { email: 'anna@signal.demo', password: 'SignalDemo2026!' }
  })
  for (const [name, path] of [
    ['notifications', '/notifications'],
    ['settings', '/settings'],
    ['missing-link', '/objects/anna-11']
  ]) {
    await page.goto(base + path)
    await page.locator('h1').waitFor()
    if (name === 'notifications') await page.locator('.notification').first().waitFor()
    if (name === 'settings') await page.getByRole('switch').first().waitFor()
    await page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: true })
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      results.push({
        path,
        width,
        overflow,
        violations: violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }))
      })
      if (width === 360)
        await page.screenshot({ path: `docs/screenshots/${name}-mobile.png`, fullPage: true })
    }
    await page.setViewportSize({ width: 1440, height: 1000 })
  }
  await page.goto(base + '/notifications')
  await page.getByRole('button', { name: 'Создать уведомление', exact: true }).first().click()
  await page.getByRole('dialog').waitFor()
  await page.screenshot({ path: 'docs/screenshots/create.png', fullPage: true })
  await context.close()
} finally {
  await browser.close()
  await app.close()
  await writeFile(
    'docs/accessibility.json',
    JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 2)
  )
}
console.log(JSON.stringify(results))
if (results.some((r) => r.overflow || r.violations.length)) process.exitCode = 1
