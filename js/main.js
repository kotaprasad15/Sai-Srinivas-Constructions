/* Sai Srinivas Constructions: page behaviour */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const SITE = window.SITE || { projects: [], sitePhotos: [], showOngoing: false };

const WHATSAPP_NUMBER = '917337005866';
const waLink = (text) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
const STAGES = [
  'Floor plan',
  'Line drawing',
  'Site layout',
  'Excavation and foundation',
  'Pillars and framing',
  'Slab casting',
  'Finished building',
];

/* ---------- small helpers ---------- */
const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// Text in [square brackets] is a placeholder: highlight it so it is never mistaken for real content.
const txt = (s) => escapeHtml(s).replace(/\[([^\]]+)\]/g, '<span class="ph">[$1]</span>');
const plain = (s) => String(s ?? '').replace(/\[|\]/g, '');

/* ---------- basics ---------- */
$$('[data-year]').forEach((el) => (el.textContent = String(new Date().getFullYear())));
$$('[data-whatsapp]').forEach((a) => {
  a.href = waLink('Hello, I would like to talk about some construction work.');
});

/* ---------- header ---------- */
const header = $('[data-header]');
const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

const menuBtn = $('[data-menu-toggle]');
const menu = $('[data-mobile-menu]');
function setMenu(open) {
  menuBtn.setAttribute('aria-expanded', String(open));
  menu.hidden = !open;
  $('span', menuBtn).textContent = open ? 'Close' : 'Menu';
}
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
menu.addEventListener('click', (e) => {
  if (e.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !menu.hidden) {
    setMenu(false);
    menuBtn.focus();
  }
});
document.addEventListener('click', (e) => {
  if (!menu.hidden && !e.target.closest('[data-header]')) setMenu(false);
});

/* current section in the navigation */
const navLinks = $$('.site-nav a, .mobile-menu a');
const sections = ['journey', 'services', 'projects', 'contact'].map((id) => document.getElementById(id));
const sectionObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const id = entry.target.id;
      navLinks.forEach((a) => {
        if (a.getAttribute('href') === `#${id}`) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    }
  },
  { rootMargin: '-45% 0px -50% 0px' }
);
sections.forEach((s) => s && sectionObserver.observe(s));
// back in the hero: nothing is current
new IntersectionObserver(
  ([entry]) => {
    if (entry.isIntersecting) navLinks.forEach((a) => a.removeAttribute('aria-current'));
  },
  { rootMargin: '-45% 0px -50% 0px' }
).observe($('[data-hero]'));

/* =====================================================================
   HERO: the building is drawn and built as the page scrolls
   ===================================================================== */
