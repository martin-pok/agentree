import path from 'node:path';
import { run, toTs, clip, MIN } from '../util.js';
import { touch } from '../model.js';
import { ui } from '../texty.js';
import { webIdCodexCloud, kartaZWebu } from './web.js';

const TASK_ID = /^[A-Za-z0-9_][\w.-]{0,199}$/;
const ACTIVE = new Set(['pending', 'queued', 'running', 'in_progress', 'processing', 'working', 'started']);
// Skutečné stavy z `codex cloud list` jsou pending / ready / applied / error; ostatní jména jsou
// rezerva pro jiné verze. Hotovo = agent doběhl a změny čekají na přečtení.
const DONE = new Set(['ready', 'applied', 'completed', 'succeeded', 'done']);
const FAILED = new Set(['failed', 'error', 'cancelled', 'canceled', 'timed_out']);

function taskUrl(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.hostname !== 'chatgpt.com' ||
        !url.pathname.startsWith('/codex/') || url.username || url.password || url.port) return null;
    url.search = '';
    url.hash = '';
    return url.href;
  } catch { return null; }
}

export function normalizeCodexCloudTask(raw) {
  if (!raw || typeof raw.id !== 'string' || !TASK_ID.test(raw.id)) return null;
  const url = taskUrl(raw.url);
  if (!url) return null;
  const status = String(typeof raw.status === 'string' ? raw.status : raw.status?.type || '').toLowerCase();
  const title = typeof raw.title === 'string' ? clip(raw.title.trim(), 400) : '';
  const updatedAt = toTs(raw.updated_at);
  const createdAt = toTs(raw.created_at);
  return { id: raw.id, url, status, title, updatedAt, createdAt,
    done: DONE.has(status) };
}

// Codex od verze 0.175 příkaz `codex cloud` nemá (nahradil ho interaktivní přepínač --cloud). Není to
// výpadek ani chybějící přihlášení, takže se tak nesmí hlásit a příkaz se nemá zkoušet každých 20 s.
const PRIKAZ_CHYBI = /unrecognized subcommand|unknown (?:sub)?command/i;
const ZKUS_ZNOVU_MS = 60 * MIN;

