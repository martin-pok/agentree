import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { statSafe, slozkaNejdePrecist, readJson, toTs, clip, clipBlock, isInjectedPrompt, MIN, DAY } from '../util.js';
import { touch, addTokens, resetTokens, pushEntry, resetTranscript } from '../model.js';
import { todosProgress } from './claude-code.js';
import { appSupportDir, JE_WINDOWS } from '../platform.js';
import { noDataState, nectenoState } from './install-state.js';
import { watchExactFile } from '../watch.js';
import { ui } from '../texty.js';

// Cesta k datům Cursoru se liší jen základem složky; zbytek struktury je všude stejný.
// Windows varianta zatím není ověřená na skutečném stroji – proto je v docs/CONNECTORS.md
// vedená jako Beta.
const CURSOR_ZDROJ = JE_WINDOWS
  ? '%APPDATA%\\Cursor\\User\\…\\state.vscdb'
  : '~/Library/Application Support/Cursor/…/state.vscdb';

const BUBBLES_MAX = 120;

const parse = (v) => {
  if (typeof v !== 'string') return null;
  try { return JSON.parse(v); } catch { return null; }
};

// Cursor ukládá agenty (Composer) do SQLite: composerHeaders + cursorDiskKV (composerData:*, bubbleId:*).
// Záhlaví agentů za sledované období. Část agentů má jen čas vzniku a čas poslední změny chybí –
// bez náhrady by je podmínka „změněno po …“ vyřadila, i když jsou čerstvé.
export const CURSOR_HEADERS_SQL = 'SELECT composerId, workspaceId, createdAt, lastUpdatedAt, isArchived, isSubagent, value FROM composerHeaders WHERE isSubagent = 0 AND COALESCE(lastUpdatedAt, createdAt) >= ? ORDER BY COALESCE(lastUpdatedAt, createdAt) DESC LIMIT 150';

export function applyCursorComposer(s, { header, head, data, bubbles, folder, now = Date.now(), dbChangedAt = now }) {
  resetTranscript(s);
  s.turns = 0;
  resetTokens(s);
  s.startedAt = 0;
  s.lastAt = 0;
  s.minutes = new Set();
  touch(s, toTs(header.createdAt || data?.createdAt));
  for (const b of bubbles) {
    if (!b) continue;
    const at = toTs(b.createdAt) || toTs(header.lastUpdatedAt);
    touch(s, at);
    const text = clipBlock(typeof b.text === 'string' ? b.text : '', 4000);
    if (b.type === 1) {
      if (text && !isInjectedPrompt(text)) {
        s.turns++;
        s.lastPrompt = text;
        if (!s.firstPrompt) s.firstPrompt = text;
        pushEntry(s, { at, role: 'user', text });
      }
    } else {
      if (text) pushEntry(s, { at, role: 'assistant', text });
      const tool = b.toolFormerData?.name;
      if (tool) pushEntry(s, { at, role: 'tool', tool: clip(tool.replace(/_v\d+$/, '').replace(/_/g, ' '), 60), text: '', status: b.toolFormerData?.status === 'error' ? 'error' : undefined });
    }
    const t = b.tokenCount;
    if (t && (t.inputTokens || t.outputTokens)) addTokens(s, at, { input: t.inputTokens || 0, output: t.outputTokens || 0 });
  }
  touch(s, toTs(header.lastUpdatedAt || data?.lastUpdatedAt));
  if (typeof data?.name === 'string' && data.name) s.title = data.name;
  if (folder) s.cwd = folder;
  if (typeof data?.modelConfig?.modelName === 'string' && data.modelConfig.modelName !== 'default') s.model = data.modelConfig.modelName;
  s.progress = todosProgress(data?.todos);
  const generating = (Array.isArray(data?.generatingBubbleIds) && data.generatingBubbleIds.length > 0) || data?.status === 'generating';
  s.staleMs = 10 * MIN;
  s.running = generating && now - Math.max(s.lastAt, dbChangedAt) < 10 * MIN;
  s.runningAt = s.running ? now : s.lastAt;
  s.activity = s.running ? ui('Pracuje v editoru') : '';
  // `status: aborted` = uživatel běh zastavil: ne „hotovo“, ale „přerušeno“.
  s.prerusenoAt = !s.running && data?.status === 'aborted' ? s.lastAt : 0;
  s.pending = head?.hasBlockingPendingActions ? { kind: 'permission', text: ui('Cursor čeká na schválení akce'), at: s.pending?.at || toTs(header.lastUpdatedAt) || now, source: 'cursor' } : null;
}

