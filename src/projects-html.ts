import type { Project } from './data';

export type Lang = 'ar' | 'en';

export interface ViewerLabels {
  visit: string;
  docs: string;
  details: string;
  refresh: string;
}

export const VIEWER_LABELS: Record<Lang, ViewerLabels> = {
  ar: {
    visit: 'زيارة المنصة',
    docs: 'التوثيق',
    details: 'صفحة المشروع',
    refresh: 'تحديث اللقطة الحية',
  },
  en: {
    visit: 'Visit Platform',
    docs: 'Docs',
    details: 'Project Page',
    refresh: 'Refresh live snapshot',
  },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderProjectTabsHtml(
  projects: Project[],
  lang: Lang,
  activeIndex: number
): string {
  return projects
    .map((p, idx) => {
      const isAct = idx === activeIndex;
      return `
      <button type="button" role="tab" aria-selected="${isAct ? 'true' : 'false'}" class="proj-tab px-4 py-1.5 rounded-full font-medium transition-all cursor-pointer ${
        isAct ? 'active' : 'text-zinc-400 hover:text-white'
      }" data-idx="${idx}">
        ${escapeHtml(p.title[lang])}
      </button>
    `;
    })
    .join('');
}

export function renderProjectCardsHtml(
  projects: Project[],
  lang: Lang,
  activeIndex: number
): string {
  const labels = VIEWER_LABELS[lang];

  return projects
    .map((curr, idx) => {
      const isAct = idx === activeIndex;
      const liveLink = curr.liveUrl
        ? `<a href="${escapeHtml(curr.liveUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-zinc-200 text-[#09090B] text-xs font-bold shadow-lg shadow-black/40 transition-all hover:scale-105">
        <span>${labels.visit}</span>
        <svg class="w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
      </a>`
        : '';

      const docsLink = curr.docsUrl
        ? `<a href="${escapeHtml(curr.docsUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 hover:border-white/30 text-white/90 text-xs font-medium transition-all">
        <span>${labels.docs}</span>
      </a>`
        : '';

      const detailsLink = `<a href="/projects/${escapeHtml(curr.id)}" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 hover:border-white/30 text-white/90 text-xs font-medium transition-all">
        <span>${labels.details}</span>
      </a>`;

      const domainName = curr.liveUrl ? new URL(curr.liveUrl).hostname : '';

      return `
    <article role="tabpanel" data-project-panel="${idx}" data-project-id="${escapeHtml(curr.id)}" ${
        isAct ? '' : 'hidden'
      } class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      <!-- Live Screenshot Studio Frame -->
      <div class="lg:col-span-7">
        <div class="relative group">
          <a href="${escapeHtml(curr.liveUrl || '#')}" target="_blank" rel="noopener noreferrer" class="block rounded-2xl overflow-hidden border border-white/15 bg-[#09090B] shadow-2xl hover:border-white/35 transition-all">
            <div class="h-8 bg-[#121215] border-b border-white/10 flex items-center justify-between px-3.5">
              <div class="flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-full bg-white/35"></span>
                <span class="w-2.5 h-2.5 rounded-full bg-white/20"></span>
                <span class="w-2.5 h-2.5 rounded-full bg-white/12"></span>
              </div>
              <div class="text-[11px] font-mono text-zinc-300 bg-[#09090B]/90 px-3 py-0.5 rounded-full border border-white/10 truncate max-w-[220px]">
                https://${escapeHtml(domainName)}
              </div>
              <div class="w-6"></div>
            </div>
            <div class="relative overflow-hidden bg-[#09090B] aspect-[16/10]">
              <img 
                src="${escapeHtml(curr.image)}" 
                alt="${escapeHtml(curr.title[lang])}" 
                data-project-id="${escapeHtml(curr.id)}"
                class="project-shot w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-500"
                loading="${isAct ? 'eager' : 'lazy'}"
              />
              <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/30 via-transparent to-transparent"></div>
            </div>
          </a>

          <!-- Live snapshot status badge -->
          <div dir="ltr" class="snapshot-badge is-updating absolute top-12 left-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#09090B]/85 border border-white/15 backdrop-blur-md shadow-lg pointer-events-none">
            <span class="snapshot-dot"></span>
            <span class="text-[10px] font-mono font-bold tracking-wider text-white/90" data-snapshot-label>SNAPSHOT</span>
            <span class="text-[10px] font-mono text-zinc-400" data-snapshot-time></span>
          </div>

          ${
            curr.liveUrl
              ? `<button type="button" data-snapshot-refresh="${escapeHtml(curr.id)}" class="snapshot-refresh absolute bottom-3 right-3 z-10 w-8 h-8 rounded-full bg-[#09090B]/85 hover:bg-white/15 border border-white/15 hover:border-white/35 text-zinc-300 hover:text-white flex items-center justify-center backdrop-blur-md shadow-lg transition-all cursor-pointer" title="${labels.refresh}" aria-label="${labels.refresh}">
            <svg class="w-4 h-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          </button>`
              : ''
          }
        </div>
      </div>

      <!-- Project Details -->
      <div class="lg:col-span-5 space-y-4 text-start">
        <div class="flex items-center justify-between border-b border-white/10 pb-3">
          <span class="luxury-pill text-[11px] font-bold text-white">
            <span class="grad">LIVE SYSTEM</span>
          </span>
          <span class="text-xs font-mono text-zinc-400">0${idx + 1} / 0${projects.length}</span>
        </div>

        <div>
          <h3 class="text-2xl sm:text-3xl font-bold text-white mb-2 shadow-title">${escapeHtml(curr.title[lang])}</h3>
          <p class="text-xs font-semibold text-zinc-300 mb-2 font-mono">${escapeHtml(curr.subtitle[lang])}</p>
          <p class="text-xs sm:text-sm text-zinc-400 leading-relaxed font-light">${escapeHtml(curr.description[lang])}</p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 pt-3">
          ${liveLink}
          ${docsLink}
          ${detailsLink}
        </div>
      </div>
    </article>
  `;
    })
    .join('');
}

export function renderProjectDotsHtml(projects: Project[], activeIndex: number): string {
  return projects
    .map(
      (_, idx) => `
    <button type="button" aria-label="Project ${idx + 1}" class="h-2 rounded-full transition-all cursor-pointer ${
      idx === activeIndex ? 'bg-white w-6 shadow-md shadow-white/30' : 'bg-white/20 hover:bg-white/40 w-2'
    }" data-dot="${idx}"></button>
  `
    )
    .join('');
}

export function renderStructuredDataJsonLd(projects: Project[]): string {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        name: 'Abdullah Ajaj',
        alternateName: 'عبدالله عجاج',
        jobTitle: 'Full AI Stack Architect',
        email: 'mailto:abdullah@nabehapp.com',
        url: 'https://portfolio.nabehapp.com',
        sameAs: [
          'https://github.com/hoysama',
          'https://www.linkedin.com/in/abdullah-ajaj-4607b4321/',
          'https://x.com/sama_hoy',
          'https://t.me/x662z',
        ],
      },
      {
        '@type': 'ItemList',
        name: 'Production Platforms by Abdullah Ajaj',
        numberOfItems: projects.length,
        itemListElement: projects.map((p, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'WebApplication',
            name: p.title.en,
            alternateName: p.title.ar,
            description: `${p.description.en} — ${p.description.ar}`,
            url: p.liveUrl || `https://portfolio.nabehapp.com/projects/${p.id}`,
            sameAs: `https://portfolio.nabehapp.com/projects/${p.id}`,
            applicationCategory: 'DeveloperApplication',
          },
        })),
      },
    ],
  };

  return JSON.stringify(schema);
}
