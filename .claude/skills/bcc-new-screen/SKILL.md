---
name: bcc-new-screen
description: Use when adding a new screen, a new case or a new flow to this BCC mini-app, or changing the home page — where files go, app.json pages order and the start page (pages/index/index, «Page Not Found» on the phone), navigation between screens (go/replace/reset/back from src/shared/nav.ts, navigateTo/redirectTo/reLaunch, page parameters and onLoad query, stack limit), the package size limit, the track showcase entry (tracks.ts), imports.
---

# Новый экран или кейс

## Где что лежит

Все экраны — в одном списке `pages` в `app.json`, сабпакетов (`subPackages`) в стартере нет. Путь в `pages` — от корня проекта, без `.axml`.

- страницы команды — `pages/` (своя главная — `pages/index/index`);
- витрина стартера — `demo/home`; кейсы — `cases/<трек>-<имя>/pages/<экран>/`; инструменты и готовые экраны — `tools/`;
- общий код — `src/shared`, код одного кейса — внутри его папки.

Лимит пакета платформы — 4 МБ на всё приложение (сейчас стартер — около 2,3 МБ в сжатом виде, большая часть — шрифты и ДС). Картинки сжимайте, крупные библиотеки не тащите.

## Главная страница команды

Главная — `pages/index/index`. Она **первая** в `pages` в `app.json`, и она же — страница запуска версии в mPaaS (Extended Information → `launchParams.page`, шаблон — `scripts/extended-info.json`). Телефон открывает именно её: нет файла или строка не первая → на телефоне «Page Not Found», хотя в симуляторе всё работает.

- В стартере она уже есть: «Привет, {имя}!» с входом пользователя (скилл `bcc-platform`, «Вход пользователя»). Вызов `getUser()` в `onLoad` главной не убирайте, даже если переписываете её целиком: он инициализирует SDK и закрывает сплеш на телефоне. Витрина стартера — вкладка «Стартер» в таб-баре. Меняйте содержимое, но **не удаляйте и не переименовывайте** `pages/index/`.
- Витрина стартера (`demo/home/index`) — вторая строка; открыть её: `go(PAGES.demo)` или в BCCGalaxy режим компиляции «Демо: витрина стартера» (`.mini-ide-…/compileMode.json` в проекте).
- Удаляете витрину и кейсы — уберите их строки из `app.json`, `PAGES.demo`/`PAGES.tools` и их вкладки из `TABS` в `src/shared/nav.ts` и запустите `npm run check`.

## Таб-бар снизу

Как в супераппе: вкладки «Главная», «Стартер», «Инструменты». Рисует его `page-layout` дизайн-системы (`bottom-bar`) — своего компонента не нужно.

- Вкладки — `TABS` в `src/shared/nav.ts`: `name`, `page` (из `PAGES`), `icon` (контур) и `iconActive` (заливка) — имена из шрифта иконок ДС, например `home`/`homefilled`, `products`/`productsfilled`, `briefcase`/`briefcasefilled`, `user`/`userfilled`, `wallet`/`walletfilled`. От 3 до 5 вкладок, подпись — одно-два коротких слова.
- В `app.js` они попадают в `globalData.bottomBarLinks`; `bottomBarPlugin` поднимает таб-бар над системной навигацией Android. Трогать не нужно.
- Экран-вкладка: `<page-layout noBack="{{true}}" …>` — без стрелки «назад». `go(PAGES.<вкладка>)` открывает вкладку со сбросом стека, тап по таб-бару — тоже.
- Любой другой экран: `<page-layout noBottomBar="{{true}}" …>`. Внутри раздела таб-бара нет, есть «назад» — как в супераппе. Без `noBottomBar` таб-бар появится и на нём.
- Таб-бар не нужен совсем — уберите `bottomBarLinks` из `app.js`.

## Навигация

Переходы — только через `src/shared/nav.ts`, не `my.navigateTo` с экрана:

```ts
import { go, replace, reset, back, home, PAGES } from '@shared/nav';

go('cases/t1-taxi/pages/order/index', { id: 42, from: 'home' }); // поверх, «назад» вернёт
replace('cases/t1-taxi/pages/done/index', { id: 42 });           // вместо текущего: шаг мастера, экран результата
reset();                                                          // сбросить стек и на главную: после оплаты, выхода
back();                                                           // назад; если некуда — на главную
```

