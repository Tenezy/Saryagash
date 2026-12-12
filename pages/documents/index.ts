import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import { go, PAGES } from '@shared/nav';
import { getFavoriteNannies, type Nanny } from '@shared/nanny';

BccPage({
  data: {
    nannies: [] as Nanny[]
  },

  onLoad() {
    this.refresh();
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    this.setData({ nannies: getFavoriteNannies() });
  },

  onOpenNanny(event: { currentTarget: { dataset: { item: { id: string } } } }) {
    go(PAGES.nanny, { id: event.currentTarget.dataset.item.id });
  }
});
