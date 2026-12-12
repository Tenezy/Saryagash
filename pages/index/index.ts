import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import { getUser, signInErrorText } from '@shared/api/session';
import { APP_VERSION } from '@shared/version';
import { go, PAGES } from '@shared/nav';
import { getChildCareRequest, setChildCareRequest } from '@shared/nanny';

type State = 'loading' | 'ready' | 'error';

BccPage({
  data: {
    state: 'loading' as State,
    name: '',
    error: '',
    formError: '',
    version: APP_VERSION,
    childName: '',
    childAge: 3,
    hourlyBudget: 2500,
    schedule: 'regular',
    scheduleOptions: [
      { name: 'regular', value: 'regular', label: 'Регулярно' },
      { name: 'once', value: 'once', label: 'Разово' }
    ]
  },

  onLoad() {
    const request = getChildCareRequest();
    this.setData({
      childName: request.childName,
      childAge: request.childAge,
      hourlyBudget: request.hourlyBudget,
      schedule: request.schedule
    });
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

  onChildName(value: string) {
    this.setData({ childName: value });
  },

  onChildAge(value: number) {
    this.setData({ childAge: value });
  },

  onBudget(value: number) {
    this.setData({ hourlyBudget: value });
  },

  onSchedule(value: string) {
    this.setData({ schedule: value });
  },

  onFindNannies() {
    const childName = String(this.data.childName || '').trim();
    const childAge = Number(this.data.childAge);
    const hourlyBudget = Number(this.data.hourlyBudget);
    if (
      !childName ||
      !Number.isInteger(childAge) ||
      childAge < 0 ||
      childAge > 17 ||
      !Number.isFinite(hourlyBudget) ||
      hourlyBudget < 500
    ) {
      this.setData({ formError: 'Укажите имя ребёнка, возраст от 0 до 17 лет и бюджет от 500 ₸ за час.' });
      return;
    }
    this.setData({ formError: '' });
    setChildCareRequest({
      childName,
      childAge,
      hourlyBudget,
      schedule: this.data.schedule
    });
    go(PAGES.services);
  }
});
