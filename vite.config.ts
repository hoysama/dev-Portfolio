import { defineConfig, type Plugin } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { PROJECTS } from './src/data';
import {
  renderProjectCardsHtml,
  renderProjectDotsHtml,
  renderProjectTabsHtml,
  renderStructuredDataJsonLd,
} from './src/projects-html';

function prerenderProjectsPlugin(): Plugin {
  return {
    name: 'prerender-projects-html',
    transformIndexHtml(html) {
      const jsonLd = `<script type="application/ld+json">${renderStructuredDataJsonLd(PROJECTS)}</script>`;
      const tabsHtml = renderProjectTabsHtml(PROJECTS, 'ar', 0);
      const cardsHtml = renderProjectCardsHtml(PROJECTS, 'ar', 0);
      const dotsHtml = renderProjectDotsHtml(PROJECTS, 0);

      return html
        .replace('</head>', `  ${jsonLd}\n</head>`)
        .replace(
          '<div id="project-tabs" class="flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-full bg-[#111114]/85 border border-white/12 backdrop-blur-md text-xs"></div>',
          `<div id="project-tabs" role="tablist" class="flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-full bg-[#111114]/85 border border-white/12 backdrop-blur-md text-xs">${tabsHtml}</div>`
        )
        .replace(
          '<div id="active-project-card" class="luxury-card p-6 sm:p-8"></div>',
          `<div id="active-project-card" class="luxury-card p-6 sm:p-8">${cardsHtml}</div>`
        )
        .replace(
          '<div id="project-dots" class="flex items-center justify-center gap-2.5 pt-1"></div>',
          `<div id="project-dots" class="flex items-center justify-center gap-2.5 pt-1">${dotsHtml}</div>`
        );
    },
  };
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    prerenderProjectsPlugin(),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});