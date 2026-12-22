import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCodexCloudConnector, normalizeCodexCloudTask } from '../src/connectors/codex-cloud.js';
import { createCodexConnector } from '../src/connectors/codex.js';
import { deriveStatus } from '../src/model.js';
import { Store } from '../src/store.js';
import { fakeDatastore } from './helpers.mjs';

// Tvar odpovědi podle openai/codex, codex-rs/cloud-tasks/src/lib.rs (rust-v0.174.0):
// status je pending / ready / applied / error, `summary` jsou počty změn a `created_at` chybí.
const uloha = (id, status, zmena = {}) => ({ id, url: `https://chatgpt.com/codex/tasks/${id}`, title: `Úloha ${id}`, status,
  updated_at: new Date(Date.now() - 60e3).toISOString(), environment_id: null, environment_label: 'me/repo',
  summary: { files_changed: 2, lines_added: 10, lines_removed: 1 }, is_review: false, attempt_total: 1, ...zmena });
const ok = (tasks) => ({ ok: true, stdout: JSON.stringify({ tasks, cursor: null }), stderr: '', code: 0 });
const A = 'codex:aaaaaaaaaaaaaaaa', B = 'codex:bbbbbbbbbbbbbbbb';
const config = { sourceHome: '/Users/me', windowDays: 30 };
const priprav = (opts) => {
  const store = new Store({ config });
  return { store, c: createCodexCloudConnector({ store, config, bin: () => '/bin/codex', ...opts }) };
};

test('stavy skutečného seznamu: běží, hotovo a selhalo', async () => {
  const { store, c } = priprav({ runImpl: async () => ok([uloha('t1', 'pending'), uloha('t2', 'ready'), uloha('t3', 'applied'), uloha('t4', 'error')]) });
  await c.scan(true);
  const stav = (id) => deriveStatus(store.get(`codex-cloud:${id}`), Date.now());
  assert.equal(stav('t1').status, 'working');
  for (const id of ['t2', 't3']) {
    assert.equal(stav(id).status, 'waiting');
    assert.equal(stav(id).done, true, 'dokončená úloha je hotová, ne „bez odpovědi“');
  }
  assert.equal(stav('t4').status, 'failed');
  assert.equal(c.status().state, 'connected');
});

test('Codex bez příkazu cloud: pravdivé vysvětlení a žádné další pokusy každých 20 s', async () => {
  let volani = 0;
  let program = '/bin/codex';
  let odpoved = { ok: false, stdout: '', stderr: "error: unrecognized subcommand 'cloud'\n\nUsage: codex [OPTIONS] [PROMPT]", code: 2 };
  const { c } = priprav({ bin: () => program, runImpl: async () => { volani++; return odpoved; } });
  await c.scan(true);
  assert.equal(c.status().state, 'missing');
  assert.match(c.status().detail, /vypsat neumí/);
  assert.doesNotMatch(c.status().detail, /přihlášený/);
  const skutecne = Date.now;
  try {
    Date.now = () => skutecne() + 60e3;
    await c.scan();
    assert.equal(volani, 1, 'tentýž program se nespouští znovu');
    program = '/opt/codex-starsi';
    odpoved = ok([uloha('t1', 'pending')]);
    Date.now = () => skutecne() + 120e3;
    await c.scan();
    assert.equal(c.status().state, 'connected', 'jiný program se zkusí hned');
  } finally { Date.now = skutecne; }
});

test('každý účet má vlastní seznam i licenci a výpadek jednoho neskryje druhý', async () => {
  const videne = [];
  let bPada = false;
  const { store, c } = priprav({
    homes: () => ['/Users/me/.codex', '/Users/me/druhy', '/Users/me/kopie'],
    ucetDomova: (h) => (h === '/Users/me/druhy' ? B : A),
    runImpl: async (_bin, _args, { env }) => {
      videne.push(env.CODEX_HOME);
      if (env.CODEX_HOME === '/Users/me/druhy') return bPada ? { ok: false, stdout: '', stderr: 'not logged in' } : ok([uloha('b1', 'pending')]);
      return ok([uloha('a1', 'pending')]);
    },
  });
  await c.scan(true);
  assert.deepEqual(videne.sort(), ['/Users/me/.codex', '/Users/me/druhy'], 'tentýž účet se nečte dvakrát');
  assert.equal(store.get('codex-cloud:a1').accountBinding.accountId, A);
  assert.equal(store.get('codex-cloud:b1').accountBinding.accountId, B);

  bPada = true;
  await c.scan(true);
  assert.equal(c.status().state, 'error', 'nečitelný účet se nezamlčí');
  const pozdeji = Date.now() + 50e3;
  const b = deriveStatus(store.get('codex-cloud:b1'), pozdeji);
  assert.equal(b.status, 'waiting');
  assert.equal(b.done, false);
  assert.match(b.reason, /nepodařilo zjistit/);
  assert.doesNotMatch(store.get('codex-cloud:a1').staleReason, /nepodařilo/);
});

