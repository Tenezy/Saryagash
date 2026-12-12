import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import { getUser, signInErrorText } from '@shared/api/session';
import { APP_VERSION } from '@shared/version';
import { go } from '@shared/nav';

// Главная команды: вход пользователя. Витрина стартера — вкладка «Стартер» в таб-баре.
// Вход: getUser() — на телефоне шторка bcc sandbox, в симуляторе мок.

type State = 'loading' | 'ready' | 'error';

BccPage({
  data: {
    state: 'loading' as State,
    name: '',
    error: '',
    version: APP_VERSION,
    utilityText: '32 480'
  },

  onLoad() {
    this.signIn();
  },

  async signIn() {
    this.setData({ state: 'loading', error: '' });
    try {
      const user = await getUser();
      this.setData({ state: 'ready', name: user.firstName || 'гость' });
    } catch (e) {
      this.setData({ state: 'error', error: signInErrorText(e) });
    }
  },

  onSignIn() {
    this.signIn();
  },

  onRepair() {
    go('pages/services/index', { service: 'repair' });
  },

  onCleaning() {
    go('pages/services/index', { service: 'cleaning' });
  },

  onUtility() {
    go('pages/payment/index', { title: 'Коммунальные услуги', amount: '32480' });
  },

  onDocuments() {
    go('pages/documents/index');
  }
});
