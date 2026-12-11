import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import snackbar from '@bcc/bcc-design-miniapp/src/base/snackbar/global';

// Подтверждение по SMS (перевод, вход, смена номера): номер → «Получить код» (кнопка
// в загрузке) → шторка input-code на 4 цифры, проверка сама по последней цифре
// (спиннер в шторке) → верно: окно modal «успех»; неверно: подпись с остатком попыток
// и автоочистка; три ошибки — шторка закрывается, notice «Слишком много попыток».
// Повторная отправка — после таймера timer-progress (59 с). Без сети: код 1234.

const CODE = '1234';
const ATTEMPTS = 3;
const COOLDOWN = 59;

type Step = '' | 'success';
type Caption = { leftPart: string; type: 'default' | 'error'; isRender: boolean };
type CodeRef = {
  open(): void;
  close(): void;
  reset(): void;
};

const SCENARIOS = [
  {
    heading: 'Перевод 50 000 ₸',
    phoneLabel: 'Телефон',
    codeLabel: 'Подтвердите перевод',
    doneTitle: 'Перевод отправлен',
    doneText: '50 000 ₸ на карту •• 4417'
  },
  {
    heading: 'Вход в приложение',
    phoneLabel: 'Телефон',
    codeLabel: 'Подтвердите вход',
    doneTitle: 'Вы вошли',
    doneText: 'Вход подтверждён кодом из SMS'
  },
  {
    heading: 'Смена номера',
    phoneLabel: 'Новый номер',
    codeLabel: 'Подтвердите новый номер',
    doneTitle: 'Номер изменён',
    doneText: 'Теперь коды будут приходить на новый номер'
  }
];

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const mask = (p: string) => `+7 ${p.slice(0, 3)} ••• •• ${p.slice(8)}`;
const left = (n: number) => `${n} ${n === 1 ? 'попытка' : n < 5 ? 'попытки' : 'попыток'}`;
const resendLabel = (s: number) => `Отправить код повторно через 0:${String(s).padStart(2, '0')}`;
const hint = (error: string): Caption[] =>
  error ? [{ leftPart: error, type: 'error', isRender: true }] : [{ leftPart: 'Пришлём SMS с кодом из 4 цифр', type: 'default', isRender: true }];

BccPage({
  codeRef: null as CodeRef | null,
  ticker: 0 as unknown as ReturnType<typeof setInterval>,

  data: {
    scenarioItems: [
      { id: 0, label: 'Перевод' },
      { id: 1, label: 'Вход' },
      { id: 2, label: 'Номер' }
    ],
    scenario: 0,
    texts: SCENARIOS[0],
    phone: '',
    phoneError: '',
    phoneCaptions: hint(''),
    sending: false,
    /** Маска номера, на который ушёл код; '' — код ещё не запрашивали. */
    sentTo: '',
    attempts: ATTEMPTS,
    codeError: '',
    locked: false,
    cooldown: COOLDOWN,
    timerOn: false,
    canResend: false,
    resendText: resendLabel(COOLDOWN),
    step: '' as Step
  },

  onUnload() {
    clearInterval(this.ticker);
  },

  setCodeRef(ref: CodeRef) {
    this.codeRef = ref;
  },

  onScenario(id: number) {
    this.setData({ scenario: id, texts: SCENARIOS[id] });
  },

  onPhone(value: string) {
    this.setData({ phone: value, phoneError: '', phoneCaptions: hint('') });
  },

  async onGetCode() {
    if (this.data.sending) return;
    if (this.data.phone.length !== 10) {
      const error = 'Номер из 10 цифр после +7';
      this.setData({ phoneError: error, phoneCaptions: hint(error) });
      return;
    }
    this.setData({ sending: true });
    await delay(800); // «отправляем SMS»
    this.setData({ sending: false, sentTo: mask(this.data.phone), attempts: ATTEMPTS, locked: false, codeError: '' });
    this.startCooldown();
    if (this.codeRef) this.codeRef.open();
  },

  /** Таймер повторной отправки: кольцо перемонтируется, подпись тикает сама. */
  startCooldown() {
    clearInterval(this.ticker);
    this.setData({ timerOn: false, canResend: false, resendText: resendLabel(COOLDOWN) }, () => {
      this.setData({ timerOn: true });
    });
    let rest = COOLDOWN;
    this.ticker = setInterval(() => {
      rest -= 1;
      if (rest > 0) this.setData({ resendText: resendLabel(rest) });
      else this.onCooldownEnd();
    }, 1000);
  },

  /** Конец отсчёта: onFinish у timer-progress (или последний тик подписи — что раньше). */
  onCooldownEnd() {
    clearInterval(this.ticker);
    if (!this.data.canResend) this.setData({ canResend: true });
  },

  /** onFinish у input-code: Promise обязателен. resolve → зелёные цифры, reject → красные и errorText. */
  async onCheckCode(code: string) {
    await delay(1000); // «проверяем на сервере» — шторка показывает спиннер
    if (code === CODE) {
      setTimeout(() => {
        clearInterval(this.ticker);
        if (this.codeRef) this.codeRef.close();
        this.setData({ step: 'success' });
      }, 700);
      return;
    }
    const attempts = this.data.attempts - 1;
    if (attempts > 0) {
      // errorText ставим до reject: подпись берётся в момент перехода в error
      this.setData({ attempts, codeError: `Неверный код. Осталось ${left(attempts)}` });
      throw new Error('wrong code');
    }
    this.setData({ attempts: 0, codeError: 'Неверный код. Попытки закончились' });
    setTimeout(() => {
      if (this.codeRef) this.codeRef.close();
      this.setData({ locked: true });
      this.startCooldown();
    }, 1200);
    throw new Error('no attempts left');
  },

  onResend() {
    if (!this.data.canResend) return;
    if (this.codeRef) this.codeRef.reset();
    this.setData({ attempts: ATTEMPTS, codeError: '' });
    this.startCooldown();
    snackbar.showSuccess(`Новый код отправлен на ${this.data.sentTo}`);
  },

  onDone() {
    clearInterval(this.ticker);
    this.setData({ step: '', sentTo: '', timerOn: false, locked: false, phone: '' });
  }
});
