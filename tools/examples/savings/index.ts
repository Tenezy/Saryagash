import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import snackbar from '@bcc/bcc-design-miniapp/src/base/snackbar/global';

// Копилка: цель (progress-circle, info-field, tag, progress-bar, этапы в stepper-horizontal),
// пополнение (input-amount + switch-currency ₸/$ + быстрые суммы chip-group),
// автопополнение (switch, segment-control, input-slider дня, input-amount со степперами,
// checkbox округления), история (cell-action) и вопросы (accordion-group).
// «Пополнить на N ₸» → modal с подтверждением → прогресс растёт, итог — в снекбаре.
// Всё состояние локальное, без сети: списание здесь — имитация.

const money = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const GOAL = 500000;
const USD_RATE = 520; // курс для примера
const CARD = 'Visa •• 4417';
const QUICK_KZT = [5000, 10000, 50000];
const QUICK_USD = [10, 50, 100];
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const EVERY_WEEKDAY = ['каждый понедельник', 'каждый вторник', 'каждую среду', 'каждый четверг', 'каждую пятницу', 'каждую субботу', 'каждое воскресенье'];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MILESTONES = [100000, 250000, 400000, GOAL];

type Caption = { leftPart: string; type: 'default' | 'error'; isRender: boolean };
type HistoryRow = { id: number; title: string; caption: string; icon: string; sumText: string };

/** Ближайшее 1 марта — срок цели. */
function deadline(): Date {
  const now = new Date();
  const d = new Date(now.getFullYear(), 2, 1);
  if (d.getTime() <= now.getTime()) d.setFullYear(d.getFullYear() + 1);
  return d;
}

const dateText = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dateText(d);
}

