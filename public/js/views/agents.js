import { agentRobot, jmenoAgenta } from '../home-studio.js';
import { state, agentsList, taskRunCount, projectById } from '../state.js';
import { api } from '../api.js';
import { displayStatus, esc, fmtTok, rel, norm, shortPath, plural, timeHM, STATUS, modelPopis } from '../format.js';
import { glyph, PROVIDERS, pkey, ICON, ENV, envOf, jeCloud } from '../icons.js';
import { sessionTotal, needsYou, agentListRank, compareAgentsForList } from '../data.js';
import { fill, statusPill, emptyState, agentHref, toast, vetaStavu, infoTip, uctyAgentu, klicUctu, UCET_NEZJISTEN } from '../ui.js';
import { skladejCipy, zastavSkladani } from '../chips-skladani.js';

// Čip „+N“ na konci řady, do které se přebytek skládá (chips-skladani.js).
const DALSI = '<button class="chip chip--dalsi" type="button" data-dalsi hidden>+</button>';
import { pdot, projectTag, assignDialog } from '../projects-ui.js';
import { BEZ_PREPISU, bezPrepisu } from '../no-transcript.js';
import { tr, tomtoPocitaci, LOCALE } from '../i18n.js';
import { selectableSessions, selectionOutsideVisible, pruneSelection } from '../agent-bulk-selection.js';

// Řazení seznamu (vlastník 15. 11. 2026: „ať si to mohu lépe seřadit, třeba od nejnovějších“).
// Výchozí „Podle stavu“ drží nahoře agenty, kteří tě potřebují. Volba se pamatuje v tomto prohlížeči.
const RAZENI_KLIC = 'agenteeq:agenti:razeni';
const RAZENI = {
  stav: [() => tr('Podle stavu'), compareAgentsForList],
  nejnovejsi: [() => tr('Nejnovější aktivita'), (a, b) => (b.lastAt || 0) - (a.lastAt || 0)],
  nejstarsi: [() => tr('Nejstarší aktivita'), (a, b) => (a.lastAt || 0) - (b.lastAt || 0)],
  zalozeno: [() => tr('Naposledy založené'), (a, b) => (b.startedAt || b.lastAt || 0) - (a.startedAt || a.lastAt || 0)],
  tokeny: [() => tr('Nejvíc tokenů'), (a, b) => sessionTotal(b) - sessionTotal(a) || (b.lastAt || 0) - (a.lastAt || 0)],
  nazev: [() => tr('Název A–Z'), (a, b) => String(a.title || '').localeCompare(String(b.title || ''), LOCALE, { sensitivity: 'base', numeric: true }) || (b.lastAt || 0) - (a.lastAt || 0)],
};
const ulozeneRazeni = () => { try { const r = localStorage.getItem(RAZENI_KLIC); return RAZENI[r] ? r : 'stav'; } catch { return 'stav'; } };
const f = { status: 'all', source: 'all', providers: new Set(), q: '', project: 'all', ucet: 'all', selecting: false, selected: new Set(), razeni: ulozeneRazeni() };
const v = { el: null, visible: [], limit: Infinity, ceka: false, doplnuje: false };
// Po otevření obrazovky se vykreslí jen tolik řádků, kolik zaplní i vysoké okno (32 řádků je přes
// dvě okna); zbytek se doplní sloučením po dávkách, jedna dávka na snímek. Celý seznam naráz
// (140 řádků ≈ 3 500 uzlů) držel ve WebKitu první snímek po kliknutí přes 50 ms.
const PRVNI_DAVKA = 32;
const DAVKA = 36;
// Během nástupu má tabulka vlastní vrstvu. Doplnit do ní řádky uprostřed animace a po jejím konci
// celou přemalovat stálo ve WebKitu tři snímky přes 50 ms. První dávka proto přijde až po nástupu
// (styles.css: rise 480 ms se zpožděním 3 × 40 ms = 600 ms), nebo hned, jakmile se stránka pohne.
const DOPLNIT_PO_NASTUPU_MS = 700;

function naplanujDavku(el) {
  v.ceka = true;
  const konec = new AbortController();
  const krok = () => {
    konec.abort();
    if (v.el !== el || !v.ceka) return;
    v.ceka = false;
    v.limit += DAVKA;
    v.doplnuje = true;
    try { update(); } finally { v.doplnuje = false; }
  };
  if (v.limit === PRVNI_DAVKA && el.classList.contains('is-entering')) {
    setTimeout(krok, DOPLNIT_PO_NASTUPU_MS);
    addEventListener('scroll', krok, { once: true, passive: true, signal: konec.signal });
    return;
  }
  // Další dávka po vykresleném snímku (rAF + úkol). Skryté okno rAF nevolá – pojistka časovačem;
  // krok se provede jen jednou.
  requestAnimationFrame(() => setTimeout(krok, 0));
  setTimeout(krok, 150);
}

