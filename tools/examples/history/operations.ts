// Моковые операции: 25 штук за последние 30 дней, считаются от сегодняшней даты.
// Детерминированно: один и тот же список при каждом запуске (меняются только даты).
// В бою — запрос к вашему бэкенду (скилл bcc-state), контракт тот же: Operation[].

export type OpStatus = 'done' | 'process' | 'declined';

export interface Operation {
  id: number;
  merchant: string;
  category: string;
  /** Имя иконки из шрифта ДС (styles/icons/codes.less). */
  icon: string;
  /** Со знаком: минус — списание, плюс — пополнение. В тенге. */
  amount: number;
  /** Время операции, мс. */
  ts: number;
  status: OpStatus;
  card: string;
  /** Кэшбэк в процентах, 0 — нет. */
  cashbackPercent: number;
}

const CARD_MAIN = 'BCC Card •• 4821';
const CARD_VISA = 'Visa Platinum •• 7310';

// [дней назад, час, минута, получатель, категория, иконка, сумма, статус, карта, кэшбэк %]
type Row = [number, number, number, string, string, string, number, OpStatus, string, number];

const ROWS: Row[] = [
  [0, 9, 12, 'Magnum Cash&Carry', 'Продукты', 'cart', -8650, 'done', CARD_MAIN, 2],
  [0, 8, 40, 'Яндекс Go', 'Такси', 'taxi', -1890, 'process', CARD_MAIN, 0],
  [0, 7, 5, 'Перевод от Айгерим С.', 'Переводы', 'transfer', 25000, 'done', CARD_MAIN, 0],
  [1, 19, 31, 'Starbucks Достык', 'Кафе и рестораны', 'foodpackage', -2900, 'done', CARD_VISA, 5],
  [1, 14, 2, 'Activ', 'Связь', 'phone', -3500, 'done', CARD_MAIN, 0],
  [1, 12, 47, 'Glovo', 'Доставка еды', 'foodpackage', -6240, 'done', CARD_VISA, 3],
  [2, 10, 0, 'ТОО «Альфа Тех»', 'Зарплата', 'cashadd', 485000, 'done', CARD_MAIN, 0],
  [3, 18, 22, 'Sinooil', 'Топливо', 'gasstation', -15000, 'done', CARD_MAIN, 0],
  [3, 11, 54, 'Аптека «Европа»', 'Здоровье', 'pharmacy', -4380, 'done', CARD_MAIN, 0],
  [4, 20, 13, 'Small', 'Продукты', 'cart', -5120, 'declined', CARD_VISA, 0],
  [5, 21, 40, 'Kinopark 11 IMAX', 'Развлечения', 'ticket', -7400, 'done', CARD_VISA, 5],
  [6, 9, 30, 'Алсеко', 'Коммунальные услуги', 'home', -21780, 'done', CARD_MAIN, 0],
  [7, 16, 8, 'Перевод Ерлану Б.', 'Переводы', 'transfer', -30000, 'done', CARD_MAIN, 0],
  [8, 17, 45, 'Technodom', 'Электроника', 'shoppingbag', -89990, 'done', CARD_VISA, 1],
  [9, 13, 19, 'Возврат Wildberries', 'Возвраты', 'receipt', 4590, 'done', CARD_VISA, 0],
  [10, 20, 3, 'Wolt', 'Доставка еды', 'foodpackage', -7350, 'done', CARD_VISA, 3],
  [12, 8, 15, 'Onay', 'Транспорт', 'bus', -2000, 'done', CARD_MAIN, 0],
  [13, 15, 37, 'Lamoda', 'Одежда', 'shoppingbag', -24600, 'done', CARD_VISA, 2],
  [15, 11, 0, 'Пополнение с карты другого банка', 'Пополнения', 'cashadd', 50000, 'done', CARD_MAIN, 0],
  [17, 19, 2, 'Magnum Cash&Carry', 'Продукты', 'cart', -18230, 'done', CARD_MAIN, 2],
  [19, 10, 26, 'Halyk Life', 'Страхование', 'shield', -9800, 'done', CARD_MAIN, 0],
  [21, 12, 0, 'Кэшбэк за месяц', 'Кэшбэк', 'gift', 6420, 'done', CARD_MAIN, 0],
  [24, 7, 50, 'Air Astana', 'Путешествия', 'airplaneup', -64500, 'done', CARD_VISA, 1],
  [27, 14, 11, 'Beeline', 'Связь', 'phone', -4000, 'done', CARD_MAIN, 0],
  [29, 10, 0, 'ТОО «Альфа Тех», аванс', 'Зарплата', 'cashadd', 200000, 'done', CARD_MAIN, 0]
];

/** Список операций от новых к старым. now — «сегодня» (для тестов и демо). */
export function getOperations(now: Date = new Date()): Operation[] {
  const nowMs = now.getTime();
  return ROWS.map((r, i) => {
    let ts = new Date(now.getFullYear(), now.getMonth(), now.getDate() - r[0], r[1], r[2]).getTime();
    // Сегодняшняя операция не может быть в будущем: рано утром сдвигаем её в прошлое.
    if (ts > nowMs) ts = nowMs - (i + 1) * 7 * 60 * 1000;
    return {
      id: i + 1,
      merchant: r[3],
      category: r[4],
      icon: r[5],
      amount: r[6],
      ts,
      status: r[7],
      card: r[8],
      cashbackPercent: r[9]
    };
  }).sort((a, b) => b.ts - a.ts);
}
