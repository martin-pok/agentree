import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JsonlTail, statSafe, slozkaNejdePrecist, readJson, readdirSafe, toTs, textOf, isInjectedPrompt, clip, clipBlock, MIN, DAY } from '../util.js';
import { touch, pushEntry, resetTranscript, addTokens } from '../model.js';
import { watchTree, createFileQueue } from '../watch.js';
import { appSupportDir, JE_WINDOWS } from '../platform.js';
import { noDataState, nectenoState } from './install-state.js';
import { ui } from '../texty.js';

// Totéž co u Cursoru: mění se jen základ složky, struktura pod ním ne.
const VSCODE_ZDROJ = JE_WINDOWS
  ? '%APPDATA%\\Code\\User\\…\\chatSessions'
  : '~/Library/Application Support/Code/User/…/chatSessions';

/* ---------- GitHub Copilot v VS Code (chatSessions/*.json a *.jsonl) ---------- */

// Novější VS Code ukládá konverzaci jako záznam změn (`chat.useLogSessionStorage`, výchozí zapnuto):
// první řádek je celý stav, další řádky jen úpravy. Tvar podle objectMutationLog.ts ve zdrojovém kódu
// VS Code: 0 = celý stav, 1 = nastavit, 2 = přidat do pole (`i` = od které pozice), 3 = smazat.
// Rozepsaný poslední řádek se přeskočí; poškozený řádek uprostřed znamená „nevím“ (null), protože
// stav poskládaný bez jedné úpravy by mohl tvrdit něco, co není pravda.
export function slozZaznamVsCode(text) {
  const radky = String(text || '').split('\n');
  let stav;
  for (let n = 0; n < radky.length; n++) {
    if (!radky[n].trim()) continue;
    let e;
    try { e = JSON.parse(radky[n]); } catch {
      if (n === radky.length - 1) break;
      return null;
    }
    if (e?.kind === 0) { stav = e.v; continue; }
    if (!stav || typeof stav !== 'object' || !Array.isArray(e?.k) || !e.k.length || ![1, 2, 3].includes(e.kind)) return null;
    if (e.k.some((k) => (typeof k !== 'string' && !Number.isSafeInteger(k)) || k === '__proto__')) return null;
    let cil = stav;
    for (const k of e.k.slice(0, -1)) {
      if (!cil || typeof cil !== 'object' || !Object.hasOwn(cil, k)) return null;
      cil = cil[k];
    }
    if (!cil || typeof cil !== 'object') return null;
    const klic = e.k.at(-1);
    if (e.kind === 1) cil[klic] = e.v;
    else if (e.kind === 3) delete cil[klic];
    else {
      const pole = Object.hasOwn(cil, klic) && Array.isArray(cil[klic]) ? cil[klic] : [];
      if (e.i !== undefined) {
        if (!Number.isSafeInteger(e.i) || e.i < 0 || e.i > pole.length) return null;
        pole.length = e.i;
      }
      for (const v of Array.isArray(e.v) ? e.v : []) pole.push(v);
      cil[klic] = pole;
    }
  }
  return stav && typeof stav === 'object' ? stav : null;
}

// ResponseModelState ve VS Code (chatService.ts). Starší soubory stav nemají, tam rozhoduje `result`.
const VSCODE_STAV = { bezi: 0, hotovo: 1, zruseno: 2, selhalo: 3, ceka: 4 };

