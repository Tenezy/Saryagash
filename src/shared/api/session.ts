// Пользователь приложения: один вход на весь запуск.
//
// getUser() на телефоне в bcc sandbox показывает шторку входа супераппа
// (один раз), в симуляторе BCCGalaxy отдаёт мок-пользователя. Результат
// кэшируется: экраны зовут getUser() сколько угодно — вход не повторится.
// Ошибка не кэшируется: повторный getUser() попробует войти заново.
import { identityBridge } from './platform';
import type { IPlatformIdentity } from './platform';

let current: Promise<IPlatformIdentity> | null = null;

export function getUser(): Promise<IPlatformIdentity> {
  if (!current) {
    current = identityBridge.getIdentity().catch((e: unknown) => {
      current = null;
      throw e;
    });
  }
  return current;
}

/** Забыть пользователя (после выхода): следующий getUser() войдёт заново. */
export function resetUser(): void {
  current = null;
}

/** Понятный текст ошибки входа для экрана. */
export function signInErrorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/bcc sandbox|не ответил/i.test(msg)) return 'Вход работает только на телефоне в приложении bcc sandbox';
  if (/отмен|cancel/i.test(msg)) return 'Вход отменён';
  return msg || 'Не удалось войти';
}
