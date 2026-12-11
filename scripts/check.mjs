#!/usr/bin/env node
// Проверка проекта перед Upload Version: ловит то, из-за чего на хакатоне
// падала сборка в Jenkins или приложение не открывалось на телефоне.
// Запуск: npm run check            — быстро, без сети
//         npm run check -- --types — плюс проверка типов (tsc)
// Ничего не меняет в проекте. ✗ — исправить до загрузки, ! — посмотреть.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tty = process.stdout.isTTY;
const c = (code, s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : s);
const OK = c(32, '✓'), BAD = c(31, '✗'), WARN = c(33, '!'), DIM = (s) => c(90, s), B = (s) => c(1, s);

let errors = 0, warnings = 0;
const ok = (msg) => console.log(`  ${OK} ${msg}`);
const bad = (msg, fix) => { errors++; console.log(`  ${BAD} ${msg}`); if (fix) console.log(DIM(`     → ${fix}`)); };
const warn = (msg, fix) => { warnings++; console.log(`  ${WARN} ${msg}`); if (fix) console.log(DIM(`     → ${fix}`)); };
const section = (t) => console.log(B(`\n${t}`));

const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const exists = (p) => fs.existsSync(path.join(ROOT, p));

// Главная команды. Должна быть первой в app.json и страницей запуска версии
// (Extended Information → launchParams.page, шаблон — scripts/extended-info.json).
const HOME_PAGE = 'pages/index/index';

// Без этих файлов облачная сборка в Jenkins падает или собирает не то.
const PROTECTED = [
  'tsconfig.json', 'package.json', 'mini.project.json', 'app.json', 'app.js', 'app.less',
  'assets/', 'pages/', 'src/', 'libs/bcc-sandbox-sdk-1.0.0.tgz'
];

// node_modules в облако не уходит: Jenkins ставит пакеты сам (npm install без
// package-lock.json, @bcc — из Nexus). Эти строки uploadExclude обязательны.
const REQUIRED_EXCLUDES = ['node_modules/*', 'node_modules/.*', 'package-lock.json'];

// Папки с кодом команды и стартера — их сканируем. node_modules и служебное — нет.
const SKIP_DIRS = new Set(['node_modules', '.git', '.idea', '.claude', 'server', 'tests', 'scripts', 'docs', 'libs', 'assets']);

