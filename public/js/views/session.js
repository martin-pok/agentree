import { rozhodnutiPro, tlacitkaRozhodnuti, podrobnostiRozhodnuti } from '../rozhodnuti-data.js';
import { agentRobot } from '../home-studio.js';
import { editAgentAppearance } from '../agent-appearance.js';
import { state, emit } from '../state.js';
import { api } from '../api.js';
import { esc, fmtTok, rel, dateTime, dur, shortPath, plural, timeHM, hourTs, H } from '../format.js';
import { glyph, pkey, ICON } from '../icons.js';
import { miniBars, tokenBreakdown } from '../charts.js';
import { fill, statusPill, kindLabel, howToAnswer, vedeKOdpovedi, limitGauges, openButtons, toast, vetaStavu, otazkyHtml, emptyState, sTipem, ucetAgenta } from '../ui.js';
import { sessionTotal, chartColor } from '../data.js';
import { projectById } from '../state.js';
import { GRIP, applyOrder, saveOrder } from '../layout-prefs.js';
import { enableReorder } from '../reorder.js';
import { pdot, projectHref, assignDialog } from '../projects-ui.js';
import { tr, LOCALE, tomtoPocitaci, tvemPocitaci } from '../i18n.js';
import { explainActivity, sessionHelpers, runningHelpers, backgroundTaskRows, explainBackground, mountActivityTips } from '../session-activity.js';
import { ze } from '../predlozky.js';
import { modifikator, MOD } from '../system.js';

const v = { id: null, el: null, quoteOpen: false, rendered: new Map(), follow: true, loading: false, browsing: false, onDocPointer: null, odpoved: null, odpovedStav: null, odpovedZnovu: null };
const MAX_RENDERED = 400;

