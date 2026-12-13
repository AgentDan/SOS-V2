# Архитектура админки

Админка — отдельное приложение на обычном JavaScript и Vite. Маршруты задаются хешем (`#/home`, `#/catalog`, `#/login`).

## Дерево

- `main.js` — точка входа.
- `app/` — оболочка: `App`, `router`, список разделов `sections.js`, каркас `layout/` (AppShell, Sidebar, Topbar), вход `auth/` (AuthProvider, RequireAuth, RequireRole).
- `features/` — один каталог на раздел. Снаружи раздела виден только `index`.
- `shared/` — общий коридор: UI, стили, клиент API, мелкие функции, публикация.
- На сервере `backend/admin/` повторяет имена разделов. `index` вешает их на `/api/admin`. Адреса `/api/auth/*` и `/api/admin/users` не меняются.

## Кто кого может импортировать

| Слой | Можно | Нельзя |
|---|---|---|
| `shared/` | только себя | `features/`, `app/` |
| `features/X/` | `shared/` и себя | другие `features/Y/`, `app/` |
| `app/` | `features/*` только через `index`, и `shared/` | внутренние файлы раздела |

Страница не вызывает `fetch`. Цепочка: страница → hooks → api раздела → `shared/api/client` → сервер.

Меню, маршруты и проверка ролей читают `app/sections.js`. Сейчас там Home и Catalog. В админку пускают только Dev и Admin.

## Как добавить раздел

1. Создайте папку `admin/src/features/<имя>/` с `index.js` (id, title, icon, routes, roles) и страницей в `pages/`.
2. Если разделу нужен сервер, добавьте `api.js` и `hooks.js`. Запросы идут только через клиент из `shared/api`.
3. Добавьте одну строку в `app/sections.js`: id, title, group, roles и ленивую загрузку `index`.
4. Если есть серверная часть, создайте `backend/admin/<имя>/` с тем же именем и подключите её в `backend/admin/index.js`.
5. Проверьте, что тест границ импортов проходит и новый пункт появился в меню.
