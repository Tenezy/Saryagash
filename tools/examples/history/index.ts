import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import snackbar from '@bcc/bcc-design-miniapp/src/base/snackbar/global';
import { getOperations, Operation, OpStatus } from './operations';

// История операций (выписка): поиск по получателю (input-search) → вкладки
// Все / Списания / Пополнения (tabs-group) → период (filter-чип открывает
// date-picker в режиме isFilter, диапазон с пресетами) → итоги за период →
// список по дням (title «Сегодня/Вчера/5 декабря» + cell-history) → «Показать ещё».
// Ничего не нашли — widget-empty со сбросом. Тап по операции — детали в одной
// bottom-sheet (info-field, статус — info-field-status, «Чек» и «Повторить»).
// Календарь — полноэкранный (fullscreen по умолчанию): своей шторки у него нет,
// поэтому единственная bottom-sheet страницы остаётся за деталями.

type Sheet = { open(): Promise<void>; close(): Promise<void> };
type ClickData = { date: string | null } | null;
type Picker = {
  open(): void;
  close(): void;
  clearDatePickerPeriod(): void;
  getDatePickerData(): { firstClickData: ClickData; secondClickData: ClickData };
};

const PAGE = 10;
const DAY = 24 * 3600 * 1000;
const TAB_ALL = 0;
const TAB_OUT = 1;
const TAB_IN = 2;

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

const STATUS: Record<OpStatus, { text: string; cell: string; field: string }> = {
  done: { text: 'Выполнено', cell: '', field: 'success' },
  process: { text: 'В обработке', cell: 'process', field: 'progress' },
  declined: { text: 'Отклонено', cell: 'error', field: 'error' }
};

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const money = (n: number) => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const signed = (n: number) => (n < 0 ? '-' : '+') + money(n);

/** «5 декабря», год — только если не текущий. */
function dayText(d: Date, now: Date): string {
  const s = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? s : `${s} ${d.getFullYear()}`;
}

function dayTitle(key: string, now: Date): string {
  if (key === iso(now)) return 'Сегодня';
  if (key === iso(new Date(now.getTime() - DAY))) return 'Вчера';
  const [y, m, d] = key.split('-').map(Number);
  return dayText(new Date(y, m - 1, d), now);
}

/** Дата из календаря: «ГГГГ-ММ-ДД» (так её хранит date-picker) или «ДД.ММ.ГГГГ». */
function parseDay(s: string | null | undefined): string {
  if (!s) return '';
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (a) return `${a[1]}-${a[2]}-${a[3]}`;
  const b = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(s);
  return b ? `${b[3]}-${b[2]}-${b[1]}` : '';
}

interface Filters {
  tab: number;
  query: string;
  from: string;
  to: string;
}

function filterOps(all: Operation[], f: Filters): Operation[] {
  const q = f.query.trim().toLowerCase();
  return all.filter((op) => {
    if (f.tab === TAB_OUT && op.amount > 0) return false;
    if (f.tab === TAB_IN && op.amount < 0) return false;
    if (q && op.merchant.toLowerCase().indexOf(q) < 0 && op.category.toLowerCase().indexOf(q) < 0) return false;
    const day = iso(new Date(op.ts));
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    return true;
  });
}

/** Строка для cell-history. */
function toRow(op: Operation) {
  const st = STATUS[op.status];
  const cashback = op.cashbackPercent && op.status === 'done' ? Math.round((Math.abs(op.amount) * op.cashbackPercent) / 100) : 0;
  return {
    id: op.id,
    merchant: op.merchant,
    category: op.category,
    icon: op.icon,
    ts: op.ts,
    value: signed(op.amount),
    income: op.amount > 0,
    status: { text: st.cell ? st.text : '', status: st.cell },
    cashBack: { value: cashback ? `${money(cashback)} ₸` : '', percent: cashback ? String(op.cashbackPercent) : '' }
  };
}

type Row = ReturnType<typeof toRow>;
type Group = { key: string; title: string; ops: Row[] };

function groupByDay(ops: Operation[], now: Date): Group[] {
  const groups: Group[] = [];
  ops.forEach((op) => {
    const key = iso(new Date(op.ts));
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) {
      g = { key, title: dayTitle(key, now), ops: [] };
      groups.push(g);
    }
    g.ops.push(toRow(op));
  });
  return groups;
}

/** Итоги за выбранное: отклонённые не считаем. Плюс самая затратная категория. */
function summary(ops: Operation[]) {
  let spent = 0;
  let received = 0;
  const byCat: Record<string, number> = {};
  ops.forEach((op) => {
    if (op.status === 'declined') return;
    if (op.amount < 0) {
      spent += -op.amount;
      byCat[op.category] = (byCat[op.category] || 0) - op.amount;
    } else received += op.amount;
  });
  const top = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a])[0];
  return {
    spentText: spent ? `-${money(spent)}` : '0',
    receivedText: received ? `+${money(received)}` : '0',
    topCategory: top ? `Больше всего — ${top}` : ''
  };
}

function details(op: Operation, now: Date) {
  const d = new Date(op.ts);
  const st = STATUS[op.status];
  const cashback = op.cashbackPercent && op.status === 'done' ? Math.round((Math.abs(op.amount) * op.cashbackPercent) / 100) : 0;
  return {
    id: op.id,
    merchant: op.merchant,
    category: op.category,
    amountText: signed(op.amount),
    cashbackText: cashback ? `Кэшбэк ${money(cashback)} ₸ (${op.cashbackPercent}%)` : '',
    dateText: `${dayText(d, now)} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`,
    card: op.card,
    statusText: st.text,
    statusVariant: st.field,
    number: `№ ${iso(d).replace(/-/g, '')}${pad(op.id)}`,
    // Повторить можно только успешное списание; пополнение повторяет отправитель.
    canRepeat: op.amount < 0 && op.status === 'done'
  };
}

