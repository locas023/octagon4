import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomBytes, scryptSync } from 'node:crypto'

export const categories = ['system', 'changes', 'comments', 'announcements']
export function openDatabase(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,password TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS settings(user_id TEXT PRIMARY KEY REFERENCES users(id),data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS objects(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),title TEXT NOT NULL,body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS notifications(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),category TEXT NOT NULL CHECK(category IN ('system','changes','comments','announcements')),title TEXT NOT NULL,body TEXT NOT NULL,created_at TEXT NOT NULL,read_at TEXT,target_id TEXT);
    CREATE INDEX IF NOT EXISTS notifications_user_date ON notifications(user_id,created_at DESC,id DESC);
    CREATE INDEX IF NOT EXISTS notifications_user_read ON notifications(user_id,read_at);
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);`)
  if (!db.prepare('SELECT id FROM users LIMIT 1').get()) seed(db)
  return db
}
function seed(db) {
  const examples = [
    [
      'changes',
      'Вам назначена новая задача',
      'Подготовить макеты центра уведомлений. Срок — до пятницы.',
      'Дизайн центра уведомлений'
    ],
    [
      'comments',
      'Мария оставила комментарий',
      '«Добавила состояния загрузки и пустого списка. Посмотри, пожалуйста».',
      'Обсуждение макетов'
    ],
    [
      'announcements',
      'Встречаем обновление декабря',
      'Новые фильтры, быстрый переход к событиям и персональные настройки.',
      'Обновление продукта'
    ],
    [
      'system',
      'Всё готово к работе',
      'Настройте категории, чтобы получать только нужные уведомления.',
      null
    ],
    [
      'changes',
      'Статус задачи обновлён',
      'Задача «Согласовать структуру API» перешла в работу.',
      'Структура API'
    ],
    [
      'comments',
      'Вас упомянули в обсуждении',
      'Алексей просит проверить сценарий восстановления доступа.',
      'Проверка доступа'
    ],
    [
      'system',
      'Плановое обслуживание завершено',
      'Все сервисы снова работают в обычном режиме.',
      null
    ],
    [
      'announcements',
      'Новый гайд для команды',
      'Собрали полезные материалы и ответы на частые вопросы.',
      'База знаний'
    ],
    [
      'changes',
      'Задача выполнена',
      'Обновлены тексты и подсказки в настройках профиля.',
      'Настройки профиля'
    ],
    [
      'comments',
      'Новый ответ в обсуждении',
      '«Спасибо, внесла правки. Можно брать в разработку».',
      'Обратная связь'
    ],
    [
      'changes',
      'Срок задачи изменён',
      'Согласование прототипа перенесено на следующий вторник.',
      'Согласование прототипа'
    ],
    [
      'system',
      'Объект больше недоступен',
      'Связанная задача была удалена. Уведомление сохранено в истории.',
      'missing'
    ],
    [
      'announcements',
      'Дайджест команды',
      'Главные изменения и результаты за прошедшую неделю.',
      'Дайджест'
    ],
    [
      'comments',
      'Новый комментарий к задаче',
      '«Проверила мобильную версию, всё отображается корректно».',
      'Мобильная версия'
    ],
    [
      'changes',
      'Приоритет задачи повышен',
      'Проверка уведомлений теперь имеет высокий приоритет.',
      'Проверка уведомлений'
    ],
    [
      'system',
      'Добро пожаловать в Сигнал',
      'Важные события будут собраны здесь — ничего не потеряется.',
      null
    ]
  ]
  db.exec('BEGIN')
  try {
    for (const [id, email, name] of [
      ['anna', 'anna@signal.demo', 'Анна Смирнова'],
      ['ivan', 'ivan@signal.demo', 'Иван Петров']
    ]) {
      const salt = randomBytes(16).toString('hex'),
        hash = scryptSync('SignalDemo2026!', salt, 64).toString('hex')
      db.prepare('INSERT INTO users VALUES(?,?,?,?)').run(id, email, name, `${salt}:${hash}`)
      db.prepare('INSERT INTO settings VALUES(?,?)').run(
        id,
        JSON.stringify(Object.fromEntries(categories.map((c) => [c, true])))
      )
      examples.forEach(([category, title, body, objectTitle], i) => {
        const targetId = objectTitle ? `${id}-${i}` : null
        if (objectTitle && objectTitle !== 'missing')
          db.prepare('INSERT INTO objects VALUES(?,?,?,?)').run(
            targetId,
            id,
            objectTitle,
            `${body}\n\nЭто демонстрационный связанный раздел. Его содержимое доступно только владельцу.`
          )
        db.prepare('INSERT INTO notifications VALUES(?,?,?,?,?,?,?,?)').run(
          `${id}-seed-${i}`,
          id,
          category,
          id === 'ivan' ? `Для Ивана: ${title}` : title,
          body,
          new Date(Date.now() - i * 3_600_000).toISOString(),
          i > 8 ? new Date().toISOString() : null,
          targetId
        )
      })
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
