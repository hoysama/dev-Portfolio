import { init3DScene } from './scene';
import { PROJECTS, Project } from './data';

const TRANSLATIONS: Record<'ar' | 'en', Record<string, string>> = {
  ar: {
    hud_name: 'عبدالله عجاج',
    lang_label: 'English',
    hero_title: 'عالم من الحلول والأنظمة السحابية',
    hero_subtitle:
      'أهلاً بك، أنا <strong>عبدالله عجاج</strong>…<br>أصمم وأبني بنى تحتية سحابية متكاملة وأنظمة برمجية موزعة فائقة الأداء.',
    hint_text: 'مرّر لتبدأ الرحلة',
    about_tag: 'نبذة عني',
    about_title: 'أهلاً، أنا عبدالله',
    about_body:
      'أهتم بتحويل الرؤى والأفكار الطموحة إلى منصات سحابية رشيقة وموثوقة، وتصميم أنظمة رقمية متكاملة تمنح المشاريع أعلى معايير الاستقرار والسرعة وقابلية التوسع.',
    proj_tag: 'الأعمال والمشاريع',
    proj_title: 'مشاريع ومنصات قيد التشغيل',
    btn_visit: 'زيارة المنصة',
    btn_docs: 'التوثيق',
    snapshot_refresh: 'تحديث اللقطة الحية',
    pack_tag: 'أعمال مختارة',
    pack_title: 'أربع منصات. حزمة واحدة.',
    pack_title_open: 'اختر أحد مشاريعي للاطلاع عليه.',
    pack_subtitle: 'اسحب شريط الحزمة أو اضغط عليها لفتحها.',
    pack_subtitle_open: 'كل بطاقة تنقلك إلى قسم المشروع.',
    pack_hint: 'اسحب أو اضغط',
    pack_hint_open: 'اختر بطاقة',
    pack_skip: 'تخطي إلى المشاريع',
    pack_reopen: 'افتح الحزمة',
    pack_aria: 'افتح حزمة المشاريع',
  },
  en: {
    hud_name: 'Abdullah Ajaj',
    lang_label: 'العربية',
    hero_title: 'A World of Cloud Systems & Architecture',
    hero_subtitle:
      "Welcome, I'm <strong>Abdullah Ajaj</strong>…<br>Architecting and engineering high-performance serverless platforms and resilient distributed systems.",
    hint_text: 'Scroll to explore the journey',
    about_tag: 'About Me',
    about_title: "Hello, I'm Abdullah",
    about_body:
      'I specialize in turning ambitious visions into resilient, high-performance cloud platforms and end-to-end software architectures engineered for stability, velocity, and scale.',
    proj_tag: 'Featured Works',
    proj_title: 'Production Platforms in Action',
    btn_visit: 'Visit Platform',
    btn_docs: 'Docs',
    snapshot_refresh: 'Refresh live snapshot',
    pack_tag: 'SELECTED WORKS',
    pack_title: 'Four platforms. One pack.',
    pack_title_open: 'Choose one of my projects to explore.',
    pack_subtitle: 'Swipe the seal or tap the pack to open it.',
    pack_subtitle_open: 'Each card jumps to its project section.',
    pack_hint: 'Swipe or tap',
    pack_hint_open: 'Pick a card',
    pack_skip: 'Skip to projects',
    pack_reopen: 'Open the pack',
    pack_aria: 'Open the project pack',
  },
};

// Projects stage occupies the final part of the scroll track.
const PROJECTS_STAGE_START = 0.56;
const PROJECTS_STAGE_END = 1.0;

let currentLang: 'ar' | 'en' = (localStorage.getItem('preferred_lang') as 'ar' | 'en') || 'ar';
let activeProjectIndex = 0;
let scene: ReturnType<typeof init3DScene> | null = null;
let packSealOpen = false;
let packTearing = false;
let packDismissed = false;
let packVisible = false;
let packOpenTimer: number | null = null;
let packDrag: {
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
} | null = null;

