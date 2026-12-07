import { createApp } from './app.mjs'
import { existsSync } from 'node:fs'
if (existsSync('.env')) process.loadEnvFile('.env')
const app = createApp({ dbPath: process.env.DB_PATH || 'data/notifications.sqlite' })
const port = Number(process.env.PORT) || 3040,
  host = process.env.HOST || '127.0.0.1'
app.server.listen(port, host, () => console.log(`Signal: http://${host}:${port}`))
process.on('SIGINT', () => app.close().then(() => process.exit(0)))
process.on('SIGTERM', () => app.close().then(() => process.exit(0)))
