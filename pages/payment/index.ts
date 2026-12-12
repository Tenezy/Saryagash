import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import { paymentBridge } from '@shared/api/platform';

function formatAmount(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

BccPage({
  data: {
    title: 'Платёж',
    recipient: 'ГКП на ПХВ «Городские коммунальные сети»',
    amount: 100,
    amountText: '100',
    paying: false,
    result: null as null | { variant: string; title: string; description: string }
  },

  onLoad(query: { title?: string; amount?: string }) {
    const amount = Number(query.amount || 100);
    this.setData({
      title: query.title || 'Платёж',
      recipient: query.title === 'Налоги' ? 'Государственная казначейская служба' : 'ГКП на ПХВ «Городские коммунальные сети»',
      amount,
      amountText: formatAmount(amount),
      result: null
    });
  },

  onAmount(value: number) {
    this.setData({ amount: value, amountText: formatAmount(value), result: null });
  },

  async onPay() {
    if (this.data.paying || !this.data.amount) return;
    this.setData({ paying: true, result: null });
    const hold = await paymentBridge.holdAmount({
      orderId: 44,
      totalAmount: this.data.amount,
      description: this.data.title
    });
    if (hold.status === 'held') {
      this.setData({ paying: false, result: { variant: 'success', title: 'Оплачено', description: `Списано ${this.data.amountText} ₸` } });
    } else if (hold.status === 'declined') {
      this.setData({ paying: false, result: { variant: 'error', title: 'Банк отказал', description: hold.reason } });
    } else {
      this.setData({ paying: false, result: { variant: 'warning', title: 'Платёж не завершён', description: 'Попробуйте ещё раз' } });
    }
  }
});
