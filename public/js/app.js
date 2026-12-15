import { createLiveEventBacklog } from './sse-backlog.js';
import { initMascotMotion } from './mascot-motion.js';
import { initRobotBubliny } from './robot-bubliny.js';
import { robotGuide } from './robot-guide.js';
import { state, subscribe, applySnapshot, applyEvent, emit, sessionsList, agentsList, setProjects, launchIntent, projectById } from './state.js';
import { api, connectStream } from './api.js';
import { loaderHtml } from './loader.js';
import { esc, rel, clock, initials, startOfDay, plural, fmtTok, STATUS } from './format.js';
import { glyph, ICON } from './icons.js';
import { toast, copy, modal, tween, tweenAll, nastupCisel, dokonciCisla, createPalette, alertIcon, alertHref, agentHref, untilLabel, kotva, sTipem } from './ui.js';
import { bindCharts, bindHeatmap, restoreHover } from './charts.js';
import { startDatePickers } from './datepicker.js';
import { tokensSince, needsYou } from './data.js';
import { udalostNapojeni } from './napojeni-ui.js';
import { projectHref, projectForm, assignDialog, pdot, vsechnyStitky, prednactiMedia } from './projects-ui.js';
import { avatarSvg, hasAvatar, cycleAvatar } from './avatars.js';
import { umiInstalovat, nainstalujAktualizaci } from './aktualizace.js';
import { initNaseptavac } from './naseptavac.js';
import overview from './views/overview.js';
import agents from './views/agents.js';
import session from './views/session.js';
import projectsView from './views/projects.js';
import projectView from './views/project.js';
import stats from './views/stats.js';
import spend from './views/spend.js';
import alertsView, { markRead } from './views/alerts.js';
import settings from './views/settings.js';
import skills from './views/skills.js';
import { initSelects } from './selects.js';
import { initWelcome } from './welcome.js';
import { initProhlidka } from './prohlidka.js';
import { initObjev } from './objev-ui.js';
import { initRozhodnuti } from './rozhodnuti-ui.js';
import { rozhodnutiPro } from './rozhodnuti-data.js';
import { initWhatsNew } from './whats-new.js';
import { applyAppearance, applyLook, initAppearance } from './appearance.js';
import { plynulePosouvani, skocNa, nahoru } from './plynule-posouvani.js';
import { tr, tohotoPocitace, tomtoPocitaci, tvemPocitaci, tvujPocitac } from './i18n.js';
import { popisPoctu } from './stav-vety.js';
import { modifikator, ariaZkratka, JE_MAC } from './system.js';
import { adresaSouboru } from './verze.js';
import { mountDetekce } from './detekce-ui.js';
import { goToSettings, goToSection, takeSectionJump, vyvolejMisto, pisePrave } from './jump.js';
import { cileHledani, hledejCile, skore } from './hledani.js';
import { containPopoverWheel } from './scroll-containment.js';
import { listaPriPosunu } from './lista-pri-posunu.js';

// Otevřené okno (hledání, upozornění, dialog) zamkne stránku přes overflow: hidden a posuvník zmizí.
// Místo pro něj drží scrollbar-gutter (refinement.css); kde ho prohlížeč nezná, šířku posuvníku
// si pamatujeme z odemčené stránky a zamčená stránka ji doplní odsazením – rozložení neposkočí.
if (!globalThis.CSS?.supports?.('scrollbar-gutter', 'stable')) {
  const zamceno = () => document.body.classList.contains('has-modal') || document.documentElement.classList.contains('notif-open');
  const zmer = () => { if (!zamceno()) document.documentElement.style.setProperty('--posuvnik', `${Math.max(0, innerWidth - document.documentElement.clientWidth)}px`); };
  addEventListener('resize', zmer);
  addEventListener('load', zmer);
  new MutationObserver(zmer).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  zmer();
}

for (const attr of ['aria-label', 'title']) document.getElementById('refresh-app')?.setAttribute(attr, tr('Obnovit aktuální data'));

initSelects();
initWelcome();
initProhlidka();
initObjev();
initRozhodnuti();
initWhatsNew();
initAppearance();
plynulePosouvani();
mountDetekce();

const ROUTES = [
  [/^\/(?:prehled)?$/, overview],
  [/^\/agenti$/, agents],
  [/^\/agent\/(.+)$/, session],
  [/^\/projekty$/, projectsView],
  [/^\/projekt\/([^/]+)$/, projectView],
  [/^\/statistiky$/, stats],
  [/^\/utrata$/, spend],
  [/^\/upozorneni$/, alertsView],
  [/^\/dovednosti$/, skills],
  [/^\/nastaveni$/, settings],
];
const NAV_OF = { prehled: 'prehled', agenti: 'agenti', agent: 'agenti', projekty: 'projekty', projekt: 'projekty', statistiky: 'statistiky', utrata: 'utrata', upozorneni: 'upozorneni', dovednosti: 'dovednosti', nastaveni: 'nastaveni' };

let viewEl = document.getElementById('view');
const titleEl = document.getElementById('page-title');
// Tlačítko zpět v hlavičce: objeví se, jakmile se v aplikaci přešlo jinam, a vrátí na předchozí
// obrazovku (i se sekcí a filtrem v adrese). Zásobník je jen v paměti okna: po obnovení stránky
// není kam se vracet, tak se tlačítko neukáže.
const backEl = document.getElementById('page-back');
const historie = [];
function zapisHistorii(title) {
  const adresa = location.hash || '#/prehled';
  const posledni = historie[historie.length - 1];
  if (posledni?.adresa === adresa) { posledni.title = title; }
  else if (historie[historie.length - 2]?.adresa === adresa) { historie.pop(); historie[historie.length - 1].title = title; }
  else historie.push({ adresa, title });
  if (historie.length > 50) historie.splice(0, historie.length - 50);
  const predchozi = historie[historie.length - 2];
  backEl.hidden = !predchozi;
  // Jedno „zpět“: když je v hlavičce, odkaz zpět v obsahu detailu (agent, projekt) se schová.
  // Bez historie (přímý odkaz, obnovení) zůstane odkaz v obsahu jedinou cestou zpět.
  document.documentElement.toggleAttribute('data-zpet-v-hlavicce', Boolean(predchozi));
  if (predchozi) {
    const popis = tr('Zpět na {0}', predchozi.title);
    backEl.setAttribute('aria-label', popis);
    backEl.title = popis;
    backEl.querySelector('.page-back-label').textContent = predchozi.title;
  }
}
backEl.addEventListener('click', () => history.back());
const profileEl = document.getElementById('profile');
const footEl = document.getElementById('side-foot');
const connEl = document.getElementById('conn-pill');
const updateEl = document.getElementById('update-chip');
const bell = document.getElementById('bell');
const bellBadge = document.getElementById('bell-badge');
const pop = document.getElementById('notif-pop');
// Safari/WKWebView can propagate wheel beyond a finished popover list to page.
pop.addEventListener('wheel', (event) => containPopoverWheel(pop, event), { passive: false });
const stageEl = document.querySelector('.stage');
const narrowMq = window.matchMedia('(max-width: 880px)');

// index.html je česky napevno, ať se první vykreslení nezasekne na čekání na tenhle modul.
// V angličtině se levá lišta a záhlaví přeloží hned tady – dřív, než níže sheet-nav opíše
// texty z `.nav` do mobilního panelu „Více“, jinak by zůstaly česky i tam.
document.querySelector('.skip-link').textContent = tr('Přeskočit na obsah');
document.querySelector('.brand').setAttribute('aria-label', tr('Agenteeq – přehled'));
// Logo na Přehledu: plynule nahoru (na jiné obrazovce dál vede na Přehled).
document.querySelector('.brand').addEventListener('click', (e) => {
  if ((location.hash || '#/prehled') !== '#/prehled' || modifikator(e) || e.shiftKey) return;
  e.preventDefault();
  nahoru();
});
document.querySelector('.nav').setAttribute('aria-label', tr('Hlavní navigace'));
for (const [nav, text] of Object.entries({ prehled: tr('Přehled'), upozorneni: tr('Upozornění'), agenti: tr('Agenti'), projekty: tr('Projekty'), statistiky: tr('Statistiky'), utrata: tr('Útrata'), dovednosti: tr('Dovednosti'), nastaveni: tr('Nastavení') })) {
  document.querySelector(`.nav [data-nav="${nav}"] span`).textContent = text;
}
document.querySelector('[data-nav-action="launch"]').setAttribute('aria-label', tr('Spustit agenta'));
document.querySelector('[data-nav-action="more"] span').textContent = tr('Více');
document.querySelector('.search-btn span').textContent = tr('Hledat');
// Na telefonu je vidět jen lupa – název tlačítka nesmí zmizet se skrytým popiskem.
document.querySelector('.search-btn').setAttribute('aria-label', tr('Hledat'));
// Zkratka hledání podle systému: ⌘K na Macu, Ctrl+K jinde (public/js/system.js).
document.querySelector('.search-btn').setAttribute('aria-keyshortcuts', ariaZkratka('K'));
titleEl.textContent = tr('Přehled');
bell.setAttribute('aria-label', tr('Upozornění'));
pop.setAttribute('aria-label', tr('Poslední upozornění'));

// Scéna nahoře jen jemně ožije, když nějaký agent pracuje. Stav agentů ukazuje pruh v Přehledu, ne dekorace.
function renderStage(all) {
  stageEl.classList.toggle('is-live', all.some((s) => s.status === 'working'));
}
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let current = null;
let currentKey = '';
let firstNav = true;

const setHtml = (el, html) => {
  if (el._html !== html) {
    el.innerHTML = html;
    el._html = html;
  }
};

/* ---------- Směrování ---------- */

