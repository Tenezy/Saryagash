import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';

BccPage({
  data: {
    opened: ''
  },

  onTechPassport() {
    this.setData({ opened: 'Техпаспорт открыт' });
  },

  onOwnership() {
    this.setData({ opened: 'Правоустанавливающий документ открыт' });
  },

  onShare() {
    my.showToast({ type: 'success', content: 'Документы готовы к передаче' });
  }
});
