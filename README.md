# sos

```bash
npm install
npm run dev
npm run build && npm start
```
89.168.87.13

All server files except `backend/server.js` are stubs for future blocks. Each stub exports a placeholder and contains no logic. `npm run dev` opens the 3D room at http://localhost:5173 (API on port 3000). The admin app runs separately and is available at http://localhost:5173/admin/. After `npm run build && npm start`, the room is served at http://localhost:3000, the admin app at http://localhost:3000/admin/, and `GET /api/health` returns `{"ok":true}`. Set `PORT` to change the API port. Without `PORT`, the server listens on 3000.

Copy `.env.example` to `.env` before a server start. The process reads `.env`, and `PORT` from the environment overrides the file. Production install and build: `npm ci && npm run build`.

## Вход

Перед первым запуском SOS задайте в `.env` значения `DEV_LOGIN` и `DEV_PASSWORD`. Если пользователей ещё нет, сервер создаст первую учётную запись с типом `dev`. Пароль должен быть не короче 8 символов, логин без пробелов.

Запустите `npm run dev` и откройте http://localhost:5173. Без входа видна только форма. После входа кнопку «Админка» видит только `dev`. Она открывает отдельное приложение по адресу `/admin/`. Там разработчик создаёт пользователя, задаёт или меняет пароль и может удалить учётную запись. Логин и пароль администратор и клиент получают от разработчика. Сами они пользователей не создают, пароли не меняют и записи не удаляют.

Учётные записи и хеши паролей лежат в MongoDB. Строка подключения задаётся в `MONGODB_URI`. В `runtime/sessions/` остаются только файлы текущих сессий: хеш токена, id пользователя и срок. Пароли туда не пишутся. Эти файлы нельзя коммитить. `npm test` проверяет вход на временной папке сессий и отдельной тестовой базе, настоящие данные не трогает.
