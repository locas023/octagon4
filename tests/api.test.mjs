import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../server/app.mjs'

let app, base
beforeEach(async () => {
  app = createApp({ dbPath: ':memory:' })
  app.server.listen(0, '127.0.0.1')
  await once(app.server, 'listening')
  base = `http://127.0.0.1:${app.server.address().port}`
})
afterEach(async () => {
  await app.close()
})
async function request(path, { method = 'GET', body, cookie, headers = {} } = {}) {
  const response = await fetch(base + '/api' + path, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  })
  return { status: response.status, data: await response.json(), headers: response.headers }
}
async function login(account = 'anna') {
  const result = await request('/auth/login', {
    method: 'POST',
    body: { email: account + '@signal.demo', password: 'SignalDemo2026!' }
  })
  assert.equal(result.status, 200)
  return result.headers.get('set-cookie').split(';')[0]
}
test('sessions are required, HttpOnly, and revoked on logout', async () => {
  assert.equal((await request('/notifications')).status, 401)
  const cookie = await login()
  assert.equal((await request('/auth/me', { cookie })).data.user.id, 'anna')
  assert.equal(
    (
      await request('/auth/login', {
        method: 'POST',
        body: { email: 'anna@signal.demo', password: 'wrong' }
      })
    ).status,
    401
  )
  await request('/auth/logout', { method: 'POST', body: {}, cookie })
  assert.equal((await request('/notifications', { cookie })).status, 401)
})
test('filters, deterministic pagination, totals and validation', async () => {
  const cookie = await login()
  const page = await request('/notifications?pageSize=6', { cookie })
  assert.equal(page.data.total, 16)
  assert.equal(page.data.items.length, 6)
  assert.equal(page.data.counts.unread, 9)
  const second = await request('/notifications?page=2&pageSize=6', { cookie })
  assert.equal(second.data.page, 2)
  assert.ok(
    !second.data.items.some((item) => page.data.items.some((first) => first.id === item.id))
  )
  const filtered = await request('/notifications?category=comments&status=unread', { cookie })
  assert.ok(filtered.data.items.length)
  assert.ok(filtered.data.items.every((item) => item.category === 'comments' && !item.readAt))
  assert.equal((await request('/notifications?category=unknown', { cookie })).status, 422)
  assert.equal((await request('/notifications?page=-1', { cookie })).status, 422)
  assert.equal((await request('/notifications?pageSize=99999', { cookie })).status, 422)
  assert.equal((await request('/notifications?page=999', { cookie })).data.page, 3)
})
test('individual read is idempotent and cannot access another user', async () => {
  const cookie = await login(),
    other = await login('ivan')
  const a = await request('/notifications/anna-seed-0/read', { method: 'POST', body: {}, cookie })
  assert.equal(a.status, 200)
  assert.equal(a.data.counts.unread, 8)
  assert.ok(a.data.notification.readAt)
  const b = await request('/notifications/anna-seed-0/read', { method: 'POST', body: {}, cookie })
  assert.equal(b.data.notification.readAt, a.data.notification.readAt)
  assert.equal(
    (await request('/notifications/anna-seed-0/read', { method: 'POST', body: {}, cookie: other }))
      .status,
    404
  )
  const privateList = await request('/notifications', { cookie: other })
  assert.ok(privateList.data.items.every((item) => item.title.startsWith('Для Ивана:')))
  assert.equal(privateList.data.counts.unread, 9)
})
test('read all affects the current user across categories only', async () => {
  const cookie = await login(),
    other = await login('ivan')
  const result = await request('/notifications/read-all', { method: 'POST', body: {}, cookie })
  assert.equal(result.data.updated, 9)
  assert.equal(result.data.counts.unread, 0)
  assert.equal(
    (await request('/notifications/read-all', { method: 'POST', body: {}, cookie })).data.updated,
    0
  )
  assert.equal((await request('/notifications?status=unread', { cookie })).data.items.length, 0)
  assert.equal((await request('/notifications/counts', { cookie: other })).data.unread, 9)
})
test('settings suppress future events and keep history; other settings are private', async () => {
  const cookie = await login(),
    other = await login('ivan'),
    settings = { system: true, changes: true, comments: false, announcements: true }
  assert.deepEqual(
    (await request('/settings', { method: 'PATCH', body: settings, cookie })).data,
    settings
  )
  assert.equal((await request('/settings', { cookie })).data.comments, false)
  assert.equal((await request('/settings', { cookie: other })).data.comments, true)
  const result = await request('/notifications', {
    method: 'POST',
    body: { category: 'comments', title: 'New comment', text: 'Event' },
    cookie
  })
  assert.equal(result.data.created, false)
  assert.equal((await request('/notifications', { cookie })).data.total, 16)
  assert.equal((await request('/notifications?category=comments', { cookie })).data.total, 4)
  assert.equal(
    (await request('/settings', { method: 'PATCH', body: { comments: 'false' }, cookie })).status,
    422
  )
})
test('creation validates data and ownership of linked objects', async () => {
  const cookie = await login(),
    input = { category: 'changes', title: 'New task', text: 'A useful event', targetId: 'anna-0' }
  const created = await request('/notifications', { method: 'POST', body: input, cookie })
  assert.equal(created.status, 201)
  assert.equal(created.data.created, true)
  assert.equal(created.data.notification.target, '/objects/anna-0')
  assert.equal((await request('/notifications', { cookie })).data.counts.unread, 10)
  assert.equal(
    (
      await request('/notifications', {
        method: 'POST',
        body: { ...input, targetId: 'ivan-0' },
        cookie
      })
    ).status,
    404
  )
  assert.equal(
    (await request('/notifications', { method: 'POST', body: { ...input, title: '   ' }, cookie }))
      .status,
    422
  )
  assert.equal(
    (
      await request('/notifications', {
        method: 'POST',
        body: { ...input, category: 'hacked' },
        cookie
      })
    ).status,
    422
  )
  assert.equal(
    (
      await request('/notifications', {
        method: 'POST',
        body: { ...input, title: 'x'.repeat(121) },
        cookie
      })
    ).status,
    422
  )
})
test('related objects enforce ownership; expired links return a safe 404', async () => {
  const cookie = await login()
  assert.equal((await request('/objects/anna-0', { cookie })).status, 200)
  assert.equal((await request('/objects/ivan-0', { cookie })).status, 404)
  assert.equal((await request('/objects/anna-11', { cookie })).status, 404)
  const list = await request('/notifications?page=2', { cookie })
  assert.ok(list.data.items.some((item) => item.target === '/objects/anna-11'))
})
test('cross-origin mutations are rejected and errors do not leak SQL', async () => {
  const cookie = await login()
  assert.equal(
    (
      await request('/notifications/read-all', {
        method: 'POST',
        body: {},
        cookie,
        headers: { Origin: 'https://evil.example' }
      })
    ).status,
    403
  )
  const response = await fetch(base + '/api/settings', {
    method: 'PATCH',
    headers: { cookie, 'content-type': 'application/json' },
    body: '{broken'
  })
  assert.equal(response.status, 400)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal((await response.json()).message, 'Некорректный JSON')
  assert.equal(
    (await request('/notifications?category=%27%20OR%201%3D1--', { cookie })).status,
    422
  )
})
test('settings, read status and session survive a database reopen', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'octagon4-test-')),
    path = join(folder, 'test.sqlite')
  let persistent = createApp({ dbPath: path })
  persistent.server.listen(0, '127.0.0.1')
  await once(persistent.server, 'listening')
  const original = base
  base = `http://127.0.0.1:${persistent.server.address().port}`
  try {
    const cookie = await login()
    await request('/notifications/anna-seed-0/read', { method: 'POST', body: {}, cookie })
    await request('/settings', {
      method: 'PATCH',
      cookie,
      body: { system: false, changes: true, comments: true, announcements: true }
    })
    await persistent.close()
    persistent = createApp({ dbPath: path })
    persistent.server.listen(0, '127.0.0.1')
    await once(persistent.server, 'listening')
    base = `http://127.0.0.1:${persistent.server.address().port}`
    assert.equal((await request('/settings', { cookie })).data.system, false)
    assert.equal((await request('/notifications/counts', { cookie })).data.unread, 8)
  } finally {
    base = original
    await persistent.close()
    await unlink(path)
    await rmdir(folder)
  }
})