// Bezpečný "markdown-lite": nejdřív escapovat, pak přidat jen kód, zvýraznění a odkazy http(s).
function md(text) {
  return String(text || '')
    .split('```')
    .map((part, i) => {
      if (i % 2) {
        const nl = part.indexOf('\n');
        const code = nl >= 0 && /^[\w+.-]*$/.test(part.slice(0, nl).trim()) ? part.slice(nl + 1) : part;
        return `<pre><code>${esc(code.replace(/\n$/, ''))}</code></pre>`;
      }
      let h = esc(part);
      h = h.replace(/`([^`\n]+)`/g, '<code>$1</code>');
      h = h.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
      h = h.replace(/(^|[\s(])(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
      h = h.replace(/^#{1,6}\s+(.+)$/gm, '<span class="md-h">$1</span>');
      return h.replace(/\n/g, '<br>');
    })
    .join('');
}

const firstLine = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 220);
const isLong = (t) => String(t || '').includes('\n') || String(t || '').length > 220;

// mcp__Claude_Browser__preview_logs → „Claude Browser · preview logs“
function toolLabel(name) {
  // Otázka agenta není technický krok: místo jména nástroje stejný popisek jako na kartě rozhodnutí.
  if (name === 'AskUserQuestion') return kindLabel('question');
  const n = String(name || tr('Nástroj'));
  if (!n.startsWith('mcp__')) return n;
  const parts = n.split('__').slice(1).map((p) => p.replace(/^plugin_/, '').replace(/_/g, ' ').trim()).filter(Boolean);
  return parts.length > 1 ? `${parts[0]} · ${parts.slice(1).join(' ')}` : parts[0] || 'MCP';
}

function explainButton(label, explanation, css = '') {
  return `<button type="button" class="activity-explain ${css}" data-activity-explanation="${esc(explanation)}">${esc(label)}</button>`;
}

function entryClass(e) {
  return `msg msg--${e.role}${e.status === 'error' ? ' is-error' : ''}`;
}

function entryHtml(e) {
  const time = `<time class="msg-time" datetime="${new Date(e.at).toISOString()}">${timeHM(e.at)}</time>`;
  switch (e.role) {
    case 'user':
      return `<div class="msg-head"><span class="msg-who">${tr('Ty')}</span>${time}</div><div class="msg-body md">${md(e.text)}</div>`;
    case 'assistant':
      return `<div class="msg-head"><span class="msg-who">${tr('Agent')}</span>${time}</div><div class="msg-body md">${md(e.text)}</div>`;
    case 'tool':
      if (e.questions?.length) return questionsHtml(e, time);
      return `<div class="tool-line"><button type="button" class="activity-explain activity-explain--tool" data-activity-explanation="${esc(explainActivity(e.tool, e.text))}"><span class="tool-name">${esc(toolLabel(e.tool))}</span><span class="tool-text">${esc(firstLine(e.text))}</span></button>${time}</div>${isLong(e.text) ? `<details><summary>${tr('Celý vstup')}</summary><pre>${esc(e.text)}</pre></details>` : ''}`;
    case 'result':
      return `<div class="tool-line result">${e.status === 'error' ? ICON.close : ICON.check}<span class="tool-text">${esc(firstLine(e.text) || tr('Hotovo'))}</span></div>${isLong(e.text) ? `<details><summary>${tr('Výstup')}</summary><pre>${esc(e.text)}</pre></details>` : ''}`;
    case 'error':
      return `<div class="msg-sys">${ICON.alert}<span>${esc(e.text)}</span>${time}</div>`;
    default:
      return `<div class="msg-sys"><span>${esc(e.text)}</span>${time}</div>`;
  }
}

// Otázka agenta (AskUserQuestion): popisek „Ptá se tě“ a pod ním otázky i s možnostmi (ui.js#otazkyHtml).
function questionsHtml(e, time) {
  return `<div class="tool-line"><span class="tool-name" title="${esc(e.tool || '')}">${esc(toolLabel(e.tool))}</span>${time}</div>${otazkyHtml(e.questions)}`;
}

function progressHtml(p) {
  const pct = p.total ? (p.done / p.total) * 100 : 0;
  return `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.done}" aria-label="${tr('Plán úkolů')}">
    <div class="progress-top"><span>${ze(p.total) ? tr('{0} ze {1}', p.done, p.total) : tr('{0} z {1}', p.done, p.total)} ${plural(p.total, 'úkolu', 'úkolů', 'úkolů')}</span>${p.current ? `<span class="muted">${esc(p.current)}</span>` : ''}</div>
    <div class="progress-track"><i style="width:${pct.toFixed(1)}%"></i></div>
  </div>`;
}

// „Nevím“ (program claude se ještě hledá, výpis procesů se nepodařil) je dočasné: server to zjistí
// během pár sekund, ale stav konverzace se mezitím měnit nemusí. Bez dalšího dotazu by detail
// ukazoval „Ještě se zjišťuje…“, dokud se neotevře znovu.
const ODPOVED_ZNOVU_MS = 4000;
function znovuOdpoved() {
  clearTimeout(v.odpovedZnovu);
  v.odpovedZnovu = v.odpoved?.kod === 'nevim' ? setTimeout(obnovOdpoved, ODPOVED_ZNOVU_MS) : null;
}

async function obnovOdpoved() {
  const id = v.id;
  try {
    const r = await api.session(id);
    if (v.id === id) { v.odpoved = r.odpoved || null; znovuOdpoved(); emit(`session:${id}`); }
  } catch { /* stav odpovědi zůstane, jak byl */ }
}

async function load() {
  const id = v.id;
  if (!state.transcripts.has(id)) state.transcripts.set(id, { entries: new Map(), stale: false, loaded: false, error: '' });
  const t = state.transcripts.get(id);
  v.loading = true;
  try {
    const r = await api.session(id);
    if (v.id !== id) return;
    t.entries = new Map(r.transcript.map((e) => [e.seq, e]));
    // Spárovaný telefon dostane jen souhrn; celý přepis zůstává na hostiteli (src/remote-scope.js).
    t.jenNaHostiteli = r.prepisJenNaHostiteli === true;
    t.loaded = true;
    t.error = '';
    if (!state.sessions.has(id)) state.sessions.set(id, r.session);
    v.odpoved = r.odpoved || null;
    znovuOdpoved();
  } catch (err) {
    t.loaded = true;
    // 404 = konverzace neexistuje, 410 = detekovaný proces skončil. Obojí je zjištěný stav, ne porucha.
    t.nenalezeno = err.status === 404 || err.status === 410;
    t.error = err.status === 404 ? tr('Konverzace je starší než 30 dní nebo byla smazána.') : err.message;
  } finally {
    v.loading = false;
    emit(`transcript:${id}`, `session:${id}`);
  }
}

function mount(el, [id]) {
  // Stav odpovědi patří jedné konverzaci: bez vynulování by se do doběhnutí load() (a po jeho
  // selhání natrvalo) ukazoval formulář nebo důvod z předchozí konverzace a obnovOdpoved by se
  // při stejném stavu obou konverzací vůbec nespustilo.
  clearTimeout(v.odpovedZnovu);
  Object.assign(v, { id, el, rendered: new Map(), follow: true, odpoved: null, odpovedStav: null, odpovedZnovu: null });
  el.innerHTML = `<div class="session">
    <a class="back" href="#/agenti">${ICON.back}${tr('Všichni agenti')}</a>
    <header class="session-head" data-region="head"><div class="skeleton" style="width:40%"></div><div class="skeleton skeleton--lg"></div></header>
    <div data-region="banner"></div>
    <div data-region="live"></div>
    <div class="session-grid">
      <div class="transcript-misto"><section class="card transcript" aria-labelledby="tr-h">
        <div class="transcript-bar">
          <h2 id="tr-h">${tr('Přepis')}</h2><span class="muted small" data-region="tr-count"></span>
          <label class="check-inline"><input type="checkbox" data-tools checked> ${tr('Zobrazit nástroje')}</label>
        </div>
        <ol class="transcript-list" data-list tabindex="0" aria-label="${tr('Přepis konverzace')}"></ol>
        <div class="transcript-empty" data-region="tr-empty"></div>
        <span class="transcript-hint" data-hint aria-hidden="true" hidden>${ICON.down}${tr('Klikni a procházej přepis')}</span>
        <button class="jump" type="button" data-jump hidden>${ICON.down}${tr('Nové zprávy')}</button>
        <div data-reply-slot></div>
      </section></div>
      <aside class="session-side" data-region="side"></aside>
    </div>
  </div>`;
  v.activityTips?.dispose();
  v.activityTips = mountActivityTips(el);
  const list = el.querySelector('[data-list]');
  const jump = el.querySelector('[data-jump]');
  const hint = el.querySelector('[data-hint]');
  // Přepis nekrade kolečko myši: dokud do něj uživatel neklikne (nebo na něj nepřejde tabulátorem),
  // scrolluje se celá stránka. Escape nebo kliknutí mimo přepis ho zase uvolní.
  const setBrowsing = (on) => {
    if (v.browsing === on) return;
    v.browsing = on;
    list.classList.toggle('is-browsing', on);
    syncHint();
  };
  const syncHint = () => {
    const clipped = !v.browsing && list.scrollHeight - list.clientHeight >= 8;
    hint.hidden = !clipped;
    list.classList.toggle('is-clipped', clipped);
  };
  v.syncHint = syncHint;
  list.addEventListener('pointerdown', () => setBrowsing(true));
  list.addEventListener('focusin', () => setBrowsing(true));
  list.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !v.browsing) return;
    e.stopPropagation();
    setBrowsing(false);
    list.blur();
  });
  v.onDocPointer = (e) => { if (!e.target.closest('.transcript')) setBrowsing(false); };
  document.addEventListener('pointerdown', v.onDocPointer, true);
  list.addEventListener('scroll', () => {
    v.follow = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    if (v.follow) jump.hidden = true;
  }, { passive: true });
  const sideEl = el.querySelector('[data-region="side"]');
  sideEl.dataset.liftScale = '1.01';
  sideEl.classList.add('side-razeni');
  v.sideDrag = enableReorder(sideEl, {
    itemSelector: '.side-card[data-card]',
    idOf: (n) => n.dataset.card,
    handle: '[data-grip]',
    onCommit: (ids) => {
      if (!ids) { sideEl._html = null; update(); return; } // Esc vrátí původní pořadí
      saveOrder('agentSide', ids);
    },
  });
  el.addEventListener('click', (e) => {
    if (!e.target.closest('[data-quote-toggle]')) return;
    v.quoteOpen = !v.quoteOpen;
    update();
  });
  el.querySelector('[data-tools]').addEventListener('change', (e) => list.classList.toggle('hide-tools', !e.target.checked));
  jump.addEventListener('click', () => {
    list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
    v.follow = true;
    jump.hidden = true;
  });
  el.addEventListener('click', async (e) => {
    const znovu = e.target.closest('[data-session-reload]');
    if (znovu) { if (!v.loading) load(); return; }
    if (e.target.closest('[data-agent-appearance]')) {
      editAgentAppearance(v.id, { onSaved: update });
      return;
    }
    if (e.target.closest('[data-action="assign"]')) {
      const s = state.sessions.get(v.id);
      if (s) assignDialog([s.id], { current: s.projectId });
      return;
    }
    const stop = e.target.closest('[data-chat-stop]');
    if (stop) {
      stop.disabled = true;
      try { await api.stopChat(v.id); } catch (err) { toast(err.message, { tone: 'err' }); } finally { stop.disabled = false; }
    }
  });
  el.addEventListener('click', (e) => {
    const o = e.target.closest('[data-opravneni]');
    if (!o) return;
    o.parentElement.querySelectorAll('[data-opravneni]').forEach((b) => b.setAttribute('aria-pressed', String(b === o)));
  });
  el.addEventListener('submit', async (e) => {
    const odp = e.target.closest('[data-odpoved]');
    if (odp) {
      e.preventDefault();
      const input = odp.querySelector('textarea');
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      const btn = odp.querySelector('[type="submit"]');
      btn.disabled = true;
      try {
        await api.odpovedet(v.id, text, odp.querySelector('[data-opravneni][aria-pressed="true"]')?.dataset.opravneni || 'plan');
        input.value = '';
        v.follow = true;
        toast(tr('Agent dostal odpověď a pracuje dál.'), { tone: 'ok' });
        obnovOdpoved();
      } catch (err) {
        toast(err.message, { tone: 'err', timeout: 8000 });
        obnovOdpoved();
      } finally {
        btn.disabled = false;
      }
      return;
    }
    const form = e.target.closest('[data-reply]');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector('textarea');
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      await api.reply(v.id, text);
      input.value = '';
      v.follow = true;
    } catch (err) {
      btn.disabled = false;
      toast(err.message, { tone: 'err', timeout: 8000 });
    }
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && modifikator(e) && e.target.closest('[data-reply] textarea, [data-odpoved] textarea')) {
      e.preventDefault();
      e.target.closest('form').requestSubmit();
    }
  });
  load();
}

function renderTranscript(el, t) {
  const list = el.querySelector('[data-list]');
  const jump = el.querySelector('[data-jump]');
  const recent = [...t.entries.values()].sort((a, b) => a.seq - b.seq).slice(-MAX_RENDERED);
  const entries = recent.filter(e => !e.backgroundTask);
  const keep = new Set(entries.map((e) => e.seq));
  for (const [seq, node] of v.rendered) {
    if (!keep.has(seq)) {
      node.el.remove();
      v.rendered.delete(seq);
    }
  }
  let added = false;
  let prev = null;
  for (const e of entries) {
    const html = entryHtml(e);
    const r = v.rendered.get(e.seq);
    if (r) {
      if (r.html !== html) {
        r.el.className = entryClass(e);
        r.el.innerHTML = html;
        r.html = html;
        added = true;
      }
      prev = r.el;
    } else {
      const li = document.createElement('li');
      li.className = entryClass(e);
      li.innerHTML = html;
      if (prev) prev.after(li);
      else list.prepend(li);
      v.rendered.set(e.seq, { el: li, html });
      prev = li;
      added = true;
    }
  }
  fill(el, 'tr-count', entries.length ? `${entries.length} ${plural(entries.length, 'záznam', 'záznamy', 'záznamů')}` : '');
  const session = state.sessions.get(v.id);
  fill(el, 'tr-empty', t.error ? `<p class="muted">${esc(t.error)}</p>` : t.jenNaHostiteli ? `<p class="muted">${tr('Celý přepis je vidět jen na {0}.', tvemPocitaci())}</p>` : !t.loaded ? `<div class="loading" role="status"><span class="loader" aria-hidden="true"></span>${tr('Načítám přepis…')}</div>` : entries.length ? '' : session?.proces ? `<p class="muted">${tr('K tomuto procesu zatím není dostupný přepis.')}</p>` : session?.connector === 'web' ? `<p class="muted">${tr('V otevřené kartě zatím nejsou dostupné zprávy.')}</p>${session.open?.length ? `<div class="set-actions">${openButtons(session, { small: true, max: 1 })}</div>` : ''}` : session?.metadataOnly ? `<p class="muted">${tr('Vlákno bylo nalezeno v aplikaci Codex. Přepis zatím není k dispozici.')}</p>` : session?.connector === 'claude-desktop-code' ? `<p class="muted">${esc(session.observation?.transcriptIssue || tr('Přepis této relace není k dispozici. Cache Claude obsahuje jen její stav a metadata; otevři ji v Claude podle názvu nahoře.'))}</p>` : `<p class="muted">${tr('Přepis je zatím prázdný.')}</p>`);
  if (added) {
    if (v.follow) list.scrollTop = list.scrollHeight;
    else jump.hidden = false;
  }
  v.syncHint?.();
  return recent;
}

// Konverzace Claude Code, ze které nepřišla žádná událost propojení, má stav jen z přepisu
// (src/model.js#hookHealth). Viditelné zůstává jen to, co mění další krok: u „silent“ krátké
// varování s akcí. U „before“ a „unknown“ stačí štítek u stavu, vysvětlení je pod „i“.
function propojeniNote(s) {
  if (s.hookHealth !== 'silent') return '';
  const proc = tr('Z této konverzace nepřišla žádná událost propojení, i když zadání přišlo po jeho zapnutí. Žádost o povolení se jen odhaduje z přepisu.');
  return `<div class="set-note set-note--warn hook-note"><span>${sTipem(tr('Propojení z této konverzace nic nehlásí.'), proc)}</span><a class="btn btn--sm" href="#/nastaveni" data-karta="claude">${tr('Zkontrolovat propojení')}</a></div>`;
}

// Štítky k řádku se stavem: kde je stav nebo přepis jen přibližný, řekne to jedno slovo a důvod je pod „i“.
// Pokračování nabízí lišta akcí pod hlavičkou, proto tu žádné další tlačítko není.
function stitkyOdhadu(s) {
  const out = [];
  if (s.hookHealth === 'before' || s.hookHealth === 'unknown') {
    const proc = s.hookHealth === 'before'
      ? tr('Konverzace začala před zapnutím propojení, žádost o povolení se proto jen odhaduje z přepisu. Přesný stav bude vidět po novém spuštění: ukonči Claude Code a pokračuj v konverzaci znovu.')
      : tr('Z této konverzace zatím nepřišla žádná událost propojení, žádost o povolení se jen odhaduje z přepisu. Běží-li Claude Code od doby před zapnutím propojení, přesný stav bude vidět po novém spuštění.');
    out.push(`<span class="meta-odhad">${sTipem(tr('Stav odhadem'), proc)}</span>`);
  }
  if (s.observation) {
    const proc = `${tr('Claude Desktop ukládá jen část vzdáleného přepisu. Tokeny a historie mohou být neúplné; čas změny není dobou souvislé práce.')}${s.observation.transcriptThrough ? ` ${tr('Přepis je dostupný do {0}.', dateTime(s.observation.transcriptThrough))}` : ''}`;
    out.push(`<span class="meta-odhad">${sTipem(tr('Neúplný přepis'), proc)}</span>`);
  }
  return out.join('');
}

function update() {
  const el = v.el;
  if (!el) return;
  const s = state.sessions.get(v.id);
  const t = state.transcripts.get(v.id);
  const now = Date.now();
  if (t?.stale && !v.loading) {
    t.stale = false;
    load();
  }
  el.querySelector('.session-grid').hidden = Boolean(!s && t?.error);
  if (!s) {
    if (t?.error) {
      const procesovyId = /:proces-\d+$/.test(v.id);
      // „Nenalezeno“ (404) a „nepodařilo se načíst“ (síť, server) jsou dvě různé věci. Prázdný
      // přepis s přepínačem nástrojů pod tím nemá co ukázat, a tak se schová.
      fill(el, 'head', `<div class="card">${emptyState({
        title: !t.nenalezeno ? tr('Agenta se nepodařilo načíst') : procesovyId ? tr('Detekovaný proces už není aktivní') : tr('Agent nenalezen'),
        text: esc(t.error),
        action: t.nenalezeno
          ? `<a class="btn btn--primary" href="#/agenti">${tr('Zobrazit všechny agenty')}</a>`
          : `<button class="btn btn--primary" type="button" data-session-reload>${ICON.refresh}${tr('Zkusit znovu')}</button>`,
      })}</div>`);
    }
    return;
  }
  const recent = t ? renderTranscript(el, t) : [];
  v.activityTips?.refresh();

  // Když agent čeká na tebe (nebo vzdálený agent selhal), patří tlačítka k pokračování do karty
  // s požadavkem – tam, kde je otázka. V hlavičce by stejné tlačítko viselo podruhé.
  const akceVBanneru = Boolean(s.open?.length) && (s.status === 'needs_input' || (s.status === 'failed' && s.observation));
  // U procesu bez přepisu jde jen přepnout do okna nebo aplikace, ve které běží.
  const akce = `${akceVBanneru ? '' : openButtons(s.proces ? { ...s, open: (s.open || []).filter((o) => o.id !== 'folder') } : s)}${s.resume ? `<button class="icon-btn icon-btn--line" type="button" data-copy="${esc(s.resume)}" data-copy-message="${tr('Příkaz pro pokračování zkopírován')}" aria-label="${tr('Kopírovat příkaz pro pokračování')}" title="${tr('Kopírovat příkaz pro pokračování')}">${ICON.copy}</button>` : ''}`;
  fill(el, 'head', `
    <div class="session-kicker"><button class="icon-tile agent-robot-tile session-avatar" type="button" data-agent-appearance aria-label="${tr('Upravit vzhled')}" title="${tr('Upravit vzhled')}">${agentRobot(s)}<span class="session-avatar-edit" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></span></button><span>${esc(s.app)}</span><span class="dot-sep" aria-hidden="true"></span><span>${s.proces ? tr('detekovaný proces na {0}', tomtoPocitaci()) : s.source === 'web' ? tr('webová aplikace') : s.source === 'desktop-cache' ? (s.observation?.source === 'claude-account' ? tr('vzdálený agent · účet Claude') : tr('vzdálený agent · místní cache')) : tr('na {0}', tomtoPocitaci())}</span>${s.hooked ? `<span class="badge badge--ok">${tr('Propojeno')}</span>` : ''}</div>
    <h2 class="session-title">${esc(s.title)}</h2>
    <div class="session-meta">${statusPill(s)}${s.status === 'waiting' && !s.done && s.reason ? `<span>${esc(s.reason)}</span>` : ''}<span class="muted">${s.proces ? tr('Nalezeno') : s.observation ? tr('Poslední hlášená změna') : tr('Poslední aktivita')} <span data-ago="${s.lastAt}">${rel(s.lastAt, now)}</span></span>${s.cwd ? `<code class="path">${esc(shortPath(s.cwd))}</code>` : ''}${stitkyOdhadu(s)}</div>
    ${propojeniNote(s)}
    ${akce ? `<div class="session-actions">${akce}</div>` : ''}`);

  fill(el, 'banner', s.status === 'needs_input'
    ? `<div class="banner banner--action" role="alert">${ICON.hand}<div><strong>${esc(kindLabel(s.pending?.kind))}</strong><p>${esc(s.reason)}</p>${rozhodnutiPro(s) ? `${podrobnostiRozhodnuti(rozhodnutiPro(s), { slozka: false })}<div class="banner-actions">${tlacitkaRozhodnuti(rozhodnutiPro(s), { small: true })}</div>` : `${vedeKOdpovedi(s) ? '' : `<p class="small muted">${esc(howToAnswer(s))}</p>`}${s.open?.length ? `<div class="banner-actions">${openButtons(s, { small: true, primary: vedeKOdpovedi(s) })}</div>` : ''}`}</div></div>`
    : s.status === 'limited'
      ? `<div class="banner banner--limit" role="alert">${ICON.alert}<div><strong>${tr('Vyčerpaný limit')}</strong><p>${esc(s.reason)}</p>${s.limit?.resetsAt && !s.limit.label ? `<p class="small muted">${tr('Obnoví se {0}.', dateTime(s.limit.resetsAt))}</p>` : ''}</div></div>`
      : s.status === 'failed'
        ? `<div class="banner banner--action" role="alert">${ICON.alert}<div><strong>${s.observation ? tr('Vzdálený agent selhal') : tr('Spuštění selhalo')}</strong><p>${esc(s.failure?.text || s.reason)}</p>${s.observation ? `<p class="small muted">${s.observation?.source === 'claude-account' ? tr('Stav hlásí účet Claude.') : tr('Stav hlásí Claude Desktop.')}</p>${s.open?.length ? `<div class="banner-actions">${openButtons(s, { small: true })}</div>` : ''}` : `<div class="banner-actions"><button class="btn btn--sm btn--primary" type="button" data-nav-action="launch">${ICON.spark}${tr('Spustit agenta')}</button></div>`}</div></div>`
        : s.observation && s.stale && s.status === 'observed'
          ? `<div class="banner banner--unverified" role="status">${ICON.info}<div><strong>${tr('Stav neověřen')}</strong><p>${esc(s.reason)}</p></div></div>`
          : s.proces
          ? `<div class="banner banner--info" role="status">${ICON.info}<div><strong>${tr('Detekovaný proces bez přepisu')}</strong><p>${sTipem(esc(tr('Běží od {0}, zatím bez přepisu.', timeHM(s.proces.od))), tr('PID {0}. Z procesu nelze ověřit, zda jde o hlavního nebo pomocného agenta. Jakmile se objeví přepis, Agenteeq ho nahradí ověřenou konverzací.', s.proces.pid))}</p></div></div>`
          : '');

  fill(el, 'live', s.status === 'working'
    ? `<div class="live-strip" role="status">
        <span class="pulse" aria-hidden="true"></span>
        <div class="live-text"><span class="live-activity">${esc(vetaStavu(s))}</span>
          <span class="live-meta">${s.turnStartedAt ? `${tr('Pracuje už')} <span data-clock-from="${s.turnStartedAt}"></span>` : tr('Pracuje')}${s.turnSteps ? ` · ${s.turnSteps} ${plural(s.turnSteps, 'krok', 'kroky', 'kroků')}` : ''}</span></div>
        ${s.progress?.total ? progressHtml(s.progress) : '<div class="indeterminate" aria-hidden="true"><i></i></div>'}
      </div>`
    : s.progress?.total ? `<div class="live-strip is-static">${progressHtml(s.progress)}</div>` : '');

  // Grafy berou barvu z ověřené palety grafů, ne barvu značky: OpenAI i Cursor mají značku
  // skoro černou a v tmavém režimu by pruhy na kartě zmizely (kontrast ~1 : 1).
  const barva = chartColor(pkey(s.provider));
  const h0 = Math.floor(now / H) * H - 23 * H;
  const spark = new Array(24).fill(0);
  for (const k in s.hourly) {
    const i = Math.floor((hourTs(k) - h0) / H);
    if (i >= 0 && i < 24) spark[i] += s.hourly[k];
  }
  const tok = s.tokens || {};
  const hasTokens = sessionTotal(s) + (tok.cacheRead || 0) > 0;
  const helpers = sessionHelpers(state.sessions.values(), s.id);
  const reviews = helpers.filter((x) => x.subagent?.kind === 'review');
  // Pomocní agenti mají vlastní přepis, takže na ně jde prokliknout a vidět, co vlastně dělali.
  const helperAgents = helpers.filter((x) => x.subagent?.kind !== 'review');
  const terminal = s.connector === 'codex' && t && !t.jenNaHostiteli
    ? backgroundTaskRows(recent) : [];
  const taskStatus = {
    'observed-running': tr('Naposledy běžela'),
    completed: tr('Dokončena'),
    failed: tr('Skončila chybou'),
  };
  const parent = s.parentId ? state.sessions.get(s.parentId) : null;
  const limits = limitGauges(state.limits, now, { size: 'sm', provider: s.provider });
  // Souhrn drží jen prvních 280 znaků; celé zadání je v přepisu, který už je načtený.
  const fullPrompt = t ? [...t.entries.values()].filter((e) => e.role === 'user' && e.text).sort((a, b) => b.seq - a.seq)[0]?.text : '';
  const lastPrompt = fullPrompt && fullPrompt.length >= (s.lastPrompt || '').length ? fullPrompt : s.lastPrompt || '';
  const longPrompt = lastPrompt.length > 240 || lastPrompt.split('\n').length > 4;

  const slot = el.querySelector('[data-reply-slot]');
  if (s.connector === 'local-chat' && s.chat?.available) {
    if (!slot.querySelector('[data-reply]')) {
      slot.innerHTML = `<form class="reply" data-reply>
        <label class="sr-only" for="reply-in">${tr('Zpráva pro model')}</label>
        <textarea id="reply-in" rows="2" maxlength="20000" placeholder="${tr('Napiš další zprávu…')}"></textarea>
        <div class="reply-actions"><span class="muted small"><kbd>${MOD}</kbd><kbd>↵</kbd> ${tr('odešle')}</span><button type="button" class="btn btn--sm" data-chat-stop hidden>${tr('Zastavit')}</button><button type="submit" class="btn btn--sm btn--primary">${tr('Odeslat')}</button></div>
      </form>`;
    }
    const working = s.status === 'working';
    slot.querySelector('[data-chat-stop]').hidden = !working;
    slot.querySelector('[type="submit"]').disabled = working;
  } else if (s.connector === 'claude-code' && v.odpoved && !s.proces) {
    // Odpověď agentovi přímo z Agenteeq (src/odpoved.js). Když to nejde, řekne proč a nabídne
    // pokračování tam, kde agent běží – nikdy tiše nezmizí. Detekovaný proces bez přepisu
    // konverzací není, nic k odpovědi ani otevření nenabízí (vysvětluje to jeho banner).
    if (v.odpovedStav !== s.status) { v.odpovedStav = s.status; obnovOdpoved(); }
    if (v.odpoved.lze) {
      if (!slot.querySelector('[data-odpoved]')) {
        slot.innerHTML = `<form class="reply reply--agent" data-odpoved>
          <label class="reply-label" for="odpoved-in">${tr('Odpovědět agentovi')}</label>
          <textarea id="odpoved-in" rows="2" maxlength="20000" placeholder="${tr('Napiš, co má agent udělat dál…')}"></textarea>
          <div class="reply-actions">
            <div class="seg seg--light seg--sm" role="group" aria-label="${tr('Co smí agent dělat')}">
              <button type="button" data-opravneni="plan" aria-pressed="true">${tr('Jen plán')}</button>
              <button type="button" data-opravneni="acceptEdits" aria-pressed="false">${tr('Smí upravovat')}</button>
            </div>
            <span class="muted small"><kbd>${MOD}</kbd><kbd>↵</kbd> ${tr('odešle')}</span>
            <button type="submit" class="btn btn--sm btn--primary">${ICON.spark}${tr('Odeslat')}</button>
          </div>
          <p class="reply-hint muted small">${tr('Agent pokračuje v této konverzaci na pozadí; průběh uvidíš tady i v přehledu.')}</p>
        </form>`;
        slot._html = '';
      }
      // Na limitu bez známého času obnovy se odpovědět dá (src/odpoved.js) – poznámka říká, kdy projde.
      const hint = slot.querySelector('.reply-hint');
      const hintText = v.odpoved.pozn || tr('Agent pokračuje v této konverzaci na pozadí; průběh uvidíš tady i v přehledu.');
      if (hint && hint.textContent !== hintText) hint.textContent = hintText;
    } else {
      const note = `<p class="reply-note">${esc(v.odpoved.proc)}${s.open?.length ? ` ${openButtons(s, { small: true, max: 1 })}` : ''}</p>`;
      if (slot._html !== note) { slot.innerHTML = note; slot._html = note; }
    }
  } else if (s.connector === 'local-chat') {
    const note = `<p class="reply-note">${tr('Konverzace skončila restartem Agenteeq.')} <button class="btn btn--sm" type="button" data-nav-action="launch">${ICON.spark}${tr('Spustit agenta')}</button></p>`;
    if (slot._html !== note) { slot.innerHTML = note; slot._html = note; }
  } else if (slot.innerHTML) {
    slot.innerHTML = '';
  }

  const proj = s.projectId ? projectById(s.projectId) : null;
  const ucet = ucetAgenta(s, state.spend);
  const sideBox = el.querySelector('[data-region="side"]');
  if (!v.sideDrag?.isDragging()) {
  const processDetails = s.proces
    ? `<section class="card side-card" data-card="process" aria-labelledby="facts-h">${GRIP}<h3 id="facts-h">${tr('Detaily procesu')}</h3>
        <dl class="facts">
          <div><dt>PID</dt><dd class="mono-sm">${s.proces.pid}</dd></div>
          <div><dt>${tr('Spuštěno')}</dt><dd>${dateTime(s.proces.od)}</dd></div>
          <div class="wide"><dt>${tr('Pracovní složka')}</dt><dd class="mono-sm">${esc(shortPath(s.cwd) || '–')}</dd></div>
          <div class="wide"><dt>${tr('Rozlišení')}</dt><dd>${tr('Bez přepisu nelze ověřit hlavního ani pomocného agenta.')}</dd></div>
        </dl>
      </section>`
    : `<section class="card side-card" data-card="project" aria-labelledby="proj-h">${GRIP}<div class="side-head"><h3 id="proj-h">${tr('Projekt')}</h3><button class="link" type="button" data-action="assign">${proj ? tr('Změnit') : tr('Zařadit do projektu')}</button></div>
        ${proj
          ? `<a class="pchip" href="${projectHref(proj.id)}">${pdot(proj, 'pdot--lg')}<span>${esc(proj.name)}</span>${ICON.chev}</a><p class="small muted side-note">${s.projectSource === 'folder' ? tr('Zařazeno automaticky podle složky.') : tr('Zařazeno ručně.')}</p>`
          : `<p class="small muted side-note">${s.projectSource === 'none' ? tr('Záměrně mimo projekty.') : tr('Zatím v žádném projektu.')}</p>`}
      </section>
      <section class="card side-card" data-card="details" aria-labelledby="facts-h">${GRIP}<h3 id="facts-h">${tr('Detaily')}</h3>
        <dl class="facts">
          <div><dt>${tr('Model')}</dt><dd>${esc(s.model || '–')}</dd></div>
          ${ucet ? `<div><dt>${tr('Účet')}</dt><dd>${ucet.plan ? esc(ucet.plan) : `<span class="muted">${tr('Plán teď nejde ověřit')}</span>`}<br><span class="muted">${esc(ucet.tag)}</span></dd></div>` : ''}
          <div><dt>${tr('Větev')}</dt><dd>${esc(s.branch || '–')}${s.worktree ? `<br><span class="muted">${tr('pracovní kopie')} ${esc(s.worktree)}</span>` : ''}</dd></div>
          ${s.context ? `<div><dt>${tr('Kontext')}</dt><dd>${s.context.usedPercent} %${s.context.size ? ` ${ze(s.context.size) ? tr('ze {0}', fmtTok(s.context.size)) : tr('z {0}', fmtTok(s.context.size))}` : ''}</dd></div>` : ''}
          ${s.effort ? `<div><dt>${tr('Úroveň přemýšlení')}</dt><dd>${esc(s.effort)}</dd></div>` : ''}
          ${s.repo ? `<div><dt>${tr('Repozitář')}</dt><dd>${esc(s.repo)}</dd></div>` : ''}
          ${s.pr ? `<div><dt>${tr('Pull request')}</dt><dd>${s.pr.url ? `<a href="${esc(s.pr.url)}" target="_blank" rel="noopener noreferrer">#${s.pr.number}</a>` : `#${s.pr.number}`}${s.pr.state ? ` · ${esc(s.pr.state)}` : ''}</dd></div>` : ''}
          ${s.costUsd !== null && s.costUsd !== undefined ? `<div><dt>${tr('Cena podle ceníku API')} <span class="badge">${tr('odhad')}</span></dt><dd>${s.costUsd.toLocaleString(LOCALE, { style: 'currency', currency: 'USD' })}</dd></div>` : ''}
          <div><dt>${tr('Zahájeno')}</dt><dd>${dateTime(s.startedAt)}</dd></div>
          ${s.startedAt && s.lastAt - s.startedAt >= 24 * H
    // Konverzace otevřená přes několik dní: rozpětí od založení není doba práce („20 d 2 h“ mátlo).
    ? `<div><dt>${tr('Poslední aktivita')}</dt><dd>${dateTime(s.lastAt)}</dd></div>`
    : `<div><dt>${tr('Doba trvání')}</dt><dd>${s.startedAt ? dur(s.lastAt - s.startedAt) : '–'}</dd></div>`}
          <div><dt>${tr('Zadání')}</dt><dd>${s.turns ?? '–'}</dd></div>
          <div><dt>${tr('Tokeny')}</dt><dd>${hasTokens ? fmtTok(sessionTotal(s)) : '–'}</dd></div>
          ${reviews.length ? `<div><dt>${tr('Automatické kontroly')}</dt><dd>${reviews.length} · ${fmtTok(reviews.reduce((a, x) => a + sessionTotal(x), 0))}</dd></div>` : ''}
          ${helperAgents.length ? `<div><dt>${tr('Pomocní agenti')}</dt><dd>${tr('Právě pracuje: {0} / {1}', runningHelpers(helperAgents), helperAgents.length)}</dd></div>` : ''}
          ${helperAgents.length ? `<div class="wide"><dt>${tr('Stav pomocných agentů')}</dt><dd><ul class="helper-list">${helperAgents.map((x) => `<li><a class="link-inline" href="#/agent/${encodeURIComponent(x.id)}">${esc(x.title)}</a><span class="helper-meta">${x.done ? `<span class="badge badge--ok">${tr('Hotovo')}</span>` : statusPill(x.stale && x.status === 'working' ? 'unknown' : x)}<span class="muted small">${fmtTok(sessionTotal(x))}</span></span></li>`).join('')}</ul></dd></div>` : ''}
          ${terminal.length ? `<div class="wide"><dt>${tr('Terminálové úlohy na pozadí')}</dt><dd><ul class="helper-list">${terminal.map(x => `<li>${explainButton(tr('Úloha č. {0}', x.id), explainBackground(x.state), 'activity-explain--plain')}<span class="helper-meta"><span>${taskStatus[x.state]}</span>${x.at ? `<time class="muted small" title="${esc(dateTime(x.at))}">${timeHM(x.at)}</time>` : ''}</span></li>`).join('')}</ul></dd></div>` : ''}
          ${s.taskName ? `<div><dt>${explainButton(tr('Spuštění úlohy'), explainActivity('scheduled', ''), 'activity-explain--plain')}</dt><dd>${[...state.sessions.values()].filter((x) => x.connector === s.connector && x.taskName === s.taskName).length}</dd></div>` : ''}
          ${parent ? `<div class="wide"><dt>${tr('Patří ke konverzaci')}</dt><dd><a class="link-inline" href="#/agent/${encodeURIComponent(parent.id)}">${esc(parent.title)}</a></dd></div>` : ''}
          <div class="wide"><dt>ID</dt><dd class="mono-sm">${esc(s.id)}</dd></div>
        </dl>
      </section>
      ${hasTokens ? `<section class="card side-card" data-card="tokens" aria-labelledby="tok-h">${GRIP}<h3 id="tok-h">${tr('Složení tokenů')}</h3>${tokenBreakdown(tok, { outputColor: barva })}</section>` : ''}
      ${hasTokens ? `<section class="card side-card" data-card="spark" aria-labelledby="spark-h">${GRIP}<h3 id="spark-h">${tr('Aktivita za 24 hodin')} · ${fmtTok(spark.reduce((a, b) => a + b, 0))}</h3><div class="side-spark">${miniBars(spark, barva, { height: 64 })}</div></section>` : ''}
      ${limits.length ? `<section class="card side-card" data-card="limits" aria-labelledby="lim-h">${GRIP}<h3 id="lim-h">${tr('Limity')}</h3><div class="gauges gauges--sm">${limits.slice(0, 2).join('')}</div></section>` : ''}
      ${lastPrompt ? `<section class="card side-card" data-card="prompt" aria-labelledby="lp-h">${GRIP}<h3 id="lp-h">${tr('Poslední zadání')}</h3><blockquote class="quote${longPrompt && !v.quoteOpen ? ' is-clamped' : ''}" id="lp-text">${esc(lastPrompt)}</blockquote>${longPrompt ? `<button class="link link--block" type="button" data-quote-toggle aria-expanded="${v.quoteOpen}" aria-controls="lp-text">${v.quoteOpen ? tr('Sbalit zadání') : tr('Zobrazit celé zadání')}</button>` : ''}</section>` : ''}`;
  fill(el, 'side', processDetails);
  applyOrder(sideBox, '.side-card[data-card]', 'agentSide');
  v.activityTips?.refresh();
  }
}

export default {
  id: 'agent',
  title: tr('Agent'),
  mount,
  update,
  unmount() {
    v.activityTips?.dispose();
    v.activityTips = null;
    state.transcripts.delete(v.id);
    if (v.onDocPointer) document.removeEventListener('pointerdown', v.onDocPointer, true);
    v.sideDrag?.zrus();
    clearTimeout(v.odpovedZnovu);
    Object.assign(v, { sideDrag: null, id: null, el: null, rendered: new Map(), browsing: false, onDocPointer: null, syncHint: null, odpoved: null, odpovedStav: null, odpovedZnovu: null });
  },
};
