import path from 'node:path';
import { JsonlTail, statSafe, toTs, textOf, isInjectedPrompt, clip, clipBlock, lastSegment, hourKey, MIN, DAY } from '../util.js';
import { touch, pushEntry, resetTranscript } from '../model.js';
import { createFileQueue, listFiles, nedavnePrvni } from '../watch.js';
import { createKorenyPrepisu, rozbalCestu } from '../koreny-prepisu.js';
import { ui } from '../texty.js';
import { POCITAC, prikazSProfilem, prostrediProfilu } from '../platform.js';
import { createCodexTerminalTasks } from './codex-terminal-tasks.js';

const UUID_TAIL = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TASK_TAG = /^\s*<scheduled-task\s+name="([^"<>]{1,80})"/;
// A few provider-generated index titles contain visually deceptive mixed-script
// glyphs inside a single word (e.g. Latin + Cyrillic). Prefer the last valid
// index title or the actual first user prompt over displaying corrupt text.
export function readableCodexTitle(value) {
  if (typeof value !== 'string') return '';
  const title = value.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (!title || title.includes('\uFFFD') || /\p{Script=Latin}\p{Script=Cyrillic}|\p{Script=Cyrillic}\p{Script=Latin}/u.test(title)) return '';
  return clip(title, 400);
}
const TOKEN_COUNTER_KEYS = ['input', 'cached', 'output', 'cacheWrite'];

const finiteToken = (value) => Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : 0;

// Codex posílá kumulativní čítače. Některé verze klienta po kompakci vynulují jen jeden
// z nich (nejčastěji cache), takže rozdíl celého součtu by znovu započítal starý kontext.
// Stav je proto veden po jednotlivých čítačích a každý reset se přičte do vlastní báze.
export function createCodexTokenState() {
  return {
    prevUsage: null,
    usageBase: { input: 0, cached: 0, output: 0, cacheWrite: 0 },
    prevCumulative: null,
    usingRequest: false,
    prevProcessed: 0,
    lastTokens: null,
  };
}

