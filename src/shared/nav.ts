// Переходы между экранами — только через этот модуль, не my.navigateTo с экрана.
//
// Почему так:
// - адреса страниц в одном месте (PAGES), `npm run check` сверяет их с app.json;
// - параметры кодируются одинаково, на экране читаются в onLoad(query);
// - если перехода не случилось (страницы нет в app.json, стек полон),
//   пользователь видит тост, а в консоли — причина, а не тишина.

/** Страницы приложения. Каждая — строкой в `pages` в app.json, без ведущего `/` и `.axml`. */
export const PAGES = {
  /** Главная команды — первая строка `pages` в app.json и страница запуска в настройках версии. */
  home: 'pages/index/index',
  /** Витрина стартера: треки, кейсы, инструменты. Удалите вместе с demo/, cases/, tools/, когда не нужна. */
  demo: 'demo/home/index',
  /** Раздел «Инструменты»: каталог возможностей с кодом и демо. */
  tools: 'tools/pages/index/index'
} as const;

/**
 * Вкладки таб-бара снизу, как в супераппе. 3–5 штук. Таб-бар рисует `page-layout`
 * сам на каждом экране — список попадает в него из app.js (`globalData.bottomBarLinks`).
 *
 * Вкладка — верхний экран раздела: без стрелки «назад», переход на неё сбрасывает
 * стек (`go` делает это сам). Остальные экраны — с `noBottomBar="{{true}}"` на
 * `page-layout`: внутри раздела таб-бара нет, как в супераппе.
 *
 * Иконки — имена из шрифта иконок ДС: контур в `icon`, заливка в `iconActive`.
 * Свою вкладку добавьте сюда строкой; страницу — в PAGES и в app.json.
 */
export const TABS = [
  { name: 'Главная', page: PAGES.home, icon: 'home', iconActive: 'homefilled' },
  { name: 'Стартер', page: PAGES.demo, icon: 'products', iconActive: 'productsfilled' },
  { name: 'Инструменты', page: PAGES.tools, icon: 'briefcase', iconActive: 'briefcasefilled' }
];

/** Вкладки в формате `bottom-bar` дизайн-системы — для `globalData.bottomBarLinks` в app.js. */
export function bottomBarLinks() {
  return TABS.map((t) => ({ name: t.name, pagePath: '/' + t.page, icon: t.icon, iconActive: t.iconActive }));
}

function isTab(page: PagePath): boolean {
  const path = page.replace(/^\//, '').split('?')[0];
  return TABS.some((t) => t.page === path);
}

export type PagePath = (typeof PAGES)[keyof typeof PAGES] | string;
export type PageParams = Record<string, string | number | boolean | null | undefined>;

/** Стек страниц mPaaS ограничен 10 экранами: дальше navigateTo молча не срабатывает. */
const STACK_LIMIT = 10;

export function pageUrl(page: PagePath, params?: PageParams): string {
  const path = '/' + page.replace(/^\//, '');
  const query = Object.keys(params || {})
    .filter((k) => params[k] !== undefined && params[k] !== null)
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(params[k]))}`)
    .join('&');
  return query ? `${path}?${query}` : path;
}

function failed(kind: string, url: string) {
  return (err: unknown) => {
    console.error(`[nav] ${kind} ${url} не сработал. Страница есть в pages в app.json?`, err);
    my.showToast({ type: 'fail', content: 'Не удалось открыть экран' });
  };
}

function stackDepth(): number {
  return getCurrentPages().length;
}

/** Открыть экран поверх текущего: «назад» вернёт обратно. Вкладка таб-бара открывается со сбросом стека. */
export function go(page: PagePath, params?: PageParams): void {
  const url = pageUrl(page, params);
  if (isTab(page)) {
    my.reLaunch({ url, fail: failed('reLaunch', url) });
    return;
  }
  if (stackDepth() >= STACK_LIMIT) {
    // Стек полон — заменяем текущий экран, иначе переход не случится.
    my.redirectTo({ url, fail: failed('redirectTo', url) });
    return;
  }
  my.navigateTo({ url, fail: failed('navigateTo', url) });
}

/** Заменить текущий экран: «назад» на него не вернёт (шаг мастера, экран результата). */
export function replace(page: PagePath, params?: PageParams): void {
  const url = pageUrl(page, params);
  my.redirectTo({ url, fail: failed('redirectTo', url) });
}

/** Сбросить стек и открыть экран (после оплаты, выхода, ошибки входа). */
export function reset(page: PagePath = PAGES.home, params?: PageParams): void {
  const url = pageUrl(page, params);
  my.reLaunch({ url, fail: failed('reLaunch', url) });
}

/** Назад на `delta` экранов; если назад некуда — на главную. */
export function back(delta = 1): void {
  if (stackDepth() <= 1) {
    reset(PAGES.home);
    return;
  }
  my.navigateBack({ delta });
}

/** На главную команды со сбросом стека. */
export function home(): void {
  reset(PAGES.home);
}

export const nav = { go, replace, reset, back, home, pageUrl, PAGES, TABS };
export default nav;
