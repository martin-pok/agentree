import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, api, pairExtension, EXTENSION_ORIGIN } from './helpers.mjs';

// Klik na agenta v okně rozšíření vede rovnou do konverzace, ne do Agenteeq: webový chat vrátí
// adresu pro Chrome, ostatní se otevřou hlavní akcí (v testu suchý běh, AGENTEEQ_OPEN=dry).
async function fixture(t) {
  const server = await startTestServer({ AGENTEEQ_DESKTOP: '1' });
  t.after(() => server.close());
  const messages = [];
  server.app.nastavDesktop((m) => messages.push(m));
  const now = Date.now();
  const pridej = (o) => { const s = server.app.store.ensure(o.zaklad); Object.assign(s, { running: true, runningAt: now, lastAt: now, staleMs: 30_000, title: 'Agent' }, o.pole); server.app.store.commit(s, now); return s; };
  const web = pridej({ zaklad: { connector: 'web', localId: 'chatgpt:abc', provider: 'openai', app: 'ChatGPT', source: 'web' }, pole: { url: 'https://chatgpt.com/c/abc' } });
  const cloud = pridej({ zaklad: { connector: 'claude-desktop-code', localId: 'session_01FixtureRemoteAgent123', provider: 'anthropic', app: 'Claude Desktop · vzdálený Code', source: 'desktop-cache' }, pole: { url: 'https://claude.ai/code/session_01FixtureRemoteAgent123' } });
  const proces = pridej({ zaklad: { connector: 'claude-code', localId: 'jen-proces', provider: 'anthropic', app: 'Claude Code' }, pole: {} });
  const paired = await pairExtension(server.url);
  const send = (id, h = {}) => api(server.url).send('POST', '/api/extension/open-agent', { id }, { Origin: EXTENSION_ORIGIN, 'X-Agenteeq-Token': paired.token, ...h });
  return { server, messages, web, cloud, proces, send };
}

test('rozšíření: vzdálený Claude otevře přesný chat claude.ai/code/<id> i bez ověřené karty', async (t) => {
  const f = await fixture(t);
  const w = await f.send(f.web.id);
  assert.equal(w.status, 200);
  assert.equal(w.body.url, 'https://chatgpt.com/c/abc');
  // Vlastník 14. 11. 2026: k čekajícímu agentovi jedním klikem. Odkaz se skládá z ověřeného ID,
  // nikdy aktivace Claude s posledním cizím chatem.
  const c = await f.send(f.cloud.id);
  assert.equal(c.status, 200);
  assert.equal(c.body.url, 'https://claude.ai/code/session_01FixtureRemoteAgent123');
  assert.equal(f.messages.length, 0, 'okno Agenteeq se nepřepíná');
  f.server.app.connectors.web.ingest({ site: 'claude-code-web', conversationId: 'session_01FixtureRemoteAgent123', url: 'https://claude.ai/code/session_01FixtureRemoteAgent123', generating: true, counts: { user: 1, assistant: 0 } });
  const verified = await f.send(f.cloud.id);
  assert.equal(verified.body.url, 'https://claude.ai/code/session_01FixtureRemoteAgent123');
  assert.equal(f.server.app.runs.children.size, 0);
});

test('rozšíření: bez místa, kam konverzace vede, ukáže agenta v Agenteeq; cizí a neznámé odmítne', async (t) => {
  const f = await fixture(t);
  const r = await f.send(f.proces.id);
  assert.equal(r.status, 200);
  assert.ok(r.body.opened || r.body.focused);
  assert.equal((await f.send('claude-code:neexistuje')).status, 404);
  assert.equal((await f.send(f.web.id, { 'X-Agenteeq-Token': '' })).status, 401);
  assert.equal((await f.send(f.web.id, { Origin: 'https://evil.example' })).status, 401);
  assert.equal((await f.send(f.web.id, { 'X-Forwarded-For': '198.51.100.4' })).status, 403);
});

test('rozšíření: skutečný proces bez přepisu neskončí chybou – otevře se jeho detail, nebo aplikace Codex', async (t) => {
  const f = await fixture(t);
  const now = Date.now();
  const proces = (connector, app) => {
    const s = f.server.app.store.ensure({ connector, localId: 'proces-4242', provider: 'openai', app, source: 'proces' });
    Object.assign(s, { proces: { pid: 4242, od: now, popis: '' }, lastAt: now, title: app });
    f.server.app.store.commit(s, now);
    return s.id;
  };
  const cli = await f.send(proces('claude-code', 'Claude Code'));
  assert.deepEqual([cli.status, cli.body.focused], [200, true], JSON.stringify(cli.body));
  const codex = await f.send(proces('codex', 'Codex · aplikace'));
  assert.deepEqual([codex.status, codex.body.opened, codex.body.label], [200, true, 'Codex'], JSON.stringify(codex.body));
});