async function initHero() {
  if (!root.classList.contains('scrolly')) return;
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger) {
    root.classList.remove('scrolly');
    return;
  }
  gsap.registerPlugin(ScrollTrigger);

  const hero = $('[data-hero]');
  const pin = $('[data-hero-pin]');
  const canvas = $('[data-hero-canvas]');
  const wrap = $('[data-canvas-wrap]');
  const items = $$('[data-stage-item]');
  const steps = $$('[data-step]');
  const fill = $('[data-rail-fill]');
  const MAX_T = 6;
  const END_T = 6.3; // a short hold on the finished building before the page moves on
  const small = () => window.matchMedia('(max-width: 999px)').matches;
  const stageLength = () => window.innerHeight * (small() ? 0.72 : 0.9);

  let scene = null;
  let current = 0;
  const proxy = { t: 0 };

  function showStage(t) {
    const stage = Math.min(7, Math.max(1, Math.round(t) + 1));
    fill.style.transform = `scaleX(${Math.min(1, t / MAX_T)})`;
    if (stage === current) return;
    current = stage;
    hero.dataset.stage = String(stage);
    items.forEach((li) => li.classList.toggle('is-active', Number(li.dataset.stageItem) === stage));
    steps.forEach((b) => {
      const n = Number(b.dataset.step);
      b.classList.toggle('is-active', n === stage);
      b.classList.toggle('is-done', n < stage);
      if (n === stage) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
  }

  // Pin first, so the page has its final length before the 3D scene arrives.
  const tween = gsap.to(proxy, {
    t: END_T,
    ease: 'none',
    paused: true,
    onUpdate() {
      if (scene) scene.setProgress(proxy.t);
      showStage(proxy.t);
    },
  });
  const trigger = ScrollTrigger.create({
    trigger: hero,
    pin,
    start: 'top top',
    end: () => `+=${Math.round(stageLength() * END_T)}`,
    scrub: 0.6,
    animation: tween,
    anticipatePin: 1,
    invalidateOnRefresh: true,
  });
  showStage(0);

  steps.forEach((b) =>
    b.addEventListener('click', () => {
      const k = Number(b.dataset.step);
      const top = trigger.start + ((k - 1) / END_T) * (trigger.end - trigger.start) + 2;
      window.scrollTo({ top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    })
  );

  try {
    const { createHeroScene } = await import('./hero-scene.js');
    scene = await createHeroScene(canvas, { small: small() });
  } catch (err) {
    // No 3D: fall back to the still pictures of each stage.
    console.warn('Showing still pictures instead of the 3D building:', err);
    trigger.kill(true);
    tween.kill();
    root.classList.remove('scrolly');
    ScrollTrigger.refresh();
    return;
  }

  new ResizeObserver(() => scene.resize()).observe(wrap);
  scene.resize();
  scene.setProgress(proxy.t);

  // The floor plan draws itself once, when the page opens at the top.
  if (window.scrollY < 40) {
    scene.setIntro(0);
    const intro = { p: 0 };
    gsap.to(intro, { p: 1, duration: 2.6, ease: 'power1.inOut', delay: 0.15, onUpdate: () => scene.setIntro(intro.p) });
  } else {
    scene.setIntro(1);
  }
  root.classList.add('scene-ready');
}

/* =====================================================================
   PROJECTS
   ===================================================================== */
const list = $('[data-project-list]');
const emptyState = $('[data-empty]');
let serviceFilter = 'all';

const projects = (SITE.projects || []).filter((p) => SITE.showOngoing || p.status !== 'ongoing');
const hasOngoing = projects.some((p) => p.status === 'ongoing');
const hasCompleted = projects.some((p) => p.status !== 'ongoing');
let statusFilter = hasCompleted ? 'completed' : 'ongoing';

function photoOrPlaceholder(photo, label, ratio = '4 / 3') {
  if (photo && photo.src) {
    return `<img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.alt || '')}" loading="lazy" decoding="async" />`;
  }
  return `<div class="ph-photo" style="--ratio: ${ratio}"><span class="ph-photo__label">${escapeHtml(label)}</span></div>`;
}

function tracker(p) {
  if (p.status !== 'ongoing' || !p.stage) return '';
  const n = Math.min(7, Math.max(1, Number(p.stage)));
  const label = `Now at Plan ${n} of 7: ${STAGES[n - 1]}`;
  const lis = STAGES.map((_, i) => `<li class="${i + 1 < n ? 'is-done' : i + 1 === n ? 'is-now' : ''}"></li>`).join('');
  return `<div class="tracker"><p class="tracker__label">${label}</p><ol class="tracker__steps" aria-hidden="true">${lis}</ol></div>`;
}

function factsFor(p) {
  const done = p.status !== 'ongoing';
  return [
    ['Location', p.location],
    ['Client', p.client],
    ['Work', (p.services || []).join(', ')],
    [done ? 'Completed' : 'Expected handover', done ? p.year : p.expected],
    ['Capacity', p.capacity],
    ['Size', p.size],
    ['Type', p.type],
  ].filter(([, v]) => v);
}

function renderProjects() {
  list.innerHTML = projects
    .map((p) => {
      const facts = factsFor(p)
        .filter(([k]) => k !== 'Type')
        .map(([k, v]) => `<div><dt>${k}</dt><dd>${txt(v)}</dd></div>`)
        .join('');
      const label = p.placeholder ? 'Photo needed: main photo of this project' : `Photo needed: ${plain(p.name)}`;
      return `
        <li class="project" data-id="${escapeHtml(p.id)}" data-status="${p.status === 'ongoing' ? 'ongoing' : 'completed'}" data-services="${escapeHtml((p.services || []).join(' '))}">
          <div class="project__media" data-open-media aria-hidden="true">${photoOrPlaceholder((p.photos || [])[0], label)}</div>
          <div class="project__body">
            <h3 class="project__name">${txt(p.name)}</h3>
            <dl class="facts">${facts}</dl>
            <p class="project__summary">${txt(p.summary)}</p>
            ${tracker(p)}
            <button class="btn btn--secondary btn--small project__open" type="button" data-open-project="${escapeHtml(p.id)}">View photos and details</button>
          </div>
        </li>`;
    })
    .join('');
  applyFilters(false);
}

function applyFilters(animate = true) {
  const items = $$('.project', list);
  const Flip = window.Flip;
  const state = animate && Flip && !reduceMotion.matches ? Flip.getState(items) : null;
  let shown = 0;
  items.forEach((li) => {
    const okStatus = !SITE.showOngoing || li.dataset.status === statusFilter;
    const okService = serviceFilter === 'all' || li.dataset.services.split(' ').includes(serviceFilter);
    li.hidden = !(okStatus && okService);
    if (!li.hidden) shown++;
  });
  emptyState.hidden = shown > 0;
  if (state) {
    Flip.from(state, {
      duration: 0.45,
      ease: 'power2.out',
      onEnter: (els) => window.gsap.fromTo(els, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }),
    });
  }
  if (window.ScrollTrigger) window.ScrollTrigger.refresh();
}

$$('[data-filter]').forEach((b) =>
  b.addEventListener('click', () => {
    serviceFilter = b.dataset.filter;
    $$('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    applyFilters();
  })
);
$('[data-show-all]').addEventListener('click', () => {
  serviceFilter = 'all';
  $$('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filter === 'all')));
  applyFilters();
});
if (hasOngoing && !hasCompleted) {
  $('[data-projects-lead]').textContent =
    'Ongoing work by Sai Srinivas Constructions. Open the project to see its photos and full details.';
}
// The Completed / Ongoing switch is only useful when there are projects of both kinds.
if (hasOngoing && hasCompleted) {
  const sw = $('[data-status-switch]');
  sw.hidden = false;
  $('[data-projects-lead]').textContent =
    'Completed and ongoing works by Sai Srinivas Constructions. Open a project to see its photos and full details.';
  $$('[data-status]', sw).forEach((b) =>
    b.addEventListener('click', () => {
      statusFilter = b.dataset.status;
      $$('[data-status]', sw).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      applyFilters();
    })
  );
}

/* ---------- dialogs ---------- */
function openDialog(dlg) {
  root.classList.add('has-dialog');
  dlg.showModal();
}
function closeDialog(dlg) {
  dlg.close();
}
$$('dialog').forEach((dlg) => {
  dlg.addEventListener('close', () => root.classList.remove('has-dialog'));
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-close]')) closeDialog(dlg);
  });
});

const projectDialog = $('[data-project-dialog]');
let lastOpener = null;

function openProject(id, opener) {
  const p = projects.find((x) => x.id === id);
  if (!p) return;
  lastOpener = opener || null;
  $('[data-pd-title]', projectDialog).innerHTML = txt(p.name);
  const photos = (p.photos || []).filter((ph) => ph && ph.src);
  const main = photos.length
    ? photoOrPlaceholder(photos[0])
    : photoOrPlaceholder(null, 'Photo needed: main photo of this project');
  const thumbs = photos.length > 1
    ? photos
        .map(
          (ph, i) =>
            `<button type="button" class="pd__thumb" data-thumb="${i}" ${i === 0 ? 'aria-current="true"' : ''} aria-label="Show photo ${i + 1} of ${photos.length}"><img src="${escapeHtml(ph.src)}" alt="" loading="lazy" /></button>`
        )
        .join('')
    : photos.length
      ? ''
      : [2, 3, 4].map((n) => `<div class="ph-photo"><span class="ph-photo__label">Photo ${n}</span></div>`).join('');
  const compare =
    p.before && p.before.src && p.after && p.after.src
      ? `<div class="compare">
          <img src="${escapeHtml(p.after.src)}" alt="${escapeHtml(p.after.alt || 'After')}" loading="lazy" />
          <img class="compare__before" src="${escapeHtml(p.before.src)}" alt="${escapeHtml(p.before.alt || 'Before')}" loading="lazy" />
          <span class="compare__line" aria-hidden="true"></span>
          <span class="compare__label compare__label--before" aria-hidden="true">Before</span>
          <span class="compare__label compare__label--after" aria-hidden="true">After</span>
          <input type="range" min="0" max="100" value="50" aria-label="Before and after: slide to compare" />
        </div>`
      : '';
  const facts = factsFor(p)
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${txt(v)}</dd></div>`)
    .join('');
  const ask = waLink(`Hello, I saw "${plain(p.name)}" on your website and would like to know more.`);
  $('[data-pd-body]', projectDialog).innerHTML = `
    <div class="pd__gallery">
      <div class="pd__main" data-pd-main>${main}</div>
      ${thumbs ? `<div class="pd__thumbs">${thumbs}</div>` : ''}
      ${compare}
    </div>
    <div class="pd__info">
      <dl class="facts">${facts}</dl>
      <p>${txt(p.summary)}</p>
      ${tracker(p)}
      <a class="btn btn--primary" href="${ask}" target="_blank" rel="noopener">
        <svg class="icon" aria-hidden="true"><use href="#i-whatsapp" /></svg>
        <span>Ask about this project on WhatsApp</span>
      </a>
    </div>`;
  $$('[data-thumb]', projectDialog).forEach((b) =>
    b.addEventListener('click', () => {
      const ph = photos[Number(b.dataset.thumb)];
      $('[data-pd-main]', projectDialog).innerHTML = photoOrPlaceholder(ph);
      $$('[data-thumb]', projectDialog).forEach((x) => {
        if (x === b) x.setAttribute('aria-current', 'true');
        else x.removeAttribute('aria-current');
      });
    })
  );
  const cmp = $('.compare', projectDialog);
  if (cmp) {
    const range = $('input', cmp);
    range.addEventListener('input', () => cmp.style.setProperty('--pos', `${range.value}%`));
  }
  openDialog(projectDialog);
}
projectDialog.addEventListener('close', () => {
  if (lastOpener) lastOpener.focus();
});
list.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-open-project]');
  if (btn) return openProject(btn.dataset.openProject, btn);
  const media = e.target.closest('[data-open-media]');
  if (media) {
    const li = media.closest('.project');
    openProject(li.dataset.id, $('[data-open-project]', li));
  }
});

/* ---------- site photos ---------- */
const grid = $('[data-photo-grid]');
const sitePhotos = (SITE.sitePhotos || []).filter((ph) => ph && ph.src);
if (sitePhotos.length) {
  grid.innerHTML = sitePhotos
    .map(
      (ph, i) =>
        `<li><button type="button" class="photo-btn" data-photo="${i}" aria-label="Open photo: ${escapeHtml(ph.alt || ph.project || 'site photo')}">
          <img src="${escapeHtml(ph.src)}" alt="${escapeHtml(ph.alt || '')}" loading="lazy" decoding="async" /></button></li>`
    )
    .join('');
} else {
  grid.innerHTML = Array.from(
    { length: 7 },
    (_, i) => `<li><div class="ph-photo"><span class="ph-photo__label">Photo needed: site photo ${i + 1}</span></div></li>`
  ).join('');
}

const lightbox = $('[data-lightbox]');
let lbIndex = 0;
function showPhoto(i) {
  lbIndex = (i + sitePhotos.length) % sitePhotos.length;
  const ph = sitePhotos[lbIndex];
  let img = $('[data-lb-img]', lightbox);
  if (!img) {
    img = document.createElement('img');
    img.dataset.lbImg = '';
    $('.lightbox__figure', lightbox).prepend(img);
  }
  img.src = ph.src;
  img.alt = ph.alt || '';
  $('[data-lb-caption]', lightbox).textContent = [ph.project, ph.alt].filter(Boolean).join(': ');
}
let lbOpener = null;
grid.addEventListener('click', (e) => {
  const b = e.target.closest('[data-photo]');
  if (!b) return;
  lbOpener = b;
  showPhoto(Number(b.dataset.photo));
  openDialog(lightbox);
});
$('[data-lb-prev]').addEventListener('click', () => showPhoto(lbIndex - 1));
$('[data-lb-next]').addEventListener('click', () => showPhoto(lbIndex + 1));
lightbox.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') showPhoto(lbIndex - 1);
  if (e.key === 'ArrowRight') showPhoto(lbIndex + 1);
});
lightbox.addEventListener('close', () => lbOpener && lbOpener.focus());
if (sitePhotos.length < 2) {
  $('[data-lb-prev]').hidden = true;
  $('[data-lb-next]').hidden = true;
}

/* =====================================================================
   ENQUIRY FORM → WhatsApp
   ===================================================================== */
const form = $('[data-enquiry]');
function setError(input, message) {
  const err = document.getElementById(`${input.id}-error`);
  if (message) {
    input.setAttribute('aria-invalid', 'true');
    if (err) {
      err.textContent = message;
      err.hidden = false;
    }
  } else {
    input.removeAttribute('aria-invalid');
    if (err) err.hidden = true;
  }
}
function phoneDigits(v) {
  let d = String(v).replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
}
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = form.elements.name;
  const phone = form.elements.phone;
  const place = form.elements.place.value.trim();
  const message = form.elements.message.value.trim();
  const problems = [];
  if (!name.value.trim()) {
    setError(name, 'Enter your name.');
    problems.push(name);
  } else setError(name, '');
  if (phoneDigits(phone.value).length !== 10) {
    setError(phone, 'Enter a 10-digit mobile number.');
    problems.push(phone);
  } else setError(phone, '');
  if (problems.length) {
    problems[0].focus();
    return;
  }
  const lines = [
    `Hello, my name is ${name.value.trim()}.`,
    `Phone: ${phone.value.trim()}`,
    place ? `Site: ${place}` : '',
    message ? `About the work: ${message}` : '',
  ].filter(Boolean);
  window.open(waLink(lines.join('\n')), '_blank', 'noopener');
});
['name', 'phone'].forEach((n) =>
  form.elements[n].addEventListener('input', (e) => {
    if (e.target.getAttribute('aria-invalid') === 'true') setError(e.target, '');
  })
);

/* ---------- start ---------- */
window.__siteReady = true;
renderProjects();
initHero();
