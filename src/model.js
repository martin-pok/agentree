import { hourKey, minuteKey, spansFromMinutes, clip, clipSlova, cistyNazev, lastSegment, MIN, HOUR, DAY } from './util.js';
import { ui } from './texty.js';

export const TRANSCRIPT_MAX = 400;
// Jednotný model session pro všechny konektory. Konektor plní pole, stav se odvozuje centrálně.
export function createSession({ connector, localId, provider, app, source = 'local' }) {
  return {
    id: `${connector}:${localId}`,
    localId,
    connector,
    provider,
    app,
    source,
    accountBinding: null, // only verified account provenance, never inferred from provider/model
    title: '',
    firstPrompt: '',
    lastPrompt: '',
    cwd: '',
    model: '',
    branch: '',
    startedAt: 0,
    lastAt: 0,
    turns: 0,
    tokens: { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 },
    hourly: {},
    hourlyUsage: {},
    minutes: new Set(),
    running: false,
    runningAt: 0,
    procesSkoncil: 0,     // kdy výpis procesů potvrdil, že proces vedoucí tah skončil (src/konec-procesu.js)
    stopAt: 0,
    prerusenoAt: 0,       // kdy byl tah přerušen (Esc v Claude Code, turn_aborted v Codexu) – přerušený tah není „hotovo“
    toolWaitSince: 0,
    toolWaitKind: '',     // na co čeká nástroj bez výsledku: 'cteni' | 'uprava' | 'dlouhy' (claude-code.js)
    permissionMode: '',   // režim oprávnění Claude Code, když ho přepis nese
    staleMs: 5 * MIN,
    staleReason: '',      // vlastní důvod nečerstvého tahu, když ho zdroj zná (claude-desktop-code.js)
    turnStartedAt: 0,
    turnSteps: 0,
    activity: '',
    progress: null,
    pending: null,
    limit: null,
    ended: false,
    hookAt: 0,
    hookTool: '',         // id nástroje z posledního hooku PreToolUse, který ještě nedoběhl (claude-code.js)
    failure: null,
    context: null,
    effort: '',
    repo: '',
    worktree: '',
    pr: null,
    costUsd: null,
    resume: null,
    profil: null,         // { domov, vychozi } – profil nástroje, ze kterého konverzace je (platform.js#prostrediProfilu)
    url: null,
    transcript: [],
    seq: 0,
    dirty: [],
    resetTranscript: false,
  };
}

export function touch(s, ts) {
  if (!ts || !Number.isFinite(ts)) return;
  // Razítko z budoucnosti (posunuté hodiny u zdroje) by konverzaci navždy drželo „čerstvou“.
  ts = Math.min(ts, Date.now());
  if (!s.startedAt || ts < s.startedAt) s.startedAt = ts;
  if (ts > s.lastAt) s.lastAt = ts;
  s.minutes.add(minuteKey(ts));
}

const TOKEN_KEYS = ['input', 'output', 'cacheWrite', 'cacheRead'];

// Složky hodinové přihrádky `hourlyUsage[hodina][model]`: vstup, výstup, čtení z cache, zápis do
// cache na 5 minut, zápis do cache na hodinu. Odhad ceny přes API (public/js/cenik-api.js) z nich
// počítá jen tokeny uvnitř zvoleného období a každý model svou cenou.
export const USAGE_KEYS = ['input', 'output', 'cacheRead', 'cacheWrite5m', 'cacheWrite1h'];

export function resetTokens(s) {
  s.tokens = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
  s.hourly = {};
  s.hourlyUsage = {};
}

// `delta.cacheWrite1h` je ta část `delta.cacheWrite`, která šla do cache na hodinu; `delta.model`
// model, který tokeny spotřeboval (bez něj platí model session).
export function addTokens(s, ts, delta, sign = 1) {
  for (const k of TOKEN_KEYS) s.tokens[k] += sign * (delta[k] || 0);
  if (!ts) return;
  const k = hourKey(ts);
  // Hlavní metrika je jen vstup + výstup – to je spotřeba, kterou uživatel pozná i ve svém
  // účtu u dodavatele. Zápis do cache je technická režie (stejný kontext se zapisuje znovu
  // s každým tahem) a dokázal hlavní číslo nadsadit skoro devítinásobně; drží se dál v
  // `s.tokens.cacheWrite` a zobrazuje se odděleně ve složení tokenů.
  const amount = sign * ((delta.input || 0) + (delta.output || 0));
  if (amount) {
    const next = (s.hourly[k] || 0) + amount;
    if (next > 0) s.hourly[k] = next;
    else delete s.hourly[k];
  }
  const w1h = delta.cacheWrite1h || 0;
  const v = [delta.input || 0, delta.output || 0, delta.cacheRead || 0, (delta.cacheWrite || 0) - w1h, w1h];
  if (!v.some(Boolean)) return;
  const model = delta.model || s.model || '';
  const hodina = ((s.hourlyUsage ||= {})[k] ||= {});
  const b = (hodina[model] ||= [0, 0, 0, 0, 0]);
  for (let i = 0; i < b.length; i++) b[i] += sign * v[i];
  if (b.every((x) => x <= 0)) delete hodina[model];
  if (!Object.keys(hodina).length) delete s.hourlyUsage[k];
}