function parseRoute() {
  const raw = location.hash.replace(/^#/, '').split('#')[0] || '/prehled';
  const [path, query = ''] = raw.split('?');
  for (const [re, view] of ROUTES) {
    const m = path.match(re);
    if (m) {
      const params = m.slice(1).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
      return { view, params, query: new URLSearchParams(query), key: path };
    }
  }
  return { view: overview, params: [], query: new URLSearchParams(), key: '/prehled' };
}

/* ---------- Mobilní panel „Více“ ---------- */

const moreBtn = document.querySelector('[data-nav-action="more"]');
const SECONDARY = new Set([...document.querySelectorAll('.nav .nav-secondary')].map((a) => a.dataset.nav));
const sheet = document.createElement('div');
sheet.className = 'sheet-scrim';
sheet.id = 'more-sheet';
sheet.hidden = true;
sheet.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-h">
  <div class="sheet-grip" aria-hidden="true"></div>
  <h2 class="sheet-title" id="sheet-h">${tr('Další sekce')}</h2>
  <nav class="sheet-nav" aria-label="${tr('Další sekce')}">${[...document.querySelectorAll('.nav .nav-secondary')].map((a) => `<a href="${a.getAttribute('href')}" data-sheet-nav="${a.dataset.nav}">${a.querySelector('svg').outerHTML}<span>${esc(a.querySelector('span').textContent)}</span><b class="nav-badge" data-sheet-badge="${a.dataset.nav}" hidden></b>${ICON.chev}</a>`).join('')}</nav>
  <div class="sheet-foot" data-sheet-foot></div>
</div>`;
document.body.appendChild(sheet);

function openSheet() {
  sheet.querySelector('[data-sheet-foot]').innerHTML = footEl.innerHTML;
  sheet.hidden = false;
  moreBtn.setAttribute('aria-expanded', 'true');
  document.body.classList.add('has-modal');
  sheet.querySelector('.sheet-nav a')?.focus();
}
function closeSheet({ restoreFocus = false } = {}) {
  if (sheet.hidden) return;
  sheet.hidden = true;
  moreBtn.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('has-modal');
  if (restoreFocus) moreBtn.focus();
}
sheet.addEventListener('mousedown', (e) => { if (e.target === sheet) closeSheet({ restoreFocus: true }); });
sheet.addEventListener('click', (e) => { if (e.target.closest('.sheet-nav a')) closeSheet(); });
sheet.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); closeSheet({ restoreFocus: true }); return; }
  if (e.key !== 'Tab') return;
  const f = [...sheet.querySelectorAll('a[href]')];
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
});
narrowMq.addEventListener('change', () => { if (!narrowMq.matches) closeSheet(); });

function navigate() {
  const r = parseRoute();
  closePopover();
  closeSheet();
  if (r.key !== currentKey) {
    current?.unmount?.();
    current = r.view;
    currentKey = r.key;
    document.querySelector('.main').classList.toggle('main--settings', current === settings);
    // #view byl trvalý uzel a každý pohled si na něj při vstupu přidával posluchače, které nikdo
    // neodebíral – po N návštěvách se jedna akce provedla N× (dvojí hláška, dvojí dialog).
    // Výměna za čistou kopii je zahodí všechny naráz; grafy i průvodce se váží na document, ne sem.
    const nextEl = viewEl.cloneNode(false);
    viewEl.replaceWith(nextEl);
    viewEl = nextEl;
    // Ukázka v rámu na webu je jen na dívání: fokus by se jí nepatřilo brát stránce kolem.
    // Skok nahoru ještě nad prázdnou obrazovkou: skocNa si vynucuje přepočet stylů a nad právě
    // vloženou obrazovkou to ve WebKitu stálo až 10 ms z každého přepnutí. Prázdná je hned.
    if (!firstNav && !UKAZKA) skocNa(0);
    viewEl.classList.remove('is-entering');
    void viewEl.offsetWidth;
    if (!reduceMotion.matches) viewEl.classList.add('is-entering');
    nastupCeka = !reduceMotion.matches;
    current.mount(viewEl, r.params, r.query);
    // Mřížka obrazovky s pásem (workbench.css) – třídou, ne :has() na obalu, který by při každé živé
    // události přepočítal styly celé obrazovky. Stejná podmínka jako dřívější .view:has(> .pulse-bar).
    viewEl.classList.toggle('view--pulz', !!viewEl.querySelector(':scope > .pulse-bar'));
    // Fokus na nadpis nové stránky – kromě chvíle, kdy člověk píše do pomocníka, který zůstává otevřený.
    if (!firstNav && !UKAZKA && !(pisePrave() && document.activeElement.closest('.pomocnik'))) titleEl.focus({ preventScroll: true });
  } else {
    current.query?.(r.query);
  }
  firstNav = false;
  titleEl.textContent = current.title;
  zapisHistorii(current.title);
  const nav = NAV_OF[current.id];
  for (const a of document.querySelectorAll('[data-nav], [data-sheet-nav]')) {
    if ((a.dataset.nav || a.dataset.sheetNav) === nav) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (SECONDARY.has(nav)) moreBtn.setAttribute('aria-current', 'page');
  else moreBtn.removeAttribute('aria-current');
  refresh(new Set(['all']));
  vyridSkokNaSekci();
}

// Skok na sekci stránky (vyhledávání ⌘K, public/js/jump.js#goToSection). Až po vykreslení a po
// fokusu na nadpis, které router dělá výš – jinak by je skok hned přepsal. Sekce, která se ukazuje
// jen s daty, může být zatím prázdná: pak se počká na další vykreslení a když ani tak nic neukazuje,
// řekne to aplikace narovinu místo tichého nic.
function vyridSkokNaSekci() {
  const cil = takeSectionJump(location.hash);
  if (!cil) return;
  const najdi = () => {
    const region = viewEl.querySelector(`[data-region="${CSS.escape(cil.region)}"]`);
    // Search must reveal a destination nested in progressive-disclosure sections.
    for (let parent = region?.parentElement; parent; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS') parent.open = true;
    }
    return region && region.getClientRects().length && (region.children.length || region.textContent.trim()) ? region : null;
  };
  const proved = (pokus) => {
    const region = najdi();
    if (!region) {
      if (pokus < 3) { setTimeout(() => proved(pokus + 1), 250); return; }
      toast(tr('Tahle část se na stránce ukáže, až pro ni budou data.'));
      return;
    }
    const misto = region.closest('section.card, .card') || region.closest('section') || region;
    const nadpis = misto.querySelector('h2, h3');
    if (nadpis && !nadpis.hasAttribute('tabindex')) nadpis.setAttribute('tabindex', '-1');
    vyvolejMisto(misto, cil.klik ? null : nadpis);
    if (cil.klik) viewEl.querySelector(cil.klik)?.click();
  };
  setTimeout(() => proved(0), 120);
}
window.addEventListener('agenteeq-jump-sekce', vyridSkokNaSekci);

/* ---------- Vykreslení ---------- */

// Nástup obrazovky jednou po otevření: karty vyjedou, měřidla se naplní a čísla vyjedou do svých
// okének (styles.css, „Nástup obrazovky“). Začíná až prvním vykreslením s daty – při studeném
// startu tedy až po načtení, ne nad prázdnou kostrou. Po doběhnutí se `is-entering` sundá, jinak
// by se pohyb opakoval s každou živou aktualizací, která oblast překreslí.
const NASTUP_MS = 2200;
let nastupCeka = false;
let nastupStoji = null;
function zacniNastup() {
  nastupCeka = false;
  const el = viewEl;
  const cisla = nastupCisel(el);
  const dobeh = () => setTimeout(() => {
    if (el !== viewEl) return;
    el.classList.remove('is-entering');
    dokonciCisla(cisla);
  }, NASTUP_MS);
  // Ukázka v rámu na webu stojí na začátku nástupu, dokud ji stránka kolem nepustí (viz níž).
  if (document.documentElement.hasAttribute('data-nastup-stoji')) nastupStoji = dobeh;
  else dobeh();
}

function refresh(topics) {
  if (state.settings && (topics.has('all') || topics.has('settings'))) { applyAppearance(state.settings.appearance); applyLook(state.settings.look, { persist: true }); }
  updateChrome();
  // Do načtení je na obrazovce jen načítací scéna: kostra obrazovky (prázdné pruhy a karty, které
  // mount už vložil) se schová, aby načítání nepůsobilo jako rozpracovaná stránka (styles.css).
  viewEl.classList.toggle('is-loading', !state.loaded);
  if (!state.loaded) {
    if (!viewEl.querySelector(':scope > .loader-wrap')) viewEl.insertAdjacentHTML('afterbegin', loaderHtml(tr('Načítám agenty z {0}…', tohotoPocitace())));
    return;
  }
  viewEl.querySelector(':scope > .loader-wrap')?.remove();
  const drzKotvu = kotva(viewEl);
  try {
    current?.update(topics);
    robotGuide(viewEl);
  } catch (err) {
    console.error('Agenteeq: chyba vykreslení', err);
  }
  drzKotvu();
  if (nastupCeka) zacniNastup();
  tweenAll(document);
  restoreHover(viewEl);
  tick();
}

// Úložiště: když se data nedaří zapsat na disk, uživatel to musí vidět hned – jinak by po restartu
// potichu přišel o změny. Pruh zmizí sám, jakmile další zápis projde.
const storageEl = document.getElementById('storage-alert');
function renderStorage() {
  const st = state.storage;
  if (!storageEl) return;
  if (!st || st.ok) {
    if (!storageEl.hidden) storageEl.hidden = true;
    return;
  }
  setHtml(storageEl, `<span class="offline-mark" aria-hidden="true">${ICON.alert}</span>
    <div class="offline-text"><strong>${tr('Změny se nedaří uložit na disk')}</strong>
      <p>${tr('Agenteeq dál běží, ale nové nastavení, projekty a výdaje se neuloží. Zkontroluj volné místo na disku a oprávnění ke složce')} <code>~/.agenteeq</code>.</p>
      <p class="small">${esc(st.error || '')}</p></div>`);
  storageEl.hidden = false;
}

function updateChrome() {
  renderStorage();
  const all = sessionsList();
  const agents = agentsList();
  const working = agents.filter((s) => s.status === 'working').length;
  const needs = agents.filter(needsYou).length;
  // Přihlášený účet Google dává jméno i fotku; bez něj jméno uživatele na tomto počítači.
  const ucet = ['prihlaseno', 'nedostupne', 'overuji'].includes(state.ucet?.stav) ? state.ucet : null;
  const name = ucet?.jmeno || state.host?.fullName || state.host?.user || '';

  renderProfile(name, working, all);

  const setBadge = (key, count, tone, label) => {
    const b = document.querySelector(`[data-badge="${key}"]`);
    if (!b) return;
    // Zapisovat jen změnu: odznak se ptá při každé živé události a beze změny nemá co překreslovat.
    if (b.hidden !== !count) b.hidden = !count;
    const text = count > 9 ? '10+' : String(count);
    if (b.textContent !== text) b.textContent = text;
    if (b.dataset.tone !== tone) b.dataset.tone = tone;
    if (b.getAttribute('aria-label') !== label) b.setAttribute('aria-label', label);
  };
  setBadge('agenti', needs || working, needs ? 'coral' : 'lagoon', needs ? `${needs} ${popisPoctu('needs_input', needs)}` : `${working} ${popisPoctu('working', working)}`);
  setBadge('upozorneni', state.alerts.unread, 'coral', `${state.alerts.unread} ${plural(state.alerts.unread, 'nepřečtené', 'nepřečtená', 'nepřečtených')}`);
  setBadge('more', state.alerts.unread, 'coral', `${state.alerts.unread} ${tr('nepřečtených upozornění')}`);
  const sheetBadge = sheet.querySelector('[data-sheet-badge="upozorneni"]');
  if (sheetBadge) {
    const hidden = !state.alerts.unread;
    const text = state.alerts.unread > 9 ? '10+' : String(state.alerts.unread);
    if (sheetBadge.hidden !== hidden) sheetBadge.hidden = hidden;
    if (sheetBadge.textContent !== text) sheetBadge.textContent = text;
    if (sheetBadge.dataset.tone !== 'coral') sheetBadge.dataset.tone = 'coral';
  }

  if (bellBadge.hidden !== !state.alerts.unread) bellBadge.hidden = !state.alerts.unread;
  const bellText = state.alerts.unread > 9 ? '10+' : String(state.alerts.unread);
  if (bellBadge.textContent !== bellText) bellBadge.textContent = bellText;
  const bellLabel = state.alerts.unread ? tr('Upozornění, {0} nepřečtených', state.alerts.unread) : tr('Upozornění');
  if (bell.getAttribute('aria-label') !== bellLabel) bell.setAttribute('aria-label', bellLabel);

  renderStage(all);

  const conn = state.connection;
  // Na úzké obrazovce se vedle dlouhého názvu stránky nevejde celý popisek, ale samotná tečka
  // nic neříká. Každý stav má proto i krátkou variantu; přepíná se v CSS, ne v JavaScriptu.
  const STAVY = {
    live: ['dot--live', tr('Připojeno'), tr('Připojeno')],
    connecting: ['dot--connecting', tr('Připojuji…'), tr('Připojuji…')],
    down: ['dot--down', tr('Obnovuji spojení…'), tr('Bez spojení')],
  };
  const [tecka, dlouhy, kratky] = STAVY[conn === 'live' || conn === 'connecting' ? conn : 'down'];
  // Jméno počítače není v patičce (vlastník 8. 10. 2026: „pročistit“) – ukáže se v bublině po
  // najetí nebo zaostření pilulky spojení, kde dává smysl: k čemu přesně je okno připojené.
  const pocitac = state.host ? `${JE_MAC ? 'Mac' : tr('Počítač')}: ${state.host.name.replace(/-+/g, ' ')}` : '';
  setHtml(connEl, `<i class="dot ${tecka}"></i><span class="conn-long">${dlouhy}</span><span class="conn-short">${kratky}</span>${pocitac ? `<span class="conn-tip" role="tooltip">${esc(pocitac)}</span>` : ''}`);
  connEl.tabIndex = pocitac ? 0 : -1;
  renderUpdate();
  // Do načtení drží patička místo řádků počítače a verze, jinak by nabídka (stojí uprostřed mezi
  // profilem a patičkou) po načtení poskočila nahoru.
  setHtml(footEl, `${conn === 'live' || conn === 'connecting' ? '' : `<span class="source-state"><i class="dot dot--down"></i>${tr('Bez spojení se serverem')}</span>`}
    ${!state.loaded ? '<span class="source-version p-skel" aria-hidden="true"><span class="skel-text skel-text--ver"></span></span>' : ''}
    ${state.version ? `<button type="button" class="source-version" data-whats-new>v${esc(state.version)}<span>${tr('Co je nového?')}</span></button>` : ''}`);

  document.title = `${needs ? `(${needs}) ` : working ? '● ' : ''}${current?.title || tr('Přehled')} · Agenteeq`;
  if (!pop.hidden) renderPopover();
}

function renderUpdate() {
  const update = state.updates;
  if (!updateEl || !update || !state.loaded || !['available', 'downloaded'].includes(update.status)) {
    if (updateEl) updateEl.hidden = true;
    return;
  }
  const downloaded = update.status === 'downloaded';
  const label = downloaded ? tr('Aktualizace připravena') : tr('Nová verze {0}', update.latestVersion);
  // Aplikace pro Mac aktualizaci nainstaluje sama: jedno klepnutí stáhne, vymění a restartuje.
  const action = umiInstalovat() ? 'install' : downloaded ? 'reveal' : 'download';
  const button = umiInstalovat() ? tr('Aktualizovat') : downloaded ? tr('Otevřít') : tr('Stáhnout');
  setHtml(updateEl, `<span class="update-chip-label">${ICON.down}<span>${label}</span></span><button class="btn btn--sm update-chip-action" type="button" data-update-action="${action}">${button}</button>`);
  updateEl.hidden = false;
}

// Profil: avatar má vlastní oblast, aby se při každé změně čísel nepřekresloval (a neblikal pod kurzorem).
function renderProfile(name, working, all) {
  // Do načtení stojí na místě profilu jeho tvar: kruh avataru a pruhy jména a čísla ve stejné
  // podobě (sloupec, řádek…), jakou pak vyplní skutečná data – nic neposkočí a nezeje prázdné místo.
  if (!state.loaded) {
    setHtml(profileEl, `<div class="p-skel" aria-hidden="true"><span class="avatar is-loading"></span></div>
      <div class="p-skel" aria-hidden="true"><p class="welcome"><span class="skel-text skel-text--greet"></span><b><span class="skel-text skel-text--name"></span></b></p>
      <div class="budget"><div class="budget-num"><span class="skel-text skel-text--num"></span></div><div class="budget-label"><span class="skel-text skel-text--label"></span></div>
      <div class="budget-src"><span><span class="skel-text skel-text--src"></span></span><span><span class="skel-text skel-text--src"></span></span></div></div></div>`);
    return;
  }
  if (!profileEl.querySelector('[data-p-avatar]')) {
    profileEl.innerHTML = '<div data-p-avatar></div><div data-p-text></div>';
    profileEl._html = null;
  }
  const slot = profileEl.querySelector('[data-p-avatar]');
  const art = hasAvatar(state.settings?.avatar);
  // Fotka z účtu Google (uložená na tomto Macu, src/ucet.js) má přednost před iniciálami; obrázek
  // zvolený klepnutím před ní. Klepnutí pak střídá fotku a náhodný obrázek (avatars.js#cycleAvatar).
  const foto = !art && ['prihlaseno', 'nedostupne', 'overuji'].includes(state.ucet?.stav) ? state.ucet.foto : '';
  const hadFocus = Boolean(document.activeElement?.closest?.('[data-avatar-cycle]'));
  setHtml(slot, `<button class="avatar-btn" type="button" data-avatar-cycle aria-label="${tr('Změnit profilový obrázek')}" title="${tr('Změnit profilový obrázek')}">
    <span class="avatar${art ? ' avatar--art' : foto ? ' avatar--photo' : ''}"><span class="avatar-face" data-face="${art ? state.settings.avatar : foto ? `f${esc(foto)}` : 'i'}">${art ? avatarSvg(state.settings.avatar) : foto ? `<img src="/api/ucet/foto?v=${esc(foto)}" alt="" decoding="async">` : esc(initials(name || 'Agenteeq'))}</span></span>
    <span class="avatar-change" aria-hidden="true">${ICON.refresh}</span>
  </button>`);
  slot.querySelector('.avatar')?.classList.toggle('is-live', working > 0);
  if (hadFocus && !document.activeElement?.closest?.('[data-avatar-cycle]')) slot.querySelector('button')?.focus({ preventScroll: true });
  // Číslo má přímo pod sebou rozpad podle zdrojů, aby šlo ověřit, co jej tvoří.
  const dnes = startOfDay(Date.now());
  const podleNastroje = new Map();
  for (const s of all) {
    const n = tokensSince([s], dnes);
    if (n > 0) {
      const nastroj = String(s.app || tr('Ostatní')).split(' · ')[0];
      podleNastroje.set(nastroj, (podleNastroje.get(nastroj) || 0) + n);
    }
  }
  const zdroje = [...podleNastroje].sort((a, b) => b[1] - a[1]).slice(0, 2);
  setHtml(profileEl.querySelector('[data-p-text]'), `<p class="welcome">${tr('Vítej zpět,')}<a class="welcome-name" href="#/nastaveni" data-karta="account" title="${tr('Otevřít nastavení účtu')}"><b>${esc(name)}</b></a></p>
    <div class="budget"><div class="budget-num">${tween('side-today', tokensSince(all, dnes), 'tok')}</div><div class="budget-label"><span class="budget-label-full">${tr('tokenů z přepisů dnes')}</span><span class="budget-label-short">${tr('tokeny · log')}</span></div>${zdroje.length
    ? `<a class="budget-src" href="#/statistiky">${zdroje.map(([n, v]) => `<span>${esc(n)} <b>${fmtTok(v)}</b></span>`).join('')}</a>`
    : ''}</div>`);
}

// Přepisování časových údajů je jediná práce, kterou aplikace dělá sama od sebe pořád dokola.
// Musí proto být co nejlevnější a hlavně nesmí padnout doprostřed rolování: zápis do textu
// zneplatní layout a jeho přepočet stál na Přehledu až 22 ms – při 120 Hz je rozpočet 8,3 ms,
// takže z toho byl každou vteřinu viditelný záškub.
//
//   1. Na skrytou kartu se nesahá vůbec.
//   2. Během rolování se tiknutí odloží; dožene se, jakmile se prst zastaví.
//   3. Zapisuje se jen tam, kde se text opravdu změnil – jinak se layout vůbec nezneplatní.
//
// Zápisy schválně nejdou přes requestAnimationFrame: ten se v nezobrazeném okně nevolá a údaje
// by pak zamrzly. Proti škubání stačí odklad během rolování.
let roluje = 0;
const behemRolovani = () => Date.now() - roluje < 180;

// Karty pod stojícím kurzorem by během posouvání jedna po druhé naskakovaly do stavu :hover
// (zvednutí, stín, bublina) a zase padaly – to je nejvíc vidět a stojí překreslení. Třída
// html.is-scrolling ty efekty na dobu posouvání vypne (styles.css); klik zůstává funkční.
let posouvaSe = false;
let konecPosouvani = 0;
const oznacPosunStranky = () => document.documentElement.classList.toggle('has-page-scroll', window.scrollY > 0);
oznacPosunStranky();
// Horní lišta se při posunu dolů schová a při posunu nahoru vysune (public/js/lista-pri-posunu.js).
listaPriPosunu();
window.addEventListener('scroll', () => {
  roluje = Date.now();
  oznacPosunStranky();
  if (!posouvaSe) { posouvaSe = true; document.documentElement.classList.add('is-scrolling'); }
  clearTimeout(konecPosouvani);
  konecPosouvani = setTimeout(() => { posouvaSe = false; document.documentElement.classList.remove('is-scrolling'); }, 160);
}, { passive: true });

function prepis(uzly, text) {
  for (const el of uzly) {
    const t = text(el);
    if (el.textContent !== t) el.textContent = t;
  }
}

// Relativní časy se mění nejdřív po minutě (`rel()` pod 45 s hlásí „právě teď"), takže je nemá
// smysl počítat každou vteřinu.
// `hned` obchází ochranu proti rolování: `scrollend` přichází ještě uvnitř jejího okna, takže
// bez toho by se údaje doháněly až dalším intervalem – u štítků klidně za deset vteřin.
function tickLabels(hned = false) {
  if (document.hidden || (!hned && behemRolovani())) return;
  const now = Date.now();
  prepis(document.querySelectorAll('[data-ago]'), (el) => rel(Number(el.dataset.ago), now));
  prepis(document.querySelectorAll('[data-until]'), (el) => untilLabel(Number(el.dataset.until), now));
}

// Běžící stopky jsou jediné, co skutečně potřebuje vteřinový krok – a jen když nějaké existují.
function tickClock(hned = false) {
  if (document.hidden || (!hned && behemRolovani())) return;
  const uzly = document.querySelectorAll('[data-clock-from]');
  if (!uzly.length) return;
  const now = Date.now();
  prepis(uzly, (el) => clock(now - Number(el.dataset.clockFrom)));
}

function tick(hned = false) {
  tickLabels(hned);
  tickClock(hned);
}

/* ---------- Upozornění ---------- */

// Stav, ze kterého se okno naposledy vykreslilo. Vykreslení celého shellu běží při každé změně dat
// (spojení, agenti…), takže bez téhle kontroly se otevřený seznam pokaždé postavil znovu a jeho
// posuvník skočil nahoru uprostřed rolování.
let popKlic = '';
function renderPopover({ vynutit = false } = {}) {
  const items = state.alerts.items.slice(0, 8);
  const klic = JSON.stringify([state.alerts.unread, items.map((a) => [a.id, a.read, a.level, a.kind, a.title, a.body])]);
  if (!vynutit && klic === popKlic && pop.querySelector('.pop-list')) return;
  popKlic = klic;
  const rolovani = pop.querySelector('.pop-list')?.scrollTop || 0;
  pop.innerHTML = `<div class="pop-head"><strong>${tr('Upozornění')}</strong>${state.alerts.unread ? `<button class="link" type="button" data-read-all aria-label="${tr('Označit vše jako přečtené')}"><span class="pop-plne" aria-hidden="true">${tr('Označit vše jako přečtené')}</span><span class="pop-kratke" aria-hidden="true">${tr('Označit vše')}</span></button>` : ''}</div>
    <ul class="pop-list">${items.length
      ? items.map((a) => `<li><a class="pop-item level-${esc(a.level)}${a.read ? '' : ' is-unread'}" href="${esc(alertHref(a))}" data-alert-id="${esc(a.id)}"${a.kind === 'novy-nastroj' ? ' data-moje-nastroje' : ''}>
          <span class="pop-icon">${alertIcon(a)}</span>
          <span class="pop-text"><span class="pop-title">${esc(a.title)}</span>${a.body ? `<span class="pop-body">${esc(a.body)}</span>` : ''}<span class="pop-time" data-ago="${a.at}">${rel(a.at)}</span></span>
        </a></li>`).join('')
      : `<li class="pop-empty">${tr('Zatím žádná upozornění.')}</li>`}</ul>
    <a class="pop-foot" href="#/upozorneni">${tr('Zobrazit všechna upozornění')}</a>`;
  const seznam = pop.querySelector('.pop-list');
  if (seznam) {
    seznam.scrollTop = rolovani;
    seznam.addEventListener('scroll', () => stinySeznamu(seznam), { passive: true });
    stinySeznamu(seznam);
  }
}

// Přechod do ztracena dole jen tam, kde seznam pokračuje, nahoře jen po odrolování – poslední
// upozornění na konci seznamu se nikdy nezamlží.
function stinySeznamu(seznam) {
  const zbyva = seznam.scrollHeight - seznam.clientHeight - seznam.scrollTop;
  seznam.classList.toggle('ma-dalsi', zbyva > 2);
  seznam.classList.toggle('ma-predchozi', seznam.scrollTop > 2);
}

function openPopover() {
  // Stop any wheel easing already in flight before the background is locked.
  skocNa(scrollY);
  renderPopover({ vynutit: true });
  pop.hidden = false;
  // Rozměr seznamu je známý až u viditelného okna.
  const seznam = pop.querySelector('.pop-list');
  if (seznam) stinySeznamu(seznam);
  document.documentElement.classList.add('notif-open');
  bell.setAttribute('aria-expanded', 'true');
}

function closePopover() {
  if (pop.hidden) return;
  pop.hidden = true;
  document.documentElement.classList.remove('notif-open');
  bell.setAttribute('aria-expanded', 'false');
}

function onAlert(a) {
  // Ztlumené upozornění (noční ticho, náraz) je jen v seznamu a u zvonečku – bublina ani oznámení
  // prohlížeče nepřijde, za ztlumená přijde jeden souhrn (src/alerts.js).
  if (a.muted) return;
  // Nově zachycený agent má vlastní kartu s volbami (detekce-ui.js); toast by ji jen zdvojil
  // a oznámení mimo okno posílá server jedno souhrnné, ne za každý nástroj zvlášť.
  if (a.kind === 'novy-nastroj') return;
  const href = alertHref(a);
  const urgent = a.level === 'action' || a.level === 'critical';
  const bublina = () => toast(`${a.title}${a.body ? ` – ${a.body}` : ''}`, { tone: a.level === 'critical' ? 'err' : urgent ? 'action' : 'info', action: { label: tr('Otevřít'), href }, timeout: urgent ? 12000 : 5000 });
  // Žádost o povolení, o které jde rozhodnout přímo tady (rozhodnuti-ui.js): karta s Povolit /
  // Zamítnout je lepší než bublina „Otevřít“, která by navíc tlačítka zakryla. Žádost přichází
  // těsně po upozornění, proto se chvíli počká.
  if (a.kind === 'needs_input' && String(a.sessionId || '').startsWith('claude-code:')) {
    setTimeout(() => { if (!rozhodnutiPro(state.sessions.get(a.sessionId))) bublina(); }, 400);
  } else bublina();
  const n = state.settings?.notifications;
  if (n?.browser && 'Notification' in window && Notification.permission === 'granted' && (document.hidden || !document.hasFocus())) {
    try {
      const note = new Notification(a.title, { body: a.body || '', tag: a.id });
      note.onclick = () => {
        window.focus();
        location.hash = href;
        note.close();
      };
    } catch { /* notifikace nejsou dostupné */ }
  }
}

async function openSession(btn) {
  if (btn.disabled) return;
  btn.disabled = true;
  btn.classList.add('is-busy');
  try {
    const r = await api.openSession(btn.dataset.sessionId, btn.dataset.openTarget);
    toast(`${tr('Otevírá se')} ${r.label}`);
  } catch (err) {
    toast(err.message, { tone: 'err', timeout: 9000 });
  } finally {
    btn.disabled = false;
    btn.classList.remove('is-busy');
  }
}

/* ---------- Paleta ---------- */

// Vyhledávání (⌘K). Cíle uvnitř stránek a v Nastavení drží public/js/hledani.js; tady se k nim
// přidají živá data (agenti, projekty) a akce. Bez dotazu nabídne naposledy otevřené.
const NEDAVNE = 'agenteeq.hledani.nedavne';
const nactiNedavne = () => {
  try { return JSON.parse(localStorage.getItem(NEDAVNE) || '[]').filter((k) => typeof k === 'string').slice(0, 5); } catch { return []; }
};
const ulozNedavne = (klic) => {
  if (!klic) return;
  try { localStorage.setItem(NEDAVNE, JSON.stringify([klic, ...nactiNedavne().filter((k) => k !== klic)].slice(0, 5))); } catch { /* bez úložiště jen bez historie */ }
};

const IKONA_CILE = { stranka: ICON.arrow, sekce: ICON.arrow, nastaveni: ICON.sliders };
const polozkaCile = (c, skupina) => ({
  klic: `cil:${c.id}`,
  group: skupina || (c.druh === 'nastaveni' ? tr('Nastavení') : tr('Stránky a sekce')),
  label: c.label,
  sub: c.kde,
  icon: IKONA_CILE[c.druh],
  run: () => {
    if (c.karta) goToSettings(c.karta, c.prepinac);
    else if (c.region) goToSection(c.route, c.region, c.klik);
    else if (location.hash === c.route) navigate();
    else location.hash = c.route;
  },
});
const polozkaAgenta = (s, skupina = tr('Agenti')) => ({ klic: `agent:${s.id}`, group: skupina, label: s.title, sub: `${STATUS[s.status]?.label} · ${s.app}${s.project ? ` · ${s.project}` : ''}`, href: agentHref(s.id), icon: glyph(s) });
const polozkaProjektu = (p, skupina = tr('Projekty')) => ({ klic: `projekt:${p.id}`, group: skupina, label: p.name, sub: p.description || `${p.folders.length} ${plural(p.folders.length, 'složka', 'složky', 'složek')}`, href: projectHref(p.id), icon: pdot(p) });

// Dovednosti pro vyhledávání: načtou se při otevření palety (nejvýš jednou za 60 s) a otevřená
// paleta se po načtení překreslí. Selhání načtení se nehlásí jako „žádné dovednosti“ – skupina
// prostě chybí, dokud data nejsou.
const dovednostiHledani = { items: null, at: 0, nacita: false };
function nactiDovednostiProHledani() {
  if (dovednostiHledani.nacita || Date.now() - dovednostiHledani.at < 60_000) return;
  dovednostiHledani.nacita = true;
  api.skills().then((r) => {
    const nove = r.skills || [];
    const zmena = (dovednostiHledani.items || []).map((d) => d.id).join() !== nove.map((d) => d.id).join() || !dovednostiHledani.items;
    dovednostiHledani.items = nove;
    dovednostiHledani.at = Date.now();
    if (zmena && nove.length) palette.refresh();
  })
    .catch(() => {})
    .finally(() => { dovednostiHledani.nacita = false; });
}
const polozkaDovednosti = (d) => ({ klic: `dovednost:${d.id}`, group: tr('Dovednosti'), label: d.name, sub: [d.source, d.description].filter(Boolean).join(' · ').slice(0, 120), href: `#/dovednosti?cist=${encodeURIComponent(d.id)}`, icon: ICON.book || ICON.open });

const palette = createPalette(
  (q) => {
    const dotaz = q.trim();
    nactiDovednostiProHledani();
    const cile = cileHledani();
    const projekty = state.projects.items.filter((p) => !p.archived);
    const agenti = agentsList();
    const akce = [
      { klic: 'akce:spustit', group: tr('Akce'), label: tr('Spustit agenta'), slova: 'novy start run launch', run: () => { launchIntent.focus = true; if (location.hash === '#/prehled') navigate(); else location.hash = '#/prehled'; }, icon: ICON.spark },
      { klic: 'akce:projekt', group: tr('Akce'), label: tr('Nový projekt'), slova: 'zalozit vytvorit create', run: async () => { const p = await projectForm(); if (p) location.hash = projectHref(p.id); }, icon: ICON.folder },
      { klic: 'akce:precteno', group: tr('Akce'), label: tr('Označit upozornění jako přečtená'), slova: 'precist vse mark read', run: () => markRead('all'), icon: ICON.check },
      { klic: 'akce:hooky', group: tr('Akce'), label: tr('Zapnout propojení s Claude Code'), slova: 'hooky hooks', run: () => goToSettings('claude'), icon: ICON.bell },
    ];
    if (!dotaz) {
      // Naposledy otevřené – jen to, co pořád existuje.
      const nedavne = nactiNedavne().map((k) => {
        const [druh, ...zbytek] = k.split(':');
        const id = zbytek.join(':');
        const skupina = tr('Naposledy otevřené');
        if (druh === 'cil') { const c = cile.find((x) => x.id === id); return c && polozkaCile(c, skupina); }
        if (druh === 'agent') { const a = agenti.find((x) => x.id === id); return a && polozkaAgenta(a, skupina); }
        if (druh === 'projekt') { const p = projekty.find((x) => x.id === id); return p && polozkaProjektu(p, skupina); }
        if (druh === 'dovednost') { const d = (dovednostiHledani.items || []).find((x) => x.id === id); return d && { ...polozkaDovednosti(d), group: skupina }; }
        const a = akce.find((x) => x.klic === k);
        return a && { ...a, group: skupina };
      }).filter(Boolean);
      const uz = new Set(nedavne.map((x) => x.klic));
      return [
        ...nedavne,
        ...akce.slice(0, 2).filter((a) => !uz.has(a.klic)),
        ...cile.filter((c) => c.druh === 'stranka' && !uz.has(`cil:${c.id}`)).map((c) => polozkaCile(c, tr('Stránky'))),
        ...projekty.slice(0, 6).map((p) => polozkaProjektu(p)).filter((x) => !uz.has(x.klic)),
        ...agenti.slice(0, 8).map((a) => polozkaAgenta(a)).filter((x) => !uz.has(x.klic)),
      ];
    }
    const podle = (seznam, pole, max) => seznam
      .map((x, i) => ({ x, i, s: skore(dotaz, pole(x)) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .slice(0, max)
      .map((r) => r.x);
    // Agent se najde i podle projektu v Agenteeq (dřív jen podle názvu složky – „Studio Atlas“
    // nenašlo jeho agenty), větve, repozitáře a toho, co se mu naposledy zadalo.
    const agentiNalez = podle(agenti, (a) => [[a.title, 3], [[projectById(a.projectId)?.name, a.project, a.app, a.model, STATUS[a.status]?.label, a.branch, a.repo].join(' '), 2], [[a.fullTitle, a.lastPrompt, a.reason, a.cwd].join(' '), 1]], 8).map((a) => polozkaAgenta(a));
    const projektyNalez = podle(projekty, (p) => [[p.name, 3], [[p.description, ...(p.tags || [])].join(' '), 2], [p.folders.join(' '), 1]], 5).map((p) => polozkaProjektu(p));
    const cileNalez = hledejCile(dotaz, cile).slice(0, 10);
    const stranky = cileNalez.filter((c) => c.druh !== 'nastaveni').map((c) => polozkaCile(c));
    const nastaveni = cileNalez.filter((c) => c.druh === 'nastaveni').map((c) => polozkaCile(c));
    const akceNalez = podle(akce, (a) => [[a.label, 3], [a.slova, 2]], 4);
    const dovednostiNalez = podle(dovednostiHledani.items || [], (d) => [[d.name, 3], [[d.description, d.source].join(' '), 2], [d.dir, 1]], 6).map(polozkaDovednosti);
    // Skupina s nejlepší shodou jde nahoru: „limity“ začnou sekcemi, název agenta agentem.
    const skupiny = [stranky, nastaveni, projektyNalez, agentiNalez, dovednostiNalez, akceNalez].filter((g) => g.length);
    const nejlepsi = (g) => Math.max(...g.map((it) => skore(dotaz, [[it.label, 3]])));
    return skupiny.map((g, i) => ({ g, i, s: nejlepsi(g) })).sort((a, b) => b.s - a.s || a.i - b.i).flatMap((x) => x.g);
  },
  (it) => {
    ulozNedavne(it.klic);
    if (it.href) {
      if (location.hash === it.href) navigate();
      else location.hash = it.href;
    } else it.run?.();
  },
);

// Obnova: ikona v tlačítku se na chvíli promění v hlavu robota ze značky, přes kterou přejede
// fialový odlesk – stejný motiv jako načítací scéna aplikace. Žádný pruh, žádný systémový kurzor.
// Tlačítko se nevypíná (neztratí hover ani rozměr); aria-busy zabrání druhému souběžnému požadavku
// a čtečce obrazovky stav řekne skrytá oblast role="status". Odlesk vždy dojede aspoň jednou celý,
// i když obnova skončí dřív.
const HLAVA = 'M20.8 4.5A3.2 3.2 0 0 1 27.2 4.5A3.2 3.2 0 0 1 20.8 4.5ZM22.25 4.5H25.75V13H22.25ZM17 12H31A12 12 0 0 1 43 24V31A12 12 0 0 1 31 43H17A12 12 0 0 1 5 31V24A12 12 0 0 1 17 12ZM17.5 22A2.5 2.5 0 0 0 15 24.5V29.5A2.5 2.5 0 0 0 17.5 32A2.5 2.5 0 0 0 20 29.5V24.5A2.5 2.5 0 0 0 17.5 22ZM30.5 22A2.5 2.5 0 0 0 28 24.5V29.5A2.5 2.5 0 0 0 30.5 32A2.5 2.5 0 0 0 33 29.5V24.5A2.5 2.5 0 0 0 30.5 22Z';
export function souhrnObnovy({ zdroje = 0, nove = 0, zmenene = 0, ucty = false } = {}) {
  const casti = [];
  if (nove) casti.push(tr('nové konverzace: {0}', nove));
  if (zmenene) casti.push(tr('změněné: {0}', zmenene));
  if (ucty) casti.push(tr('účty a plány aktualizované'));
  return casti.length ? `${tr('Aktualizováno')} · ${casti.join(' · ')}` : tr('Vše je aktuální · zkontrolováno zdrojů: {0}', zdroje);
}
const KLIC_OBNOVY = 'agenteeq.obnova';
function ulozPredObnovou(vysledek) {
  const koncepty = [...document.querySelectorAll('textarea[id], input[id]:not([type="password"]):not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"])')]
    .filter((el) => el.value && el.value !== el.defaultValue)
    .slice(0, 20)
    .map((el) => ({ id: el.id, value: String(el.value).slice(0, 20000) }));
  try {
    sessionStorage.setItem(KLIC_OBNOVY, JSON.stringify({ vysledek, hash: location.hash, y: Math.round(scrollY), koncepty, at: Date.now() }));
  } catch { /* bez úložiště se jen neobnoví rozepsaný text */ }
}
// Po přenačtení: závoj svítí hned, po prvním vykreslení se vrátí rozepsaný text a místo na stránce,
// závoj zmizí a přijde souhrn. Záznam starší než minuta se ignoruje (zavřené a znovu otevřené okno).
function navazNaObnovu() {
  let zaznam = null;
  try {
    zaznam = JSON.parse(sessionStorage.getItem(KLIC_OBNOVY) || 'null');
    sessionStorage.removeItem(KLIC_OBNOVY);
  } catch { zaznam = null; }
  if (!zaznam || !(Date.now() - Number(zaznam.at) < 60e3)) { delete document.documentElement.dataset.obnova; return null; }
  const obnova = spustObnovu(document.getElementById('refresh-app'), { hned: true });
  return () => {
    requestAnimationFrame(() => requestAnimationFrame(async () => {
      for (const { id, value } of Array.isArray(zaznam.koncepty) ? zaznam.koncepty : []) {
        const el = typeof id === 'string' ? document.getElementById(id) : null;
        if (el && 'value' in el && !el.value) { el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); }
      }
      if (zaznam.hash === location.hash && Number(zaznam.y) > 0) scrollTo({ top: Number(zaznam.y), behavior: 'instant' });
      await obnova.finish();
      // Souhrn obnovy je vždy úspěch (zelená s fajfkou), i když našla změny. Tón „action“ (zvonek,
      // barva „vyžaduje pozornost“) v tmavém vzhledu vypadal jako chyba (vlastník 14. 11. 2026).
      toast(souhrnObnovy(zaznam.vysledek || {}), { tone: 'ok' });
    }));
  };
}
const dokonciObnovu = navazNaObnovu();
// Ruční obnova se týká celé aplikace, a tak ji ukazuje celá aplikace: přes rozhraní se položí
// závoj v barvě značky a uprostřed bílá hlava robota s přejíždějícím odleskem – stejný motiv jako
// načítací scéna. Po dobu obnovy závoj zachytí myš (kurzor „pracuji“); rozepsaný formulář zůstane.
function spustObnovu(button, { hned = false } = {}) {
  const start = performance.now();
  button?.setAttribute('aria-busy', 'true');
  button?.classList.add('is-refreshing');
  const zavoj = document.createElement('div');
  zavoj.className = 'obnova-zavoj';
  zavoj.setAttribute('role', 'status');
  zavoj.innerHTML = `<svg class="obnova-hlava" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><defs><clipPath id="oz-tvar"><path d="${HLAVA}"/></clipPath><linearGradient id="oz-lesk" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#c9caff" stop-opacity="0"/><stop offset=".5" stop-color="#8f91ff"/><stop offset="1" stop-color="#c9caff" stop-opacity="0"/></linearGradient></defs><path class="oz-zaklad" d="${HLAVA}"/><g clip-path="url(#oz-tvar)"><rect class="oz-lesk" x="-24" y="-12" width="22" height="72" fill="url(#oz-lesk)" transform="rotate(16 -13 24)"/></g></svg><span class="sr-only">${esc(tr('Obnovuji aktuální data'))}</span>`;
  // Po přenačtení stránky závoj už svítí (navazuje na předchozí stránku), jinak plynule naběhne.
  if (hned) zavoj.classList.add('is-on', 'is-hned');
  document.body.append(zavoj);
  if (!hned) requestAnimationFrame(() => zavoj.classList.add('is-on'));
  const status = zavoj.querySelector('.sr-only');
  let cleaned = false;
  return {
    setStage(stage) {
      if (!cleaned && stage === 'snapshot') status.textContent = tr('Aktualizuji zobrazená data…');
    },
    finish() {
      if (cleaned) return Promise.resolve();
      cleaned = true;
      // Závoj zmizí hned, jak je hotovo – žádné čekání na dojetí animace (vlastník 12. 11. 2026:
      // obnova nesmí zdržovat). Jen velmi rychlá obnova drží závoj aspoň 250 ms, ať neproblikne.
      const zbyva = Math.max(0, 250 - (performance.now() - start));
      return new Promise((hotovo) => setTimeout(() => {
        zavoj.classList.add('is-odchod');
        zavoj.classList.remove('is-on', 'is-hned');
        delete document.documentElement.dataset.obnova;
        setTimeout(() => zavoj.remove(), 220);
        button?.classList.remove('is-refreshing');
        button?.removeAttribute('aria-busy');
        hotovo();
      }, zbyva < 60 ? 0 : zbyva));
    },
  };
}

document.addEventListener('click', async (e) => {
  const c = e.target.closest('[data-copy]');
  if (c) {
    e.preventDefault();
    copy(c.dataset.copy, c.dataset.copyMessage);
    return;
  }
  const opener = e.target.closest('[data-open-target]');
  if (opener) {
    e.preventDefault();
    openSession(opener);
    return;
  }
  // Odkaz do Nastavení rovnou na kartu, kde se věc nastavuje (Nastavení ukazuje jen jednu skupinu).
  const karta = e.target.closest('a[data-karta]');
  if (karta) {
    e.preventDefault();
    goToSettings(karta.dataset.karta);
    return;
  }
  if (e.target.closest('[data-action="palette"]')) { palette.open(); return; }
  if (e.target.closest('#refresh-app')) {
    const button = document.getElementById('refresh-app');
    if (!button || button.getAttribute('aria-busy') === 'true') return;
    const obnova = spustObnovu(button);
    let vysledek;
    try {
      // 1) Server znovu projde všechny zdroje, účty a plány a řekne, co se změnilo.
      vysledek = (await api.rescan())?.vysledek || { zdroje: 0 };
    } catch (err) {
      await obnova.finish();
      toast(err.message, { tone: 'err' });
      return;
    }
    // 2) Skutečné přenačtení celé aplikace (stránka, skripty, styly, data) – vlastník 11. 11. 2026:
    //    obnova musí být opravdová, ne jen přepsání čísel. Rozepsaný text a místo na stránce se
    //    uloží a po načtení vrátí; závoj zůstane přes celé přenačtení a pak ukáže, co se změnilo.
    ulozPredObnovou(vysledek);
    location.reload();
    return;
  }
  const updateAction = e.target.closest('[data-update-action]');
  if (updateAction) {
    if (updateAction.disabled) return;
    updateAction.disabled = true;
    try {
      if (updateAction.dataset.updateAction === 'install') {
        await nainstalujAktualizaci();
        return;
      }
      if (updateAction.dataset.updateAction === 'download') {
        const r = await api.downloadUpdate();
        if (r.update) state.updates = r.update;
        toast(tr('Aktualizace je stažená a připravená ve Finderu.'));
      } else {
        const r = await api.revealUpdate();
        toast(r.dry ? tr('Zkušební režim: Finder se neotevřel') : tr('Aktualizace je vidět ve Finderu'));
      }
      updateChrome();
      current?.update?.(new Set(['updates']));
    } catch (err) {
      toast(err.message, { tone: 'err' });
    } finally {
      updateAction.disabled = false;
    }
    return;
  }
  if (e.target.closest('[data-avatar-cycle]')) { cycleAvatar(); return; }
  if (e.target.closest('[data-nav-action="more"]')) { if (sheet.hidden) openSheet(); else closeSheet({ restoreFocus: true }); return; }
  if (e.target.closest('[data-nav-action="launch"]')) {
    launchIntent.focus = true;
    if (location.hash === '#/prehled' || location.hash === '' || location.hash === '#/') navigate();
    else location.hash = '#/prehled';
    return;
  }
  if (e.target.closest('#bell')) { if (pop.hidden) openPopover(); else closePopover(); return; }
  const item = e.target.closest('[data-alert-id]');
  if (item) markRead([item.dataset.alertId]);
  // Nastavení po otevření posune stránku ke kartě Moje nástroje (jump.js).
  if (item?.hasAttribute('data-moje-nastroje')) { e.preventDefault(); goToSettings('moje'); }
  if (e.target.closest('[data-read-all]')) markRead('all');
  if (!pop.hidden && !e.target.closest('.bell-wrap')) closePopover();
});

document.addEventListener('keydown', (e) => {
  if (document.body.classList.contains('has-modal')) return;
  if (modifikator(e) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (palette.isOpen) palette.close();
    else palette.open();
    return;
  }
  if (e.key === 'Escape' && !pop.hidden) { closePopover(); bell.focus(); return; }
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  if (e.key === '/' && !typing && !palette.isOpen) {
    e.preventDefault();
    palette.open();
  }
});

/* ---------- Odolnost: loga, výpadek serveru, offline ---------- */

// Když se logo nenačte (výpadek serveru, blokace), nahradí ho monogram – nikdy rozbitý obrázek.
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.classList.contains('logo')) return;
  const span = document.createElement('span');
  span.className = 'logo logo-fallback';
  span.setAttribute('aria-hidden', 'true');
  span.textContent = (img.dataset.label || '•').charAt(0);
  img.replaceWith(span);
}, true);