test('opakované čtení beze změny neposílá do rozhraní nic', async () => {
  const seznam = [uloha('t1', 'ready')];
  const { store, c } = priprav({ ucetDomova: () => A, runImpl: async () => ok(seznam) });
  await c.scan(true);
  store.ready = true;
  let udalosti = 0;
  store.on('session', () => udalosti++);
  await c.scan(true);
  assert.equal(udalosti, 0);
});

test('cizí adresa ani neplatné ID se nestanou úlohou', () => {
  assert.equal(normalizeCodexCloudTask(uloha('t1', 'ready', { url: 'https://chatgpt.com.evil.example/codex/tasks/t1' })), null);
  assert.equal(normalizeCodexCloudTask(uloha('../t1', 'ready', { url: 'https://chatgpt.com/codex/tasks/t1' })), null);
});

test('místní konverzace Codexu dostane licenci svého domova, jen když pokračovala po přihlášení', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'agenteeq-codex-ucty-'));
  const druhy = path.join(home, 'druhy');
  const now = Date.now();
  const cesta = (domov, id) => path.join(domov, 'sessions', '2026', '10', '19', `rollout-2026-10-19T10-00-00-${id}.jsonl`);
  const tah = (at, type) => `${JSON.stringify({ timestamp: new Date(at).toISOString(), type: 'event_msg', payload: { type } })}\n`;
  const prepis = (domov, id, at) => {
    fs.mkdirSync(path.dirname(cesta(domov, id)), { recursive: true });
    fs.writeFileSync(cesta(domov, id), `${JSON.stringify({ timestamp: new Date(at).toISOString(), type: 'session_meta', payload: { id, originator: 'codex_cli_rs' } })}\n${tah(at, 'task_complete')}`);
  };
  const [nova, stara, cizi] = ['7', '8', '9'].map((n) => `01a0546a-6679-76d3-9454-ba9f37a2401${n}`);
  const prvni = path.join(home, '.codex');
  prepis(prvni, nova, now - 60e3);
  prepis(prvni, stara, now - 7200e3);
  prepis(druhy, cizi, now - 60e3);
  const cfg = { sourceHome: home, codexHome: '', windowDays: 30 };
  const store = new Store({ config: cfg, datastore: fakeDatastore() });
  const c = createCodexConnector({ config: cfg, store });
  try {
    await c.pridejDomov(druhy);
    await c.scan();
    c.bindAccounts([{ home: prvni, accountId: A, od: now - 3600e3 }, { home: druhy, accountId: B, od: now - 3600e3 }]);
    const licence = (id) => store.get(`codex:${id}`).accountBinding?.accountId || null;
    assert.equal(licence(nova), A);
    assert.equal(licence(cizi), B);
    assert.equal(licence(stara), null, 'konverzace starší než přihlášení mohla patřit jinému účtu');
    // Jiné přihlášení v témže domově: minulost se nepřepíše.
    c.bindAccounts([{ home: prvni, accountId: B, od: now }, { home: druhy, accountId: B, od: now - 3600e3 }]);
    assert.equal(licence(nova), A);
    // Pokračování pod novým účtem už pod starou licencí nezůstane.
    fs.appendFileSync(cesta(prvni, nova), tah(now + 1000, 'task_started'));
    await c.scan();
    assert.notEqual(licence(nova), A);
    assert.equal(c.ucetDomova(prvni), B);
  } finally {
    c.stop();
    fs.rmSync(home, { recursive: true, force: true });
  }
});