const SEGMENTS = [
  ['all', tr('Vše')],
  ['needs_input', tr('Potřebuje tebe')],
  ['failed', tr('Selhalo')],
  ['limited', tr('Na limitu')],
  ['working', tr('Pracuje')],
  ['observed', tr('Detekované procesy')],
  ['waiting', tr('Čeká na zadání')],
  ['idle', tr('Nečinné')],
  ['archived', tr('Archiv')],
];

const matchStatus = (s, st) => (st === 'all' ? true : st === 'needs_input' ? needsYou(s) : displayStatus(s) === st);

// Aplikace, které Agenteeq umí přepnout do popředí (server má pevný seznam v src/openers.js).
const PREPNUTELNE = new Set(['claude-desktop', 'chatgpt', 'codex-app', 'cursor', 'vscode', 'ms-copilot', 'perplexity', 'grok', 'lmstudio', 'ollama']);

// Aplikace, které na tomto Macu běží, ale svoje konverzace nikam neukládají. Dřív se v seznamu
// vůbec neobjevily, takže to vypadalo, že Agenteeq agenta „nezaregistroval". Teď je vidět, že běží,
// i to, proč u nich nemůže být přepis – a co s tím jde udělat.

// Konverzace v prohlížeči (Gemini, ChatGPT, Claude.ai, Perplexity, Grok, Copilot, Qwen) vidí
// Agenteeq výhradně přes rozšíření – do stránky v prohlížeči se odjinud dostat nedá. Dokud
// rozšíření nikdy nic neposlalo, musí to aplikace říct: mlčet a tvářit se, že nic neběží, je
// k nerozeznání od chyby. Je to nápověda, ne běžící položka – proto vlastní karta mimo seznam
// „Běží na …, ale bez přepisu“ a mimo jeho počet.
function webBezRozsireniHtml() {
  const web = (state.connectors || []).find((c) => c.id === 'web');
  if (!web || web.state !== 'missing') return '';
  return `<aside class="card pad runtime-note runtime-web" aria-labelledby="rt-web-h">
    <span class="icon-tile">${ICON.cloud}</span>
    <b id="rt-web-h" class="eyebrow--tip">${tr('Konverzace v prohlížeči se nesledují')}${infoTip(`${tr('Chaty z ChatGPT, Claude.ai, Gemini a dalších webových služeb sleduje rozšíření pro Chrome.')} ${tr('Rozšíření zatím neposlalo žádná data.')}`)}</b>
    <a class="btn btn--sm" href="#/nastaveni" data-karta="extension">${tr('Nastavit rozšíření')}</a>
  </aside>`;
}