// Cloudové běhy desktopové aplikace nemají místní JSONL přepis. Codex CLI umí jejich
// autorizovaný seznam přečíst přes stejný účet; žádný token se do Agenteeq nekopíruje.
// Každý domov Codexu (CODEX_HOME) má vlastní přihlášení, a tedy vlastní seznam: čtou se všechny
// a výpadek jednoho účtu neskryje úlohy ani stav druhého.
export function createCodexCloudConnector({ store, config, bin = () => null,
  homes = () => [config.codexHome || path.join(config.sourceHome, '.codex')], ucetDomova = () => null, runImpl = run }) {
  let lastPollAt = 0;
  let lastSuccessAt = 0;
  let pending = null;
  let chybiPrikaz = null; // { program, at } – tenhle Codex cloudové úlohy vypsat neumí
  let bezProgramu = false;
  const chyby = new Map(); // domov → text chyby posledního čtení
  const ulohy = new Map(); // id session → domov, ze kterého se čte

  async function readPage(program, home, cursor) {
    const args = ['cloud', 'list', '--json', '--limit', '20'];
    if (cursor) args.push('--cursor', cursor);
    const result = await runImpl(program, args, { timeout: 10000,
      env: { ...process.env, HOME: config.sourceHome, CODEX_HOME: home } });
    if (!result?.ok) {
      if (PRIKAZ_CHYBI.test(result?.stderr || '')) throw Object.assign(new Error(), { chybiPrikaz: true });
      throw new Error(ui('Codex Cloud není dostupný nebo není přihlášený.'));
    }
    let data;
    try { data = JSON.parse(result.stdout); } catch { throw new Error(ui('Codex Cloud vrátil nečitelný seznam úloh.')); }
    if (!Array.isArray(data?.tasks)) throw new Error(ui('Codex Cloud nevrátil seznam úloh.'));
    return data;
  }

  async function readHome(program, home) {
    const tasks = [];
    const cursors = new Set();
    let cursor = null;
    for (let page = 0; page < 5; page++) {
      const data = await readPage(program, home, cursor);
      tasks.push(...data.tasks);
      if (!data.cursor || typeof data.cursor !== 'string' || cursors.has(data.cursor)) break;
      cursors.add(data.cursor);
      cursor = data.cursor;
    }
    return tasks;
  }

  function applyTask(task, home, now) {
    const s = store.ensure({ connector: 'codex-cloud', localId: task.id,
      provider: 'openai', app: 'Codex · cloud', source: 'cloud' });
    ulohy.set(s.id, home);
    s.url = task.url;
    if (task.title) s.title = task.title;
    else if (!s.title) s.title = ui('Cloudová úloha Codexu');
    s.startedAt ||= Math.min(task.createdAt || task.updatedAt || now, now);
    s.lastAt = Math.max(s.lastAt, Math.min(task.updatedAt || 0, now));
    const running = ACTIVE.has(task.status);
    s.running = running;
    s.runningAt = running ? now : 0;
    s.staleMs = 45 * 1000;
    s.staleReason = '';
    s.activity = running ? ui('Cloudová úloha běží · podle Codexu') : '';
    s.failure = FAILED.has(task.status)
      ? { at: task.updatedAt || now, text: ui('Codex Cloud hlásí selhání úlohy.') } : null;
    if (task.done) s.turns = Math.max(s.turns, 1);
    touch(s, task.updatedAt || task.createdAt || now);
    // Karta otevřená dřív, než úlohu vrátil Codex: převede se sem, ať je agent v přehledu jeden.
    const web = store.get(webIdCodexCloud(task.id));
    if (web) {
      s.karta = kartaZWebu(web);
      if (s.karta.lastAt) touch(s, s.karta.lastAt);
      store.remove(web.id);
    }
    store.commit(s, now);
    const accountId = ucetDomova(home);
    if (accountId && s.accountBinding?.accountId !== accountId) store.bindAccount(s.id, { accountId, source: 'codex-cloud-home', observedAt: now, verified: true });
  }

  // Seznam se nepodařilo přečíst: běžící úloha zestárne s pravým důvodem, ne jako „bez aktivity“.
  function neznamyStav(home) {
    for (const [id, domov] of ulohy) {
      if (home && domov !== home) continue;
      const s = store.get(id);
      if (!s?.running) continue;
      s.staleReason = ui('Stav cloudové úlohy se nepodařilo zjistit');
      store.commit(s);
    }
  }

  async function refresh(force) {
    const program = bin();
    bezProgramu = !program;
    if (!program) { neznamyStav(); return; }
    if (chybiPrikaz && !force && chybiPrikaz.program === program && Date.now() - chybiPrikaz.at < ZKUS_ZNOVU_MS) return;
    // Dva domovy téhož účtu vracejí tentýž seznam, stačí ho číst jednou.
    const ucty = new Set();
    const cile = [...new Set(homes())].filter((home) => {
      const ucet = ucetDomova(home);
      if (!ucet) return true;
      if (ucty.has(ucet)) return false;
      ucty.add(ucet);
      return true;
    });
    for (const home of chyby.keys()) if (!cile.includes(home)) chyby.delete(home);
    const vysledky = await Promise.all(cile.map((home) => readHome(program, home).then((tasks) => ({ home, tasks }), (error) => ({ home, error }))));
    if (vysledky.some((v) => v.error?.chybiPrikaz)) {
      chybiPrikaz = { program, at: Date.now() };
      chyby.clear();
      neznamyStav();
      return;
    }
    chybiPrikaz = null;
    const now = Date.now();
    for (const { home, tasks, error } of vysledky) {
      if (error) { chyby.set(home, error.message); neznamyStav(home); continue; }
      chyby.delete(home);
      lastSuccessAt = now;
      for (const raw of tasks) {
        const task = normalizeCodexCloudTask(raw);
        if (task) applyTask(task, home, now);
      }
    }
  }

  function scan(force = false) {
    if (pending) return pending;
    if (!force && Date.now() - lastPollAt < 20 * 1000) return Promise.resolve();
    lastPollAt = Date.now();
    pending = refresh(force === true).finally(() => { pending = null; });
    return pending;
  }

  function stav() {
    if (bezProgramu) return { state: 'missing', detail: ui('Spustitelný Codex není dostupný.') };
    if (chybiPrikaz) return { state: 'missing', detail: ui('Tahle verze Codexu už cloudové úlohy vypsat neumí (od verze 0.175). Úlohu otevřenou na chatgpt.com/codex uvidíš přes rozšíření prohlížeče.') };
    // Jeden nečitelný účet je chyba, i když druhý odpovídá: jinak by jeho úlohy tiše chyběly.
    // `cloudNevim` jen u toho, kdo cloudové úlohy opravdu má; bez nich by přehled hlásil výpadek napořád.
    if (chyby.size) return { state: 'error', cloudNevim: ulohy.size > 0, detail: [...chyby.values()][0] };
    if (lastSuccessAt) return { state: 'connected', detail: ui('Cloudové úlohy Codexu: {0}. Poslední načtení {1}.', ulohy.size, new Date(lastSuccessAt).toLocaleTimeString('cs-CZ')) };
    return { state: bin() ? 'idle' : 'missing', detail: ui('Čekám na první načtení cloudových úloh Codexu.') };
  }

  return {
    id: 'codex-cloud', name: 'Codex Cloud', provider: 'openai', kind: 'local',
    verified: false, source: 'codex cloud list --json',
    description: ui('Vzdálené úlohy z účtu Codex včetně běhů nativní aplikace.'),
    async start() {}, scan, stop() {}, idle: () => pending || Promise.resolve(),
    status: () => ({ ...stav(), count: ulohy.size,
      watching: Boolean(!chybiPrikaz && lastSuccessAt && Date.now() - lastSuccessAt < 2 * MIN),
      lastEventAt: lastSuccessAt }),
  };
}