export function pushEntry(s, { at, role, text = '', tool, status, questions, backgroundTask }) {
  const entry = { seq: ++s.seq, at: at || Date.now(), role, text };
  if (tool) entry.tool = tool;
  if (status) entry.status = status;
  if (questions?.length) entry.questions = questions;
  if (backgroundTask) entry.backgroundTask = backgroundTask;
  s.transcript.push(entry);
  if (s.transcript.length > TRANSCRIPT_MAX) s.transcript.splice(0, s.transcript.length - TRANSCRIPT_MAX);
  s.dirty.push(entry);
  return entry;
}

export function updateEntry(s, entry, patch) {
  Object.assign(entry, patch);
  if (!s.dirty.includes(entry)) s.dirty.push(entry);
}

export function resetTranscript(s) {
  s.transcript = [];
  s.dirty = [];
  s.resetTranscript = true;
}

export function takeDirty(s) {
  const out = { entries: s.dirty, reset: s.resetTranscript };
  s.dirty = [];
  s.resetTranscript = false;
  return out;
}

// Věta o vyčerpaném limitu z rozpoznaných údajů (druh limitu a čas obnovy), ne surová hláška
// nástroje – ta je anglicky a do českého rozhraní pronikala doslova („You've hit your session
// limit · resets 11pm (Europe/Prague)“). Čas se píše po česku v zóně tohoto počítače
// („10. 10. 23:00“); klient ho v angličtině přepíše do svého zápisu (public/js/texty-serveru.js).
// Surová hláška zůstává jen tam, kde se ji rozpoznat nepodařilo: bez druhu limitu, nebo když
// zmiňuje obnovu, jejíž čas se nepřečetl – tu informaci by věta zahodila.
const CAS_OBNOVY = (ts) => {
  const d = new Date(ts);
  return `${d.getDate()}. ${d.getMonth() + 1}. ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export function vetaLimitu(limit) {
  const text = limit?.text || '';
  if (!limit?.label) return text || ui('Vyčerpaný limit');
  if (limit.resetsAt) return ui('{0} vyčerpán · obnoví se {1}', limit.label, CAS_OBNOVY(limit.resetsAt));
  if (/reset/i.test(text)) return text;
  return ui('{0} vyčerpán', limit.label);
}

// Záznam převzatý z cache platí k observedAt, nikoli automaticky teď. Staré čekání
// zůstává označené časem; historická chyba bez nového potvrzení není aktuální selhání.
const zastarale = (x, s, now) => Boolean(x.observedAt && now - x.observedAt > s.staleMs);
const hlaseniZ = (x, text, s, now) => (zastarale(x, s, now) ? ui('{0} · stav z {1}', text, CAS_OBNOVY(x.observedAt)) : text);

// Pořadí pravidel je záměrné – viz docs/ARCHITECTURE.md („Stavový model session“).
// `stale` = agent formálně neukončil tah, ale dlouho se nic neděje (nebo jeho proces skončil); takový přechod nesmí hlásit „dokončeno“.
// `done` = agent skutečně doběhl: odpověděl a tah neskončil jen vypršením. Jen tehdy smí rozhraní
// říct „hotovo“ – stav `waiting` sám o sobě to neznamená (může jít o stale tah nebo o zadání bez odpovědi).
// Otevřená karta claude.ai/code u vzdálené relace z cache Claude Desktopu (src/connectors/web.js#applyKarta).
// Platí, jen dokud se karta ozývá (`staleMs`); zavřená nebo uspaná karta nic netvrdí.
const zivaKarta = (s, now) => {
  const k = s.karta;
  return k && k.at > 0 && k.at <= now + 60e3 && now - k.at < k.staleMs ? k : null;
};

export function deriveStatus(s, now) {
  const karta = zivaKarta(s, now);
  if (karta) {
    // Čerstvá karta vidí běh přímo, cache Claude Desktopu jen s odstupem: o tom, jestli agent
    // pracuje, rozhoduje karta. Čekání na rozhodnutí z cache platí dál, pokud ho karta nepřekonala
    // novým tahem (začal po něm).
    s = {
      ...s,
      running: karta.running,
      runningAt: karta.at,
      activity: karta.running ? ui('Pracuje · podle otevřené karty v prohlížeči') : '',
      staleMs: karta.staleMs,
      lastAt: Math.max(s.lastAt || 0, karta.lastAt || 0),
      toolWaitSince: 0,
      procesSkoncil: 0,
      pending: s.pending && karta.since > s.pending.at ? null : s.pending,
      limit: s.limit && karta.since > s.limit.at ? null : s.limit,
      turnStartedAt: Math.max(s.turnStartedAt || 0, karta.since || 0),
    };
  }
  const age = now - (s.lastAt || 0);
  let expiredLimit = false;
  if (s.limit?.reached) {
    const active = s.limit.resetsAt ? now < s.limit.resetsAt : now - s.limit.at < 5 * HOUR;
    if (active) return { status: 'limited', reason: vetaLimitu(s.limit), stale: false };
    expiredLimit = true;
  }
  // Selhání spuštění (proces agenta skončil chybou). Platí, dokud agent znovu nezačne pracovat
  // nebo nezačne nový tah (zadání po selhání) – doběhlý tah po obnovení selhání překrývá.
  const prekonano = (s.running && (s.runningAt || 0) > s.failure?.at) || (s.turnStartedAt || 0) > s.failure?.at;
  if (s.failure && !prekonano && zastarale(s.failure, s, now)) {
    return { status: 'observed', reason: ui('Aktuální stav nepotvrzen · poslední hlášení chyby z {0}', CAS_OBNOVY(s.failure.observedAt)), stale: true, done: false };
  }
  if (s.failure && now - s.failure.at < DAY && !prekonano) {
    return { status: 'failed', reason: hlaseniZ(s.failure, s.failure.text || ui('Spuštění selhalo'), s, now), stale: zastarale(s.failure, s, now) };
  }
  if (s.pending && now - s.pending.at < 12 * HOUR) return { status: 'needs_input', reason: hlaseniZ(s.pending, s.pending.text || ui('Potřebuje tvé rozhodnutí'), s, now), stale: zastarale(s.pending, s, now) };
  // Proces bez přepisu není konverzace ani stav „čeká na zadání“. Víme pouze, že příslušný program
  // v daném okamžiku běží; hlavního a pomocného agenta z toho samotného určit nelze.
  if (s.proces) return { status: 'observed', reason: s.proces.popis, stale: false };
  // Proces, který tah vedl, skončil a agent od té doby nic nezapsal (src/konec-procesu.js): tah
  // neskončil odpovědí, takže ne „hotovo“ – ale ani „pracuje“. Nový zápis do přepisu posune
  // `runningAt` za čas zjištění a konverzace zase pracuje.
  const skoncil = Boolean(s.running && s.procesSkoncil && s.procesSkoncil >= (s.runningAt || 0));
  // A future source timestamp must never keep an agent in a live working state.
  // Allow 60 seconds of clock skew, in line with the limits freshness contract.
  const runningAt = s.runningAt === 0 ? s.lastAt : s.runningAt;
  const trustworthyRunningAt = Number.isFinite(runningAt) && runningAt > 0 && runningAt <= now + 60e3;
  if (s.running && !skoncil && trustworthyRunningAt && now - runningAt < s.staleMs) {
    // Bez hooků žádost o povolení nevidíme, jen nástroj bez výsledku. Co z toho jde vyvodit, záleží
    // na nástroji (s.toolWaitKind, src/connectors/claude-code.js) a režimu oprávnění:
    // - čtení (Read, Grep…) se na povolení neptá nikdy, takže ani „možná“;
    // - úprava souboru proběhne po schválení během vteřin: přes 20 s čekání je to skoro jistě
    //   žádost o povolení – hlásí se jako rozhodnutí, ale slovem „nejspíš“, ať je vidět, že jde o odhad;
    // - ostatní (Bash, MCP…) umí běžet dlouho samo, a tak po 90 s jen poctivé „možná“.
    // Režim bypassPermissions se neptá na nic, acceptEdits se neptá na úpravy.
    const activity = s.activity || ui('Pracuje');
    const ceka = s.toolWaitSince && !s.hookAt ? now - s.toolWaitSince : 0;
    const bezPtani = s.permissionMode === 'bypassPermissions' || (s.permissionMode === 'acceptEdits' && s.toolWaitKind === 'uprava');
    if (ceka > 20e3 && !bezPtani && s.toolWaitKind === 'uprava') {
      return { status: 'needs_input', reason: ui('Nejspíš čeká na tvé povolení: {0}', activity), stale: false };
    }
    const maybePermission = ceka > 90e3 && !bezPtani && s.toolWaitKind !== 'cteni';
    return { status: 'working', reason: maybePermission ? ui('{0} · možná čeká na tvé povolení', activity) : activity, stale: false };
  }
  if (expiredLimit) return { status: 'waiting', reason: ui('Limit se od posledního měření obnovil, nový stav zatím nepřišel'), stale: true, done: false };
  if (s.metadataOnly) return { status: 'observed', reason: ui('Vlákno nalezeno v aplikaci Codex · živý stav nepotvrzen'), stale: true };
  const stale = Boolean(s.running);
  if (s.ended) return { status: age < DAY ? 'idle' : 'archived', reason: ui('Konverzace ukončena'), stale: false, done: false };
  // „Hotovo“ jen když agent skutečně něco odpověděl nebo pracoval; jinak poctivě „bez odpovědi“.
  const answered = s.turns > 0 || s.tokens.output > 0 || s.transcript.some((e) => e.role === 'assistant' || e.role === 'tool');
  const preruseno = !s.running && s.prerusenoAt > 0 && s.prerusenoAt >= (s.turnStartedAt || 0);
  const done = answered && !stale && !preruseno;
  if (age < 3 * HOUR) return { status: 'waiting', reason: skoncil ? ui('Agent skončil uprostřed práce') : stale ? s.staleReason || ui('Delší dobu bez aktivity') : preruseno ? ui('Přerušeno, čeká na další zadání') : answered ? ui('Hotovo, čeká na další zadání') : ui('Zatím bez odpovědi agenta'), stale, done };
  if (age < DAY) return { status: 'idle', reason: '', stale, done };
  return { status: 'archived', reason: '', stale, done };
}

// Je stav konverzace Claude Code hlášený propojením (hooky, src/hooks-installer.js), nebo jen odhad
// z přepisu? Bez událostí z hooků se žádost o povolení jen odhaduje (deriveStatus výše). Claude Code
// načítá hooky při startu, takže konverzace spuštěná před zapnutím propojení je neposílá, dokud se
// Claude Code nespustí znovu. `hooky` = { od, presne, start } ze storu (src/app.js#claudeHooks):
// od kdy je propojení zapnuté (`presne: false` = nevíme, kdy se zapnulo, `od` je pak chvíle, kdy ho
// Agenteeq poprvé viděl) a kdy začal Agenteeq poslouchat. `hookAt` se neukládá, po restartu Agenteeq
// tedy „propojeno“ potvrdí až další událost. Hodnoty:
//   'linked'  – přišla událost z propojení;
//   'before'  – konverzace začala před zapnutím propojení: odhad do nového spuštění Claude Code;
//   'unknown' – začala dřív, než Agenteeq propojení poprvé viděl, a čas zapnutí neznáme;
//   'silent'  – zadání přišlo po zapnutí propojení i po startu Agenteeq, ale hook UserPromptSubmit,
//               který Claude Code spouští ještě před zápisem zadání, do HOOK_GRACE nedorazil:
//               propojení z této konverzace nejspíš nefunguje;
//   'pending' – začala po zapnutí, ale od startu Agenteeq zatím nebylo zadání, podle kterého to poznat;
//   null      – netýká se: jiný nástroj, pomocný agent, proces bez přepisu, Claude Desktop bez
//               události, propojení vypnuté nebo konverzace, která už neběží.
// Rezerva pokrývá zpoždění sledování souborů (do 2 s) i pomalé spuštění příkazu hooku (curl -m 2).
export const HOOK_GRACE = 30e3;
export function hookHealth(s, status, hooky, now) {
  if (!hooky?.od || s.connector !== 'claude-code' || s.parentId || s.proces || s.ended) return null;
  if (status !== 'working' && status !== 'needs_input' && status !== 'waiting') return null;
  if (s.hookAt) return 'linked';
  // Jestli Claude Desktop → Code spouští hooky z ~/.claude/settings.json, ověřené není – bez
  // události se o jeho konverzacích nic netvrdí (docs/CONNECTORS.md).
  if (s.app !== 'Claude Code') return null;
  if ((s.startedAt || 0) < hooky.od) return hooky.presne ? 'before' : 'unknown';
  const zadani = s.turnStartedAt || 0;
  if (zadani >= Math.max(hooky.od, hooky.start || 0) && now - zadani >= HOOK_GRACE) return 'silent';
  return 'pending';
}

// Bez názvu i skutečného zadání pojmenuj vlákno podle toho, čím je; název složky až jako poslední možnost.
function fallbackTitle(s) {
  if (s.taskName) return ui('Plánovaná úloha · {0}', s.taskName);
  if (s.subagent?.label) return s.subagent.label;
  return lastSegment(s.cwd).replace(/[-_]+/g, ' ') || ui('Konverzace bez názvu');
}

export function summarize(s, now, windowMs, hooky = null) {
  const { status, reason, stale, done = false } = deriveStatus(s, now);
  const since = hourKey(now - windowMs);
  const hourly = {};
  for (const [k, v] of Object.entries(s.hourly)) if (k >= since && v > 0) hourly[k] = v;
  // Kopie: přihrádky se dál mění na místě a odeslaný souhrn se nesmí měnit s nimi.
  const hourlyUsage = {};
  for (const [k, modely] of Object.entries(s.hourlyUsage || {})) {
    if (k >= since) hourlyUsage[k] = Object.fromEntries(Object.entries(modely).map(([m, v]) => [m, [...v]]));
  }
  const working = status === 'working';
  // Název se zkracuje na hranici slova s „…“; celý (do rozumné délky) nese fullTitle, aby ho
  // rozhraní mohlo ukázat v bublině nad zkráceným textem. Nezkrácený název fullTitle neopakuje.
  const nazev = clip(cistyNazev(s.title) || cistyNazev(s.firstPrompt) || fallbackTitle(s), 401);
  const title = clipSlova(nazev, 100);
  return {
    id: s.id,
    connector: s.connector,
    provider: s.provider,
    app: s.app,
    source: s.source,
    bridge: s.bridge || undefined,
    metadataOnly: Boolean(s.metadataOnly),
    accountBinding: s.accountBinding?.confidence === 'verified' ? { ...s.accountBinding } : null,
    parentId: s.parentId || null,
    subagent: s.subagent || null,
    taskName: s.taskName || '',
    title,
    fullTitle: title === nazev ? '' : clipSlova(nazev, 400),
    cwd: s.cwd,
    project: lastSegment(s.cwd),
    model: s.model,
    branch: s.branch,
    status,
    reason: clip(reason, 200),
    stale,
    done,
    startedAt: s.startedAt,
    lastAt: s.lastAt,
    turns: s.turns,
    tokens: { ...s.tokens },
    hourly,
    hourlyUsage,
    spans: spansFromMinutes(s.minutes, now),
    progress: s.progress,
    activity: working ? clip(s.activity, 160) : '',
    turnStartedAt: working ? s.turnStartedAt : 0,
    turnSteps: working ? s.turnSteps : 0,
    lastPrompt: clip(s.lastPrompt, 280),
    pending: s.pending,
    limit: s.limit,
    resume: s.resume,
    url: s.url,
    // Jen adresa skutečně pozorované karty. URL odvozená z ID v cache není důkaz,
    // že na webu existuje stejný chat.
    ...(s.connector === 'claude-desktop-code' && s.karta?.url ? { exactUrl: s.karta.url } : {}),
    hooked: Boolean(s.hookAt),
    hookHealth: hookHealth(s, status, hooky, now),
    proces: s.proces ? { pid: s.proces.pid, od: s.proces.od } : null,
    failure: s.failure || null,
    context: s.context || null,
    effort: s.effort || '',
    repo: s.repo || '',
    worktree: s.worktree || '',
    pr: s.pr || null,
    costUsd: s.costUsd ?? null,
    ...(s.observation ? { observation: { ...s.observation } } : {}),
    transcriptSeq: s.seq,
  };
}

export function pruneMinutes(s, now) {
  const from = minuteKey(now - 2 * DAY);
  for (const m of s.minutes) if (m < from) s.minutes.delete(m);
}