// DOM elements
const htmlRoot = document.documentElement;
const langToggleBtn = document.getElementById('lang-toggle-btn');
const langLabel = document.getElementById('lang-label');
const railFill = document.getElementById('rail-fill');
const railSteps = document.querySelectorAll('.rail-step');
const sceneCounter = document.getElementById('scene-counter');
const uiHint = document.getElementById('ui-hint');
const canvas = document.getElementById('gl') as HTMLCanvasElement;

const overlays = [
  document.getElementById('ov-hero'),
  document.getElementById('ov-about'),
  document.getElementById('ov-projects'),
];

const projectTabsContainer = document.getElementById('project-tabs');
const activeProjectCard = document.getElementById('active-project-card');
const projectDotsContainer = document.getElementById('project-dots');
const packOverlay = document.getElementById('ov-pack');
const packInteraction = document.getElementById('pack-interaction');
const projectPack = document.getElementById('project-pack');
const packDeck = document.getElementById('pack-deck');
const packTitle = document.getElementById('pack-title');
const packSubtitle = document.getElementById('pack-subtitle');
const packHintText = document.getElementById('pack-hint-text');
const packSkip = document.getElementById('pack-skip');
const packReopen = document.getElementById('pack-reopen');

// Apply Language
function applyLanguage(lang: 'ar' | 'en') {
  currentLang = lang;
  localStorage.setItem('preferred_lang', lang);

  htmlRoot.setAttribute('lang', lang);
  htmlRoot.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');

  if (langLabel) {
    langLabel.textContent = lang === 'ar' ? 'English' : 'العربية';
  }

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key && TRANSLATIONS[lang][key]) {
      el.textContent = TRANSLATIONS[lang][key];
    }
  });

  const hTitle = document.getElementById('hero-title');
  const hSubtitle = document.getElementById('hero-subtitle');
  const hName = document.getElementById('hud-name');
  const hintEl = document.getElementById('hint-text');

  if (hTitle) hTitle.innerHTML = `<span class="grad">${TRANSLATIONS[lang].hero_title}</span>`;
  if (hSubtitle) hSubtitle.innerHTML = TRANSLATIONS[lang].hero_subtitle;
  if (hName) hName.textContent = TRANSLATIONS[lang].hud_name;
  if (hintEl) hintEl.textContent = TRANSLATIONS[lang].hint_text;

  renderProjectViewer();
  renderPackCards();
  updatePackCopy();
}

// Project Pack
const PACK_CARD_IMAGES: Record<string, string> = {
  'resume-architect-pro': '/projects/resume-architect-live.jpg',
};

const PACK_CARD_ICONS: string[] = [
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2Z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path stroke-linecap="round" stroke-linejoin="round" d="M3 8l7.89 5.26a2 2 0 0 0 2.22 0L21 8M5 19h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2Z"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v6m0 0-5 5m5-5 5 5M7 15v5m10-5v5M5 20h4m6 0h4"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3 4 7v6c0 5 3.4 7.7 8 9 4.6-1.3 8-4 8-9V7l-8-4Z"/></svg>',
];