export function createCursorConnector(ctx) {
  const { store, config } = ctx;
  const base = path.join(appSupportDir(config.sourceHome), 'Cursor', 'User');
  const dbPath = path.join(base, 'globalStorage', 'state.vscdb');
  const windowMs = config.windowDays * DAY;
  const seen = new Map();
  const folders = new Map();
  let timer = null;
  let hlidace = [];
  let signature = '';
  let exists = false;
  let error = '';
  let lastEventAt = 0;
  let dbChangedAt = 0;
  let Database = null;

  async function folderFor(workspaceId) {
    if (!workspaceId) return '';
    if (folders.has(workspaceId)) return folders.get(workspaceId);
    const ws = await readJson(path.join(base, 'workspaceStorage', String(workspaceId), 'workspace.json'), null);
    let folder = '';
    if (typeof ws?.folder === 'string' && ws.folder.startsWith('file://')) {
      try { folder = fileURLToPath(ws.folder); } catch { folder = ''; }
    }
    folders.set(workspaceId, folder);
    return folder;
  }

  // Průchody jdou za sebou, nikdy souběžně: změna souboru a pravidelná kontrola se mohou potkat.
  // Přijde-li změna během průchodu, proběhne ještě jeden – nic se neztratí ani nezpracuje dvakrát.
  let bezi = null;
  let znovu = false;
  function naplanuj() {
    if (bezi) { znovu = true; return bezi; }
    bezi = (async () => {
      try {
        do { znovu = false; await prochod(); } while (znovu);
      } finally {
        bezi = null;
      }
    })();
    return bezi;
  }

  async function prochod() {
    const stat = await statSafe(dbPath);
    exists = Boolean(stat);
    if (!stat) {
      const slozka = path.dirname(dbPath);
      error = await slozkaNejdePrecist(slozka) ? nectenoState([slozka]).detail : '';
      return;
    }
    const wal = await statSafe(`${dbPath}-wal`);
    const sig = `${stat.mtimeMs}:${stat.size}:${wal?.mtimeMs || 0}:${wal?.size || 0}`;
    const now = Date.now();
    if (sig === signature) {
      // Beze změny v databázi: jen přepočítat zastaralé "generuje".
      for (const s of store.sessions.values()) if (s.connector === 'cursor' && s.running && now - dbChangedAt > 10 * MIN) { s.running = false; store.commit(s, now); }
      return;
    }
    signature = sig;
    dbChangedAt = now;
    if (!Database) {
      try {
        ({ DatabaseSync: Database } = await import('node:sqlite'));
      } catch {
        error = ui('Tato verze Node.js neumí číst SQLite (potřeba Node 22.13+).');
        return;
      }
    }
    let db;
    try {
      db = new Database(dbPath, { readOnly: true });
      const since = now - windowMs;
      let headers;
      try {
        headers = db.prepare(CURSOR_HEADERS_SQL).all(since);
      } catch (err) {
        // Starší Cursor tuhle tabulku nemá. Cokoli jiného je nepovedené čtení, ne „žádní agenti“.
        if (!/no such table/i.test(err.message)) throw err;
        headers = [];
      }
      const getKv = db.prepare('SELECT value FROM cursorDiskKV WHERE key = ?');
      for (const header of headers) {
        // Vyřízené schválení nemusí posunout `lastUpdatedAt`; bez záhlaví v klíči by agent dál „čekal“.
        const verze = `${header.lastUpdatedAt}:${header.value}`;
        if (seen.get(header.composerId) === verze && !store.get(`cursor:${header.composerId}`)?.running) continue;
        const data = parse(getKv.get(`composerData:${header.composerId}`)?.value);
        const list = Array.isArray(data?.fullConversationHeadersOnly) ? data.fullConversationHeadersOnly.slice(-BUBBLES_MAX) : [];
        if (!list.length) {
          seen.set(header.composerId, verze);
          continue;
        }
        const bubbles = list.map((h) => parse(getKv.get(`bubbleId:${header.composerId}:${h.bubbleId}`)?.value));
        const s = store.ensure({ connector: 'cursor', localId: header.composerId, provider: 'cursor', app: 'Cursor' });
        applyCursorComposer(s, { header, head: parse(header.value), data, bubbles, folder: await folderFor(header.workspaceId), now, dbChangedAt });
        seen.set(header.composerId, verze);
        lastEventAt = now;
        store.commit(s, now);
      }
      error = '';
    } catch (err) {
      signature = ''; // zkusí se znovu při další kontrole, i když se soubor nezmění
      error = ui('Databázi Cursoru se nepodařilo přečíst: {0}', clip(err.message, 120));
    } finally {
      try { db?.close(); } catch { /* už zavřeno */ }
    }
  }

  return {
    id: 'cursor',
    name: ui('Cursor · agenti'),
    provider: 'cursor',
    kind: 'local',
    verified: true,
    source: CURSOR_ZDROJ,
    description: ui('Agenti v Cursoru: přepis, nástroje, plán úkolů, generování a čekání na schválení.'),
    async start() {
      await naplanuj();
      // Cursor zapisuje do SQLite s WAL: změnu ohlásí zápis do `state.vscdb-wal` (nebo do databáze při
      // checkpointu). Sledování složky přinese nového agenta do zlomku sekundy; dřívější kontrola
      // po 3 s ho ukazovala až za 3 s. Kontrola po 1 s zůstává jako pojistka, kdyby událost nepřišla
      // (síťový disk, watcher po probuzení) – beze změny souboru stojí jen dva stat().
      const zmena = () => { naplanuj().catch(() => {}); };
      hlidace = [watchExactFile(dbPath, zmena, { retryMs: 5000 }), watchExactFile(`${dbPath}-wal`, zmena, { retryMs: 5000 })];
      timer = setInterval(zmena, 1000);
      timer.unref?.();
    },
    scan: naplanuj,
    stop() {
      clearInterval(timer);
      for (const h of hlidace) h.close();
      hlidace = [];
    },
    idle: async () => {},
    status() {
      const count = [...store.sessions.values()].filter((s) => s.connector === 'cursor').length;
      const bezDat = noDataState({ installed: ctx.installed?.app('Cursor') ?? null, trace: exists, name: 'Cursor', traceLabel: ui('databáze Cursoru'), whatMissing: ui('za posledních {0} dní nemá žádné agenty', config.windowDays) });
      return {
        state: error ? 'error' : count ? 'connected' : bezDat.state,
        detail: error || (count ? ui('Sleduji {0} agentů za {1} dní.', count, config.windowDays) : bezDat.detail),
        count,
        watching: Boolean(timer),
        lastEventAt,
      };
    },
  };
}