export function applyCodexTokenUsage(st, usage, ts, hourly, lastUsage = null) {
  const current = {
    input: finiteToken(usage?.input_tokens),
    cached: finiteToken(usage?.cached_input_tokens),
    output: finiteToken(usage?.output_tokens),
    cacheWrite: finiteToken(usage?.cache_write_input_tokens),
  };
  const unchanged = st.prevUsage && TOKEN_COUNTER_KEYS.every((key) => current[key] === st.prevUsage[key]);
  if (st.prevUsage) {
    for (const key of TOKEN_COUNTER_KEYS) {
      if (current[key] < st.prevUsage[key]) st.usageBase[key] += st.prevUsage[key];
    }
  }
  const cumulative = Object.fromEntries(TOKEN_COUNTER_KEYS.map((key) => [key, st.usageBase[key] + current[key]]));
  const processed = Math.max(0, cumulative.input - cumulative.cached + cumulative.output);
  const legacyDelta = Math.max(0, processed - st.prevProcessed);
  // Kde je k dispozici spotřeba posledního požadavku, dává přesnější hodinový
  // přírůstek než rozdíl kumulativních čítačů po jejich částečném resetu.
  const hasLast = lastUsage && typeof lastUsage === 'object'
    && Number.isFinite(lastUsage.input_tokens)
    && Number.isFinite(lastUsage.output_tokens);
  const request = hasLast ? {
    input: Math.max(0, finiteToken(lastUsage.input_tokens) - finiteToken(lastUsage.cached_input_tokens)),
    output: finiteToken(lastUsage.output_tokens),
    cacheWrite: finiteToken(lastUsage.cache_write_input_tokens),
    cacheRead: finiteToken(lastUsage.cached_input_tokens),
  } : null;
  const delta = request ? (unchanged ? 0 : request.input + request.output) : legacyDelta;
  if (hourly && ts && delta) {
    const key = hourKey(ts);
    hourly[key] = (hourly[key] || 0) + delta;
  }
  st.prevProcessed = Math.max(st.prevProcessed, processed);
  st.prevUsage = current;
  if (request) {
    const prior = st.lastTokens || { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
    st.lastTokens = Object.fromEntries(Object.keys(prior).map((key) => [key, prior[key] + (unchanged ? 0 : request[key])]));
    st.usingRequest = true;
  } else if (st.usingRequest) {
    // Starší událost v jinak novém přepisu: navážeme na dosažené součty, místo
    // přepsání číslem z jiného typu čítače.
    const prev = st.prevCumulative || { input: 0, cached: 0, output: 0, cacheWrite: 0 };
    const output = Math.max(0, cumulative.output - prev.output);
    st.lastTokens.output += output;
    st.lastTokens.input += Math.max(0, legacyDelta - output);
    st.lastTokens.cacheRead += Math.max(0, cumulative.cached - prev.cached);
    st.lastTokens.cacheWrite += Math.max(0, cumulative.cacheWrite - prev.cacheWrite);
  } else {
    st.lastTokens = {
      input: Math.max(0, cumulative.input - cumulative.cached),
      output: cumulative.output,
      cacheWrite: cumulative.cacheWrite,
      cacheRead: cumulative.cached,
    };
  }
  st.prevCumulative = cumulative;
  return { ...st.lastTokens, delta };
}

// Plánované spuštění vkládá zadání do značky <scheduled-task name="…">; její název je jediný lidský popis vlákna.
export const scheduledTaskName = (text) => TASK_TAG.exec(text || '')?.[1]?.trim() || '';

// Pomocné vlákno (automatická kontrola příkazů, spuštěný pomocný agent) nese ID rodičovské konverzace.
export function subagentOf(meta) {
  if (typeof meta?.parent_thread_id !== 'string' || !UUID.test(meta.parent_thread_id)) return null;
  const parentId = `codex:${meta.parent_thread_id}`;
  const sub = meta.source?.subagent;
  if (sub?.thread_spawn) {
    const nick = typeof sub.thread_spawn.agent_nickname === 'string' ? sub.thread_spawn.agent_nickname.trim() : '';
    return { parentId, kind: 'agent', label: nick ? ui('Pomocný agent {0}', clip(nick, 40)) : ui('Pomocný agent') };
  }
  if (meta.thread_source === 'guardian_review' || sub?.other === 'guardian') return { parentId, kind: 'review', label: ui('Automatická kontrola Codexu') };
  return { parentId, kind: 'other', label: ui('Pomocné vlákno Codexu') };
}

export function codexAppName(originator = '') {
  // „Codex Desktop“ zapisuje desktopová aplikace Codex – podle zdroje příkazu `codex app` (openai/codex,
  // codex-rs/cli/src/desktop_app/mac.rs) jde o tentýž balíček `com.openai.codex`, ať se jmenuje
  // Codex.app, nebo ChatGPT.app. Z přepisu se nedá poznat, který z nich to byl, proto obecně „aplikace“.
  if (/desktop/i.test(originator)) return ui('Codex · aplikace');
  if (/vscode/i.test(originator)) return 'Codex · VS Code';
  if (/exec/i.test(originator)) return ui('Codex · na pozadí');
  return 'Codex CLI';
}

export function windowLabel(minutes) {
  if (minutes === 300) return ui('Limit 5 h');
  if (minutes === 10080) return ui('Týdenní limit');
  if (minutes >= 1440 && minutes % 1440 === 0) return ui('Limit {0} d', minutes / 1440);
  return minutes ? ui('Limit {0} h', Math.round(minutes / 60)) : 'Limit';
}

const parseJson = (v) => {
  if (typeof v !== 'string') return v && typeof v === 'object' ? v : null;
  try { return JSON.parse(v); } catch { return null; }
};

export function planProgress(plan) {
  if (!Array.isArray(plan) || !plan.length) return null;
  const done = plan.filter((p) => p?.status === 'completed').length;
  const current = plan.find((p) => p?.status === 'in_progress');
  return { done, total: plan.length, current: clip(current?.step || '', 140) };
}

export function mapCodexItem(item) {
  switch (item?.type) {
    case 'UserMessage': {
      const text = textOf(item.content).trim();
      return text && !isInjectedPrompt(text) ? { role: 'user', text: clipBlock(text, 4000) } : null;
    }
    case 'AgentMessage': {
      const text = textOf(item.content).trim();
      return text ? { role: 'assistant', text: clipBlock(text, 4000) } : null;
    }
    case 'CommandExecution': {
      const cmd = Array.isArray(item.command) ? item.command.join(' ') : item.command || item.commandLine || '';
      const failed = item.status === 'failed' || (typeof item.exitCode === 'number' && item.exitCode !== 0);
      return { role: 'tool', tool: 'Shell', text: clipBlock(String(cmd), 600), status: failed ? 'error' : undefined };
    }
    case 'McpToolCall':
      return {
        role: 'tool',
        tool: clip(item.appName || item.server || 'MCP', 40),
        text: clip(item.actionName || item.tool || '', 200),
        status: item.status === 'failed' ? 'error' : undefined,
      };
    case 'FileChange': {
      const changes = item.changes || item.files;
      let names = [];
      if (Array.isArray(changes)) names = changes.map((c) => lastSegment(typeof c === 'string' ? c : c?.path || c?.file || ''));
      else if (changes && typeof changes === 'object') names = Object.keys(changes).map(lastSegment);
      return { role: 'tool', tool: ui('Úprava souborů'), text: names.filter(Boolean).slice(0, 6).join(', ') };
    }
    case 'WebSearch':
      return { role: 'tool', tool: 'Web', text: clip(item.query || item.action?.query || '', 200) };
    case 'ContextCompaction':
      return { role: 'system', text: ui('Starší část konverzace byla shrnuta') };
    default:
      return null;
  }
}

// Co odečet kreditů říká o zůstatku. `has_credits: false` s nulou nebo bez částky znamená, že
// kredity došly. Dřív se takový odečet zahodil a v aplikaci zůstal poslední kladný zůstatek:
// po vyčerpání 15. 8. tam ještě v září svítilo 5,31, přestože Codex 5 008× hlásil nulu.
export function zustatekKreditu(c) {
  if (!c || typeof c !== 'object') return null;
  const castka = c.balance === null || c.balance === undefined || c.balance === '' ? NaN : Number(c.balance);
  if (Number.isFinite(castka)) return castka;
  return c.has_credits === false ? 0 : null;
}
// Kladný odečet nebo `has_credits` znamená, že kredity tu jsou (nebo byly).
const maKredity = (c, zustatek) => Boolean(c?.has_credits) || zustatek > 0;

// Domov Codexu: CODEX_HOME, jinak ~/.codex (dokumentace Codexu, docs/config.md). Relace leží
// v <domov>/sessions/RRRR/MM/DD/*.jsonl, názvy vláken v <domov>/session_index.jsonl. Domov, který
// prozradí až běžící proces (aplikace z Finderu CODEX_HOME nevidí), se přidá za běhu.
export function domovyCodexu({ home, codexHome = '' }) {
  return [...new Set([rozbalCestu(codexHome, home), path.join(home, '.codex')].filter(Boolean))];
}

export function createCodexConnector(ctx) {
  const { store, config } = ctx;
  const windowMs = config.windowDays * DAY;
  const files = new Map();
  let exists = false;
  // Kořeny, které existují, ale nejdou přečíst (koreny-prepisu.js#necitelne) – „nevím“, ne „nic“.
  let necitelne = [];
  let lastEventAt = 0;
  const queue = createFileQueue(sync);
  const domovy = new Set(domovyCodexu({ home: config.sourceHome, codexHome: config.codexHome }));
  const koreny = createKorenyPrepisu([...domovy].map((d) => path.join(d, 'sessions')), {
    zmena: (koren, soubor) => (soubor ? queue.schedule(soubor) : scanKoren(koren)),
    domov: config.sourceHome,
  });
  const titles = new Map();
  const indexTails = new Map(); // soubor indexu → JsonlTail

  // Názvy vláken z aplikace ChatGPT/Codex: append-only index, platí nejnovější updated_at.
  async function syncIndex() {
    for (const domov of domovy) await syncIndexFile(path.join(domov, 'session_index.jsonl'));
  }

  async function syncIndexFile(indexFile) {
    const stat = await statSafe(indexFile);
    if (!stat?.isFile()) return;
    let indexTail = indexTails.get(indexFile);
    if (!indexTail || stat.size < indexTail.offset) {
      indexTail = new JsonlTail(indexFile);
      indexTails.set(indexFile, indexTail);
    }
    const changed = new Set();
    await indexTail.read(stat.size, (r) => {
      if (typeof r?.id !== 'string') return;
      const name = readableCodexTitle(r.thread_name);
      if (!name) return;
      const at = toTs(r.updated_at);
      const prev = titles.get(r.id);
      if (prev && prev.at > at) return;
      // Jen horní mez; na zobrazení zkracuje model.js#summarize na hranici slova s „…“.
      titles.set(r.id, { name, at });
      changed.add(r.id);
    });
    for (const id of changed) {
      const s = store.get(`codex:${id}`);
      if (s) {
        s.title = titles.get(id).name;
        store.commit(s);
      }
    }
  }

  function addEntry(s, e, ts) {
    pushEntry(s, { ...e, at: ts });
    if (e.role === 'tool') {
      s.turnSteps++;
      s.activity = clip(`${e.tool}${e.text ? `: ${e.text}` : ''}`, 160);
    }
    if (e.role === 'user') {
      s.lastPrompt = e.text;
      if (!s.firstPrompt) s.firstPrompt = e.text;
    }
    if (s.running && ts > s.runningAt) s.runningAt = Math.min(ts, Date.now());
  }

  // Ověřené účty podle domova (src/app.js z `account/rateLimits/read` téhož CODEX_HOME). Snímek
  // limitů v přepisu účet nenese: se dvěma různými účty by se okna jedné licence přepisovala
  // druhou. Snímek se proto přiřadí účtu svého domova; když to nejde, do limitů se nezapíše
  // (čísla každého účtu dodá app-server zvlášť). S jedním účtem zůstává sdílený klíč. Řada kreditů
  // je jen jedna, proto se se dvěma účty z přepisu nezapisuje vůbec.
  let uctyDomovu = new Map();
  const ucetSnimku = (st) => {
    const ruzne = new Set(uctyDomovu.values());
    if (ruzne.size <= 1) return { accountId: null, nejasne: false, viceUctu: false };
    const accountId = uctyDomovu.get(st?.domov) || null;
    return { accountId, nejasne: !accountId, viceUctu: true };
  };

  // Licence konverzace: účet přihlášený v témže domově, ale jen když konverzace pokračovala po
  // posledním zápisu přihlášení (`od` = čas auth.json). Starší mohla patřit dřív přihlášenému účtu,
  // zůstane proto bez licence. Konverzace, která pokračuje pod jiným účtem, o starou licenci přijde
  // a novou dostane až s dalším zápisem.
  let prihlaseniDomovu = new Map(); // domov → { accountId, od, observedAt }
  function priradUcet(st) {
    const p = prihlaseniDomovu.get(st.domov);
    const s = store.get(`codex:${st.localId}`);
    if (!p || !s || !(s.lastAt >= p.od) || s.accountBinding?.accountId === p.accountId) return;
    const r = store.bindAccount(s.id, { accountId: p.accountId, source: 'codex-home-login', observedAt: p.observedAt, verified: true });
    if (r.reason === 'identity_conflict') store.unbindAccount(s.id);
  }

  function rateLimits(s, rl, ts, st) {
    const { accountId, nejasne, viceUctu } = ucetSnimku(st);
    for (const slot of nejasne ? [] : ['primary', 'secondary']) {
      const w = rl[slot];
      if (!w || typeof w.used_percent !== 'number') continue;
      const resetsAt = toTs(w.resets_at) || (typeof w.resets_in_seconds === 'number' ? ts + w.resets_in_seconds * 1000 : null);
      store.setLimit({
        id: `codex:${rl.limit_id || 'codex'}:${slot}${accountId ? `:${accountId}` : ''}`,
        ...(accountId ? { accountId } : {}),
        provider: 'openai',
        app: 'Codex',
        label: windowLabel(w.window_minutes),
        usedPercent: w.used_percent,
        windowMinutes: w.window_minutes || null,
        resetsAt,
        // Příznak `rate_limit_reached_type` patří celému snímku: vyčerpaný týden nesmí označit
        // i okno 5 h. Okno je vyčerpané podle svého procenta, nebo když příznak jmenuje právě je.
        reached: w.used_percent >= 100 || (typeof rl.rate_limit_reached_type === 'string' && rl.rate_limit_reached_type.toLowerCase().includes(slot)),
        plan: rl.plan_type || null,
        text: '',
        at: ts,
      });
    }
    const c = rl.credits;
    const zustatek = zustatekKreditu(c);
    if (zustatek !== null && !viceUctu) ulozKredit({ balance: zustatek, unlimited: Boolean(c.unlimited), at: ts, zdroj: s.id }, maKredity(c, zustatek));
    // The snapshot can report an exhausted primary/secondary window without
    // rate_limit_reached_type. The global quota tile already knows this, but
    // without a session limit deriveStatus wrongly says "čeká na zadání".
    // A zero credit balance alone is NOT evidence that a subscription is blocked.
    const exhausted = ['primary', 'secondary']
      .map((slot) => {
        const w = rl[slot];
        if (!w || typeof w.used_percent !== 'number' || w.used_percent < 100) return null;
        const resetsAt = toTs(w.resets_at)
          || (typeof w.resets_in_seconds === 'number' ? ts + w.resets_in_seconds * 1000 : null);
        // Old snapshots should never resurrect an already reset limit.
        if (resetsAt && resetsAt <= ts) return null;
        return { label: windowLabel(w.window_minutes), resetsAt };
      })
      .filter(Boolean)
      .sort((a, b) => (b.resetsAt || 0) - (a.resetsAt || 0))[0];
    if (rl.rate_limit_reached_type || exhausted) {
      s.limit = exhausted
        ? { reached: true, label: exhausted.label, text: '', at: ts, resetsAt: exhausted.resetsAt }
        : { reached: true, text: rl.plan_type ? ui('Limit plánu {0} je vyčerpaný', rl.plan_type) : ui('Limit plánu je vyčerpaný'), at: ts, resetsAt: toTs(rl.primary?.resets_at) || null };
    } else if (s.limit && ts > s.limit.at) {
      s.limit = null;
    }
  }

  function apply(st, s, o) {
    const ts = toTs(o.timestamp);
    const p = o.payload || {};
    switch (o.type) {
      case 'session_meta': {
        if (p.cwd) s.cwd = p.cwd;
        s.app = codexAppName(p.originator);
        if (p.git?.branch) s.branch = p.git.branch;
        if (p.id) s.resume = prikazSProfilem(`codex resume ${p.id}`, prostrediProfilu('codex', s.profil));
        const sub = subagentOf(p);
        if (sub) {
          s.parentId = sub.parentId;
          s.subagent = { kind: sub.kind, label: sub.label };
        }
        touch(s, toTs(p.timestamp) || ts);
        return;
      }
      case 'turn_context':
        if (p.model) s.model = p.model;
        if (p.cwd) s.cwd = p.cwd;
        return;
      case 'compacted':
        pushEntry(s, { at: ts, role: 'system', text: ui('Starší část konverzace byla shrnuta') });
        return;
      case 'event_msg':
        switch (p.type) {
          case 'task_started':
            s.turns++;
            s.running = true;
            s.runningAt = Math.min(ts, Date.now());
            s.turnStartedAt = ts;
            s.turnSteps = 0;
            s.activity = ui('Přemýšlí…');
            s.pending = null;
            s.failure = null;
            touch(s, ts);
            return;
          case 'task_complete': {
            s.running = false;
            s.activity = '';
            // Current Codex persists unsuccessful turns as task_complete with an
            // error. The event name alone is not proof of a successful answer.
            if (p.error) {
              const message = typeof p.error === 'string' ? p.error : p.error.message;
              const text = typeof message === 'string' && message.trim() ? clip(message, 300) : ui('Codex skončil chybou');
              const info = p.error?.codex_error_info || p.error?.codexErrorInfo;
              if (typeof info === 'string' && /usage[_-]?limit[_-]?exceeded|rate[_-]?limit[_-]?reached/i.test(info)) {
                s.limit = { reached: true, text, at: ts, source: 'transcript' };
                s.failure = null;
              } else {
                s.failure = { kind: 'chyba', text, at: ts, source: 'transcript' };
              }
            }
            touch(s, ts);
            return;
          }
          // Přerušený tah (Esc, nové zadání místo běžícího, konec revize) končí jako task_complete,
          // jen se nehlásí jako „hotovo“. Název a důvody (`interrupted`, `replaced`, `review_ended`)
          // podle zdroje openai/codex (protocol.rs, rollout/policy.rs – událost se do přepisu ukládá).
          case 'turn_aborted':
            s.running = false;
            s.activity = '';
            s.toolWaitSince = 0;
            s.prerusenoAt = Math.min(ts || Date.now(), Date.now());
            pushEntry(s, { at: ts, role: 'system', text: p.reason === 'interrupted' ? ui('Přerušeno uživatelem') : ui('Tah přerušen') });
            touch(s, ts);
            return;
          case 'token_count': {
            const t = p.info?.total_token_usage;
            if (t) {
              // Hlavní metrika je vstup + výstup bez cache; reset jednotlivého čítače
              // se řeší v applyCodexTokenUsage, aby nevznikl falešný skok.
              const cur = applyCodexTokenUsage(st, t, ts, s.hourly, p.info?.last_token_usage);
              s.tokens = { input: cur.input, output: cur.output, cacheWrite: cur.cacheWrite, cacheRead: cur.cacheRead };
            }
            if (p.rate_limits) rateLimits(s, p.rate_limits, ts, st);
            touch(s, ts);
            return;
          }
          case 'item_completed': {
            if (!st.useItems) {
              // Nový formát přepisu je úplný – položky ze starého formátu (response_item) zahodit i s odvozenými poli.
              st.useItems = true;
              const terminalTasks = st.terminalTasks.snapshot();
              const terminalAt = new Map(s.transcript.filter(e => e.backgroundTask).map(e => [e.backgroundTask.id, e.at]));
              resetTranscript(s);
              for (const backgroundTask of terminalTasks) {
                if (terminalAt.has(backgroundTask.id)) pushEntry(s, { at: terminalAt.get(backgroundTask.id), role: 'system', backgroundTask });
              }
              s.firstPrompt = '';
              s.lastPrompt = '';
            }
            if (p.item?.type === 'UserMessage' && !s.taskName) s.taskName = scheduledTaskName(textOf(p.item.content));
            const e = mapCodexItem(p.item);
            if (e) addEntry(s, e, ts);
            touch(s, ts);
            return;
          }
          default:
            return;
        }
      case 'response_item': {
        if (st.terminalTasks.apply(o)) {
          // Reuse the host-only transcript stream; never expose PTY output or IDs in session summaries.
          pushEntry(s, { at: ts, role: 'system', backgroundTask: st.terminalTasks.latest() });
        }
        if (p.type === 'function_call' && p.name === 'update_plan') {
          const progress = planProgress(parseJson(p.arguments)?.plan);
          if (progress) s.progress = progress;
        }
        if (st.useItems) return;
        if (p.type === 'message') {
          const text = textOf(p.content).trim();
          if (!text) return;
          if (p.role === 'user' && !s.taskName) s.taskName = scheduledTaskName(text);
          if (p.role === 'user' && !isInjectedPrompt(text)) addEntry(s, { role: 'user', text: clipBlock(text, 4000) }, ts);
          else if (p.role === 'assistant') addEntry(s, { role: 'assistant', text: clipBlock(text, 4000) }, ts);
        } else if (p.type === 'function_call' || p.type === 'custom_tool_call') {
          const args = parseJson(p.arguments);
          const cmd = args?.cmd ?? args?.command;
          const detail = Array.isArray(cmd) ? cmd.join(' ') : typeof cmd === 'string' ? cmd : typeof p.input === 'string' ? p.input : '';
          const tool = ['exec', 'shell', 'exec_command', 'local_shell'].includes(p.name) ? 'Shell' : p.name;
          addEntry(s, { role: 'tool', tool, text: clipBlock(detail, 600) }, ts);
        }
        touch(s, ts);
        return;
      }
      default:
        return;
    }
  }

  async function sync(file) {
    if (!file.endsWith('.jsonl') || koreny.najdi(file)?.hloubka !== 3) return;
    const stat = await statSafe(file);
    if (!stat?.isFile()) {
      // Přepis zmizel: odebrat z přehledu hned, ne až po restartu.
      mimoObdobi.delete(file);
      const gone = files.get(file);
      if (gone) {
        store.remove(`codex:${gone.localId}`);
        files.delete(file);
      }
      return;
    }
    let st = files.get(file);
    if (!st && Date.now() - stat.mtimeMs > windowMs) {
      mimoObdobi.set(file, stat.mtimeMs);
      return;
    }
    mimoObdobi.delete(file);
    if (st && stat.size < st.tail.offset) {
      store.remove(`codex:${st.localId}`);
      files.delete(file);
      st = null;
    }
    // Nezměněný soubor nemá co přinést (název z indexu se dopisuje v syncIndexFile).
    if (st && st.size === stat.size && st.mtimeMs === stat.mtimeMs) return;
    if (!st) {
      const base = path.basename(file, '.jsonl');
      st = { tail: new JsonlTail(file), domov: path.resolve(path.dirname(koreny.najdi(file).koren)), localId: base.match(UUID_TAIL)?.[0] || base, useItems: false, terminalTasks: createCodexTerminalTasks(), ...createCodexTokenState() };
      files.set(file, st);
    }
    const s = store.ensure({ connector: 'codex', localId: st.localId, provider: 'openai', app: 'Codex' });
    s.profil = { domov: st.domov, vychozi: st.domov === path.resolve(config.sourceHome, '.codex') };
    // A real rollout supersedes metadata discovered through thread/list.
    s.metadataOnly = false;
    s.source = 'local';
    s.staleMs = 15 * MIN;
    const title = titles.get(st.localId);
    if (title) s.title = title.name;
    const lines = await st.tail.read(stat.size, (o) => apply(st, s, o));
    if (lines) lastEventAt = Date.now();
    st.size = stat.size;
    st.mtimeMs = stat.mtimeMs;
    store.commit(s);
    priradUcet(st);
  }

  // Zůstatek kreditů Codex zapisuje do každé session. Sledované okno je 30 dní, ale historie nákupů
  // sahá dál – jednorázově proto projdeme i starší soubory a bereme z nich výhradně řádky s kredity
  // (žádné konverzace, žádné tokeny). Běží na pozadí po prvním průchodu, ať to nezdržuje start.
  // Nulové odečty, které přijdou dřív, než je jasné, jestli tu kredity kdy byly: historie nákupů
  // se načítá až na pozadí po prvním průchodu. Bez podržení by se zářijové nuly zahodily a zůstatek 0
  // by nesl datum z poloviny srpna. Drží se jen první a poslední – mezi nimi je to pořád nula.
  const nuly = { prvni: null, posledni: null };
  const kreditZaznam = (x) => ({ id: 'codex', provider: 'openai', app: 'Codex', label: 'Kredity Codex', balance: x.balance, unlimited: x.unlimited, at: x.at, zdroj: x.zdroj });
  function doplnNuly() {
    if (!store.hasCredits('codex')) return;
    for (const x of [nuly.prvni, nuly.posledni]) if (x) store.setCredits(kreditZaznam(x));
    nuly.prvni = nuly.posledni = null;
  }
  function ulozKredit(x, kladny) {
    if (kladny || store.hasCredits('codex')) {
      store.setCredits(kreditZaznam(x));
      doplnNuly();
      return;
    }
    if (!nuly.prvni || x.at < nuly.prvni.at) nuly.prvni = x;
    if (!nuly.posledni || x.at > nuly.posledni.at) nuly.posledni = x;
  }

  let historieKreditu = false;
  async function scanCreditHistory() {
    if (historieKreditu) return 0;
    historieKreditu = true;
    // Řada kreditů je jedna pro Codex; se dvěma různými účty by do ní padaly odečty obou.
    // Aktuální zůstatek každého účtu pak dodá app-server zvlášť (src/app.js).
    if (new Set(uctyDomovu.values()).size > 1) return 0;
    const hranice = Date.now() - windowMs;
    let bodu = 0;
    const odecty = [];
    const soubory = [];
    for (const koren of koreny.seznam()) soubory.push(...await listFiles(koren, 3, (x) => x.endsWith('.jsonl')));
    for (const f of soubory) {
      const stat = await statSafe(f);
      if (!stat?.isFile() || stat.mtimeMs >= hranice) continue; // novější soubory čte běžný průchod
      const tail = new JsonlTail(f);
      try {
        await tail.read(stat.size, (o) => {
        const rl = o.payload?.info?.rate_limits ?? o.payload?.rate_limits ?? o.payload?.token_count?.rate_limits;
        const c = rl?.credits;
        const zustatek = zustatekKreditu(c);
        const at = toTs(o.timestamp);
        if (zustatek === null || !at) return;
        odecty.push({ at, balance: zustatek, unlimited: Boolean(c.unlimited), kladny: maKredity(c, zustatek), zdroj: f });
        });
      } catch { continue; }
    }
    // Soubory se čtou v libovolném pořadí, proto se o nulách rozhoduje až nad všemi odečty naráz:
    // když kredity kdykoli byly, patří do historie i nuly (i ty z doby před prvním nákupem).
    if (!odecty.some((x) => x.kladny) && !store.hasCredits('codex')) return 0;
    for (const x of odecty) {
      store.setCredits(kreditZaznam(x));
      bodu++;
    }
    doplnNuly();
    return bodu;
  }

  // Pravidelný průchod je pojistka za sledování souborů: soubor, do kterého se hodinu nezapsalo,
  // se kontroluje při každém šestém průchodu, nové a nedávno psané pokaždé (viz claude-code.js).
  let dokonceni = null;
  let pruchod = 0;
  const mimoObdobi = new Map();
  const klidny = (f) => {
    const m = files.get(f)?.mtimeMs ?? mimoObdobi.get(f);
    return m !== undefined && Date.now() - m > 60 * MIN;
  };

  async function scanKoren(koren, plny = true) {
    await syncIndex();
    const soubory = await listFiles(koren, 3, (x) => x.endsWith('.jsonl'));
    // Mezi soubory se uvolní vlákno: požadavky okna (stav, detail) nečekají na dočtení všeho.
    for (const f of soubory) if (plny || !klidny(f)) { await queue.run(f); await new Promise((r) => setImmediate(r)); }
    return soubory;
  }

  // Start: nejdřív vlákna z posledních dvou dnů (nejnovější první), zbytek dočte plný průchod
  // na pozadí (viz claude-code.js#scanNedavne).
  async function scanNedavne() {
    exists = (await koreny.existujici()).length > 0;
    necitelne = await koreny.necitelne();
    await syncIndex();
    for (const koren of koreny.seznam()) for (const f of await nedavnePrvni(await listFiles(koren, 3, (x) => x.endsWith('.jsonl')), Date.now() - 2 * DAY)) await queue.run(f);
  }

  async function scan() {
    exists = (await koreny.existujici()).length > 0;
    necitelne = await koreny.necitelne();
    const plny = pruchod++ % 6 === 0;
    const videne = new Set();
    for (const koren of koreny.seznam()) for (const f of await scanKoren(koren, plny)) videne.add(f);
    // Soubory, které mezitím zmizely, projdou synchronizací ještě jednou – ta je z přehledu odebere.
    for (const known of [...files.keys()]) if (!videne.has(known)) await queue.run(known);
  }

  // Domov, který prozradil běžící proces (CODEX_HOME). Nový se hned projde a začne sledovat.
  async function pridejDomov(domov) {
    const cesta = path.resolve(domov);
    if (domovy.has(cesta)) return false;
    domovy.add(cesta);
    koreny.pridej(path.join(cesta, 'sessions'));
    await scanKoren(path.join(cesta, 'sessions'));
    return true;
  }

  return {
    id: 'codex',
    name: ui('Codex · aplikace, CLI a VS Code'),
    provider: 'openai',
    kind: 'local',
    verified: true,
    source: '~/.codex/sessions (a CODEX_HOME)',
    description: ui('Přepis v reálném čase, stav úlohy, tokeny, limity plánu a zůstatek kreditů.'),
    /** [{ home, accountId, od }] – ověřené účty jednotlivých domovů (viz ucetSnimku a priradUcet). */
    bindAccounts(ucty = []) {
      uctyDomovu = new Map(ucty.filter((u) => u?.home && u.accountId).map((u) => [path.resolve(u.home), u.accountId]));
      prihlaseniDomovu = new Map(ucty.filter((u) => u?.home && u.accountId && u.od > 0)
        .map((u) => [path.resolve(u.home), { accountId: u.accountId, od: u.od, observedAt: Date.now() }]));
      for (const st of files.values()) priradUcet(st);
      // Sdílená okna z doby jednoho účtu by po přidání druhého ukazovala čísla neznámo čí.
      if (new Set(uctyDomovu.values()).size > 1) {
        for (const l of store.limitList()) if (l.provider === 'openai' && l.id.startsWith('codex:') && !l.accountId) store.removeLimit(l.id);
      }
    },
    async start() {
      await scanNedavne();
      koreny.start();
      // Historie nákupů kreditů doběhne na pozadí; případná chyba nesmí shodit konektor.
      setTimeout(() => { scanCreditHistory().catch(() => {}); }, 2000).unref?.();
    },
    // Plný průchod sledovaného období (starší konverzace). Spouští ho aplikace, až okno dostane první
    // data (src/app.js#start) – parsování stovek MB jinak brzdí první vykreslení.
    dokoncit: () => (dokonceni ||= scan()),
    dokonceno: () => (dokonceni ||= scan()),
    scan,
    scanCreditHistory,
    pridejDomov,
    zkusKoreny: () => koreny.zkusChybejici(),
    domovy: () => [...domovy],
    ucetDomova: (home) => uctyDomovu.get(path.resolve(home)) || null,
    stop() {
      koreny.stop();
      queue.clear();
    },
    idle: () => queue.idle(),
    status() {
      const count = files.size;
      const necteno = necitelne.length ? ui('Složku {0} nejde přečíst (chybí oprávnění), konverzace v ní nejsou vidět.', necitelne.join(', ')) : '';
      return {
        state: necteno && !count ? 'error' : count ? 'connected' : exists ? 'idle' : 'missing',
        detail: necteno && !count ? necteno : count ? `${ui('Sleduji {0} konverzací za posledních {1} dní.', count, config.windowDays)}${necteno ? ` ${necteno}` : ''}` : exists ? ui('Složka existuje, zatím bez konverzací.') : ui('Na {0} nejsou žádné konverzace Codexu.', POCITAC.tomto),
        count,
        watching: koreny.sleduje(),
        lastEventAt,
      };
    },
  };
}