// --- маски uploadExclude ---------------------------------------------------
// Так же, как упаковщик IDE (проверено на minidev.pack): путь от корня проекта,
// `*` не переходит через `/`, `**` — переходит; совпала папка — исключено всё внутри.
function globToRegex(glob) {
  let g = glob.replace(/^\.\//, '').replace(/\/$/, '');
  let re = '';
  for (let i = 0; i < g.length; i++) {
    const ch = g[i];
    if (ch === '*' && g[i + 1] === '*') {
      if (g[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (ch === '*') re += '[^/]*';
    else if (ch === '?') re += '[^/]';
    else re += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}(?:/.*)?$`);
}

function walk(dir, out = [], { skip = SKIP_DIRS, depth = 0 } = {}) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (depth === 0 && skip.has(e.name)) continue;
      if (e.name === 'node_modules' || e.name === '.git') continue;
      walk(p, out, { skip, depth: depth + 1 });
    } else out.push(p);
  }
  return out;
}

function fmtSize(n) {
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(2)} МБ` : `${Math.round(n / 1024)} КБ`;
}

function main() {
  if (!exists('app.json') || !exists('mini.project.json')) {
    console.log(`${BAD} Не нашёл app.json и mini.project.json в ${ROOT}. Запускайте из папки проекта: npm run check`);
    process.exitCode = 1;
    return;
  }
  console.log(B('Проверка проекта перед загрузкой версии'));
  console.log(DIM(`  ${ROOT}`));

  const project = readJson('mini.project.json');
  const app = readJson('app.json');
  const pages = Array.isArray(app.pages) ? app.pages : [];
  const excludes = Array.isArray(project.uploadExclude) ? project.uploadExclude : [];
  const excludeRes = excludes.map((g) => ({ g, re: globToRegex(String(g)) }));
  const excludedBy = (relPath) => excludeRes.find((x) => x.re.test(relPath))?.g;

  // 1. mini.project.json ------------------------------------------------------
  section('mini.project.json');
  const co = project.compileOptions || {};
  if (co.enableAppxNg === true && co.component2 === true && co.typescript === true) ok('compileOptions: enableAppxNg, component2, typescript включены');
  else bad('В compileOptions выключены enableAppxNg, component2 или typescript', 'Верните compileOptions из стартера');

  const hits = [];
  for (const prot of PROTECTED) {
    const probe = prot.endsWith('/') ? `${prot}x/index.js` : prot;
    const g = excludedBy(probe) || excludedBy(prot.replace(/\/$/, ''));
    if (g) hits.push(`${prot} ← "${g}"`);
  }
  // Маски внутрь libs/ и точечные исключения в node_modules — признак ручного «ужатия»
  for (const { g } of excludeRes) {
    const x = String(g);
    if (/^(\*\*\/)?node_modules\/.+\//.test(x)) hits.push(`"${g}"`);
    if (/^libs\/(\*|\*\.tgz|bcc-sandbox-sdk.*)$/.test(x)) hits.push(`"${g}" — SDK из libs/ нужен облачной сборке`);
  }
  if (hits.length) {
    bad(`uploadExclude вырезает то, без чего сборка падает:\n       ${[...new Set(hits)].slice(0, 12).join('\n       ')}`,
      'Уберите эти строки. tsconfig.json и файлы дизайн-системы нужны сборке; пакет так не уменьшить');
  } else ok('uploadExclude не задевает tsconfig.json, app.*, pages, src, assets и библиотеки BCC');

  const missingReq = REQUIRED_EXCLUDES.filter((g) => !excludes.includes(g));
  if (missingReq.length) bad(`В uploadExclude нет ${missingReq.map((g) => `"${g}"`).join(', ')}`,
    'Верните строки из стартера: node_modules и package-lock.json в облако не отправляются — Jenkins ставит пакеты сам, @bcc из Nexus');
  else ok('node_modules и package-lock.json в облако не уходят — Jenkins ставит пакеты сам');
  const nm = excludes.filter((g) => /node_modules\//.test(String(g)) && !REQUIRED_EXCLUDES.includes(String(g)));
  if (excludes.length > 30 || nm.length > 5) {
    warn(`uploadExclude — ${excludes.length} строк, из них ${nm.length} про node_modules. Похоже на ручное ужатие пакета`,
      'Верните список из стартера. Пакет уменьшают картинки, а не node_modules');
  }

  const productFiles = fs.readdirSync(ROOT).filter((f) => /-product\.json$/.test(f) || /^PRI.*\.json$/.test(f));
  for (const f of productFiles) {
    if (excludedBy(f)) warn(`В папке проекта лежит конфиг входа IDE ${f}`, 'Храните его вне папки проекта: он даёт вход в стенд от вашего имени');
    else bad(`Конфиг входа IDE ${f} попадёт в загружаемый пакет`, 'Уберите файл из папки проекта (и добавьте "*-product.json" в uploadExclude)');
  }
  if (!productFiles.length) ok('Конфига входа IDE (*-product.json) в папке проекта нет');

  // 2. Библиотеки ---------------------------------------------------------------
  section('Библиотеки BCC');
  const pkg = readJson('package.json');
  const deps = { ...(pkg.dependencies || {}) };
  const libDeps = Object.keys(deps).filter((d) => d.startsWith('@bcc/') || d === 'bcc-sandbox-sdk');
  // У команды @bcc ставятся из libs/ по package-lock.json (Nexus им недоступен),
  // в облаке — из Nexus по package.json. Поэтому lock обязан вести @bcc на libs/.
  let lock = null;
  try { lock = readJson('package-lock.json'); } catch { lock = null; }
  const lockSpec = (d) => lock && lock.packages && lock.packages[`node_modules/${d}`] && lock.packages[`node_modules/${d}`].resolved;
  if (!lock) bad('Нет package-lock.json — npm install пойдёт за библиотеками BCC в Nexus и упадёт', 'Верните package-lock.json из стартера и выполните npm ci');
  else {
    const notLocal = libDeps.filter((d) => !String(lockSpec(d) || deps[d]).startsWith('file:libs/'));
    if (notLocal.length) bad(`${notLocal.join(', ')} — в package-lock.json не из libs/: без доступа к Nexus npm install упадёт`,
      'Верните package.json и package-lock.json из стартера и выполните npm ci. Не запускайте npm update');
    else ok(`${libDeps.join(', ')} ставятся из libs/ (package-lock.json)`);
  }

  if (!exists('node_modules')) {
    bad('Нет node_modules', 'npm install');
  } else {
    for (const d of libDeps) {
      const spec = String(lockSpec(d) || deps[d]);
      if (!spec.startsWith('file:')) continue;
      const tgz = path.join(ROOT, spec.slice(5));
      const dir = path.join(ROOT, 'node_modules', d);
      if (!fs.existsSync(tgz)) { bad(`Нет ${rel(tgz)}`, 'Верните папку libs/ из стартера целиком'); continue; }
      if (!fs.existsSync(dir)) { bad(`${d} не установлен`, 'npm install'); continue; }
      const diff = compareWithTarball(tgz, dir);
      if (diff == null) warn(`${d}: не удалось распаковать ${rel(tgz)} для сверки (нет tar?)`);
      else if (!diff.missing.length && !diff.changed.length && !diff.extra.length) ok(`${d} совпадает с ${rel(tgz)}`);
      else bad(`${d} изменён в node_modules: удалено ${diff.missing.length}, изменено ${diff.changed.length}, добавлено ${diff.extra.length}`
        + DIM(`\n       ${[...diff.missing.map((f) => '- ' + f), ...diff.changed.map((f) => '~ ' + f), ...diff.extra.map((f) => '+ ' + f)].slice(0, 6).join('\n       ')}`),
        'Не правьте и не дополняйте библиотеки BCC. Переустановите: удалите node_modules и выполните npm install');
    }
  }

  // 3. Страницы и навигация -------------------------------------------------------
  section('Страницы и навигация');
  if (pages[0] === HOME_PAGE) ok(`Первая страница — ${HOME_PAGE}`);
  else bad(`Первая страница в app.json — ${pages[0] || '(нет)'}, а не ${HOME_PAGE}. Телефон откроет ${HOME_PAGE} (страница запуска версии) и покажет «Page Not Found»`,
    `Поставьте "${HOME_PAGE}" первой строкой в pages в app.json`);

  const extInfoPath = 'scripts/extended-info.json';
  if (exists(extInfoPath)) {
    const page = readJson(extInfoPath)?.launchParams?.page;
    if (page && page !== pages[0]) bad(`${extInfoPath}: launchParams.page = ${page}, а первая страница app.json — ${pages[0]}`, 'Они должны совпадать');
  }

  const missingPages = pages.filter((p) => !exists(`${p}.axml`) || !(exists(`${p}.ts`) || exists(`${p}.js`)));
  if (missingPages.length) bad(`В app.json есть, а файлов нет: ${missingPages.join(', ')}`, 'Нужны <страница>.axml и <страница>.ts (или .js)');
  else ok(`Все ${pages.length} страниц из app.json на месте`);

  const files = walk(ROOT);
  const pageSet = new Set(pages);
  const orphans = files
    .filter((f) => f.endsWith('.axml'))
    .map((f) => rel(f).replace(/\.axml$/, ''))
    .filter((p) => !pageSet.has(p))
    .filter((p) => {
      try { return !JSON.parse(fs.readFileSync(path.join(ROOT, `${p}.json`), 'utf8')).component; } catch { return false; }
    });
  if (orphans.length) warn(`Экраны есть в папках, но не в pages в app.json — переход на них не сработает: ${orphans.slice(0, 6).join(', ')}`,
    'Добавьте строкой в pages в app.json (или это компонент — тогда "component": true в его .json)');

  const codeFiles = files.filter((f) => /\.(ts|js|axml|sjs)$/.test(f));
  const badUrls = [];
  for (const f of codeFiles) {
    const src = fs.readFileSync(f, 'utf8');
    const re = /(?:url\s*:\s*|pageUrl\(\s*|(?:go|replace|reset)\(\s*)['"`]\/?([a-zA-Z0-9_\-/]+)(?:[?'"`$])/g;
    let m;
    while ((m = re.exec(src))) {
      const target = m[1].replace(/\/$/, '');
      if (!target.includes('/') || /^(https?|http)/.test(target)) continue;
      if (!pageSet.has(target)) badUrls.push(`${rel(f)} → /${target}`);
    }
  }
  const navFile = path.join(ROOT, 'src/shared/nav.ts');
  if (fs.existsSync(navFile)) {
    for (const m of fs.readFileSync(navFile, 'utf8').matchAll(/^\s*\w+:\s*'([a-z0-9_\-/]+\/index)'/gim)) {
      if (!pageSet.has(m[1])) badUrls.push(`src/shared/nav.ts PAGES → ${m[1]}`);
    }
  }
  if (badUrls.length) bad(`Переходы на страницы, которых нет в app.json:\n       ${badUrls.slice(0, 8).join('\n       ')}`, 'Добавьте страницу в pages или поправьте адрес');
  else ok('Все адреса переходов есть в app.json');

  // Таб-бар: вкладки — TABS в nav.ts (page: PAGES.x); остальные экраны — с noBottomBar.
  if (fs.existsSync(navFile) && /bottomBarLinks/.test(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'))) {
    const navSrc = fs.readFileSync(navFile, 'utf8');
    const pagesByKey = Object.fromEntries([...navSrc.matchAll(/^\s*(\w+):\s*'([a-z0-9_\-/]+\/index)'/gim)].map((m) => [m[1], m[2]]));
    const tabPages = new Set([...navSrc.matchAll(/page:\s*PAGES\.(\w+)/g)].map((m) => pagesByKey[m[1]]).filter(Boolean));
    const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
    const noFlag = pages.filter((p) => !tabPages.has(p) && exists(`${p}.axml`))
      .filter((p) => /<page-layout\b/.test(read(`${p}.axml`)) && !/<page-layout\b[^>]*noBottomBar/.test(read(`${p}.axml`)));
    if (noFlag.length) warn(`Таб-бар появится и на экранах, которые не вкладки: ${noFlag.slice(0, 6).join(', ')}`,
      'Добавьте noBottomBar="{{true}}" на page-layout или сделайте экран вкладкой в TABS (src/shared/nav.ts)');
    else ok(`Таб-бар: ${tabPages.size} вкладки, на остальных экранах скрыт`);
  }

  // 4. Код ---------------------------------------------------------------------
  section('Код');
  const jsNewSyntax = [];
  const directMy = [];
  const ipUrls = [];
  const httpUrls = [];
  const secrets = [];
  const directSdk = [];
  for (const f of codeFiles) {
    const r = rel(f);
    const src = fs.readFileSync(f, 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    if (/\.(js|sjs)$/.test(f) && /\?\.|\?\?/.test(code)) jsNewSyntax.push(r);
    const teamCode = /^(pages|src)\//.test(r) && !/^src\/shared\/(api|nav\.ts)/.test(r);
    if (teamCode && /\.(ts|js)$/.test(f) && /\bmy\.(?!navigateTo|redirectTo|reLaunch|navigateBack|showToast|alert|confirm|showLoading|hideLoading|stopPullDownRefresh|pageScrollTo|createSelectorQuery)[a-zA-Z]+\s*\(/.test(code)) directMy.push(r);
    for (const m of code.matchAll(/(https?):\/\/([a-zA-Z0-9.\-]+)(?::\d+)?/g)) {
      const host = m[2];
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host === 'localhost' || host.endsWith('.local')) ipUrls.push(`${r}: ${m[0]}`);
      else if (m[1] === 'http' && !/example\.(com|org)$/.test(host)) httpUrls.push(`${r}: ${m[0]}`);
    }
    if (/\.(ts|js)$/.test(f) && r !== 'src/shared/api/platform/sdk.ts' && /from\s+['"]bcc-sandbox-sdk['"]|require\(\s*['"]bcc-sandbox-sdk['"]\s*\)/.test(code)) directSdk.push(r);
    if (/\bsk-(?:ant-|proj-)?[A-Za-z0-9_\-]{20,}|AIza[0-9A-Za-z_\-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|Bearer\s+[A-Za-z0-9._\-]{30,}/.test(code)) secrets.push(r);
  }
  if (ipUrls.length) bad(`Адрес по IP или localhost — с телефона в bcc sandbox запрос повиснет до таймаута (error 13):\n       ${ipUrls.slice(0, 6).join('\n       ')}`,
    'Нужен домен с https: Railway, Render или cloudflared tunnel --url http://localhost:ПОРТ');
  else ok('Нет адресов по IP и localhost');
  if (httpUrls.length) warn(`Адреса без https:\n       ${httpUrls.slice(0, 6).join('\n       ')}`, 'Используйте https');
  if (secrets.length) bad(`Похоже на ключ или токен в коде мини-приложения: ${secrets.join(', ')}`, 'Ключи — только на бэкенде команды; пакет можно распаковать');
  else ok('Ключей и токенов в коде не видно');
  if (directSdk.length) warn(`SDK платформы импортирован напрямую — initialize и authorize никто не вызовет: ${directSdk.join(', ')}`,
    'Берите platformSdk / getSdk() из @shared/api/platform и getUser() из @shared/api/session');
  const homeTs = ['pages/index/index.ts', 'pages/index/index.js'].map((x) => path.join(ROOT, x)).find((x) => fs.existsSync(x));
  const homeCode = homeTs ? fs.readFileSync(homeTs, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1') : '';
  if (/\bgetUser\s*\(/.test(homeCode)) ok('Главная вызывает getUser(): SDK инициализируется, сплеш закроется');
  else warn('На главной pages/index нет вызова getUser() — на телефоне не закроется сплеш супераппа и не будет сессии для оплаты',
    'Верните await getUser() в onLoad главной (скилл bcc-platform, «Вход пользователя»)');
  // Номер версии в коде — чтобы на телефоне было видно, что открылась новая версия.
  const verFile = path.join(ROOT, 'src/shared/version.ts');
  const ver = fs.existsSync(verFile) ? (fs.readFileSync(verFile, 'utf8').match(/APP_VERSION\s*=\s*['"]([^'"]+)['"]/) || [])[1] : undefined;
  if (ver) ok(`Версия в коде: ${ver} — введите этот же номер в Upload Version (и увеличьте его перед следующей загрузкой)`);
  else warn('Не нашёл APP_VERSION в src/shared/version.ts — на телефоне не будет видно, какая версия открылась',
    'Верните src/shared/version.ts из стартера и выводите номер на главной (скилл bcc-troubleshooting, release.md → Номер версии)');

  // Стили страницы действуют и внутри компонентов ДС: свой .sheet ломает bottom-sheet (открывается пустой).
  const DS_INTERNAL = ['overlay', 'tint', 'sheet', 'header', 'content', 'scroll-container', 'scroll-content', 'footer'];
  const clashes = [];
  for (const f of files.filter((x) => x.endsWith('.less') || x.endsWith('.acss'))) {
    const r = rel(f);
    if (r.startsWith('node_modules/') || r === 'app.less') continue;
    const css = fs.readFileSync(f, 'utf8');
    for (const c of DS_INTERNAL) if (new RegExp(`(^|[\\s,>}])\\.${c}(?![\\w-])`, 'm').test(css)) clashes.push(`${r} .${c}`);
  }
  if (clashes.length) warn(`Класс совпадает с внутренним классом компонентов ДС (шторка откроется пустой): ${clashes.slice(0, 6).join(', ')}`,
    'Переименуйте с префиксом экрана, например .sheet → .sheet-body');
  if (jsNewSyntax.length) bad(`?. или ?? в .js/.sjs — на телефоне «Unexpected token»: ${jsNewSyntax.slice(0, 6).join(', ')}`, 'Перепишите без них или переименуйте файл в .ts');
  if (directMy.length) warn(`my.* прямо с экрана: ${directMy.slice(0, 6).join(', ')}`, 'Телефон и платформа — через src/shared/api/device и src/shared/api/platform');

  // 5. Размер ----------------------------------------------------------------------
  section('Размер');
  const packed = walk(ROOT, [], { skip: new Set(['node_modules', '.git']) })
    .map((f) => ({ f: rel(f), size: fs.statSync(f).size }))
    .filter((x) => !excludedBy(x.f));
  const own = packed.reduce((n, x) => n + x.size, 0);
  const heavy = packed.filter((x) => /\.(png|jpe?g|gif|webp|svg|mp4|mp3|woff2?|ttf|json)$/i.test(x.f)).sort((a, b) => b.size - a.size).slice(0, 5);
  const line = `Свои файлы в пакете: ${fmtSize(own)} (без node_modules). Лимит пакета на телефоне — 4 МБ после сборки`;
  if (own > 3.5 * 1024 * 1024) bad(line, 'Сожмите картинки (tinypng, squoosh). Не исключайте node_modules — так сборка ломается');
  else if (own > 2.5 * 1024 * 1024) warn(line, 'Осталось немного: дизайн-система добавит своё при сборке');
  else ok(line);
  if (heavy.length && own > 2.5 * 1024 * 1024) console.log(DIM(`     самые тяжёлые: ${heavy.map((x) => `${x.f} ${fmtSize(x.size)}`).join(', ')}`));

  // 6. Типы ------------------------------------------------------------------------
  if (process.argv.includes('--types')) {
    section('Типы');
    try {
      execFileSync(process.execPath, [path.join(ROOT, 'node_modules/typescript/bin/tsc'), '--noEmit', '-p', ROOT], { stdio: 'pipe', encoding: 'utf8' });
      ok('tsc --noEmit без ошибок');
    } catch (e) {
      const out = String(e.stdout || e.message).trim().split('\n');
      bad(`Ошибки типов: ${out.filter((l) => /error TS/.test(l)).length}`, 'npm run typecheck');
      console.log(DIM(out.slice(0, 8).map((l) => '       ' + l).join('\n')));
    }
  }

  section('Итог');
  if (errors) console.log(`  ${BAD} Ошибок: ${errors}, предупреждений: ${warnings}. Исправьте ✗ до загрузки версии.`);
  else if (warnings) console.log(`  ${OK} Можно загружать. Предупреждений: ${warnings}.`);
  else console.log(`  ${OK} Можно загружать.`);
  console.log(DIM('  После загрузки: версию одобряют в консоли mPaaS, на телефоне — очистить кэш bcc sandbox и открыть заново.\n'));
  process.exitCode = errors ? 1 : 0;
}

// Сверка установленного пакета с tgz из libs/: список файлов и их хэши.
function compareWithTarball(tgz, dir) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bcc-check-'));
  try {
    execFileSync('tar', ['-xzf', tgz, '-C', tmp], { stdio: 'ignore' });
    const base = path.join(tmp, 'package');
    if (!fs.existsSync(base)) return null;
    const list = (root) => {
      const m = new Map();
      for (const f of walk(root, [], { skip: new Set() })) m.set(path.relative(root, f).split(path.sep).join('/'), f);
      return m;
    };
    const want = list(base), have = list(dir);
    const hash = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
    const missing = [], changed = [], extra = [];
    for (const [k, f] of want) {
      if (!have.has(k)) missing.push(k);
      else if (fs.statSync(f).size !== fs.statSync(have.get(k)).size || hash(f) !== hash(have.get(k))) changed.push(k);
    }
    // npm сам дописывает служебные поля в package.json — его не считаем изменением.
    const idx = changed.indexOf('package.json');
    if (idx >= 0) changed.splice(idx, 1);
    for (const k of have.keys()) if (!want.has(k) && !k.startsWith('node_modules/')) extra.push(k);
    return { missing, changed, extra };
  } catch {
    return null;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

main();