const offlineEl = document.getElementById('offline');
let offlineTimer = null;

function renderOffline(show) {
  if (!show) {
    offlineEl.hidden = true;
    return;
  }
  // Adresu bereme z okna, ne natvrdo: na telefonu je 127.0.0.1 sám telefon, ne Mac.
  const naMacu = window.agenteeqDesktop || location.hostname === '127.0.0.1' || location.hostname === 'localhost';
  const rada = window.agenteeqDesktop
    ? tr('Aplikace automaticky obnovuje místní službu.')
    : naMacu
      ? tr('Agenteeq se připojí sám, jakmile aplikace zase poběží. Otevři ji ze složky Aplikace nebo z Docku.')
      : tr('Agenteeq se připojí sám, jakmile bude {0} zase dostupný. Zkontroluj, že je zapnutý, nespí a Agenteeq na něm běží.', tvujPocitac());
  setHtml(offlineEl, `<span class="offline-mark" aria-hidden="true">${ICON.alert}</span>
    <div class="offline-text"><strong>${tr('Agenteeq neběží')}</strong>
      <p>${rada}</p>
      <p class="small">${naMacu ? tr('Aby Agenteeq běžel pořád, zapni v Nastavení <b>Spouštět po přihlášení</b>. ') : ''}${tr('Adresa:')} ${esc(location.host)}</p></div>
    <button class="btn btn--sm" type="button" data-offline-retry>${tr('Zkusit znovu')}</button>`);
  offlineEl.hidden = false;
}