function bezPrepisuHtml(sessions, sledovane = false) {
  const moje = new Set((state.detekce?.moje || []).map((n) => n.id));
  const jeSledovaneOkno = (r) => r.id.startsWith('pwa-') && moje.has(r.id);
  const bezi = (state.runtimes || []).filter((r) => r.running && bezPrepisu(r.id, sessions) && jeSledovaneOkno(r) === sledovane);
  const lokalni = sledovane ? [] : state.localAgents || [];
  const web = sledovane || (state.detekce?.moje || []).some((n) => n.id.startsWith('pwa-') &&
    (state.runtimes || []).some((r) => r.id === n.id && r.running)) ? '' : webBezRozsireniHtml();
  const pocet = bezi.length + lokalni.length;
  if (!pocet) return web;
  const doba = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)} h ${Math.floor((sec % 3600) / 60)} min` : `${Math.max(1, Math.floor(sec / 60))} min`);
  const heading = sledovane ? tr('Sledované webové aplikace právě běží') : tr('Běží na {0}, ale bez přepisu', tomtoPocitaci());
  return `<section class="card pad runtime-note" aria-labelledby="${sledovane ? 'rt-tracked-h' : 'rt-h'}">
    <div class="sec-head"><h2 id="${sledovane ? 'rt-tracked-h' : 'rt-h'}">${heading}</h2><span class="muted small">${pocet} ${plural(pocet, 'položka', 'položky', 'položek')}</span></div>
    <ul class="runtime-list">${bezi.map((r) => {
    const i = BEZ_PREPISU[r.id];
    const webSessions = r.id.startsWith('pwa-')
      ? sessions.filter((s) => s.connector === 'web' && s.app === r.name.replace(/ \(web\)$/, '')) : [];
    const konverzaci = webSessions.length || (!r.id.startsWith('pwa-')
      ? sessions.filter((s) => pkey(s.provider) === pkey(r.provider)).length : 0);
    const odkaz = webSessions.length === 1
      ? { href: agentHref(webSessions[0].id), text: tr('Otevřít konverzaci') } : i.odkaz;
    return `<li>
        <span class="icon-tile">${glyph({ runtime: r.id, provider: r.provider })}<i class="status-dot status-working"></i></span>
        <div class="runtime-main">
          <b>${esc(r.name)}</b>
          <span class="muted small">${r.id.startsWith('pwa-') ? tr('otevřeno') : tr('běží')} ${doba(r.od ? (Date.now() - r.od) / 1000 : 0)}${r.processes > 1 ? ` · ${r.processes} ${plural(r.processes, 'proces', 'procesy', 'procesů')}` : ''}${konverzaci ? ` · ${r.id.startsWith('pwa-') ? tr('{0} {1} v této službě', konverzaci, plural(konverzaci, 'konverzace', 'konverzace', 'konverzací')) : tr('{0} {1} od stejného poskytovatele', konverzaci, plural(konverzaci, 'konverzace', 'konverzace', 'konverzací'))}` : ''}</span>
          <p class="small">${esc(i.duvod)}</p>
          <p class="small muted">${esc(i.rada)}</p>
        </div>
        <div class="runtime-actions">
          ${PREPNUTELNE.has(r.id) ? `<button class="btn btn--sm btn--primary" type="button" data-focus-runtime="${esc(r.id)}">${ICON.open}${tr('Přepnout do aplikace')}</button>` : ''}
          <a class="btn btn--sm" href="${esc(odkaz.href)}"${odkaz.karta ? ` data-karta="${esc(odkaz.karta)}"` : ''}>${esc(odkaz.text)}</a>
        </div>
      </li>`;
  }).join('')}${lokalni.map(lokalniHtml).join('')}</ul>
  </section>${web}`;
}

// Detekovaný lokální agent – od vlastního modelu z Hugging Face po ComfyUI. U rozpoznaných podle
// heuristiky říkáme narovinu, že je to odhad z běžícího procesu a že u nich Agenteeq neumí víc.
function lokalniHtml(a) {
  const jistota = a.confidence === 'vysoká';
  const detaily = [
    a.model ? `model ${a.model}` : '',
    a.port ? `port ${a.port}` : '',
    a.processes > 1 ? `${a.processes} ${plural(a.processes, 'proces', 'procesy', 'procesů')}` : '',
    typeof a.cpu === 'number' ? `CPU ${String(a.cpu).replace('.', ',')} %` : '',
  ].filter(Boolean).join(' · ');
  return `<li>
    <span class="icon-tile">${glyph({ provider: 'local' })}<i class="status-dot status-working"></i></span>
    <div class="runtime-main">
      <div class="custom-agent-head"><b>${esc(a.name)}</b><span class="badge${jistota ? '' : ' badge--beta'}">${jistota ? tr('Lokální model') : tr('Vlastní / neznámý')}</span></div>
      ${detaily ? `<span class="muted small">${esc(detaily)}</span>` : ''}
      ${a.note ? `<p class="small muted">${esc(a.note)}</p>` : ''}
    </div>
    ${a.port ? `<a class="btn btn--sm" href="#/nastaveni" data-karta="custom">${tr('Přidat jako agenta')}</a>` : '<span></span>'}
  </li>`;
}
const matchProject = (s) => (f.project === 'all' ? true : f.project === 'none' ? !s.projectId : s.projectId === f.project);
function applyQuery(q) {
  if (!q) return;
  const st = q.get('stav');
  if (st && SEGMENTS.some(([k]) => k === st)) f.status = st;
  const p = q.get('poskytovatel');
  if (p && PROVIDERS[p]) f.providers = new Set([p]);
  const src = q.get('zdroj');
  if (src === 'web' || src === 'local') f.source = src;
  const ucet = q.get('ucet');
  if (ucet) f.ucet = ucet;
  const proj = q.get('projekt');
  if (proj === 'bez') f.project = 'none';
  else if (proj) f.project = proj;
}

// Neznámý model je v tabulce pomlčka ve vlastním sloupci. Na kartě stojí hned za aplikací a
// osamocená pomlčka („Codex –“) tam vypadá jako useknutý text – karta ji proto skryje.
function modelCell(s) {
  const text = modelPopis(s.model) || (s.proces ? tr('proces bez přepisu') : s.source === 'web' ? 'web' : '');
  return text ? `<small>${esc(text)}</small>` : '<small class="cell-empty">–</small>';
}

// Služba se pozná podle loga, ne podle slova (vlastník, 23. 10. 2026): logo aplikace/služby a vedle
// lidský název modelu. Plný název aplikace i přesné id modelu zůstávají v popisku a pro čtečky.
function appCell(s) {
  const popis = [s.app, s.model].filter(Boolean).join(' · ');
  return `<span class="cell-app" title="${esc(popis)}"><span class="cell-logo">${glyph(s)}</span><span class="sr-only">${esc(s.app)}</span>${modelCell(s)}</span>`;
}

function rowHtml(s, kresba) {
  let sub;
  // Tečka a text jsou jeden prvek: v kartě se podpis zalamuje a samostatná tečka by zůstala
  // viset za čipem projektu, zatímco text by odjel na další řádek.
  if (s.status === 'working') sub = `<span class="sub-live"><span class="live-dot" aria-hidden="true"></span><span>${esc(vetaStavu(s))}</span></span>`;
  else if (needsYou(s) || s.status === 'failed' || s.status === 'limited') sub = `<span class="sub-alert">${esc(s.reason)}</span>`;
  // Tento záznam není ověřená konverzace: z procesu samého nepoznáme, jestli jde o hlavního
  // nebo pomocného agenta. Složka proto zůstává jen kontextem, nikdy názvem konverzace.
  else if (s.proces) sub = `${esc(tr('PID {0} · od {1} · bez přepisu', s.proces.pid, timeHM(s.proces.od)))}${s.cwd ? ` · <code>${esc(shortPath(s.cwd))}</code>` : ''}`;
  // Čekání, které nedoběhlo (tah jen vypršel, agent zatím neodpověděl), se od hotového liší větou z modelu.
  else if (s.status === 'waiting' && !s.done && s.reason) sub = `${esc(s.reason)}${s.cwd || s.url ? ` · <code>${esc(shortPath(s.cwd) || s.url)}</code>` : ''}`;
  else if (s.cwd || s.url) sub = `<code>${esc(shortPath(s.cwd) || s.url)}</code>`;
  else sub = '';
  const progress = s.progress?.total ? `<span class="row-progress" aria-label="${s.progress.done} ${tr('z {0} úkolů', s.progress.total)}"><i style="width:${((s.progress.done / s.progress.total) * 100).toFixed(1)}%"></i></span>` : '';
  const total = sessionTotal(s);
  const tag = f.project === 'all' ? projectTag(s) : '';
  const runs = taskRunCount(s);
  const cells = `
    <span class="cell-title"><b>${esc(s.title)}</b><span class="cell-sub">${tag}${runs > 1 ? `<span class="badge">${runs} ${tr('spuštění')}</span>` : ''}${sub}</span>${progress}</span>
    ${appCell(s)}
    <span class="cell-status">${statusPill(s)}</span>
    <span class="cell-num">${total ? `${fmtTok(total)} <span class="cell-unit">${tr('tokenů')}</span>` : '–'}</span>
    <span class="cell-time" data-ago="${s.lastAt}">${rel(s.lastAt)}</span>`;
  if (f.selecting && !s.proces) {
    const checked = f.selected.has(s.id);
    return `<label class="row row--select${checked ? ' is-selected' : ''}" draggable="true" data-session-drag="${esc(s.id)}" data-key="${esc(s.id)}">
      <span class="icon-tile icon-tile--check"><input type="checkbox" data-select-session value="${esc(s.id)}"${checked ? ' checked' : ''} aria-label="${tr('Vybrat')} ${esc(s.title)}"></span>${cells}<span></span>
    </label>`;
  }
  const env = envOf(s);
  return `<a class="row" href="${agentHref(s.id)}" data-session-drag="${esc(s.id)}" data-key="${esc(s.id)}">
    <span class="icon-tile agent-robot-tile">${kresba}<span class="agent-jmeno">${esc(jmenoAgenta(s))}</span><i class="status-dot status-${esc(s.status)}"></i><span class="env-badge" title="${esc(env.label)}">${env.icon}<span class="sr-only">${env.label}</span></span></span>${cells}${ICON.chev}
  </a>`;
}

function mount(el, _params, query) {
  v.el = el;
  v.limit = PRVNI_DAVKA;
  v.ceka = false;
  applyQuery(query);
  el.innerHTML = `
    <div class="toolbar toolbar--filtry" data-enter style="--i:1" data-jen-s-agenty>
      <div class="seg" role="group" aria-label="${tr('Filtrovat podle stavu')}" data-region="seg"></div>
      <label class="select razeni"><span class="sr-only">${tr('Seřadit agenty')}</span><select data-razeni>${Object.entries(RAZENI).map(([k, [label]]) => `<option value="${k}"${f.razeni === k ? ' selected' : ''}>${esc(label())}</option>`).join('')}</select></label>
    </div>
    <div class="filtry card" data-enter style="--i:2" data-jen-s-agenty>
      <div class="filtry-rada">
        <span class="filtry-popis" id="ag-f-zdroj">${tr('Zdroj')}</span>
        <div class="chips chips--rada chips--sklada" role="group" aria-labelledby="ag-f-zdroj" data-region="source"></div>
        <label class="search-field">${ICON.search}<span class="sr-only">${tr('Hledat agenta')}</span><input type="search" data-q placeholder="${tr('Hledat agenta…')}" title="${tr('Hledá v názvu, projektu, větvi, modelu, aplikaci i posledním zadání')}" autocomplete="off"></label>
      </div>
      <div class="filtry-rada" data-region="sluzby-rada">
        <span class="filtry-popis" id="ag-f-sluzba">${tr('Služba')}</span>
        <div class="chips chips--rada chips--sklada" role="group" aria-labelledby="ag-f-sluzba" data-region="chips"></div>
      </div>
      <div class="filtry-rada">
        <span class="filtry-popis" id="ag-f-ucet">${tr('Účet')}</span>
        <div class="chips chips--rada chips--sklada" role="group" aria-labelledby="ag-f-ucet" data-region="ucty"></div>
      </div>
      <div class="filtry-rada">
        <span class="filtry-popis" id="ag-f-projekt">${tr('Projekt')}</span>
        <div class="chips chips--rada chips--sklada" role="group" aria-labelledby="ag-f-projekt" data-region="projects"></div>
    <button class="btn btn--primary agent-select-toggle" type="button" data-select-toggle aria-pressed="false"><span data-region="select-icon">${ICON.check}</span><span data-region="select-label">${tr('Vybrat konverzace')}</span></button>
      </div>
    </div>
    <div data-enter style="--i:3" data-region="tracked-runtimes"></div>
    <div class="card table" data-enter style="--i:3" data-region="table"></div>
    <div data-enter style="--i:4" data-region="runtimes"></div>
    <div class="selbar" data-region="selbar" role="region" aria-label="${tr('Hromadné akce')}"></div>`;
  const input = el.querySelector('[data-q]');
  input.value = f.q;
  input.addEventListener('input', () => {
    f.q = input.value;
    update();
  });
  el.addEventListener('change', (e) => {
    const razeni = e.target.closest('[data-razeni]');
    if (razeni) {
      f.razeni = RAZENI[razeni.value] ? razeni.value : 'stav';
      try { localStorage.setItem(RAZENI_KLIC, f.razeni); } catch { /* bez úložiště jen pro tuto relaci */ }
      update();
      return;
    }
    const cb = e.target.closest('[data-select-session]');
    if (!cb) return;
    if (cb.checked) f.selected.add(cb.value);
    else f.selected.delete(cb.value);
    update();
  });
  el.addEventListener('click', async (e) => {
    const focus = e.target.closest('[data-focus-runtime]');
    if (focus) {
      focus.disabled = true;
      try {
        const r = await api.focusRuntime(focus.dataset.focusRuntime);
        if (r.dry) toast(tr('Zkušební režim: {0} se nepřepnul', r.label), { tone: 'info' });
      } catch (err) {
        toast(err.message, { tone: 'err' });
      } finally {
        focus.disabled = false;
      }
      return;
    }
    const st = e.target.closest('[data-status-filter]');
    if (st) { f.status = st.dataset.statusFilter; update(); return; }
    const src = e.target.closest('[data-source-filter]');
    if (src) { f.source = src.dataset.sourceFilter; update(); return; }
    const pf = e.target.closest('[data-project-filter]');
    if (pf) { f.project = pf.dataset.projectFilter; update(); return; }
    const uc = e.target.closest('[data-ucet-filter]');
    if (uc) { f.ucet = uc.dataset.ucetFilter; update(); return; }
    const p = e.target.closest('[data-provider-filter]');
    if (p) {
      const k = p.dataset.providerFilter;
      if (f.providers.has(k)) f.providers.delete(k);
      else f.providers.add(k);
      update();
      return;
    }
    if (e.target.closest('[data-select-toggle]')) {
      if (f.selecting) {
        f.selecting = false;
        f.selected.clear();
      } else f.selecting = true;
      update();
      return;
    }
    const bulk = e.target.closest('[data-bulk]');
    if (bulk) {
      if (bulk.dataset.bulk === 'all') selectableSessions(v.visible).forEach((s) => f.selected.add(s.id));
      else if (bulk.dataset.bulk === 'none') f.selected.clear();
      else if (bulk.dataset.bulk === 'assign' && f.selected.size) {
        const r = await assignDialog([...f.selected]);
        if (r) { f.selected.clear(); f.selecting = false; }
      }
      update();
      return;
    }
    if (e.target.closest('[data-clear]')) {
      Object.assign(f, { status: 'all', source: 'all', providers: new Set(), q: '', project: 'all', ucet: 'all' });
      input.value = '';
      update();
    }
  });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !f.selecting) return;
    e.preventDefault();
    f.selecting = false;
    f.selected.clear();
    update();
    el.querySelector('[data-select-toggle]')?.focus();
  });
}

// Seznam agentů se při živé události slučuje, nepřepisuje (ui.js#sloucit): řádky drží najetí,
// kotvu posouvání i obrázky a mění se jen to, co se opravdu změnilo.
// Dávka doplněných řádků pod oknem se neměří pro dojezd – nic z ní se v okně nepohnulo.
// Dávka jen prodlužuje seznam: připojí se nové řádky, dřívější se znovu nerozebírají.
const zivy = (el, name, html, radky = null) => fill(el, name, html, { sloucit: true, radky, presun: name === 'table' && !v.doplnuje, pripojit: name === 'table' && v.doplnuje });

function update() {
  const el = v.el;
  if (!el) return;
  const all = agentsList();
  const sledovaneWeby = new Set((state.detekce?.moje || []).filter((n) => n.id.startsWith('pwa-')).map((n) => n.id));
  const beziSledovanyWeb = (state.runtimes || []).some((r) => r.running && sledovaneWeby.has(r.id));
  // Filtry nad prázdným seznamem nemají co filtrovat – devět nul ve stavech by vypadalo jako data.
  for (const n of el.querySelectorAll('[data-jen-s-agenty]')) n.hidden = !all.length;
  if (f.project !== 'all' && f.project !== 'none' && !projectById(f.project)) f.project = 'all';
  // Účet, který mezitím zmizel (odhlášení), nesmí nechat seznam prázdný bez viditelného filtru.
  const ucty = uctyAgentu(state.spend);
  if (f.ucet !== 'all' && f.ucet !== UCET_NEZJISTEN && !ucty.some((u) => u.id === f.ucet)) f.ucet = 'all';
  if (!ucty.length) f.ucet = 'all';
  // Každé slovo dotazu musí sedět někde v agentovi (pořadí nehraje roli): „atlas portál“ najde
  // „navigace klientského portálu“ v projektu Studio Atlas. Prohledává i plný název a poslední zadání.
  const q = norm(f.q.trim()).split(/\s+/).filter(Boolean);
  // Zdroj, poskytovatel a hledání platí i pro počty u projektů – jsou to nadřazené filtry.
  const matchFacets = (s) =>
    (f.source === 'all' || (f.source === 'web' ? jeCloud(s) : !jeCloud(s)))
    && (!f.providers.size || f.providers.has(pkey(s.provider)))
    && (!q.length || ((text) => q.every((w) => text.includes(w)))(norm([s.title, s.fullTitle, s.lastPrompt, s.project, s.cwd, s.app, s.model, s.branch, s.repo, s.url, STATUS[displayStatus(s)]?.label, projectById(s.projectId)?.name].join(' '))));
  const bezUctu = all.filter(matchFacets);
  const scoped = f.ucet === 'all' ? bezUctu : bezUctu.filter((s) => klicUctu(s, ucty) === f.ucet);
  const base = scoped.filter(matchProject);

  // Detekované procesy: „0“ smí stát jen tam, kde výpis procesů opravdu proběhl. Vypnuté sledování
  // segment skryje; selhání zjišťování ukáže pomlčku s vysvětlením – „nepodařilo se zjistit“ není „nic“.
  const proc = (state.connectors || []).find((c) => c.id === 'processes');
  const procesy = proc?.state === 'connected' ? 'ok' : proc?.state === 'error' ? 'nevim' : 'vypnuto';
  zivy(el, 'seg', SEGMENTS.map(([k, label]) => {
    const count = base.filter((s) => matchStatus(s, k)).length;
    if (k === 'observed' && !count && procesy !== 'ok' && f.status !== 'observed') {
      return procesy === 'nevim'
        ? `<button type="button" data-status-filter="${k}" aria-pressed="false" title="${esc(tr('Nepodařilo se zjistit, co na {0} běží.', tomtoPocitaci()))}">${label}<span class="count">–</span></button>`
        : '';
    }
    return `<button type="button" data-status-filter="${k}" aria-pressed="${f.status === k}"${k === 'needs_input' && count ? ' class="has-alert"' : ''}>${label}<span class="count">${count}</span></button>`;
  }).join(''));
  zivy(el, 'source', [['all', tr('Všechny zdroje'), ''], ['local', ENV.local.short, ENV.local.icon], ['web', ENV.cloud.short, ENV.cloud.icon]]
    .map(([k, label, icon]) => `<button class="chip" type="button" data-source-filter="${k}" aria-pressed="${f.source === k}">${icon}${label}</button>`).join('') + DALSI);
  skladejCipy(el.querySelector('[data-region="source"]'));
  const present = Object.keys(PROVIDERS).filter((p) => all.some((s) => pkey(s.provider) === p));
  zivy(el, 'chips', present
    .map((p) => `<button class="chip" type="button" data-provider-filter="${p}" aria-pressed="${f.providers.has(p)}">${glyph(p)}${esc(PROVIDERS[p].label)}</button>`).join('') + (present.length ? DALSI : ''));
  skladejCipy(el.querySelector('[data-region="chips"]'));

  // Řada s účty je vidět, jen když je v některé službě přihlášený víc než jeden (jinak nic nerozlišuje).
  const naUctu = (k) => bezUctu.filter((s) => klicUctu(s, ucty) === k).length;
  const nezjisteno = naUctu(UCET_NEZJISTEN);
  const cipUctu = (k, obsah, count, title) => `<button class="chip" type="button" data-ucet-filter="${esc(k)}" title="${esc(title)}" aria-pressed="${f.ucet === k}">${obsah}<span class="count">${count}</span></button>`;
  zivy(el, 'ucty', ucty.length
    ? `<button class="chip" type="button" data-ucet-filter="all" aria-pressed="${f.ucet === 'all'}">${tr('Všechny')}</button>`
      + ucty.map((u) => cipUctu(u.id, `${glyph(u.provider)}<span class="chip-text">${esc([u.plan.replace(/^(Claude|ChatGPT) /, ''), u.tag].filter(Boolean).join(' · '))}</span>`, naUctu(u.id), `${PROVIDERS[pkey(u.provider)]?.label || ''} · ${u.tag}`)).join('')
      + (nezjisteno || f.ucet === UCET_NEZJISTEN ? cipUctu(UCET_NEZJISTEN, tr('Účet nezjištěn'), nezjisteno, tr('Konverzace služeb s více účty, u kterých se účet nepodařilo ověřit.')) : '')
      + DALSI
    : '');
  skladejCipy(el.querySelector('[data-region="ucty"]'));

  const projects = state.projects.items.filter((p) => !p.archived || p.id === f.project);
  const countIn = (pid) => scoped.filter((s) => s.projectId === pid).length;
  const noneCount = scoped.filter((s) => !s.projectId).length;
  // Nápověda k přetažení je u čipů, na které se táhne (title), ne jako volný text na konci řádku:
  // ten se na užším okně zalamoval pod čipy a rozbíjel řádek filtrů na dvě výšky.
  const tahni = esc(tr('Konverzaci přetáhni na projekt'));
  zivy(el, 'projects', projects.length
    ? `<button class="chip" type="button" data-project-filter="all" aria-pressed="${f.project === 'all'}">${tr('Všechny')}</button>
      ${projects.map((p) => `<button class="chip" type="button" data-project-filter="${esc(p.id)}" data-project-drop="${esc(p.id)}" title="${tahni}" aria-pressed="${f.project === p.id}">${pdot(p)}<span class="chip-text">${esc(p.name)}</span><span class="count">${countIn(p.id)}</span></button>`).join('')}
      <button class="chip" type="button" data-project-filter="none" data-project-drop="__none" title="${tahni}" aria-pressed="${f.project === 'none'}">${tr('Bez projektu')}<span class="count">${noneCount}</span></button>
      ${DALSI}`
    : `<a class="chip" href="#/projekty">${ICON.plus}${tr('Založit projekt')}</a>`);
  // Projektů bývá víc, než se vejde: řada se nikdy neposouvá ani nezvyšuje, přebytek je v „+N“.
  skladejCipy(el.querySelector('[data-region="projects"]'));
  zivy(el, 'select-label', f.selecting ? tr('Ukončit výběr') : tr('Vybrat konverzace'));
  zivy(el, 'select-icon', f.selecting ? ICON.close : ICON.check);
  const selectToggle = el.querySelector('[data-select-toggle]');
  selectToggle?.setAttribute('aria-pressed', String(f.selecting));
  selectToggle?.classList.toggle('agent-select-toggle--active', f.selecting);

  const list = base.filter((s) => matchStatus(s, f.status)).sort(RAZENI[f.razeni]?.[1] || compareAgentsForList);
  // A grid cannot preserve the card under the pointer by vertical scrolling alone.
  // Keep existing slots during live updates below the filters; explicit filter changes re-sort.
  const filterKey = JSON.stringify([f.status, f.source, [...f.providers], f.q, f.project, f.ucet, f.razeni]);
  const table = el.querySelector('[data-region="table"]');
  if (v.filterKey === filterKey && table?.getBoundingClientRect().top < 0) {
    const positions = new Map([...table.querySelectorAll('[data-key]')].map((node, i) => [node.dataset.key, i]));
    // Pozici při scrollu zachovávej jen uvnitř skupiny, nikdy přes prioritu stavu (u řazení podle
    // stavu); u ostatních řazení drž pořadí na obrazovce, nové karty přibudou na konec.
    const skupina = f.razeni === 'stav' ? agentListRank : () => 0;
    list.sort((a, b) => skupina(a) - skupina(b)
      || (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity));
  }
  v.filterKey = filterKey;
  v.visible = list;
  pruneSelection(f.selected, all);
  if (!list.length) table?.classList.remove('table--roboti');
  if (!all.length) {
    zivy(el, 'table', emptyState({
      title: beziSledovanyWeb ? tr('Zatím žádná webová konverzace') : tr('Zatím tu nejsou žádní agenti'),
      text: beziSledovanyWeb
        ? tr('Běžící aplikace je uvedená výše. Konverzace se objeví, až rozšíření odešle její stav.')
        : esc(tr('Agenteeq je najde sám, jakmile na {0} poběží Claude Code, Codex nebo Cursor. Nebo spusť prvního rovnou odsud.', tomtoPocitaci())),
      action: beziSledovanyWeb
        ? ''
        : `<div class="empty-actions"><button class="btn btn--primary" type="button" data-nav-action="launch">${ICON.spark}${tr('Spustit agenta')}</button><a class="btn" href="#/nastaveni" data-karta="connectors">${tr('Zkontrolovat zdroje dat')}</a></div>`,
    }));
  } else if (!list.length) {
    zivy(el, 'table', emptyState({
      title: tr('Tomuto filtru neodpovídá žádný agent'),
      text: tr('Zkus jiný stav, zdroj, poskytovatele, účet nebo projekt.'),
      action: `<button class="btn" type="button" data-clear>${tr('Zrušit filtry')}</button>`,
    }));
  } else {
    const radky = list.slice(0, v.limit);
    // Karty s robotem (mřížka) poznají styly podle třídy, ne podle `.table:has(.agent-robot-tile)`:
    // ten závisel na celém obsahu tabulky, takže každé vložení řádku přepočítalo styly všech karet
    // (35–53 ms na dávku u 140 agentů). V režimu výběru jsou řádky bez robota a mřížka se vypíná.
    table?.classList.toggle('table--roboti', radky.some((s) => !(f.selecting && !s.proces)));
    const hlava = `<div class="row row-head" aria-hidden="true"><span></span><span>${tr('Agent')}</span><span>${tr('Aplikace a model')}</span><span>${tr('Stav')}</span><span class="cell-num">${tr('Tokeny')}</span><span class="cell-time">${tr('Aktivita')}</span><span></span></div>`;
    const seznam = radky.map((s) => { const kresba = agentRobot(s); return [s.id, rowHtml(s, kresba), kresba]; });
    zivy(el, 'table', hlava + seznam.map(([, html]) => html).join(''), { pred: hlava, seznam });
    if (list.length > v.limit && !v.ceka) naplanujDavku(el);
    else if (list.length <= v.limit) v.limit = Infinity;
  }

  zivy(el, 'tracked-runtimes', bezPrepisuHtml(all, true));
  zivy(el, 'runtimes', bezPrepisuHtml(all));

  const n = f.selected.size;
  const skippedByFilter = selectionOutsideVisible(f.selected, list);
  const selectable = selectableSessions(list);
  zivy(el, 'selbar', f.selecting
    ? `<div class="selbar-inner"><span><b>${n}</b> ${plural(n, 'vybraná', 'vybrané', 'vybraných')}</span>
        ${skippedByFilter ? `<span class="selbar-note">${tr('{0} mimo aktuální filtr', skippedByFilter)}</span>` : ''}
        <button class="btn btn--sm btn--on-dark" type="button" data-bulk="all"${selectable.length ? '' : ' disabled'}>${tr('Vybrat vše ({0})', selectable.length)}</button>
        ${n ? `<button class="btn btn--sm btn--on-dark" type="button" data-bulk="none">${tr('Zrušit výběr')}</button>` : ''}
        <button class="btn btn--sm btn--light" type="button" data-bulk="assign"${n ? '' : ' disabled'}>${ICON.folder}${tr('Zařadit do projektu')}<span class="selbar-count">${n}</span></button></div>`
    : '');
}

export default {
  id: 'agenti',
  title: tr('Agenti'),
  mount,
  update,
  query(q) {
    applyQuery(q);
    update();
  },
  unmount: () => {
    zastavSkladani(v.el);
    v.el = null;
    v.limit = Infinity;
    v.ceka = false;
    f.selecting = false;
    f.selected.clear();
  },
};
