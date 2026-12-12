import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import { getNanny, isFavoriteNanny, selectNanny, toggleFavoriteNanny, type Nanny } from '@shared/nanny';

BccPage({
  data: {
    nanny: null as Nanny | null,
    isFavorite: false,
    favoriteLabel: 'В избранное',
    selectedMessage: ''
  },

  onLoad(query: { id?: string }) {
    const nanny = query.id ? getNanny(query.id) : undefined;
    this.setData({
      nanny: nanny || null,
      isFavorite: nanny ? isFavoriteNanny(nanny.id) : false,
      favoriteLabel: nanny && isFavoriteNanny(nanny.id) ? 'Убрать из избранного' : 'В избранное'
    });
  },

  onToggleFavorite() {
    const nanny = this.data.nanny;
    if (!nanny) return;
    const isFavorite = toggleFavoriteNanny(nanny.id);
    this.setData({
      isFavorite,
      favoriteLabel: isFavorite ? 'Убрать из избранного' : 'В избранное'
    });
  },

  onSelectNanny() {
    const nanny = this.data.nanny;
    if (!nanny) return;
    selectNanny(nanny.id);
    this.setData({
      selectedMessage: `${nanny.name} выбрана в демонстрационном прототипе. Реальная заявка пока не отправляется.`
    });
  }
});