function onConnection(s) {
  state.connection = s;
  if (s === 'live') {
    clearTimeout(offlineTimer);
    offlineTimer = null;
    renderOffline(false);
  } else if (offlineTimer === null && offlineEl.hidden) {
    // Čtyři sekundy od začátku výpadku, ne od posledního pokusu: SSE zkouší
    // spojení každé 2 s a nesmí tím hlášku donekonečna odkládat.
    offlineTimer = setTimeout(() => {
      offlineTimer = null;
      if (state.connection !== 'live') renderOffline(true);
    }, 4000);
  }
  updateChrome();
}

offlineEl.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-offline-retry]');
  if (!b) return;
  b.disabled = true;
  const ok = await fetch('/api/health', { cache: 'no-store' }).then((r) => r.ok).catch(() => false);
  if (ok) location.reload();
  else {
    b.disabled = false;
    toast(tr('Agenteeq pořád neodpovídá. Otevři aplikaci Agenteeq a zkus to znovu.'), { tone: 'err' });
  }
});

if (!window.agenteeqDesktop && 'serviceWorker' in navigator && (location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* bez offline mezipaměti */ });
}
// Klepnutí na upozornění z telefonu (public/sw.js), když okno nešlo přesměrovat rovnou.
navigator.serviceWorker?.addEventListener?.('message', (e) => {
  const route = e.data?.agenteeqRoute;
  if (typeof route === 'string' && route.startsWith('#/')) location.hash = route;
});

