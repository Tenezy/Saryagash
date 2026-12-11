// Настройки окружения команды. Меняйте здесь, а не по файлам.

export const env = {
  /**
   * Адрес вашего бэкенда для AI (см. server/ai-proxy). Пусто — работает мок,
   * и всё приложение запускается без сети и без ключей.
   * Пример: 'https://my-team-ai.example.com'
   *
   * Только домен с https. Адрес по IP (`https://165.232.83.51`) или localhost
   * с телефона не работает: в bcc sandbox запрос висит до таймаута (error 13),
   * хотя браузер телефона этот IP открывает. Нет домена — Railway, Render или
   * `cloudflared tunnel --url http://localhost:ПОРТ`. `npm run check` это проверяет.
   */
  aiBaseUrl: '',

  /** Сколько ждать ответа модели, мс. my.request не умеет стриминг — ждём целиком. */
  aiTimeoutMs: 60000,

  /**
   * serviceId оплаты в SDK песочницы: без него SDK не отправит платёж.
   * Своё значение выдают организаторы; до этого — демо-значение из README SDK.
   */
  paymentServiceId: 'demo-service'
};