BccPage({
  nextId: 100,

  data: {
    goalName: 'Отпуск в Турции',
    deadlineText: `Цель к ${dateText(deadline())}`,
    cardName: CARD,
    balance: 1250000,
    balanceText: money(1250000),
    saved: 340000,
    savedText: '',
    goalText: money(GOAL),
    leftText: '',
    weeklyText: '',
    percent: 0,
    reached: false,
    milestones: [] as Array<{ state: string; title: string }>,

    isUsd: false,
    amount: 10000 as number | null,
    amountKzt: 10000,
    amountKztText: '',
    tooMuch: false,
    amountCaption: null as Caption[] | null,
    quick: [] as Array<{ index: number; text: string; active: boolean; disabled: boolean }>,

    auto: true,
    autoHint: '',
    autoShort: '',
    freqItems: [
      { id: 0, label: 'Каждую неделю' },
      { id: 1, label: 'Каждый месяц' }
    ],
    freq: 1,
    day: 15,
    weekdayItems: WEEKDAYS.map((label, id) => ({ id, label })),
    weekday: 4,
    autoAmount: 20000,
    roundUp: true,

    history: [
      { id: 1, title: 'Автопополнение', caption: `${daysAgo(3)} · ${CARD}`, icon: 'cashrepeat', sumText: money(20000) },
      { id: 2, title: 'Округление покупок', caption: `${daysAgo(7)} · 38 покупок`, icon: 'coins', sumText: money(1840) },
      { id: 3, title: 'Пополнение с карты', caption: `${daysAgo(12)} · ${CARD}`, icon: 'cashadd', sumText: money(50000) }
    ] as HistoryRow[],

    faq: [
      { id: 1, title: 'Как снять деньги?', answer: 'В любой момент: «Перевести» → «Со своего счёта» → выберите копилку. Деньги придут на карту сразу и без комиссии.' },
      { id: 2, title: 'Начисляются ли проценты?', answer: 'Да, 14% годовых на остаток. Проценты считаются каждый день и приходят в копилку в последний день месяца.' },
      { id: 3, title: 'Что будет, когда цель достигнута?', answer: 'Автопополнение остановится, деньги останутся в копилке. Можно снять их или поставить новую цель.' }
    ],

    confirming: false,
    confirmText: '',
    sending: false
  },

  onLoad() {
    this.renderGoal();
    this.renderAmount();
    this.renderAuto();
  },

  /** Цель: проценты, остаток, сколько откладывать в неделю, этапы. */
  renderGoal() {
    const saved = this.data.saved;
    const left = Math.max(GOAL - saved, 0);
    const weeks = Math.max(Math.ceil((deadline().getTime() - Date.now()) / (7 * 24 * 3600 * 1000)), 1);
    const firstOpen = MILESTONES.findIndex((m) => saved < m);
    this.setData({
      savedText: money(saved),
      leftText: money(left),
      weeklyText: `≈ ${money(Math.ceil(left / weeks / 100) * 100)} ₸ в неделю`,
      percent: Math.min(Math.floor((saved / GOAL) * 100), 100),
      reached: saved >= GOAL,
      milestones: MILESTONES.map((m, i) => ({
        title: `${money(m / 1000)} тыс.`,
        state: saved >= m ? 'completed' : i === firstOpen ? 'active' : 'static'
      }))
    });
  },

  /** Сумма пополнения: пересчёт из долларов, проверка остатка на карте, быстрые суммы. */
  renderAmount() {
    const { isUsd, balance } = this.data;
    const amount = this.data.amount || 0;
    const kzt = isUsd ? amount * USD_RATE : amount;
    const tooMuch = kzt > balance;
    const left = GOAL - this.data.saved;
    let caption: Caption[] | null = null;
    if (tooMuch) caption = [{ leftPart: `На карте ${money(balance)} ₸`, type: 'error', isRender: true }];
    else if (isUsd && amount) caption = [{ leftPart: `≈ ${money(kzt)} ₸ по курсу ${USD_RATE} ₸ за $1`, type: 'default', isRender: true }];
    else if (kzt >= left && left > 0) caption = [{ leftPart: 'Этой суммы хватит, чтобы достичь цели', type: 'default', isRender: true }];
    const list = isUsd ? QUICK_USD : QUICK_KZT;
    this.setData({
      amountKzt: kzt,
      amountKztText: money(kzt),
      tooMuch,
      amountCaption: caption,
      quick: list.map((v, index) => ({ index, text: `${money(v)} ${isUsd ? '$' : '₸'}`, active: v === amount, disabled: false }))
    });
  },

  renderAuto() {
    const { freq, day, weekday, autoAmount } = this.data;
    const when = freq === 1 ? `${day}-го числа` : EVERY_WEEKDAY[weekday];
    this.setData({ autoHint: `${money(autoAmount)} ₸ ${when} с карты ${CARD}`, autoShort: `${money(autoAmount)} ₸ ${when}` });
  },

  // --- пополнение ---

  onCurrency(checked: boolean) {
    // Сумму переводим в новую валюту, чтобы человек не пополнил в 520 раз больше.
    const amount = this.data.amount || 0;
    const next = checked ? Math.max(Math.round(amount / USD_RATE), 1) : amount * USD_RATE;
    this.setData({ isUsd: checked, amount: amount ? next : null });
    this.renderAmount();
  },

  onAmount(value: number) {
    this.setData({ amount: value || null });
    this.renderAmount();
  },

  onQuick(index: number) {
    const list = this.data.isUsd ? QUICK_USD : QUICK_KZT;
    this.setData({ amount: list[index] });
    this.renderAmount();
  },

  // --- автопополнение ---

  onAuto() {
    const auto = !this.data.auto; // switch.onChange приходит без значения
    this.setData({ auto });
    this.renderAuto();
    if (auto) snackbar.showSuccess(`Автопополнение включено: ${this.data.autoShort}`);
    else snackbar.showWarning('Автопополнение выключено');
  },

  onFreq(id: number) {
    this.setData({ freq: id });
    this.renderAuto();
  },

  onDay(value: number) {
    this.setData({ day: Math.min(Math.max(Math.round(value) || 1, 1), 28) });
    this.renderAuto();
  },

  onWeekday(id: number) {
    this.setData({ weekday: id });
    this.renderAuto();
  },

  onAutoAmount(value: number) {
    this.setData({ autoAmount: value || 0 });
    this.renderAuto();
  },

  onAutoInc() {
    this.setData({ autoAmount: this.data.autoAmount + 5000 });
    this.renderAuto();
  },

  onAutoDec() {
    this.setData({ autoAmount: Math.max(this.data.autoAmount - 5000, 1000) });
    this.renderAuto();
  },

  onRoundUp() {
    this.setData({ roundUp: !this.data.roundUp });
  },

  // --- подтверждение и «списание» ---

  onAskConfirm() {
    if (!this.data.amount || this.data.tooMuch) return;
    const { isUsd, amount, goalName } = this.data;
    this.setData({
      confirming: true,
      confirmText: isUsd
        ? `Спишем ${amount} $ с карты ${CARD} по курсу ${USD_RATE} ₸ — в копилку «${goalName}»`
        : `С карты ${CARD} в копилку «${goalName}»`
    });
  },

  onCloseConfirm() {
    this.setData({ confirming: false });
  },

  onTopUp() {
    if (this.data.sending) return;
    const kzt = this.data.amountKzt;
    const wasReached = this.data.reached;
    this.setData({ confirming: false, sending: true });

    // Имитация запроса к банку: в настоящем экране здесь вызов своего бэкенда.
    setTimeout(() => {
      const saved = this.data.saved + kzt;
      const row: HistoryRow = {
        id: this.nextId++,
        title: 'Пополнение с карты',
        caption: `Сегодня · ${CARD}`,
        icon: 'cashadd',
        sumText: money(kzt)
      };
      this.setData({
        sending: false,
        saved,
        balance: this.data.balance - kzt,
        balanceText: money(this.data.balance - kzt),
        history: [row].concat(this.data.history)
      });
      this.renderGoal();
      this.renderAmount();
      if (!wasReached && saved >= GOAL) snackbar.showSuccess(`Цель достигнута! В копилке ${money(saved)} ₸`);
      else snackbar.showSuccess(`Копилка пополнена на ${money(kzt)} ₸`);
    }, 900);
  }
});