/* ---------- Přetažení konverzací do projektu ---------- */

let dragIds = null;
const clearDrop = () => { for (const x of document.querySelectorAll('.is-drop')) x.classList.remove('is-drop'); };

document.addEventListener('dragstart', (e) => {
  const row = e.target.closest?.('[data-session-drag]');
  if (!row) return;
  const selected = [...document.querySelectorAll('[data-select-session]:checked')].map((x) => x.value);
  dragIds = selected.includes(row.dataset.sessionDrag) ? selected : [row.dataset.sessionDrag];
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', dragIds.join('\n'));
  document.body.classList.add('is-dragging');
});
document.addEventListener('dragend', () => {
  dragIds = null;
  document.body.classList.remove('is-dragging');
  clearDrop();
});
document.addEventListener('dragover', (e) => {
  const t = dragIds && e.target.closest?.('[data-project-drop]');
  if (!t) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  if (!t.classList.contains('is-drop')) { clearDrop(); t.classList.add('is-drop'); }
});
document.addEventListener('dragleave', (e) => {
  const t = e.target.closest?.('[data-project-drop]');
  if (t && !t.contains(e.relatedTarget)) t.classList.remove('is-drop');
});
document.addEventListener('drop', async (e) => {
  const t = dragIds && e.target.closest?.('[data-project-drop]');
  if (!t) return;
  e.preventDefault();
  const ids = dragIds;
  const pid = t.dataset.projectDrop;
  clearDrop();
  if (pid === '__dialog') { assignDialog(ids); return; }
  try {
    const r = await api.assign(ids, pid === '__none' ? '' : pid);
    setProjects(r.projects);
    const p = projectById(pid);
    const what = `${ids.length} ${plural(ids.length, 'konverzace', 'konverzace', 'konverzací')}`;
    toast(p ? tr('{0} v projektu {1}', what, p.name) : `${what} ${tr('mimo projekty')}`, p ? { action: { label: tr('Otevřít projekt'), href: projectHref(p.id) } } : {});
  } catch (err) {
    toast(err.message, { tone: 'err' });
  }
});

