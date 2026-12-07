import { createServer as createViteServer } from 'vite'
import { createApp } from '../server/app.mjs'
import { existsSync } from 'node:fs'
import { once } from 'node:events'

if (existsSync('.env')) process.loadEnvFile('.env')
const port = Number(process.env.PORT) || 3040
const app = createApp({ dbPath: process.env.DB_PATH || 'data/notifications.sqlite' })
app.server.listen(port, '127.0.0.1')
await once(app.server, 'listening')
const vite = await createViteServer({
  server: { proxy: { '/api': { target: `http://127.0.0.1:${port}` } } }
})
await vite.listen()
vite.printUrls()
console.log(`API: http://127.0.0.1:${port}`)
let stopping = false
async function stop() {
  if (stopping) return
  stopping = true
  await vite.close()
  await app.close()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
