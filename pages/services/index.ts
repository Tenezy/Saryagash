import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import { go, PAGES } from '@shared/nav';
import { getChildCareRequest, NANNIES, type Nanny } from '@shared/nanny';

BccPage({
  data: {
    nannies: [] as Nanny[],
    hourlyBudget: 2500,
    requestSummary: ''
  },

  onLoad() {
    this.refresh();
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const request = getChildCareRequest();
    const scheduleText = request.schedule === 'once' ? 'разовая помощь' : 'регулярный график';
    const nameText = request.childName ? `для ${request.childName}` : 'для вашей семьи';
    this.setData({
      nannies: NANNIES.slice().sort((a, b) => {
        const aFitsBudget = a.rate <= request.hourlyBudget;
        const bFitsBudget = b.rate <= request.hourlyBudget;
        if (aFitsBudget !== bFitsBudget) return aFitsBudget ? -1 : 1;
        return b.rating - a.rating;
      }),
      hourlyBudget: request.hourlyBudget,
      requestSummary: `Подбор ${nameText}, ${request.childAge} лет · ${scheduleText} · до ${request.hourlyBudget} ₸/ч`
    });
  },

  onOpenNanny(event: { currentTarget: { dataset: { item: { id: string } } } }) {
    go(PAGES.nanny, { id: event.currentTarget.dataset.item.id });
  }
});