/* ---------- Start ---------- */

bindCharts(document);
bindHeatmap(document);
startDatePickers();

// Překreslení pohledu je nejdražší práce v aplikaci a při běžícím agentovi chodí pořád. Kdyby
// padlo doprostřed rolování, je z toho škubnutí přesně ve chvíli, kdy je nejvíc vidět. Během
// gesta se proto témata jen posbírají a vykreslí se, jakmile se rolování zastaví – data tím
// zestárnou nanejvýš o zlomek vteřiny, ale pohyb zůstane plynulý.
let odlozenaTemata = null;
let odlozenyCasovac = 0;

function vykresliOdlozene() {
  clearTimeout(odlozenyCasovac);
  odlozenyCasovac = 0;
  if (!odlozenaTemata) return;
  const t = odlozenaTemata;
  odlozenaTemata = null;
  refresh(t);
}

subscribe((topics) => {
  // Obrázky projektů se stahují hned, i když je zrovna otevřená jiná stránka (projects-ui.js).
  if (!topics || topics.has?.('projects') || topics.has?.('all')) prednactiMedia(state.projects?.items);
  if (!behemRolovani()) { refresh(topics); return; }
  if (!odlozenaTemata) odlozenaTemata = new Set();
  for (const t of topics) odlozenaTemata.add(t);
  // `scrollend` umí i Safari, ale spoléhat se jen na něj by znamenalo riskovat zaseknutou frontu.
  if (!odlozenyCasovac) odlozenyCasovac = setTimeout(vykresliOdlozene, 220);
});
window.addEventListener('scrollend', vykresliOdlozene);
window.addEventListener('hashchange', navigate);
// Ukázka v rámu na webu (site/lp.js): obrazovka stojí na začátku nástupu, dokud ji stránka kolem
// nepustí – až je rám opravdu vidět. Další obrazovky už naskakují samy, jako v aplikaci.
const UKAZKA = document.documentElement.hasAttribute('data-ukazka');
if (UKAZKA) {
  window.addEventListener('agenteeq:prehraj', () => {
    document.documentElement.removeAttribute('data-nastup-stoji');
    nastupStoji?.();
    nastupStoji = null;
  });
}