function renderPackCards() {
  if (!packDeck) return;

  const total = String(PROJECTS.length).padStart(3, '0');

  packDeck.innerHTML = PROJECTS.map((project, index) => {
    const title = project.title[currentLang];
    const subtitle = project.subtitle[currentLang];
    const image = PACK_CARD_IMAGES[project.id] ?? project.image;
    const numTwo = String(index + 1).padStart(2, '0');
    const numThree = String(index + 1).padStart(3, '0');
    const icon = PACK_CARD_ICONS[index % PACK_CARD_ICONS.length];

    return `
      <button type="button" class="pack-card pack-card--${index % 4}" data-pack-index="${index}" style="--i:${index}" aria-label="${title}">
        <span class="pack-card-inner">
          <span class="pack-card-bg-num" aria-hidden="true">${numTwo}</span>
          <span class="pack-card-sheen" aria-hidden="true"></span>
          <span class="pack-card-head">
            <span class="pack-card-icon" aria-hidden="true">${icon}</span>
          </span>
          <span class="pack-card-shot">
            <img src="${image}" alt="" loading="lazy" />
          </span>
          <span class="pack-card-body">
            <span class="pack-card-title">${title}</span>
            <span class="pack-card-sub">${subtitle}</span>
          </span>
          <span class="pack-card-foot" dir="ltr">
            <span>PRJ ${numThree}/${total}</span>
            <span>© 2026 AA</span>
          </span>
        </span>
      </button>
    `;
  }).join('');

  packDeck.querySelectorAll<HTMLButtonElement>('.pack-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectPackProject(Number(card.dataset.packIndex));
    });

    card.addEventListener('pointermove', (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const rect = card.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * 14;
      const ry = (px - 0.5) * 16;
      card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    });

    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--mx', '50%');
      card.style.setProperty('--my', '20%');
    });
  });
}

function updatePackCopy() {
  if (!projectPack) return;

  const copy = TRANSLATIONS[currentLang];
  const isRevealed = packSealOpen;
  if (packTitle) {
    packTitle.textContent = isRevealed ? copy.pack_title_open : copy.pack_title;
  }
  if (packSubtitle) {
    packSubtitle.textContent = isRevealed ? copy.pack_subtitle_open : copy.pack_subtitle;
  }
  if (packHintText) {
    packHintText.textContent = isRevealed ? copy.pack_hint_open : copy.pack_hint;
  }
  projectPack.setAttribute('aria-label', copy.pack_aria);
}

function clearPackTimer() {
  if (packOpenTimer !== null) {
    window.clearTimeout(packOpenTimer);
    packOpenTimer = null;
  }
}

function openPack() {
  if (packSealOpen || packTearing || packDismissed || !packInteraction || !projectPack) return;

  packTearing = true;
  packInteraction.classList.add('is-tearing');
  projectPack.classList.add('is-tearing');
  projectPack.style.setProperty('--tear', '1');
  projectPack.style.setProperty('--tilt-x', '0deg');
  projectPack.style.setProperty('--tilt-y', '0deg');

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealDelay = prefersReduced ? 0 : 480;

  clearPackTimer();
  packOpenTimer = window.setTimeout(() => {
    packOpenTimer = null;
    if (packDismissed) return;
    packTearing = false;
    packSealOpen = true;
    packInteraction.classList.add('is-open');
    projectPack.classList.add('is-open');
    projectPack.setAttribute('aria-expanded', 'true');
    updatePackCopy();
  }, revealDelay);
}

function resetPack() {
  clearPackTimer();
  packTearing = false;
  packSealOpen = false;
  packInteraction?.classList.remove('is-tearing', 'is-open');
  if (projectPack) {
    projectPack.classList.remove('is-tearing', 'is-open', 'is-dragging');
    projectPack.setAttribute('aria-expanded', 'false');
    projectPack.style.setProperty('--tear', '0');
    projectPack.style.setProperty('--tear-dir', '1');
    projectPack.style.setProperty('--tilt-x', '0deg');
    projectPack.style.setProperty('--tilt-y', '0deg');
  }
  packDeck?.querySelectorAll('.pack-card.is-selected').forEach((el) => {
    el.classList.remove('is-selected');
  });
  updatePackCopy();
}

function dismissPack(selectedIndex?: number) {
  clearPackTimer();
  packTearing = false;
  packDismissed = true;
  packVisible = false;
  packOverlay?.classList.remove('is-visible');
  packOverlay?.setAttribute('aria-hidden', 'true');
  overlays[2]?.classList.remove('pack-covered');
  document.body.classList.remove('pack-mode');
  if (packReopen) packReopen.hidden = false;

  if (selectedIndex !== undefined) {
    activeProjectIndex = selectedIndex;
    renderProjectViewer();
    if (scene) {
      const targetRatio =
        PROJECTS_STAGE_START +
          ((selectedIndex + 0.5) / PROJECTS.length) * (PROJECTS_STAGE_END - PROJECTS_STAGE_START);
      scene.scrollToStage(targetRatio);
    }
  }
}

