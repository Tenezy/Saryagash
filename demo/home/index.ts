import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import { isDark, toggleTheme } from '@shared/api/theme';
import { go, PAGES } from '@shared/nav';
import { allCases, TRACKS } from './tracks';
import { TOOL_GROUPS } from '../../tools/catalog';

BccPage({
  data: {
    // Кейсы треков, за ними готовые экраны из tools/examples — каждый открывается сразу.
    cases: [
      ...allCases(),
      ...TOOL_GROUPS.filter((g) => g.id === 'examples')
        .reduce((all, g) => all.concat(g.tools), [] as typeof TOOL_GROUPS[number]['tools'])
        .filter((t) => t.demo)
        .map((t) => ({ title: t.title, description: t.short, icon: t.icon, path: t.demo as string, trackName: 'Готовый экран' }))
    ],
    casesCount: allCases().length,
    tracksCount: TRACKS.length,
    dark: false
  },

  onShow() {
    this.setData({ dark: isDark() });
  },

  onToggleTheme() {
    toggleTheme();
    this.setData({ dark: isDark() });
  },



  onOpenCase(e: { currentTarget: { dataset: { path: string } } }) {
    go(e.currentTarget.dataset.path);
  }
});
