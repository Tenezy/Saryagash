import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import { go } from '@shared/nav';

BccPage({
  data: {
    selected: ''
  },

  onLoad(query: { service?: string }) {
    if (query.service === 'repair') this.setData({ selected: 'Ремонт выбран' });
    if (query.service === 'cleaning') this.setData({ selected: 'Клининг выбран' });
  },

  onRepair() {
    this.setData({ selected: 'Заявка на ремонт готова' });
  },

  onCleaning() {
    this.setData({ selected: 'Заявка на клининг готова' });
  },

  onUtility() {
    go('pages/payment/index', { title: 'Коммунальные услуги', amount: '32480' });
  },

  onTax() {
    go('pages/payment/index', { title: 'Налоги', amount: '18750' });
  }
});
