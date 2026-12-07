import { createServer } from 'node:http'
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { readFile, stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { openDatabase, categories } from './database.mjs'

const derive = promisify(scrypt)
const digest = (value) => createHash('sha256').update(value).digest('hex')
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status })
}
const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email })
const mapNotification = (row) => ({
  id: row.id,
  category: row.category,
  title: row.title,
  text: row.body,
  createdAt: row.created_at,
  readAt: row.read_at,
  target: row.target_id ? `/objects/${encodeURIComponent(row.target_id)}` : null
})
async function body(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) fail(415, 'Нужен JSON-запрос')
  let text = ''
  for await (const part of req) {
    text += part
    if (Buffer.byteLength(text) > 16_384) fail(413, 'Запрос слишком большой')
  }
  try {
    const value = JSON.parse(text)
    if (!value || typeof value !== 'object' || Array.isArray(value))
      fail(422, 'Неверный формат данных')
    return value
  } catch (error) {
    if (error.status) throw error
    fail(400, 'Некорректный JSON')
  }
}
function integer(value, fallback, max) {
  if (value === null) return fallback
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > max)
    fail(422, 'Некорректная страница')
  return Number(value)
}
export function createApp({
  dbPath = 'data/notifications.sqlite',
  staticDir = 'dist',
  secure = process.env.COOKIE_SECURE === 'true',
  origin = process.env.APP_ORIGIN
} = {}) {
  const db = openDatabase(dbPath),
    attempts = new Map(),
    root = resolve(staticDir)
  const counts = (userId) => {
    const rows = db
      .prepare(
        'SELECT category,COUNT(*) AS total,SUM(read_at IS NULL) AS unread FROM notifications WHERE user_id=? GROUP BY category'
      )
      .all(userId)
    return {
      total: rows.reduce((s, r) => s + r.total, 0),
      unread: rows.reduce((s, r) => s + r.unread, 0),
      categories: Object.fromEntries(
        categories.map((c) => [
          c,
          {
            total: rows.find((r) => r.category === c)?.total || 0,
            unread: rows.find((r) => r.category === c)?.unread || 0
          }
        ])
      )
    }
  }
  const cookie = (token, maxAge) =>
    `signal_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure ? '; Secure' : ''}`
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    )
    const send = (status, value) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      })
      res.end(JSON.stringify(value))
    }
    try {
      const url = new URL(req.url, 'http://localhost'),
        path = url.pathname,
        method = req.method
      if (path.startsWith('/api/')) {
        res.setHeader('Cache-Control', 'no-store')
        if (!['GET', 'HEAD'].includes(method) && req.headers.origin) {
          const allowed = origin || `${secure ? 'https' : 'http'}://${req.headers.host}`
          if (req.headers.origin !== allowed) fail(403, 'Недопустимый источник запроса')
        }
        if (path === '/api/health' && method === 'GET') return send(200, { ok: true })
        if (path === '/api/auth/login' && method === 'POST') {
          const input = await body(req)
          if (
            typeof input.email !== 'string' ||
            input.email.length > 254 ||
            typeof input.password !== 'string' ||
            input.password.length > 256
          )
            fail(422, 'Укажите почту и пароль')
          const email = input.email.trim().toLowerCase(),
            key = `${req.socket.remoteAddress}:${email}`,
            now = Date.now()
          for (const [key, value] of attempts) if (value.until < now) attempts.delete(key)
          if (attempts.size > 5000) fail(429, 'Попробуйте позже')
          const attempt = attempts.get(key) || { count: 0, until: now + 300_000 }
          if (attempt.count >= 10) fail(429, 'Слишком много попыток. Подождите пять минут')
          attempt.count++
          attempts.set(key, attempt)
          const user = db.prepare('SELECT * FROM users WHERE email=?').get(email)
          const [salt, hash] = (
            user?.password || '00000000000000000000000000000000:' + '0'.repeat(128)
          ).split(':')
          const candidate = await derive(input.password, salt, 64)
          if (!user || !timingSafeEqual(candidate, Buffer.from(hash, 'hex')))
            fail(401, 'Неверная почта или пароль')
          attempts.delete(key)
          db.prepare('DELETE FROM sessions WHERE expires<?').run(now)
          const token = randomBytes(32).toString('hex')
          db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(
            digest(token),
            user.id,
            now + 43_200_000
          )
          res.setHeader('Set-Cookie', cookie(token, 43200))
          return send(200, { user: publicUser(user) })
        }
        const token = /(?:^|;\s*)signal_session=([a-f0-9]{64})(?:;|$)/.exec(
          req.headers.cookie || ''
        )?.[1]
        const user = token
          ? db
              .prepare(
                'SELECT users.* FROM users JOIN sessions ON sessions.user_id=users.id WHERE sessions.token=? AND sessions.expires>?'
              )
              .get(digest(token), Date.now())
          : null
        if (!user) fail(401, 'Войдите в аккаунт')
        if (path === '/api/auth/me' && method === 'GET')
          return send(200, { user: publicUser(user) })
        if (path === '/api/auth/logout' && method === 'POST') {
          await body(req)
          db.prepare('DELETE FROM sessions WHERE token=?').run(digest(token))
          res.setHeader('Set-Cookie', cookie('', 0))
          return send(200, { ok: true })
        }
        if (path === '/api/notifications/counts' && method === 'GET')
          return send(200, counts(user.id))
        if (path === '/api/notifications' && method === 'GET') {
          const category = url.searchParams.get('category') || 'all',
            status = url.searchParams.get('status') || 'all'
          if (!['all', ...categories].includes(category) || !['all', 'unread'].includes(status))
            fail(422, 'Некорректный фильтр')
          const requested = integer(url.searchParams.get('page'), 1, 1_000_000),
            pageSize = integer(url.searchParams.get('pageSize'), 6, 50)
          const where =
            'user_id=?' +
            (category !== 'all' ? ' AND category=?' : '') +
            (status === 'unread' ? ' AND read_at IS NULL' : '')
          const params = category === 'all' ? [user.id] : [user.id, category]
          const total = db
            .prepare(`SELECT COUNT(*) AS n FROM notifications WHERE ${where}`)
            .get(...params).n
          const pages = Math.max(1, Math.ceil(total / pageSize)),
            page = Math.min(requested, pages)
          const rows = db
            .prepare(
              `SELECT * FROM notifications WHERE ${where} ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?`
            )
            .all(...params, pageSize, (page - 1) * pageSize)
          return send(200, {
            items: rows.map(mapNotification),
            total,
            page,
            pages,
            pageSize,
            counts: counts(user.id)
          })
        }
        if (path === '/api/notifications/read-all' && method === 'POST') {
          await body(req)
          const result = db
            .prepare('UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL')
            .run(new Date().toISOString(), user.id)
          return send(200, { updated: result.changes, counts: counts(user.id) })
        }
        const read = /^\/api\/notifications\/([^/]+)\/read$/.exec(path)
        if (read && method === 'POST') {
          await body(req)
          const id = decodeURIComponent(read[1])
          const item = db
            .prepare('SELECT * FROM notifications WHERE id=? AND user_id=?')
            .get(id, user.id)
          if (!item) fail(404, 'Уведомление не найдено')
          db.prepare(
            'UPDATE notifications SET read_at=COALESCE(read_at,?) WHERE id=? AND user_id=?'
          ).run(new Date().toISOString(), id, user.id)
          return send(200, {
            notification: mapNotification(
              db.prepare('SELECT * FROM notifications WHERE id=? AND user_id=?').get(id, user.id)
            ),
            counts: counts(user.id)
          })
        }
        if (path === '/api/settings' && method === 'GET')
          return send(
            200,
            JSON.parse(db.prepare('SELECT data FROM settings WHERE user_id=?').get(user.id).data)
          )
        if (path === '/api/settings' && method === 'PATCH') {
          const input = await body(req)
          if (
            Object.keys(input).length !== 4 ||
            !categories.every((c) => typeof input[c] === 'boolean')
          )
            fail(422, 'Укажите настройки четырёх категорий')
          const settings = Object.fromEntries(categories.map((c) => [c, input[c]]))
          db.prepare('UPDATE settings SET data=? WHERE user_id=?').run(
            JSON.stringify(settings),
            user.id
          )
          return send(200, settings)
        }
        if (path === '/api/objects' && method === 'GET')
          return send(
            200,
            db.prepare('SELECT id,title FROM objects WHERE user_id=? ORDER BY title').all(user.id)
          )
        const object = /^\/api\/objects\/([^/]+)$/.exec(path)
        if (object && method === 'GET') {
          const item = db
            .prepare('SELECT id,title,body FROM objects WHERE id=? AND user_id=?')
            .get(decodeURIComponent(object[1]), user.id)
          if (!item) fail(404, 'Объект удалён или у вас нет доступа')
          return send(200, item)
        }
        if (path === '/api/notifications' && method === 'POST') {
          const input = await body(req)
          if (
            !categories.includes(input.category) ||
            typeof input.title !== 'string' ||
            !input.title.trim() ||
            input.title.trim().length > 120 ||
            typeof input.text !== 'string' ||
            !input.text.trim() ||
            input.text.trim().length > 2000
          )
            fail(422, 'Проверьте категорию, заголовок и текст')
          if (
            input.targetId !== undefined &&
            input.targetId !== null &&
            typeof input.targetId !== 'string'
          )
            fail(422, 'Некорректная ссылка')
          if (
            input.targetId &&
            !db
              .prepare('SELECT id FROM objects WHERE id=? AND user_id=?')
              .get(input.targetId, user.id)
          )
            fail(404, 'Связанный объект не найден')
          const settings = JSON.parse(
            db.prepare('SELECT data FROM settings WHERE user_id=?').get(user.id).data
          )
          if (!settings[input.category])
            return send(200, {
              created: false,
              message: 'Категория отключена в настройках. Новое уведомление не создано.'
            })
          const id = randomUUID()
          db.prepare('INSERT INTO notifications VALUES(?,?,?,?,?,?,NULL,?)').run(
            id,
            user.id,
            input.category,
            input.title.trim(),
            input.text.trim(),
            new Date().toISOString(),
            input.targetId || null
          )
          return send(201, {
            created: true,
            notification: mapNotification(
              db.prepare('SELECT * FROM notifications WHERE id=?').get(id)
            )
          })
        }
        fail(404, 'API-маршрут не найден')
      }
      if (!['GET', 'HEAD'].includes(method)) fail(405, 'Метод не поддерживается')
      const decoded = decodeURIComponent(path)
      const filename = resolve(root, '.' + decoded)
      if (filename !== root && !filename.startsWith(root + sep)) fail(404, 'Страница не найдена')
      let file = filename
      try {
        if (!(await stat(file)).isFile()) file = resolve(root, 'index.html')
      } catch {
        if (extname(decoded)) fail(404, 'Файл не найден')
        file = resolve(root, 'index.html')
      }
      let content
      try {
        content = await readFile(file)
      } catch {
        fail(503, 'Сначала выполните npm run build')
      }
      const types = {
        '.html': 'text/html; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.woff2': 'font/woff2'
      }
      res.writeHead(200, {
        'Content-Type': types[extname(file)] || 'application/octet-stream',
        'Cache-Control': file.includes(sep + 'assets' + sep)
          ? 'public, max-age=31536000, immutable'
          : 'no-cache'
      })
      res.end(method === 'HEAD' ? undefined : content)
    } catch (error) {
      if (res.headersSent) {
        res.end()
        return
      }
      if (!error.status) console.error(error)
      send(error.status || 500, {
        message: error.status ? error.message : 'Не удалось выполнить запрос. Попробуйте ещё раз.'
      })
    }
  })
  return {
    server,
    db,
    close: () =>
      new Promise((resolve) =>
        server.close(() => {
          db.close()
          resolve()
        })
      )
  }
}