let loadingSnapshot = null;
const queued = createLiveEventBacklog();

function handle(name, data) {
  const vysledek = applyEvent(name, data);
  // Server dočetl starší konverzace (po startu jdou tiše): stáhnout úplný stav jednou.
  if (vysledek?.resync) obnovStav('resync', { force: true }).catch(() => {});
  else if (vysledek?.ucet) udalostUctu(vysledek.ucet);
  else if (vysledek?.napojeni) udalostNapojeni(vysledek.napojeni);
  else if (vysledek) onAlert(vysledek);
}

// Přihlášení doběhlo v prohlížeči: okno Agenteeq ukáže, kdo se přihlásil. Stejná zpráva přijde
// do všech otevřených oken, ale potvrzení stačí jedno – otevírá ho jen okno na tomhle Macu.
function udalostUctu(u) {
  if (u.udalost === 'prihlaseno' && !document.querySelector('.modal .account-welcome')) {
    const kdo = u.jmeno || u.email;
    modal({
      title: tr('Přihlášení proběhlo v pořádku'),
      body: `<div class="account-welcome"><span class="account-avatar" aria-hidden="true">${esc(initials(kdo || '?'))}</span>
        <b>${esc(kdo)}</b>${u.jmeno && u.email ? `<span>${esc(u.email)}</span>` : ''}
        <p>${sTipem(tr('Konverzace a kód zůstávají na {0}.', tomtoPocitaci()), tr('Synchronizace souhrnů – tokenů, útraty, limitů a počtů agentů – se spustí zvlášť. Na webu se data zobrazí až po úspěšném přenosu. Stav ověříš v Nastavení → Účet.'))}</p></div>`,
      footer: `<button type="submit" class="btn btn--primary">${tr('Hotovo')}</button>`,
    });
  } else if (u.udalost === 'chyba' && u.chyba) {
    toast(u.chyba, { tone: 'err', timeout: 8000 });
  }
}