function selectPackProject(index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= PROJECTS.length) return;

  const card = packDeck?.querySelector<HTMLButtonElement>(
    `.pack-card[data-pack-index="${index}"]`
  );
  card?.classList.add('is-selected');

  window.setTimeout(() => dismissPack(index), 220);
}

function syncPackVisibility(stageIndex: number) {
  if (packReopen) {
    packReopen.hidden = !(stageIndex === 2 && packDismissed);
  }
  if (!packOverlay) return;

  const shouldShow = stageIndex === 2 && !packDismissed;
  if (shouldShow === packVisible) return;

  packVisible = shouldShow;
  packOverlay.classList.toggle('is-visible', shouldShow);
  packOverlay.setAttribute('aria-hidden', String(!shouldShow));
  overlays[2]?.classList.toggle('pack-covered', shouldShow);
  document.body.classList.toggle('pack-mode', shouldShow);
}

function setupPackInteraction() {
  if (!projectPack) return;

  projectPack.addEventListener('pointermove', (event: PointerEvent) => {
    if (packSealOpen || packTearing || packDismissed) return;

    if (packDrag && packDrag.pointerId === event.pointerId) {
      const dx = event.clientX - packDrag.startX;
      const dy = event.clientY - packDrag.startY;
      const rect = projectPack.getBoundingClientRect();
      const travel = Math.hypot(dx, dy);
      if (travel > 8) packDrag.moved = true;

      const dir = dx < 0 ? -1 : 1;
      const progress = Math.min(
        1,
        Math.max(0, (travel - 8) / (Math.max(70, rect.width) * 0.55))
      );
      projectPack.style.setProperty('--tear-dir', String(dir));
      projectPack.style.setProperty('--tear', progress.toFixed(3));
      return;
    }

    if (event.pointerType === 'touch') return;
    const rect = projectPack.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const tiltX = (0.5 - py) * 10;
    const tiltY = (px - 0.5) * 12;
    projectPack.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
    projectPack.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
    projectPack.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
    projectPack.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
  });

  projectPack.addEventListener('pointerleave', () => {
    if (packDrag || packSealOpen || packTearing) return;
    projectPack.style.setProperty('--tilt-x', '0deg');
    projectPack.style.setProperty('--tilt-y', '0deg');
    projectPack.style.setProperty('--glare-x', '50%');
    projectPack.style.setProperty('--glare-y', '20%');
  });

  projectPack.addEventListener('pointerdown', (event: PointerEvent) => {
    if (packSealOpen || packTearing || packDismissed) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    packDrag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    projectPack.classList.add('is-dragging');
    try {
      projectPack.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail on older browsers.
    }
    event.preventDefault();
  });

  const finishDrag = (event: PointerEvent) => {
    if (!packDrag || packDrag.pointerId !== event.pointerId) return;

    const dx = event.clientX - packDrag.startX;
    const dy = event.clientY - packDrag.startY;
    const rect = projectPack.getBoundingClientRect();
    const travel = Math.hypot(dx, dy);
    const progress = Math.min(
      1,
      Math.max(0, (travel - 8) / (Math.max(70, rect.width) * 0.55))
    );
    const wasMoved = packDrag.moved;
    packDrag = null;
    projectPack.classList.remove('is-dragging');

    try {
      if (projectPack.hasPointerCapture(event.pointerId)) {
        projectPack.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore stale pointer capture.
    }

    if (progress > 0.32 || !wasMoved) {
      openPack();
    } else {
      projectPack.style.setProperty('--tear', '0');
    }
  };

  projectPack.addEventListener('pointerup', finishDrag);
  projectPack.addEventListener('pointercancel', () => {
    packDrag = null;
    projectPack.classList.remove('is-dragging');
    projectPack.style.setProperty('--tear', '0');
  });

  projectPack.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPack();
    }
  });

  packSkip?.addEventListener('click', () => dismissPack());

  packReopen?.addEventListener('click', () => {
    packDismissed = false;
    resetPack();
    if (packReopen) packReopen.hidden = true;
    syncPackVisibility(2);
  });
}

