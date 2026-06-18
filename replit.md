# Buzzlie

Публичный чат в реальном времени на русском языке. Пользователи могут создавать темы для обсуждения и общаться через WebSocket.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — запустить API сервер (порт 8080)
- `pnpm run typecheck` — полная проверка типов
- `pnpm run build` — typecheck + сборка
- `pnpm --filter @workspace/db run push` — применить изменения схемы БД
- Required env: `DATABASE_URL`, `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + bcryptjs + jsonwebtoken
- Real-time: WebSocket (`ws` library), путь `/ws/:topicId?token=...`
- DB: PostgreSQL + Drizzle ORM (таблицы: users, topics, messages)
- Auth: кастомный JWT (без Clerk / Replit Auth)
- File uploads: multer (avatars → uploads/avatars/, chat → uploads/chat/)
- Frontend: React + Vite + wouter + Tailwind
- Validation: Zod

## Where things live

- `lib/db/src/schema/` — схемы: users.ts, topics.ts, messages.ts
- `artifacts/api-server/src/routes/` — users.ts, settings.ts, topics.ts
- `artifacts/api-server/src/lib/` — auth.ts (JWT), websocket.ts
- `artifacts/web/src/pages/` — Auth, Topics, Chat, Settings, Profile
- `artifacts/web/src/contexts/` — AuthContext, ThemeContext
- `artifacts/web/src/lib/api.ts` — кастомный fetch-клиент (НЕ использует @workspace/api-client-react)

## Architecture decisions

- Фронтенд НЕ использует Orval codegen / @workspace/api-client-react — своя api.ts
- WebSocket использует JWT токен из query-параметра (?token=...)
- Admin пользователь: login "underfeed" автоматически получает is_admin=true при регистрации
- Смена никнейма раз в 3 часа
- Создание темы — кулдаун 1 час
- Статические файлы uploads/ обслуживаются через /api/uploads/

## Product

- Регистрация/вход с логином+паролем (JWT auth)
- Список публичных тем с количеством сообщений
- Чат в реальном времени через WebSocket
- Загрузка изображений в чат
- Профиль пользователя с аватаром и bio
- Настройки: смена пароля, никнейма, bio, аватара
- Функции администратора: мут пользователей, закрепление тем, удаление сообщений
- Тёмная/светлая тема

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- После изменения схемы lib/db: запустить `pnpm run typecheck:libs` перед проверкой api-server
- WS путь /ws должен быть в paths api-server artifact.toml
- Multer использует `req.userId` (кастомный) в diskStorage — это TS-workaround через `(req as any).userId`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