// Nespárovaný telefon nedostane ani stav, ani realtime stream – obsluha 401 uvnitř streamu by se
// tedy nikdy nespustila. Autorizaci proto zkontrolujeme hned na začátku, ještě před připojením.
// Jednorázový kód z QR (?p=…) se z adresy odstraní hned při startu – i na už spárovaném telefonu,
// kde se párovací obrazovka vůbec neukáže. Jinak by kód zůstal v historii a v záložce na ploše.
let kodZQr = '';
{
  const adresa = new URL(location.href);
  if (adresa.searchParams.has('p')) {
    kodZQr = String(adresa.searchParams.get('p') || '').replace(/\D/g, '').slice(0, 6);
    adresa.searchParams.delete('p');
    history.replaceState(history.state, '', adresa.pathname + adresa.search + adresa.hash);
  }
}

// Záložní první načtení: když se živý proud do 1,2 s neozve (zaseknuté spojení, nespárovaný telefon
// s odpovědí 401), stáhne se stav přímo – aplikace nikdy nezůstane na „Načítám agenty“. Při běžném
// startu proud odpoví dřív a stav se stáhne jen jednou (dřív dvakrát souběžně, stovky kB navíc).
let potvrdAutorizaci;
const autorizace = new Promise((resolve) => { potvrdAutorizaci = resolve; });
const zalozniNacteni = setTimeout(() => {
  api.state().then((snap) => {
    if (!state.loaded && !loadingSnapshot) prijmiSnimek(snap);
    potvrdAutorizaci(true);
  }).catch((err) => {
    if (err.status === 401) {
      parovaciObrazovka();
      potvrdAutorizaci(false);
      return;
    }
    potvrdAutorizaci(true);
  });
}, 1200);

let generaceSnimek = 0;

let poObnove = dokonciObnovu;
// Pojistka: když se stav po přenačtení nenačte (server neodpovídá), závoj nesmí zůstat navždy.
if (poObnove) setTimeout(() => { if (poObnove) { const hotovo = poObnove; poObnove = null; hotovo(); } }, 12000);
function prijmiSnimek(snap) {
  applySnapshot(snap);
  if (poObnove) { const hotovo = poObnove; poObnove = null; hotovo(); }
  window.webkit?.messageHandlers?.agenteeq?.postMessage({ type: 'ready' });
  queued.drain(handle);
}

// Pojistka pro první načtení: dokud stav není načtený, zkouší se ho stáhnout znovu (4 s, 6 s, 8 s…
// nejvýš po 15 s). Běží jen do prvního úspěchu; živé změny pak dál nese proud.
let pokusyNacteni = 0;
function hlidejNacteni() {
  if (state.loaded) return;
  setTimeout(async () => {
    if (state.loaded) return;
    if (!loadingSnapshot) {
      try {
        const generace = generaceSnimek;
        const snap = await api.state();
        if (generace === generaceSnimek && !loadingSnapshot && !state.loaded) prijmiSnimek(snap);
        return;
      } catch (err) {
        if (err.status === 401) return;
      }
    }
    pokusyNacteni++;
    hlidejNacteni();
  }, Math.min(15000, 4000 + pokusyNacteni * 2000));
}
hlidejNacteni();

const proud = connectStream({
  onStatus: (stav) => { autorizace.then((ok) => { if (ok) onConnection(stav); }); },
  onHello: () => {
    clearTimeout(zalozniNacteni);
    potvrdAutorizaci(true);
    // The preceding stream's undelivered events must not be replayed over a
    // fresh state snapshot. Events from this handshake will be queued afresh.
    queued.begin();
    const generace = ++generaceSnimek;
    const nacitani = api.state()
      .then((snap) => {
        if (generace === generaceSnimek) prijmiSnimek(snap);
      })
      .catch((err) => {
        if (generace !== generaceSnimek) return; // Starší odpověď nesmí přepsat nový pokus ani vyvolat chybu.
        if (err.status === 401) parovaciObrazovka();
        else toast(`${tr('Nepodařilo se načíst data:')} ${err.message}`, { tone: 'err', timeout: 8000 });
        throw err; // SSE remains reconnecting until an actual snapshot succeeds.
      })
      .finally(() => { if (generace === generaceSnimek) loadingSnapshot = null; });
    loadingSnapshot = nacitani;
    return nacitani;
  },
  onEvent: (name, data) => {
    if (!state.loaded || loadingSnapshot) queued.add(name, data);
    else handle(name, data);
  },
});

// Telefon, který ještě není spárovaný, dostane od serveru 401. Párování začne jen QR kódem
// z Macu; jednorázový kód se z adresy hned smaže a pošle serveru bez ručního zadávání.
function parovaciObrazovka(zprava = '') {
  const code = !zprava ? kodZQr : '';
  kodZQr = '';
  document.body.innerHTML = `<main class="pair">
    <div class="pair-box">
      <img src="${adresaSouboru('/icons/icon-192.png')}" alt="" width="64" height="64">
      <h1>${tr('Připojit telefon')}</h1>
      <p>${code ? tr('Probíhá spárování telefonu…') : tr('V Agenteeq na {0} otevři Nastavení → Otevřít na telefonu a naskenuj nový QR kód.', tvemPocitaci())}</p>
      ${zprava ? `<p class="pair-error" role="alert">${esc(zprava)}</p>` : ''}
    </div>
  </main>`;
  if (code) {
    // QR is single-use. Never retry a failed code automatically after rendering an error.
    void (async () => {
      try {
        await api.pairDevice(code, `${navigator.platform || tr('Telefon')}`);
        location.reload();
      } catch (err) {
        parovaciObrazovka(err.message);
      }
    })();
  }
}

// Na telefonu systém uspí kartu a spojení se streamem zahodí. Po návratu do aplikace (a po
// obnovení sítě) proto vždy natáhneme čerstvý stav – jinak by uživatel chvíli koukal na stará čísla.
let posledniObnova = Date.now();
let obnovaSnapshot = null;
async function obnovStav(duvod, { force = false } = {}) {
  if (document.visibilityState !== 'visible') return;
  if (loadingSnapshot) return loadingSnapshot;
  if (obnovaSnapshot) return obnovaSnapshot;
  if (!force && Date.now() - posledniObnova < 3000) return;
  posledniObnova = Date.now();
  obnovaSnapshot = api.state()
    .then((snimek) => {
      prijmiSnimek(snimek);
      // Stav se načetl: pokud ho předtím shodil jen neúspěšný dotaz a proud žije, je zase „připojeno“.
      if (state.connection === 'offline' && proud.zivy()) onConnection('live');
    })
    .catch((err) => {
      onConnection('offline');
      void duvod;
      // Dotaz selhal, ale živý proud může dál běžet a nový „hello“ by nepřišel – aplikace by
      // zůstala „offline“ navždy (chaos test 11. 11. 2026). Zkusí to proto sama znovu.
      naplanujZotaveni();
      throw err;
    })
    .finally(() => { obnovaSnapshot = null; });
  return obnovaSnapshot;
}
let zotaveni = null, zotaveniPokus = 0;
function naplanujZotaveni() {
  if (zotaveni) return;
  const ms = [2000, 4000, 8000, 15000][Math.min(zotaveniPokus++, 3)];
  zotaveni = setTimeout(() => {
    zotaveni = null;
    if (state.connection === 'live') { zotaveniPokus = 0; return; }
    proud.obnov();
    obnovStav('zotavení', { force: true }).then(() => { zotaveniPokus = 0; }).catch(() => {});
  }, ms);
}
function tichaObnova(duvod, options) {
  // Proud zavřený chybou serveru se při návratu do okna nebo obnovení sítě připojí hned.
  if (options?.force) proud.obnov();
  void obnovStav(duvod, options).catch(() => {});
}
// Native macOS okno se může vrátit do popředí, aniž by WebKit změnil visibility. Focus proto
// stahuje snapshot stejně jako návrat z uspání. Pravidelná pojistka chrání před tichým výpadkem
// EventSource, ale při běžícím proudu jen čte lokální API bez reloadu a bez ztráty rozpracované práce.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tichaObnova(tr('návrat do aplikace'), { force: true }); });
// Návrat do aplikace po delší době: zeptat se na novou verzi hned, ne až při příští pravidelné kontrole.
// Jen na tomto Macu (spárovaný telefon aktualizace nekontroluje) a nejvýš jednou za 5 minut.
let aktualizaceDotazAt = 0;
function zkontrolujAktualizaciPriNavratu() {
  if (document.visibilityState !== 'visible' || !state.updates || state.updates.status === 'disabled') return;
  const ted = Date.now();
  if (ted - Math.max(aktualizaceDotazAt, Number(state.updates.checkedAt) || 0) < 5 * 60e3) return;
  aktualizaceDotazAt = ted;
  api.checkUpdates().then((r) => { if (r?.updates) { state.updates = r.updates; renderUpdate(); } }).catch(() => {});
}
document.addEventListener('visibilitychange', zkontrolujAktualizaciPriNavratu);
window.addEventListener('focus', zkontrolujAktualizaciPriNavratu);
window.addEventListener('focus', () => tichaObnova(tr('okno znovu v popředí'), { force: true }));
window.addEventListener('online', () => tichaObnova(tr('obnovená síť'), { force: true }));
window.addEventListener('pageshow', (e) => { if (e.persisted) tichaObnova(tr('stránka z paměti'), { force: true }); });
setInterval(() => tichaObnova(tr('ověření aktuálnosti')), 30000);

navigate();
initMascotMotion();
initRobotBubliny();
initNaseptavac(vsechnyStitky);
setInterval(tickClock, 1000);
setInterval(tickLabels, 10000);
setInterval(() => emit('tick'), 30000);
// Po návratu k aplikaci nebo po dorolování dožene údaje hned, ať nikde nesvítí starý čas.
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(true); });
window.addEventListener('scrollend', () => tick(true));