// Live Snapshot Loader
let activeSnapshotObjectUrl: string | null = null;

async function loadLiveSnapshot(
  projectId: string,
  img: HTMLImageElement,
  badge: HTMLElement | null,
  force = false
): Promise<void> {
  if (!img || !projectId) return;

  const labelEl = badge?.querySelector<HTMLElement>('[data-snapshot-label]');
  const timeEl = badge?.querySelector<HTMLElement>('[data-snapshot-time]');
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  img.dataset.snapshotRequest = requestId;

  if (badge) {
    badge.classList.remove('is-live', 'is-fallback', 'is-stale');
    badge.classList.add('is-updating');
  }
  if (labelEl) labelEl.textContent = 'SNAPSHOT';
  if (timeEl) timeEl.textContent = '';

  try {
    const query = force ? `?refresh=1&t=${Date.now()}` : '';
    const res = await fetch(
      `/api/snapshot/${encodeURIComponent(projectId)}${query}`,
      { cache: 'no-store' }
    );

    if (!res.ok) {
      throw new Error(`Snapshot unavailable (HTTP ${res.status})`);
    }

    const capturedAt = res.headers.get('X-Snapshot-Captured-At');
    const stale = res.headers.get('X-Snapshot-Stale') === '1';
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);

    try {
      const probe = new Image();
      probe.src = objectUrl;
      await probe.decode();
    } catch {
      URL.revokeObjectURL(objectUrl);
      throw new Error('Snapshot could not be decoded');
    }

    if (
      !img.isConnected ||
      img.dataset.projectId !== projectId ||
      img.dataset.snapshotRequest !== requestId
    ) {
      URL.revokeObjectURL(objectUrl);
      return;
    }

    if (activeSnapshotObjectUrl) {
      URL.revokeObjectURL(activeSnapshotObjectUrl);
    }
    activeSnapshotObjectUrl = objectUrl;
    img.src = objectUrl;

    if (badge) {
      badge.classList.remove('is-updating', 'is-fallback');
      badge.classList.add('is-live');
      badge.classList.toggle('is-stale', stale);
    }
    if (labelEl) labelEl.textContent = 'LIVE';

    if (timeEl && capturedAt) {
      const capturedDate = new Date(capturedAt);
      if (!Number.isNaN(capturedDate.getTime())) {
        const time = capturedDate.toLocaleTimeString(
          currentLang === 'ar' ? 'ar-SA' : 'en-US',
          { hour: '2-digit', minute: '2-digit', hour12: false }
        );
        timeEl.textContent = `· ${time}`;
      }
    }

    if (stale && !force && !img.dataset.snapshotRetried) {
      img.dataset.snapshotRetried = '1';
      window.setTimeout(() => {
        if (img.isConnected && img.dataset.projectId === projectId) {
          void loadLiveSnapshot(projectId, img, badge);
        }
      }, 2_500);
    }
  } catch {
    if (badge) {
      badge.classList.remove('is-updating', 'is-live', 'is-stale');
      badge.classList.add('is-fallback');
    }
    if (labelEl) labelEl.textContent = 'SNAPSHOT';
    if (timeEl) timeEl.textContent = '';
  }
}