export function applyVsCodeChat(s, j, mtimeMs) {
  resetTranscript(s);
  s.turns = 0;
  s.startedAt = 0;
  s.lastAt = 0;
  s.minutes = new Set();
  touch(s, toTs(j.creationDate));
  const requests = Array.isArray(j.requests) ? j.requests : [];
  let lastComplete = true;
  for (const r of requests) {
    const at = toTs(r.timestamp) || toTs(j.lastMessageDate) || mtimeMs;
    touch(s, at);
    const prompt = clipBlock(r.message?.text || textOf(r.message?.parts) || '', 4000);
    if (prompt && !isInjectedPrompt(prompt)) {
      s.turns++;
      s.lastPrompt = prompt;
      if (!s.firstPrompt) s.firstPrompt = prompt;
      pushEntry(s, { at, role: 'user', text: prompt });
    }
    let answer = '';
    for (const part of Array.isArray(r.response) ? r.response : []) {
      if (typeof part?.value === 'string' && !part.kind) answer += part.value;
      else if (part?.kind === 'markdownContent') answer += part.content?.value || '';
      else if (part?.kind === 'toolInvocationSerialized' || part?.kind === 'toolInvocation') {
        if (answer.trim()) { pushEntry(s, { at, role: 'assistant', text: clipBlock(answer, 4000) }); answer = ''; }
        pushEntry(s, {
          at,
          role: 'tool',
          tool: clip(part.toolId || ui('Nástroj'), 60),
          text: clip(part.pastTenseMessage?.value || part.invocationMessage?.value || '', 300),
        });
      }
    }
    if (answer.trim()) pushEntry(s, { at, role: 'assistant', text: clipBlock(answer, 4000) });
    if (r.result?.errorDetails?.message) pushEntry(s, { at, role: 'error', text: clip(r.result.errorDetails.message, 400) });
    if (typeof r.modelId === 'string') s.model = r.modelId.replace(/^copilot\//, '');
    const stav = r.modelState?.value;
    touch(s, toTs(r.modelState?.completedAt));
    lastComplete = Number.isInteger(stav) ? stav !== VSCODE_STAV.bezi && stav !== VSCODE_STAV.ceka : Boolean(r.result);
  }
  touch(s, toTs(j.lastMessageDate));
  if (typeof j.customTitle === 'string' && j.customTitle) s.title = j.customTitle;
  s.staleMs = 2 * MIN;
  // Nedokončené zadání není „Hotovo“, ani když je záznam starší: stáří posuzuje deriveStatus (staleMs).
  s.running = requests.length > 0 && !lastComplete;
  s.runningAt = mtimeMs;
  // Stav konverzace určuje poslední zadání; dřívější chyba, po které práce pokračovala, už neplatí.
  s.pending = null;
  s.failure = null;
  s.limit = null;
  s.prerusenoAt = 0;
  const posledni = requests.at(-1);
  if (!posledni) return;
  s.turnStartedAt = toTs(posledni.timestamp) || 0;
  const at = toTs(posledni.modelState?.completedAt) || mtimeMs;
  const chyba = posledni.result?.errorDetails;
  const stav = posledni.modelState?.value;
  // `observedAt`: soubor se po zavření VS Code nepřepíše, staré čekání proto nese čas, ze kterého je.
  if (stav === VSCODE_STAV.ceka) s.pending = { kind: 'permission', text: ui('Copilot čeká na tvé rozhodnutí ve VS Code'), at: mtimeMs, observedAt: mtimeMs };
  else if (stav === VSCODE_STAV.zruseno || posledni.isCanceled === true) s.prerusenoAt = at;
  else if (chyba?.isQuotaExceeded || chyba?.isRateLimited) s.limit = { reached: true, text: clip(chyba.message || '', 300), at, source: 'transcript' };
  else if (chyba?.message || stav === VSCODE_STAV.selhalo) s.failure = { kind: 'chyba', text: clip(chyba?.message || '', 300) || ui('Copilot skončil chybou'), at, source: 'transcript' };
}

async function workspaceFolder(chatFile) {
  const ws = await readJson(path.join(path.dirname(path.dirname(chatFile)), 'workspace.json'), null);
  const uri = ws?.folder || ws?.workspace;
  if (typeof uri !== 'string' || !uri.startsWith('file://')) return '';
  try { return fileURLToPath(uri); } catch { return ''; }
}

export function createVsCodeCopilotConnector(ctx) {
  const { store, config } = ctx;
  const base = appSupportDir(config.sourceHome);
  const editions = ['Code', 'Code - Insiders'];
  const windowMs = config.windowDays * DAY;
  const seen = new Map();
  const watchers = [];
  let lastEventAt = 0;
  let exists = false;
  let necitelne = [];
  const queue = createFileQueue(sync, 200);

  async function sync(file) {
    const zaznam = file.endsWith('.jsonl');
    if (!zaznam && !file.endsWith('.json')) return;
    const parent = path.basename(path.dirname(file));
    if (parent !== 'chatSessions' && parent !== 'emptyWindowChatSessions') return;
    const stat = await statSafe(file);
    if (!stat?.isFile() || Date.now() - stat.mtimeMs > windowMs || seen.get(file) === stat.mtimeMs) return;
    // Tatáž konverzace může mít vedle nového záznamu ještě starý soubor – platí ten nový.
    if (!zaznam && await statSafe(`${file}l`)) return;
    const j = zaznam ? slozZaznamVsCode(await fs.readFile(file, 'utf8').catch(() => '')) : await readJson(file, null);
    seen.set(file, stat.mtimeMs);
    if (!j || !Array.isArray(j.requests) || !j.requests.length) return;
    const s = store.ensure({ connector: 'vscode-copilot', localId: String(j.sessionId || path.basename(file, path.extname(file))), provider: 'github', app: 'Copilot · VS Code' });
    applyVsCodeChat(s, j, stat.mtimeMs);
    if (parent === 'chatSessions') s.cwd = await workspaceFolder(file);
    if (!s.cwd && typeof j.workingDirectory === 'string' && j.workingDirectory.startsWith('file://')) {
      try { s.cwd = fileURLToPath(j.workingDirectory); } catch { /* cesta z jiného systému */ }
    }
    lastEventAt = Date.now();
    store.commit(s);
  }

  async function scan() {
    exists = false;
    const nejde = [];
    for (const ed of editions) {
      const user = path.join(base, ed, 'User');
      if (!(await statSafe(user))) continue;
      exists = true;
      for (const ws of await readdirSafe(path.join(user, 'workspaceStorage'))) {
        if (!ws.isDirectory()) continue;
        const dir = path.join(user, 'workspaceStorage', ws.name, 'chatSessions');
        for (const f of await readdirSafe(dir)) if (f.isFile()) await queue.run(path.join(dir, f.name));
      }
      const empty = path.join(user, 'globalStorage', 'emptyWindowChatSessions');
      for (const f of await readdirSafe(empty)) if (f.isFile()) await queue.run(path.join(empty, f.name));
      for (const d of [path.join(user, 'workspaceStorage'), empty]) if (await slozkaNejdePrecist(d)) nejde.push(d);
    }
    necitelne = nejde;
  }

  return {
    id: 'vscode-copilot',
    name: 'GitHub Copilot · VS Code',
    provider: 'github',
    kind: 'local',
    verified: false,
    source: VSCODE_ZDROJ,
    description: ui('Chaty a agentní režim Copilotu ve VS Code: přepis, nástroje a model.'),
    async start() {
      await scan();
      for (const ed of editions) {
        const user = path.join(base, ed, 'User');
        watchers.push(watchTree(path.join(user, 'workspaceStorage'), (f) => (f ? queue.schedule(f) : null)));
        watchers.push(watchTree(path.join(user, 'globalStorage', 'emptyWindowChatSessions'), (f) => (f ? queue.schedule(f) : null)));
      }
    },
    scan,
    stop() {
      for (const w of watchers) w.close();
      queue.clear();
    },
    idle: () => queue.idle(),
    status() {
      const count = [...store.sessions.values()].filter((x) => x.connector === 'vscode-copilot').length;
      return {
        ...(count
          ? { state: 'connected', detail: ui('Sleduji {0} chatů Copilotu.', count) }
          : necitelne.length ? nectenoState(necitelne) : noDataState({ installed: ctx.installed?.app(['Visual Studio Code', 'Visual Studio Code - Insiders', 'VSCodium']) ?? null, trace: exists, name: 'VS Code', traceLabel: ui('složka s daty editoru'), whatMissing: ui('nemá uložené chaty Copilotu') })),
        count,
        watching: watchers.some((w) => w.active),
        lastEventAt,
      };
    },
  };
}

/* ---------- GitHub Copilot CLI (~/.copilot/session-state) ---------- */

// Názvy a pole událostí odpovídají typům z oficiálního balíčku @github/copilot-sdk 1.0.34
// (dist/generated/session-events.d.ts). Události označené tam jako `ephemeral: true` (session.idle,
// assistant.usage, user_input.requested…) se na disk neukládají, takže se na ně nedá čekat.
export function applyCopilotEvent(s, o) {
  // Přehraný záznam z kontrolního bodu není nová událost, jen kopie starší historie.
  if (o.checkpoint === true) return;
  const ts = toTs(o.timestamp || o.time || o.createdAt) || Date.now();
  const type = String(o.type || o.kind || '');
  const d = o.data && typeof o.data === 'object' ? o.data : o;
  // Pomocný agent píše do téhož souboru. Jeho práce drží konverzaci v běhu, ale jeho zadání,
  // odpověď ani konec tahu nejsou zadáním, odpovědí a koncem hlavního agenta.
  const pomocny = typeof o.agentId === 'string' && o.agentId !== '';
  const pracuje = () => {
    s.running = true;
    s.runningAt = ts;
    s.ended = false;
    if (s.limit && ts > s.limit.at) s.limit = null;
    if (s.failure && ts > s.failure.at) s.failure = null;
  };
  const skoncil = () => {
    s.running = false;
    s.activity = '';
    s.pending = null;
    s.copilotNastroje = false;
    s.copilotBezi = null;
  };
  touch(s, ts);
  if (/^session\.(start|resume)$/.test(type)) {
    const cwd = d.context?.cwd || d.cwd;
    if (typeof cwd === 'string') s.cwd = cwd;
    if (typeof d.context?.branch === 'string') s.branch = d.context.branch;
    if (typeof d.selectedModel === 'string') s.model = d.selectedModel;
    s.ended = false;
    return;
  }
  if (/model_change|model\.change/.test(type) && typeof d.newModel === 'string') { s.model = d.newModel; return; }
  if (/user\.message/.test(type)) {
    if (pomocny) return;
    const text = clipBlock(textOf(d.content) || d.content || d.message || '', 4000);
    if (typeof text === 'string' && text && !isInjectedPrompt(text)) {
      s.turns++;
      s.lastPrompt = text;
      if (!s.firstPrompt) s.firstPrompt = text;
      pushEntry(s, { at: ts, role: 'user', text });
      pracuje();
      s.pending = null;
      s.copilotNastroje = false;
      s.copilotBezi = null;
      s.turnStartedAt = ts;
      s.turnSteps = 0;
      s.activity = ui('Přemýšlí…');
    }
    return;
  }
  if (/assistant\.turn_start/.test(type)) {
    pracuje();
    if (!s.activity) s.activity = ui('Přemýšlí…');
    return;
  }
  if (/assistant\.message$/.test(type)) {
    if (pomocny) { if (s.running) s.runningAt = ts; return; }
    const text = clipBlock(textOf(d.content) || d.content || '', 4000);
    if (typeof text === 'string' && text) pushEntry(s, { at: ts, role: 'assistant', text });
    s.runningAt = ts;
    // Tah, který si vyžádal nástroje, neskončí prací: po jejich výsledku přijde další (viz turn_end).
    s.copilotNastroje = Array.isArray(d.toolRequests) && d.toolRequests.length > 0;
    return;
  }
  if (/tool\.execution_start|tool\.start/.test(type)) {
    const tool = clip(d.toolName || d.name || ui('Nástroj'), 60);
    const detail = clip(d.arguments?.command || d.arguments?.description || d.arguments?.path || '', 300);
    pushEntry(s, { at: ts, role: 'tool', tool, text: detail });
    s.turnSteps++;
    s.activity = clip(`${tool}${detail ? `: ${detail}` : ''}`, 160);
    pracuje();
    (s.copilotBezi ||= new Set()).add(d.toolCallId || tool);
    // Otázka na uživatele se na disk zapíše jen jako nástroj ask_user (user_input.requested je dočasná).
    if (tool === 'ask_user') {
      const otazka = typeof d.arguments?.question === 'string' ? clip(d.arguments.question, 200) : '';
      s.pending = { kind: 'question', text: otazka || ui('Potřebuje tvé rozhodnutí'), at: ts, toolUseId: d.toolCallId || undefined };
    }
    return;
  }
  if (/tool\.execution_complete/.test(type)) {
    s.copilotBezi?.delete(d.toolCallId || clip(d.toolName || d.name || ui('Nástroj'), 60));
    if (s.pending?.toolUseId && s.pending.toolUseId === d.toolCallId) s.pending = null;
    if (s.running) { s.runningAt = ts; s.activity = ui('Přemýšlí…'); }
    return;
  }
  // Žádost o povolení. Schválenou předem (hookem) ani automaticky vyřízenou člověk neřeší:
  // k té hned následuje permission.completed se stejným requestId.
  if (type === 'permission.requested') {
    if (d.resolvedByHook) return;
    const z = d.permissionRequest || {};
    const co = [z.fullCommandText, z.fileName, z.path, z.url, z.toolName, z.intention].find((x) => typeof x === 'string' && x.trim());
    s.pending = { kind: 'permission', text: co ? clip(co, 200) : ui('Potřebuje povolení k akci'), at: ts, requestId: d.requestId, toolUseId: z.toolCallId || undefined };
    return;
  }
  if (type === 'permission.completed') {
    if (s.pending?.kind === 'permission' && s.pending.requestId === d.requestId) s.pending = null;
    if (s.running) s.runningAt = ts;
    return;
  }
  if (/assistant\.turn_end|turn\.end/.test(type)) {
    // `turn_end` uzavírá jedno volání modelu, ne celé zadání. Po nástrojích následuje další tah;
    // dřív konverzace mezi nimi problikla jako „Hotovo“.
    if (pomocny || s.copilotNastroje) { if (s.running) s.runningAt = ts; return; }
    skoncil();
    return;
  }
  if (/session\.idle/.test(type)) { skoncil(); return; }
  if (type === 'abort') {
    if (pomocny) return;
    skoncil();
    s.prerusenoAt = Math.min(ts, Date.now());
    return;
  }
  if (type === 'session.shutdown') {
    skoncil();
    if (d.shutdownType === 'error') s.failure = { kind: 'chyba', at: ts, source: 'transcript', text: clip(d.errorReason || '', 300) || ui('Copilot skončil chybou') };
    else s.ended = true;
    return;
  }
  if (type === 'session.error') {
    const text = clip(d.message || '', 300) || ui('Copilot skončil chybou');
    pushEntry(s, { at: ts, role: 'error', text });
    if (pomocny) return;
    skoncil();
    if (d.errorType === 'quota' || d.errorType === 'rate_limit') s.limit = { reached: true, text, at: ts, source: 'transcript' };
    else s.failure = { kind: 'chyba', text, at: ts, source: 'transcript' };
    return;
  }
  if (/usage/.test(type)) {
    addTokens(s, ts, { input: d.inputTokens || d.input_tokens || 0, output: d.outputTokens || d.output_tokens || 0, cacheRead: d.cacheReadTokens || 0 });
    return;
  }
  if (/error/.test(type)) {
    pushEntry(s, { at: ts, role: 'error', text: clip(d.message || JSON.stringify(d), 300) });
  }
}

export function createCopilotCliConnector(ctx) {
  const { store, config } = ctx;
  const root = path.join(config.sourceHome, '.copilot');
  const windowMs = config.windowDays * DAY;
  const tails = new Map();
  let watcher = null;
  let exists = false;
  let necitelne = [];
  let lastEventAt = 0;
  const queue = createFileQueue(sync, 80);

  async function sync(file) {
    if (!file.endsWith('.jsonl') || !file.includes(`${path.sep}session-state${path.sep}`)) return;
    const stat = await statSafe(file);
    if (!stat?.isFile()) return;
    let tail = tails.get(file);
    if (!tail) {
      if (Date.now() - stat.mtimeMs > windowMs) return;
      tail = new JsonlTail(file);
      tails.set(file, tail);
    } else if (tail.size === stat.size && tail.mtimeMs === stat.mtimeMs) return;
    const rel = path.relative(path.join(root, 'session-state'), file).split(path.sep);
    const localId = rel.length > 1 ? rel[0] : path.basename(file, '.jsonl');
    const s = store.ensure({ connector: 'copilot-cli', localId, provider: 'github', app: 'Copilot CLI' });
    s.resume = `copilot --resume ${localId}`;
    const lines = await tail.read(stat.size);
    for (const o of lines) applyCopilotEvent(s, o);
    // Spuštěný nástroj nic nezapisuje, dokud neskončí (sestavení, testy) – stejná mez jako u Codexu.
    s.staleMs = s.copilotBezi?.size ? 15 * MIN : 3 * MIN;
    if (lines.length) lastEventAt = Date.now();
    tail.size = stat.size;
    tail.mtimeMs = stat.mtimeMs;
    store.commit(s);
  }

  async function scan() {
    exists = Boolean(await statSafe(root));
    const dir = path.join(root, 'session-state');
    necitelne = await slozkaNejdePrecist(dir) ? [dir] : [];
    for (const e of await readdirSafe(dir)) {
      const full = path.join(dir, e.name);
      if (e.isFile()) await queue.run(full);
      else if (e.isDirectory()) for (const f of await readdirSafe(full)) if (f.isFile()) await queue.run(path.join(full, f.name));
    }
  }

  return {
    id: 'copilot-cli',
    name: 'GitHub Copilot CLI',
    provider: 'github',
    kind: 'local',
    verified: false,
    source: '~/.copilot/session-state',
    description: ui('Konverzace Copilotu v Terminálu: zadání, odpovědi, použité nástroje a průběh práce.'),
    async start() {
      await scan();
      watcher = watchTree(root, (f) => (f ? queue.schedule(f) : scan()));
    },
    scan,
    stop() {
      watcher?.close();
      queue.clear();
    },
    idle: () => queue.idle(),
    status() {
      const count = tails.size;
      return {
        ...(count
          ? { state: 'connected', detail: ui('Sleduji {0} konverzací.', count) }
          : necitelne.length ? nectenoState(necitelne) : noDataState({ installed: ctx.installed?.bin('copilot') ?? null, trace: exists, name: 'Copilot CLI', traceLabel: ui('složka ~/.copilot'), whatMissing: ui('nemá uložené konverzace') })),
        count,
        watching: Boolean(watcher?.active),
        lastEventAt,
      };
    },
  };
}
