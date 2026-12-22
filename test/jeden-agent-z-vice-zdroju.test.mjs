// Tatáž konverzace ze dvou zdrojů (karta v prohlížeči + cloud nebo místní přepis) je v přehledu jednou.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Store } from '../src/store.js';
import { deriveStatus } from '../src/model.js';
import { createWebConnector } from '../src/connectors/web.js';
import { createCodexCloudConnector } from '../src/connectors/codex-cloud.js';
import { startTestServer, tempDir } from './helpers.mjs';

const config = { sourceHome: '/Users/me', windowDays: 30 };
const uloha = (id, status) => ({ id, url: `https://chatgpt.com/codex/tasks/${id}`, title: 'Oprav testy', status, updated_at: new Date(Date.now() - 60e3).toISOString() });
const karta = (conversationId, generating, o = {}) => ({ site: 'codex-web', conversationId, url: `https://chatgpt.com/codex/tasks/${conversationId}`, title: 'Oprav testy', generating, counts: { user: 1, assistant: 0 }, ...o });
const priprav = (ulohy) => {
  const store = new Store({ config });
  return { store, web: createWebConnector({ store }), cloud: createCodexCloudConnector({ store, config, bin: () => '/bin/codex',
    runImpl: async () => ({ ok: true, stdout: JSON.stringify({ tasks: ulohy() }) }) }) };
};
const ids = (store) => [...store.sessions.keys()].sort();

test('úloha Codexu v cloudu a její karta v prohlížeči jsou jeden agent, ať přijde první kdokoli', async () => {
  let stav = 'pending';
  const { store, web, cloud } = priprav(() => [uloha('task_e_1', stav)]);
  assert.equal(web.ingest(karta('task_e_1', true)).id, 'web:codex-web:task_e_1', 'bez seznamu úloh je karta samostatná');
  await cloud.scan(true);
  assert.deepEqual(ids(store), ['codex-cloud:task_e_1']);
  assert.equal(web.ingest(karta('task_e_1', true)).id, 'codex-cloud:task_e_1');
  assert.deepEqual(ids(store), ['codex-cloud:task_e_1']);
  assert.equal(deriveStatus(store.get('codex-cloud:task_e_1'), Date.now()).status, 'working');
  stav = 'ready';
  await cloud.scan(true);
  web.ingest(karta('task_e_1', false));
  assert.equal(deriveStatus(store.get('codex-cloud:task_e_1'), Date.now()).status, 'waiting');
});

test('jiná úloha ani jiná služba se stejným ID se neslije', async () => {
  const { store, web, cloud } = priprav(() => [uloha('task_e_1', 'pending')]);
  await cloud.scan(true);
  web.ingest(karta('task_e_2', true));
  web.ingest(karta('task_e_1', true, { site: 'chatgpt', url: 'https://chatgpt.com/c/task_e_1' }));
  assert.deepEqual(ids(store), ['codex-cloud:task_e_1', 'web:chatgpt:task_e_1', 'web:codex-web:task_e_2']);
});

test('místní Claude Code s Remote Control otevřený i v prohlížeči je jeden místní agent', async () => {
  const home = await tempDir('agenteeq-rc-');
  const bridge = 'session_01ABCDEFGHJKMN';
  const dir = path.join(home, '.claude', 'projects', '-Users-me-web');
  await fs.mkdir(dir, { recursive: true });
  const soubor = path.join(dir, '11111111-1111-4111-8111-111111111111.jsonl');
  const at = new Date().toISOString();
  await fs.writeFile(soubor, `${JSON.stringify({ type: 'user', sessionId: '11111111-1111-4111-8111-111111111111', cwd: '/Users/me/web', timestamp: at, message: { role: 'user', content: 'Oprav web' } })}\n`);
  const srv = await startTestServer({ AGENTEEQ_SOURCE_HOME: home });
  try {
    const v = { site: 'claude-code-web', conversationId: bridge, url: `https://claude.ai/code/${bridge}`, title: 'Oprav web', generating: true, counts: { user: 1, assistant: 0 } };
    const agenti = () => srv.app.store.list().filter((s) => ['claude-code', 'web', 'claude-desktop-code'].includes(s.connector)).map((s) => s.connector);
    srv.app.connectors.web.ingest(v);
    assert.deepEqual(agenti().sort(), ['claude-code', 'web'], 'dokud přepis ID relace nenese, spojit je nejde');
    await fs.appendFile(soubor, `${JSON.stringify({ type: 'bridge-session', bridgeSessionId: bridge })}\n`);
    for (let i = 0; i < 100 && agenti().length > 1; i++) await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(agenti(), ['claude-code'], 'zmizí i karta, která se už neozve');
    srv.app.connectors.web.ingest(v);
    assert.deepEqual(agenti(), ['claude-code']);
  } finally { await srv.close(); }
});