// Render Project Viewer
function renderProjectViewer() {
  if (!projectTabsContainer || !activeProjectCard || !projectDotsContainer) return;

  // Render Tabs
  projectTabsContainer.innerHTML = PROJECTS.map((p, idx) => {
    const isAct = idx === activeProjectIndex;
    return `
      <button class="proj-tab px-4 py-1.5 rounded-full font-medium transition-all cursor-pointer ${
        isAct ? 'active' : 'text-zinc-400 hover:text-white'
      }" data-idx="${idx}">
        ${p.title[currentLang]}
      </button>
    `;
  }).join('');

  // Add click to tabs
  projectTabsContainer.querySelectorAll('.proj-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-idx'));
      activeProjectIndex = idx;
      renderProjectViewer();
      if (scene) {
        const targetRatio = PROJECTS_STAGE_START +
          ((idx + 0.5) / PROJECTS.length) * (PROJECTS_STAGE_END - PROJECTS_STAGE_START);
        scene.scrollToStage(targetRatio);
      }
    });
  });

  // Render Active Project Card
  const curr = PROJECTS[activeProjectIndex];
  const visitText = TRANSLATIONS[currentLang].btn_visit;
  const docsText = TRANSLATIONS[currentLang].btn_docs;
  const refreshText = TRANSLATIONS[currentLang].snapshot_refresh;

  const liveLink = curr.liveUrl
    ? `<a href="${curr.liveUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-zinc-200 text-[#09090B] text-xs font-bold shadow-lg shadow-black/40 transition-all hover:scale-105">
        <span>${visitText}</span>
        <svg class="w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
      </a>`
    : '';

  const docsLink = curr.docsUrl
    ? `<a href="${curr.docsUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 hover:border-white/30 text-white/90 text-xs font-medium transition-all">
        <span>${docsText}</span>
      </a>`
    : '';

  const domainName = curr.liveUrl ? new URL(curr.liveUrl).hostname : '';

  activeProjectCard.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      <!-- Live Screenshot Studio Frame -->
      <div class="lg:col-span-7">
        <div class="relative group">
          <a href="${curr.liveUrl || '#'}" target="_blank" rel="noopener noreferrer" class="block rounded-2xl overflow-hidden border border-white/15 bg-[#09090B] shadow-2xl hover:border-white/35 transition-all">
            <div class="h-8 bg-[#121215] border-b border-white/10 flex items-center justify-between px-3.5">
              <div class="flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-full bg-white/35"></span>
                <span class="w-2.5 h-2.5 rounded-full bg-white/20"></span>
                <span class="w-2.5 h-2.5 rounded-full bg-white/12"></span>
              </div>
              <div class="text-[11px] font-mono text-zinc-300 bg-[#09090B]/90 px-3 py-0.5 rounded-full border border-white/10 truncate max-w-[220px]">
                https://${domainName}
              </div>
              <div class="w-6"></div>
            </div>
            <div class="relative overflow-hidden bg-[#09090B] aspect-[16/10]">
              <img 
                src="${curr.image}" 
                alt="${curr.title[currentLang]}" 
                data-project-id="${curr.id}"
                class="project-shot w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-500"
                loading="eager"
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

          ${curr.liveUrl ? `<button type="button" data-snapshot-refresh class="snapshot-refresh absolute bottom-3 right-3 z-10 w-8 h-8 rounded-full bg-[#09090B]/85 hover:bg-white/15 border border-white/15 hover:border-white/35 text-zinc-300 hover:text-white flex items-center justify-center backdrop-blur-md shadow-lg transition-all cursor-pointer" title="${refreshText}" aria-label="${refreshText}">
            <svg class="w-4 h-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          </button>` : ''}
        </div>
      </div>

      <!-- Project Details -->
      <div class="lg:col-span-5 space-y-4 text-start">
        <div class="flex items-center justify-between border-b border-white/10 pb-3">
          <span class="luxury-pill text-[11px] font-bold text-white">
            <span class="grad">LIVE SYSTEM</span>
          </span>
          <span class="text-xs font-mono text-zinc-400">0${activeProjectIndex + 1} / 0${PROJECTS.length}</span>
        </div>

        <div>
          <h3 class="text-2xl sm:text-3xl font-bold text-white mb-2 shadow-title">${curr.title[currentLang]}</h3>
          <p class="text-xs font-semibold text-zinc-300 mb-2 font-mono">${curr.subtitle[currentLang]}</p>
          <p class="text-xs sm:text-sm text-zinc-400 leading-relaxed font-light">${curr.description[currentLang]}</p>
        </div>

        <div class="flex items-center gap-3 pt-3">
          ${liveLink}
          ${docsLink}
        </div>
      </div>
    </div>
  `;

  const shot = activeProjectCard.querySelector<HTMLImageElement>('.project-shot');
  const snapshotBadge = activeProjectCard.querySelector<HTMLElement>('.snapshot-badge');
  const refreshBtn =
    activeProjectCard.querySelector<HTMLButtonElement>('[data-snapshot-refresh]');

  if (shot && curr.liveUrl) {
    void loadLiveSnapshot(curr.id, shot, snapshotBadge);
  }

  refreshBtn?.addEventListener('click', () => {
    if (!shot) return;
    refreshBtn.classList.add('is-spinning');
    void loadLiveSnapshot(curr.id, shot, snapshotBadge, true).finally(() => {
      refreshBtn.classList.remove('is-spinning');
    });
  });

  // Render Dots
  projectDotsContainer.innerHTML = PROJECTS.map((_, idx) => `
    <button class="h-2 rounded-full transition-all cursor-pointer ${
      idx === activeProjectIndex ? 'bg-white w-6 shadow-md shadow-white/30' : 'bg-white/20 hover:bg-white/40 w-2'
    }" data-dot="${idx}"></button>
  `).join('');

  projectDotsContainer.querySelectorAll('button').forEach((dot) => {
    dot.addEventListener('click', () => {
      const idx = Number(dot.getAttribute('data-dot'));
      activeProjectIndex = idx;
      renderProjectViewer();
      if (scene) {
        const targetRatio = PROJECTS_STAGE_START +
          ((idx + 0.5) / PROJECTS.length) * (PROJECTS_STAGE_END - PROJECTS_STAGE_START);
        scene.scrollToStage(targetRatio);
      }
    });
  });
}

// Initialize 3D Scene
scene = init3DScene(canvas, {
  onProgress: (p, stageIndex) => {
    if (railFill) {
      railFill.style.height = `${p * 100}%`;
    }

    railSteps.forEach((step, idx) => {
      if (idx === stageIndex) step.classList.add('active');
      else step.classList.remove('active');
    });

    if (sceneCounter) {
      sceneCounter.textContent = `0${stageIndex + 1}`;
    }

    overlays.forEach((ov, idx) => {
      if (!ov) return;
      if (idx === stageIndex) {
        ov.classList.add('active');
      } else {
        ov.classList.remove('active');
      }
    });

    syncPackVisibility(stageIndex);

    // Auto-advance active project while scrolling the projects stage (pack dismissed)
    if (packDismissed && p >= PROJECTS_STAGE_START) {
      const projProgress = Math.min(
        0.9999,
        Math.max(0, (p - PROJECTS_STAGE_START) / (PROJECTS_STAGE_END - PROJECTS_STAGE_START))
      );
      const targetProjIdx = Math.min(PROJECTS.length - 1, Math.floor(projProgress * PROJECTS.length));
      if (targetProjIdx !== activeProjectIndex) {
        activeProjectIndex = targetProjIdx;
        renderProjectViewer();
      }
    }

    if (uiHint) {
      uiHint.style.opacity = p > 0.02 ? '0' : '1';
    }
  },
});

// Rail click-to-scroll
const STAGE_RATIOS = [0.0, 0.40, 0.72];
railSteps.forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    const ratio = STAGE_RATIOS[idx] ?? 0;
    scene?.scrollToStage(ratio);
  });
});

langToggleBtn?.addEventListener('click', () => {
  const nextLang = currentLang === 'ar' ? 'en' : 'ar';
  applyLanguage(nextLang);
});

document.addEventListener('DOMContentLoaded', () => {
  applyLanguage(currentLang);
  setupPackInteraction();
});