| Что нужно | Функция | Под капотом | Когда |
|---|---|---|---|
| Открыть экран, вернуться кнопкой «назад» | `go(page, params)` | `my.navigateTo` | список → карточка |
| Заменить текущий экран | `replace(page, params)` | `my.redirectTo` | после оплаты на экран результата — «назад» не ведёт в оплату |
| Начать с чистого стека | `reset(page?)`, `home()` | `my.reLaunch` | конец сценария, выход, ошибка входа |
| Назад | `back(delta?)` | `my.navigateBack` | своя кнопка «Назад»/«Отмена» |
| Вкладка таб-бара | `go(PAGES.demo)` | `my.reLaunch` | `go` сам видит вкладку из `TABS` и сбрасывает стек |

- Путь страницы — как в `app.json`: без `/` в начале и без `.axml`. Частые адреса — в `PAGES` в `nav.ts`: добавьте свою страницу туда.
- Параметры — объект; `nav.ts` сам кодирует кириллицу и пробелы. На экране — `onLoad(query)`, значения **строки**: `query.id === '42'`.
- Стек — до 10 экранов; на полном стеке `navigateTo` не сработает, поэтому `go` на полном стеке заменяет текущий экран.
- Не удался переход (страницы нет в `app.json`) — тост «Не удалось открыть экран» и причина в консоли. `npm run check` находит такие адреса до загрузки.
- Объекты между экранами по URL не передавайте — стор MTK (скилл `bcc-state`).

## Новый кейс

1. Папка `cases/<трек>-<имя>/pages/<экран>/` с четырьмя файлами: `index.axml`, `index.ts`, `index.json`, `index.less` (`.less` можно не создавать, если своих стилей нет).
2. Экраны — строками в `pages` в `app.json`:

   ```json
   "cases/t1-taxi/pages/order/index",
   "cases/t1-taxi/pages/done/index"
   ```

3. Строка кейса на витрине — `demo/home/tracks.ts`, в нужный трек (новый трек — новый объект с `id`, `name`, `icon`, `title`, `caption`): `title`, `description`, `icon`, `path: '/cases/t1-taxi/pages/order/index'`.
4. Разметка и логика — по скиллу `bcc-components` (каркас `page-layout` + `BccPage`).

## Начать с готового экрана

В `tools/examples/` лежат готовые экраны целиком (в приложении — витрина стартера → «Готовые экраны»): `cart`/`basket` (корзина на двух экранах), `booking` (бронь с календарём), `loan` (калькулятор с графиком), `form` (анкета в три шага), `catalog` (поиск и фильтры), `states` (загрузка, пусто, ошибка), `pay-confirm` (подтверждение оплаты), `nearby` (места рядом). Что в каждом из компонентов ДС — таблица в скилле `bcc-components`. Скопируйте папку в `cases/<кейс>/pages/<экран>/`, допишите страницу в `app.json` и поменяйте данные. Импорты в них — только `@shared/...` и `@bcc/...`, так что копия собирается без правок.

## Новый экран в существующем кейсе

Папка в `cases/<кейс>/pages/<экран>/` + строка `"cases/<кейс>/pages/<экран>/index"` в `pages` в `app.json`. Переход: `go('cases/<кейс>/pages/<экран>/index', { id: 42 })`, параметры — в `onLoad(query)`.

## Импорты

- `@shared/...` → `src/shared/...` (алиас из `mini.project.json` и `tsconfig.json`).
- Компоненты ДС — только через `usingComponents`.

## Грабли

- Код, нужный двум кейсам, — в `src/shared`, а не импортом из папки другого кейса: так кейс можно удалить, ничего не сломав.
- Страница есть в папке, но нет в `pages` в `app.json` → переход не срабатывает: тост и ошибка `[nav]` в консоли. `npm run check` показывает такие экраны.
- Картинки сжимайте (до ~50 КБ): весь проект — один пакет с лимитом 4 МБ.
- В `index.json` регистрируйте только компоненты, которые есть в разметке; опечатка в пути `usingComponents` → белый экран, ошибка в консоли BCCGalaxy.
- Больше симптомов — скилл `bcc-troubleshooting`.

## Проверка

- `npm run check -- --types` — без ✗ (запускает агент; проверяет и `app.json`, и адреса переходов, и типы).
- Запуск в BCCGalaxy делает человек: дай ему пошаговую инструкцию — какой кейс открыть, что нажать, что должно получиться, в светлой и тёмной теме; шаблон — скилл `bcc-troubleshooting`, «Как агенту проверять запуск». Не пиши «проверено», пока человек не подтвердил.