type Details = ReturnType<typeof details>;

const NOW = new Date();
const OPERATIONS = getOperations(NOW);
const daysAgo = (n: number) => iso(new Date(NOW.getTime() - n * DAY));

BccPage({
  sheet: null as Sheet | null,
  picker: null as Picker | null,
  /** cell-history зовёт onTap дважды (свой обработчик + обёртка) — гасим повтор. */
  lastTapAt: 0,

  data: {
    query: '',
    tab: TAB_ALL,
    tabs: [
      { id: TAB_ALL, label: 'Все' },
      { id: TAB_OUT, label: 'Списания' },
      { id: TAB_IN, label: 'Пополнения' }
    ],
    // Период: границы календаря и пресеты — абсолютные даты от сегодня.
    minDate: daysAgo(89),
    maxDate: daysAgo(0),
    presets: [
      { id: 'week', label: 'Неделя', from: daysAgo(6), to: daysAgo(0) },
      { id: 'month', label: '30 дней', from: daysAgo(29), to: daysAgo(0) },
      { id: 'current', label: 'Этот месяц', from: iso(new Date(NOW.getFullYear(), NOW.getMonth(), 1)), to: daysAgo(0) }
    ],
    periodText: '',
    from: '',
    to: '',
    shown: PAGE,
    groups: [] as Group[],
    total: 0,
    moreCount: 0,
    spentText: '0',
    receivedText: '0',
    topCategory: '',
    emptyText: '',
    current: null as Details | null
  },

  onLoad() {
    this.apply();
  },

  /** Всё, что видно на экране, считает одна функция. */
  apply() {
    const { tab, query, from, to, shown } = this.data;
    const list = filterOps(OPERATIONS, { tab, query, from, to });
    const rest = list.length - shown;
    this.setData({
      ...summary(list),
      groups: groupByDay(list.slice(0, shown), NOW),
      total: list.length,
      moreCount: rest > 0 ? Math.min(rest, PAGE) : 0,
      emptyText: query.trim() ? `По запросу «${query.trim()}» операций нет` : 'За этот период операций нет'
    });
  },

  // Новый фильтр — снова первая страница.
  refilter(patch: Record<string, unknown>) {
    this.setData({ ...patch, shown: PAGE });
    this.apply();
  },

  onQuery(value: string) {
    this.refilter({ query: value || '' });
  },
  onClearQuery() {
    this.refilter({ query: '' });
  },

  onTab(id: number) {
    this.refilter({ tab: id });
  },

  onMore() {
    this.setData({ shown: this.data.shown + PAGE });
    this.apply();
  },

  // --- Период ---
  setPickerRef(ref: Picker) {
    this.picker = ref;
  },
  onOpenPeriod() {
    if (this.picker) this.picker.open();
  },
  /** isFilter: inputValue — короткая подпись «05 - 12 дек. 2026», даты берём из ref. */
  onPeriodApply(e: { inputValue: string }) {
    const d = this.picker ? this.picker.getDatePickerData() : null;
    const from = parseDay(d && d.firstClickData ? d.firstClickData.date : '');
    const to = parseDay(d && d.secondClickData ? d.secondClickData.date : '') || from;
    this.refilter({ periodText: from ? e.inputValue || 'Период' : '', from, to });
  },
  /** «Сбросить» внутри календаря. */
  onPeriodDiscard() {
    if (this.data.from) this.refilter({ periodText: '', from: '', to: '' });
  },
  /** Крестик на чипе: чистим и календарь, иначе он откроется со старым диапазоном. */
  onResetPeriod() {
    if (!this.data.from) return;
    if (this.picker) this.picker.clearDatePickerPeriod();
    this.refilter({ periodText: '', from: '', to: '' });
  },

  onResetAll() {
    if (this.picker && this.data.from) this.picker.clearDatePickerPeriod();
    this.refilter({ query: '', tab: TAB_ALL, periodText: '', from: '', to: '' });
  },

  // --- Детали в шторке ---
  setSheetRef(ref: Sheet) {
    this.sheet = ref;
  },
  onOpenOperation(e: { currentTarget: { dataset: { id: number } } }) {
    const now = Date.now();
    if (now - this.lastTapAt < 400) return;
    this.lastTapAt = now;
    const op = OPERATIONS.find((x) => x.id === Number(e.currentTarget.dataset.id));
    if (!op) return;
    this.setData({ current: details(op, NOW) });
    if (this.sheet) this.sheet.open();
  },
  async onReceipt() {
    if (this.sheet) await this.sheet.close();
    // Здесь — PDF чека с бэкенда и «Поделиться» (пример — tools/examples/pay-confirm).
    snackbar.showSuccess('Чек сформирован');
  },
  async onRepeat() {
    if (this.sheet) await this.sheet.close();
    // Повтор — не списание: открываем перевод с теми же данными, деньги — после подтверждения там.
    const c = this.data.current;
    snackbar.showSuccess(c ? `Платёж «${c.merchant}» готов к подтверждению` : 'Платёж готов к подтверждению');
  }
});
