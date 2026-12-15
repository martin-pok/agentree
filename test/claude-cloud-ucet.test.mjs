import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { relaceZApi, nactiCloudoveRelace, nactiCloudovouRelaci, nactiUdalostiRelace, slucRelace, CLOUD_API, zpravaZUdalosti, slucPrepis } from '../src/connectors/claude-desktop-code.js';
import { prihlaseniClaudeCode } from '../src/platform.js';
import { tempDir, startTestServer, waitFor } from './helpers.mjs';

// Stav cloudových agentů Claude Code přímo z účtu (týž dotaz jako `claude --teleport`). Žádný test
// nesahá na skutečnou klíčenku, skutečné přihlášení ani síť: přihlášení i fetch jsou podstrčené.
const ted = Date.parse('2026-10-24T10:00:00Z');
const iso = (ms) => new Date(ted + ms).toISOString();
const surova = (o = {}) => ({ id: 'session_019pjCMAW6NZjG9fzTfPLyCe', title: 'AGTQ – nejnovější', status: 'active', worker_status: 'running', created_at: iso(-3600e3), last_event_at: iso(-5e3), config: { model: 'claude-opus-5-5', sources: [{ type: 'git_repository', url: 'https://github.com/martin-pok/agentree' }] }, ...o });
const odpoved = (status, body, hlavicky = {}) => ({ ok: status >= 200 && status < 300, status, headers: new Headers(hlavicky), json: async () => body });

test('relace z účtu: tvar jako seznam v cache, stav podle worker_status a archivace', () => {
  const r = relaceZApi(surova());
  assert.equal(r.id, 'session_019pjCMAW6NZjG9fzTfPLyCe');
  assert.equal(relaceZApi(surova({ id: 'cse_019pjCMAW6NZjG9fzTfPLyCe' })).apiId, 'cse_019pjCMAW6NZjG9fzTfPLyCe');
  assert.equal(r.type, 'session');
  assert.equal(r.session_status, 'running');
  assert.equal(r.updated_at, iso(-5e3));
  assert.equal(r.session_context.model, 'claude-opus-5-5');
  assert.equal(relaceZApi(surova({ worker_status: 'requires_action' })).session_status, 'requires_action');
  assert.equal(relaceZApi(surova({ status: 'archived' })).session_status, 'archived');
  assert.equal(relaceZApi(surova({ worker_status: undefined })).session_status, 'idle');
  assert.equal(relaceZApi(surova({ id: 'cse_019pjCMAW6NZjG9fzTfPLyCe' })).id, 'session_019pjCMAW6NZjG9fzTfPLyCe');
  assert.equal(relaceZApi(surova({ id: '../etc' })), null);
  assert.equal(relaceZApi(surova({ last_event_at: 'nesmysl', updated_at: undefined, created_at: undefined })), null);
});

test('seznam z účtu: přihlášení, hlavičky a chyby, které se nikdy nevydávají za „nic neběží“', async () => {
  let dotaz;
  const fetchImpl = async (url, init) => { dotaz = { url, init }; return odpoved(200, { data: [surova(), { id: 'x' }] }); };
  const ok = await nactiCloudoveRelace({ prihlaseni: async () => ({ accessToken: 'tok', expiresAt: ted + 60e3 }), fetchImpl, now: ted });
  assert.equal(dotaz.url, `${CLOUD_API}?limit=100`);
  assert.equal(dotaz.init.headers['x-organization-uuid'], undefined, 'seznam relací bez organizace, jako Claude Code');
  assert.equal(dotaz.init.headers.Authorization, 'Bearer tok');
  assert.equal(dotaz.init.headers['anthropic-version'], '2023-06-01');
  assert.equal(ok.sessions.length, 1);
  assert.equal(ok.observedAt, ted);
  const chyba = (o) => assert.rejects(nactiCloudoveRelace({ now: ted, prihlaseni: async () => ({ accessToken: 'tok', expiresAt: ted + 60e3 }), ...o }));
  await chyba({ prihlaseni: async () => null });
  await chyba({ prihlaseni: async () => ({ accessToken: 'tok', expiresAt: ted - 1 }) });
  await chyba({ fetchImpl: async () => odpoved(401, {}) });
  await chyba({ fetchImpl: async () => odpoved(500, {}) });
  await chyba({ fetchImpl: async () => { throw new Error('offline'); } });
  await chyba({ fetchImpl: async () => odpoved(200, { nic: true }) });
  // Vypršelé přihlášení se neobnovuje (obnova by odhlásila Claude Code) – dotaz vůbec neodejde.
  let odeslano = false;
  await assert.rejects(nactiCloudoveRelace({ now: ted, prihlaseni: async () => ({ accessToken: 'tok', expiresAt: ted - 1 }), fetchImpl: async () => { odeslano = true; return odpoved(200, { data: [] }); } }));
  assert.equal(odeslano, false);
});

test('sloučení s cache Claude Desktopu: platí pozdější pozorování, i když má starší cache „novější“ čas', () => {
  // Cache uložila relaci jako běžící před 10 minutami s updated_at novějším než last_event_at z účtu.
  const cache = { observedAt: ted - 600e3, sessions: [{ ...relaceZApi(surova()), updated_at: iso(-1e3), _observedAt: ted - 600e3 }] };
  const ucet = { observedAt: ted, sessions: [relaceZApi(surova({ worker_status: 'idle', last_event_at: iso(-60e3) }))] };
  const [r] = slucRelace(cache, ucet);
  assert.equal(r.session_status, 'idle', 'čerstvý stav z účtu přebije starou cache');
  assert.equal(r._observedAt, ted);
  assert.equal(slucRelace(ucet, cache)[0].session_status, 'idle', 'nezáleží na pořadí zdrojů');
  assert.equal(slucRelace(null, ucet).length, 1);
});

test('čekání na schválení: název nástroje z pending_action, jinak nic domyšleného', () => {
  const r = relaceZApi(surova({ worker_status: 'requires_action', external_metadata: { pending_action: { tool_name: 'Bash', tool_use_id: 't1' } } }));
  assert.match(r.post_turn_summary.needs_action, /Bash/);
  assert.equal(relaceZApi(surova({ worker_status: 'requires_action', external_metadata: { pending_action: { tool_name: '<img src=x>' } } })).post_turn_summary, undefined);
  assert.equal(relaceZApi(surova({ worker_status: 'running', external_metadata: { pending_action: { tool_name: 'Bash' } } })).post_turn_summary, undefined);
});

test('dotaz na účet: token nikdy nejde přes přesměrování, 429 nese pauzu, detail relace a 404', async () => {
  let init;
  await nactiCloudoveRelace({ now: ted, prihlaseni: async () => ({ accessToken: 'tok', expiresAt: 0 }), fetchImpl: async (u, i) => { init = i; return odpoved(200, { data: [] }); } });
  assert.equal(init.redirect, 'error');
  const e = await nactiCloudoveRelace({ now: ted, prihlaseni: async () => ({ accessToken: 'tok', expiresAt: 0 }), fetchImpl: async () => odpoved(429, {}, { 'retry-after': '42' }) }).catch((x) => x);
  assert.equal(e.pauzaMs, 42000);
  assert.doesNotMatch(e.message, /tok/);
  let url;
  const d = await nactiCloudovouRelaci('session_019pjCMAW6NZjG9fzTfPLyCe', { now: ted, prihlaseni: async () => ({ accessToken: 'tok', expiresAt: 0 }), fetchImpl: async (u) => { url = u; return odpoved(200, { session: surova({ worker_status: 'idle' }) }); } });
  assert.equal(url, `${CLOUD_API}/session_019pjCMAW6NZjG9fzTfPLyCe`);
  assert.equal(d.session_status, 'idle');
  assert.equal(d._observedAt, ted);
  assert.equal(await nactiCloudovouRelaci('session_019pjCMAW6NZjG9fzTfPLyCe', { now: ted, prihlaseni: async () => ({ accessToken: 'tok', expiresAt: 0 }), fetchImpl: async () => odpoved(404, {}) }), null);
  assert.equal(await nactiCloudovouRelaci('../../v1/x', { now: ted, prihlaseni: async () => ({ accessToken: 'tok', expiresAt: 0 }), fetchImpl: async () => { throw new Error('nesmí odejít'); } }), null);
});

test('přihlášení Claude Code: klíčenka jen když je povolená, se jménem položky jako Claude Code; jinde soubor', async () => {
  const volani = [];
  const runImpl = async (cmd, args) => { volani.push([cmd, args]); return { ok: true, stdout: JSON.stringify({ claudeAiOauth: { accessToken: 'a1', expiresAt: 123 } }) + '\n' }; };
  assert.equal(await prihlaseniClaudeCode({ sourceHome: '/x', keychain: false, uzivatel: 'martin' }, { runImpl, jeMac: true }), null);
  assert.equal(volani.length, 0);
  assert.deepEqual(await prihlaseniClaudeCode({ sourceHome: '/x', keychain: true, uzivatel: 'martin' }, { runImpl, jeMac: true }), { accessToken: 'a1', expiresAt: 123, orgUuid: '' });
  assert.deepEqual(volani[0], ['/usr/bin/security', ['find-generic-password', '-a', 'martin', '-w', '-s', 'Claude Code-credentials']]);
  await prihlaseniClaudeCode({ sourceHome: '/x', keychain: true, uzivatel: 'martin', claudeConfigDir: '/Users/martin/.claude-prace' }, { runImpl, jeMac: true });
  assert.equal(volani[1][1].at(-1), `Claude Code-credentials-${crypto.createHash('sha256').update('/Users/martin/.claude-prace').digest('hex').slice(0, 8)}`);
  // Nebezpečné jméno se do příkazu nikdy nedostane; hledá se pod systémovým jménem a bez účtu.
  volani.length = 0;
  await prihlaseniClaudeCode({ sourceHome: '/x', keychain: true, uzivatel: 'a b' }, { runImpl, jeMac: true, systemovyUzivatel: () => 'x;y' });
  assert.deepEqual(volani.map(([, a]) => a), [['find-generic-password', '-w', '-s', 'Claude Code-credentials']]);
  const home = await tempDir('agenteeq-src-');
  assert.equal(await prihlaseniClaudeCode({ sourceHome: home }, { jeMac: false }), null);
  await fs.mkdir(path.join(home, '.claude'), { recursive: true });
  await fs.writeFile(path.join(home, '.claude', '.credentials.json'), JSON.stringify({ claudeAiOauth: { accessToken: 'b2', expiresAt: 9 } }));
  assert.deepEqual(await prihlaseniClaudeCode({ sourceHome: home }, { jeMac: false }), { accessToken: 'b2', expiresAt: 9, orgUuid: '' });
  // Organizace z globálního nastavení Claude Code; cokoli jiného než UUID se nepoužije.
  await fs.writeFile(path.join(home, '.claude.json'), JSON.stringify({ oauthAccount: { organizationUuid: '11111111-2222-4333-8444-555555555555' } }));
  assert.equal((await prihlaseniClaudeCode({ sourceHome: home }, { jeMac: false })).orgUuid, '11111111-2222-4333-8444-555555555555');
  await fs.writeFile(path.join(home, '.claude.json'), JSON.stringify({ oauthAccount: { organizationUuid: 'x\r\nEvil: 1' } }));
  assert.equal((await prihlaseniClaudeCode({ sourceHome: home }, { jeMac: false })).orgUuid, '');
});

test('cloudový běh bez cache Claude Desktopu: z účtu je vidět jako pracující a čerstvý', async () => {
  let worker = 'running';
  const server = await startTestServer({}, { claudeCloud: { enabled: true, intervalMs: 60e3,
    prihlaseni: async () => ({ accessToken: 'tok', expiresAt: Date.now() + 3600e3 }),
    fetchImpl: async () => odpoved(200, { data: [surova({ worker_status: worker, last_event_at: new Date(Date.now() - 2000).toISOString(), created_at: new Date(Date.now() - 600e3).toISOString() })] }) } });
  try {
    const id = 'claude-desktop-code:session_019pjCMAW6NZjG9fzTfPLyCe';
    await waitFor(() => server.app.store.summary(id)?.status === 'working', 3000);
    assert.equal(server.app.store.summary(id).stale, false);
    worker = 'requires_action';
    await server.app.connectors['claude-desktop-code'].scan(true);
    await waitFor(() => server.app.store.summary(id)?.status === 'needs_input', 3000);
    const st = server.app.connectors['claude-desktop-code'].status();
    assert.equal(st.state, 'connected');
    assert.match(st.detail, /přímo z účtu Claude/);
  } finally { await server.close(); }
});

test('přihlášení se nečte pořád: drží se do vypršení, po nezdaru 10 minut pauza (Klíčenka se neptá dokola)', async () => {
  let cteni = 0, platne = false;
  const server = await startTestServer({}, { claudeCloud: { enabled: true, intervalMs: 60e3,
    prihlaseni: async () => { cteni++; return platne ? { accessToken: 'tok', expiresAt: Date.now() + 3600e3 } : null; },
    fetchImpl: async () => odpoved(200, { data: [] }) } });
  try {
    const c = server.app.connectors['claude-desktop-code'];
    assert.equal(cteni, 1);
    assert.match(c.status().detail, /nepodařilo přečíst/);
    platne = true;
    await c.scan(); await c.scan();
    assert.equal(cteni, 1, 'po nezdaru se Klíčenka hned znovu nečte');
    await c.scan(true);
    assert.equal(cteni, 2, 'ruční obnova zkusí přihlášení znovu');
    await c.scan(true); await c.scan(true);
    assert.equal(cteni, 2, 'platné přihlášení se drží v paměti');
    assert.equal(c.status().state, 'connected');
  } finally { await server.close(); }
});

test('běžící relace, která vypadla ze seznamu, se dotáže zvlášť a nezůstane viset jako „pracuje“', async () => {
  let seznam = [surova()];
  const dotazy = [];
  const server = await startTestServer({}, { claudeCloud: { enabled: true, intervalMs: 60e3, aktivniMs: 60e3,
    prihlaseni: async () => ({ accessToken: 'tok', expiresAt: Date.now() + 3600e3 }),
    fetchImpl: async (u) => {
      dotazy.push(u);
      if (u === `${CLOUD_API}?limit=100`) return odpoved(200, { data: seznam.map((x) => ({ ...x, last_event_at: new Date(Date.now() - 1000).toISOString(), created_at: new Date(Date.now() - 600e3).toISOString() })) });
      return odpoved(200, { session: surova({ worker_status: 'idle', last_event_at: new Date(Date.now() - 500).toISOString(), created_at: new Date(Date.now() - 600e3).toISOString() }) });
    } } });
  try {
    const id = 'claude-desktop-code:session_019pjCMAW6NZjG9fzTfPLyCe';
    await waitFor(() => server.app.store.summary(id)?.status === 'working', 3000);
    seznam = [];
    await server.app.connectors['claude-desktop-code'].scan(true);
    assert.ok(dotazy.includes(`${CLOUD_API}/session_019pjCMAW6NZjG9fzTfPLyCe`));
    await waitFor(() => server.app.store.summary(id)?.status !== 'working', 3000);
  } finally { await server.close(); }
});

// Vlastník 24. 10. 2026: přepis a detail běhu musí naběhnout hned a čerstvý, ne až když Claude
// Desktop zapíše cache. Události relace se berou z účtu; obálka i plochá zpráva SDK.
test('přepis cloudového běhu z účtu: hned při otevření detailu, bez cache Claude Desktopu', async () => {
  const sid = 'session_019pjCMAW6NZjG9fzTfPLyCe';
  const apiId = sid.replace(/^session_/, 'cse_');
  const kdy = (ms) => new Date(Date.now() - ms).toISOString();
  // Tvar jako u Claude Code (načítání historie relace): nejnovější první, zpráva SDK v `payload`.
  const udalosti = () => ({ data: [
    { created_at: kdy(10e3), source: 'worker', payload: { type: 'assistant', uuid: 'a1', parent_tool_use_id: null, message: { role: 'assistant', content: [{ type: 'text', text: 'Opravuji rozložení.' }], usage: { input_tokens: 120, output_tokens: 30 } } } },
    { created_at: kdy(20e3), source: 'client', payload: { type: 'user', uuid: 'u1', parent_tool_use_id: null, message: { role: 'user', content: 'Oprav dialog projektu' } } },
  ], next_cursor: 'c1' });
  const dotazy = [], hlavicky = [];
  const server = await startTestServer({}, { claudeCloud: { enabled: true, intervalMs: 60e3,
    prihlaseni: async () => ({ accessToken: 'tok', expiresAt: Date.now() + 3600e3, orgUuid: '11111111-2222-4333-8444-555555555555' }),
    fetchImpl: async (u, init) => {
      dotazy.push(u); hlavicky.push(init.headers);
      if (u === `${CLOUD_API}/${apiId}/events?limit=100&sort_order=desc`) return odpoved(200, udalosti());
      if (u.startsWith(`${CLOUD_API}/${apiId}/events?`)) return odpoved(200, { data: [] });
      return odpoved(200, { data: [surova({ id: apiId, worker_status: 'idle', last_event_at: kdy(5e3), created_at: kdy(600e3) })] });
    } } });
  try {
    const id = `claude-desktop-code:${sid}`;
    await waitFor(() => server.app.store.summary(id), 3000);
    const r = await fetch(`${server.url}/api/sessions/${encodeURIComponent(id)}`, { headers: server.headers });
    const detail = await r.json();
    const texty = JSON.stringify(detail.transcript);
    assert.match(texty, /Oprav dialog projektu/, 'zadání z účtu je v přepisu hned při prvním otevření');
    assert.match(texty, /Opravuji rozložení/);
    assert.ok(dotazy.includes(`${CLOUD_API}/${apiId}/events?limit=100&sort_order=desc`), 'API dostane původní cse_ ID, ne zobrazené session_ ID');
    const iUdalosti = dotazy.lastIndexOf(`${CLOUD_API}/${apiId}/events?limit=100&sort_order=desc`);
    assert.equal(hlavicky[iUdalosti]['x-organization-uuid'], '11111111-2222-4333-8444-555555555555', 'organizace jde u událostí jako u Claude Code');
    const iSeznam = dotazy.indexOf(`${CLOUD_API}?limit=100`);
    assert.equal(hlavicky[iSeznam]['x-organization-uuid'], undefined, 'u seznamu relací organizace nejde – účet by ho odmítl');
    assert.ok(detail.session.tokens?.output >= 30 || JSON.stringify(detail.session).includes('30'), 'tokeny z přepisu z účtu');
  } finally { await server.close(); }
});

test('události relace: obálka i plochá zpráva, sloučení s cache bez dvojic', () => {
  assert.equal(zpravaZUdalosti({ created_at: iso(0), nic: {} }), null);
  assert.equal(zpravaZUdalosti({ created_at: iso(-2e3), payload: { type: 'user', uuid: 'u9' } }).created_at, iso(-2e3), 'payload z odpovědi účtu');
  assert.equal(zpravaZUdalosti({ payload: { type: 'system', subtype: 'init' } }), null, 'systémové události nejsou zprávy');
  const z = zpravaZUdalosti({ created_at: iso(-1e3), assistant: { uuid: 'a1', internal_anthropic_catchall: { message: { content: [] } } } });
  assert.equal(z.type, 'assistant');
  assert.equal(z.uuid, 'a1');
  assert.equal(z.created_at, iso(-1e3));
  const cache = { writtenAt: 5, tree: { kind: 'code_session', messages: [{ type: 'user', uuid: 'u1', created_at: iso(-3e3) }] } };
  const spolu = slucPrepis(cache, { at: ted, messages: [{ type: 'user', uuid: 'u1', created_at: iso(-3e3) }, z] });
  assert.deepEqual(spolu.tree.messages.map((m) => m.uuid), ['u1', 'a1']);
  assert.equal(slucPrepis(cache, null), cache);
});

test('přepis se najde i za první stránkou nástrojových událostí', async () => {
  const id = 'cse_019pjCMAW6NZjG9fzTfPLyCe';
  const urls = [];
  const fetched = await nactiUdalostiRelace(id, {
    prihlaseni: async () => ({ accessToken: 'tok', expiresAt: Date.now() + 3600e3 }),
    fetchImpl: async (url) => {
      urls.push(url);
      return odpoved(200, urls.length === 1
        ? { data: Array.from({ length: 100 }, () => ({ payload: { type: 'tool_result' } })), next_cursor: 'older page' }
        : { data: [{ created_at: new Date().toISOString(), payload: { type: 'user', uuid: 'u1', message: { content: 'Viditelný text' } } }] });
    },
  });
  assert.equal(fetched.messages.length, 1);
  assert.equal(fetched.messages[0].message.content, 'Viditelný text');
  assert.match(urls[1], /cursor=older\+page$/);
});

test('chybějící Claude přepis se v detailu přizná místo prázdné zprávy', async () => {
  const sid = 'session_019pjCMAW6NZjG9fzTfPLyCe';
  const server = await startTestServer({}, { claudeCloud: { enabled: true, intervalMs: 60e3,
    prihlaseni: async () => ({ accessToken: 'tok', expiresAt: Date.now() + 3600e3 }),
    fetchImpl: async (url) => url.includes('/events?') ? odpoved(404, {})
      : odpoved(200, { data: [surova({ id: sid, worker_status: 'idle', last_event_at: new Date().toISOString() })] }),
  } });
  try {
    const id = `claude-desktop-code:${sid}`;
    await waitFor(() => server.app.store.summary(id), 3000);
    const response = await fetch(`${server.url}/api/sessions/${encodeURIComponent(id)}`, { headers: server.headers });
    const detail = await response.json();
    assert.equal(detail.transcript.length, 0);
    assert.match(detail.session.observation.transcriptIssue, /Účet Claude pro tuto relaci nevrátil zprávy/);
  } finally { await server.close(); }
});

// Vlastník 24. 10. 2026: cloudový běh nebyl vidět a Přehled tvrdil „V pořádku, nikdo nepracuje“.
// Selhání čtení z účtu Claude se musí ukázat i s důvodem; bez přihlášení Claude Code se nehlásí nic.
test('účet Claude nejde přečíst: Přehled to řekne s důvodem, bez Claude Code mlčí', async () => {
  const { stavAgentu } = await import('../public/js/stav-vety.js');
  const vyprselo = await nactiCloudoveRelace({ prihlaseni: async () => ({ accessToken: 't', expiresAt: 1 }), fetchImpl: async () => { throw new Error('nemá se volat'); }, now: 10 }).catch((e) => e);
  assert.equal(vyprselo.prihlaseni, true);
  assert.notEqual(vyprselo.bezUctu, true, 'vypršelé přihlášení se hlásí');
  const bez = await nactiCloudoveRelace({ prihlaseni: async () => null, fetchImpl: async () => { throw new Error('nemá se volat'); } }).catch((e) => e);
  assert.equal(bez.bezUctu, true, 'bez přihlášení Claude Code: aplikace funguje dál, nic se nehlásí');
  const r = stavAgentu({ cloudNevim: vyprselo.message });
  assert.equal(r.stav, 'nevim');
  assert.equal(r.veta, 'Agenty v cloudu teď nevidím');
  assert.equal(r.poznamka, vyprselo.message);
  assert.notEqual(stavAgentu({}).veta, 'Agenty v cloudu teď nevidím');
  assert.equal(stavAgentu({ cekaji: 1, cloudNevim: 'x' }).poznamka, 'x', 'důvod nezmizí, ani když má přednost jiná zpráva');
});

// Vlastník 25. 10. 2026: přihlášení se z Klíčenky nepodařilo přečíst a selhání se tvářilo jako
// „žádný účet“. Hledá se i bez účtu a v souboru a důvod rozliší chybějící položku od odepření.
test('přihlášení Claude Code: náhradní hledání a důvod, proč přečíst nešlo', async () => {
  const { prihlaseniClaudeCodeSDuvodem } = await import('../src/platform.js');
  const ok = { ok: true, stdout: JSON.stringify({ claudeAiOauth: { accessToken: 'z2', expiresAt: 5 } }) };
  const home = await tempDir('agenteeq-src-');
  // S účtem nenalezeno (44), bez účtu nalezeno.
  let volani = [];
  let r = await prihlaseniClaudeCodeSDuvodem({ sourceHome: home, keychain: true, uzivatel: '' }, { jeMac: true, systemovyUzivatel: () => 'martin', runImpl: async (cmd, args) => { volani.push(args); return args.includes('-a') ? { ok: false, code: 44 } : ok; } });
  assert.equal(r.p.accessToken, 'z2');
  assert.deepEqual(volani.map((a) => a.includes('-a') ? a[a.indexOf('-a') + 1] : '-'), ['martin', '-']);
  // Odepřený přístup: dál se Klíčenka nezkouší a důvod je „pristup“.
  volani = [];
  r = await prihlaseniClaudeCodeSDuvodem({ sourceHome: home, keychain: true, uzivatel: 'martin' }, { jeMac: true, systemovyUzivatel: () => 'martin', runImpl: async (cmd, args) => { volani.push(args); return { ok: false, code: 51 }; } });
  assert.deepEqual(r, { p: null, duvod: 'pristup' });
  assert.equal(volani.length, 1);
  // Nikde nic: „nenalezeno“.
  r = await prihlaseniClaudeCodeSDuvodem({ sourceHome: home, keychain: true, uzivatel: 'martin' }, { jeMac: true, systemovyUzivatel: () => 'martin', runImpl: async () => ({ ok: false, code: 44 }) });
  assert.deepEqual(r, { p: null, duvod: 'nenalezeno' });
  // Klíčenka nic, soubor .credentials.json ano (Claude Code ho píše, když Klíčenku nemá).
  await fs.mkdir(path.join(home, '.claude'), { recursive: true });
  await fs.writeFile(path.join(home, '.claude', '.credentials.json'), JSON.stringify({ claudeAiOauth: { accessToken: 'f3', expiresAt: 7 } }));
  r = await prihlaseniClaudeCodeSDuvodem({ sourceHome: home, keychain: true, uzivatel: 'martin' }, { jeMac: true, systemovyUzivatel: () => 'martin', runImpl: async () => ({ ok: false, code: 44 }) });
  assert.equal(r.p.accessToken, 'f3');
});

test('opening an already populated remote transcript also refreshes a recovered failure state', async (t) => {
  const actualNow = Date.now;
  let clock = actualNow(), worker = 'failed', detailCalls = 0;
  const record = () => surova({ status: worker === 'failed' ? 'failed' : 'active', worker_status: worker === 'failed' ? 'idle' : worker, last_event_at: new Date(clock - 1000).toISOString() });
  const sid = record().id;
  const server = await startTestServer({}, { claudeCloud: { enabled: true, intervalMs: 60000,
    prihlaseni: async () => ({ accessToken: 'fixture', expiresAt: clock + 3600000 }),
    fetchImpl: async (url) => {
      if (url.includes('/events?')) return odpoved(200, { data: [{ type: 'assistant', uuid: 'old-answer', created_at: new Date(clock - 120000).toISOString(), message: { content: [{ type: 'text', text: 'Previous response.' }], stop_reason: 'end_turn' } }] });
      if (url.includes('?limit=')) return odpoved(200, { data: [record()] });
      detailCalls++;
      return odpoved(200, { session: record() });
    } } });
  try {
    const connector = server.app.connectors['claude-desktop-code'];
    assert.equal(server.app.store.summary(`claude-desktop-code:${sid}`).status, 'failed');
    await connector.sledujDetail(sid);
    assert.ok(server.app.store.get(`claude-desktop-code:${sid}`).transcript.length);
    // Posun o 9 s od skutečné chvíle prvního načtení, ne od začátku testu: na pomalém Windows trvá
    // start serveru přes sekundu a posun by pak nepřekročil 8s pojistku (aplikace by správně nečekala).
    clock = actualNow() + 9000;
    t.mock.method(Date, 'now', () => clock);
    worker = 'running';
    const response = await fetch(`${server.url}/api/sessions/${encodeURIComponent(`claude-desktop-code:${sid}`)}`);
    const detail = await response.json();
    assert.equal(detail.session.status, 'working');
    assert.ok(detailCalls >= 2, 'known transcript does not prevent refreshing session metadata');
  } finally { t.mock.restoreAll(); await server.close(); }
});

test('a known failed session outside the first API page is checked for recovery', async () => {
  let listed = true, worker = 'failed', queried = false;
  const record = () => surova({ status: worker === 'failed' ? 'failed' : 'active', worker_status: worker === 'failed' ? 'idle' : worker, last_event_at: new Date(Date.now() - 1000).toISOString() });
  const sid = record().id;
  const server = await startTestServer({}, { claudeCloud: { enabled: true, intervalMs: 60000,
    prihlaseni: async () => ({ accessToken: 'fixture', expiresAt: Date.now() + 3600000 }),
    fetchImpl: async (url) => {
      if (url.includes('/events?')) return odpoved(200, { data: [] });
      if (url.includes('?limit=')) return odpoved(200, { data: listed ? [record()] : [] });
      queried = true;
      return odpoved(200, { session: record() });
    } } });
  try {
    assert.equal(server.app.store.summary(`claude-desktop-code:${sid}`).status, 'failed');
    listed = false; worker = 'running';
    await server.app.connectors['claude-desktop-code'].scan(true);
    assert.equal(queried, true);
    assert.equal(server.app.store.summary(`claude-desktop-code:${sid}`).status, 'working');
  } finally { await server.close(); }
});

test('an older in-flight list cannot resurrect failure after a newer detail confirms recovery', { timeout: 6000 }, async (t) => {
  let clock = Date.now(), block = false, release, entered;
  const blocked = new Promise((resolve) => { entered = resolve; });
  const gate = new Promise((resolve) => { release = resolve; });
  const failure = surova({ status: 'failed', worker_status: 'idle', last_event_at: new Date(clock - 1000).toISOString() });
  const server = await startTestServer({}, { claudeCloud: { enabled: true, intervalMs: 60000,
    prihlaseni: async () => ({ accessToken: 'fixture', expiresAt: clock + 3600000 }),
    fetchImpl: async (url) => {
      if (url.includes('/events?')) return odpoved(200, { data: [] });
      if (url.includes('?limit=')) {
        if (block) { entered(); await gate; }
        return odpoved(200, { data: [failure] });
      }
      return odpoved(200, { session: { ...failure, status: 'active', worker_status: 'running', last_event_at: new Date(clock).toISOString() } });
    } } });
  let older;
  try {
    t.mock.method(Date, 'now', () => clock);
    block = true;
    const connector = server.app.connectors['claude-desktop-code'];
    older = connector.scan(true);
    await blocked;
    clock += 1000;
    await connector.sledujDetail(failure.id);
    assert.equal(server.app.store.summary(`claude-desktop-code:${failure.id}`).status, 'working');
    release(); await older;
    assert.equal(server.app.store.summary(`claude-desktop-code:${failure.id}`).status, 'working');
  } finally { release(); await older; t.mock.restoreAll(); await server.close(); }
});

test('off-page verification rotates past five sessions and isolates a single detail failure', async () => {
  let listed = true;
  const rows = Array.from({ length: 7 }, (_, i) => surova({ id: `session_RotateFixture${i}123`, status: 'failed', worker_status: 'idle', last_event_at: new Date(Date.now() - 1000).toISOString() }));
  const queried = new Set();
  const server = await startTestServer({}, { claudeCloud: { enabled: true, intervalMs: 60000,
    prihlaseni: async () => ({ accessToken: 'fixture', expiresAt: Date.now() + 3600000 }),
    fetchImpl: async (url) => {
      if (url.includes('/events?')) return odpoved(200, { data: [] });
      if (url.includes('?limit=')) return odpoved(200, { data: listed ? rows : [] });
      const id = url.split('/').at(-1); queried.add(id);
      if (id === rows[0].id) return odpoved(500, {});
      return odpoved(200, { session: { ...rows.find((x) => x.id === id), status: 'active', worker_status: 'running', last_event_at: new Date().toISOString() } });
    } } });
  try {
    listed = false;
    const connector = server.app.connectors['claude-desktop-code'];
    await connector.scan(true); await connector.scan(true);
    assert.equal(queried.size, 7, 'every missing session gets a turn');
    for (const row of rows.slice(1)) assert.equal(server.app.store.summary(`claude-desktop-code:${row.id}`).status, 'working');
  } finally { await server.close(); }
});

// Vlastník 8. 11. 2026: „FOCAL APP | MACOS“ byl v Agentech dvakrát – jednou z přepisu Claude Code
// (záložka Code v Claude Desktopu běží na tomto Macu), podruhé z účtu jako „vzdálený“. Účet takovou
// relaci vede jako bridge; přepis nese její ID v řádku bridge-session. Agent je jeden.
test('místní relace z Claude Desktopu (bridge) se z účtu neukáže podruhé jako vzdálená', async () => {
  const home = await tempDir('agenteeq-bridge-');
  const lokal = '7d2c4a10-1111-4222-8333-444455556666';
  const remote = 'session_019pjCMAW6NZjG9fzTfPLyCe';
  const t = (ms) => new Date(Date.now() - ms).toISOString();
  await fs.mkdir(path.join(home, '.claude', 'projects', '-Users-m-focal'), { recursive: true });
  const radky = [
    { type: 'user', timestamp: t(60e3), cwd: '/Users/m/focal', message: { role: 'user', content: 'Zkontroluj Gatekeeper' } },
    { type: 'bridge-session', sessionId: lokal, bridgeSessionId: remote.replace('session_', 'cse_'), lastSequenceNum: 3 },
    { type: 'assistant', timestamp: t(50e3), message: { id: 'm1', model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hotovo.' }], usage: { input_tokens: 10, output_tokens: 5 } } },
  ];
  await fs.writeFile(path.join(home, '.claude', 'projects', '-Users-m-focal', `${lokal}.jsonl`), radky.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const server = await startTestServer({ AGENTEEQ_SOURCE_HOME: home }, { claudeCloud: { enabled: true, intervalMs: 60e3,
    prihlaseni: async () => ({ accessToken: 'tok', expiresAt: Date.now() + 3600e3 }),
    fetchImpl: async () => odpoved(200, { data: [surova({ environment_kind: 'bridge', title: 'FOCAL APP | MACOS' })] }) } });
  try {
    await server.app.connectors['claude-desktop-code'].scan(true);
    assert.ok(server.app.store.get(`claude-code:${lokal}`), 'místní karta s přepisem zůstává');
    assert.equal(server.app.store.get(`claude-code:${lokal}`).bridgeId, remote);
    assert.equal(server.app.store.get(`claude-desktop-code:${remote}`), undefined, 'žádná druhá „vzdálená“ karta');
  } finally { await server.close(); }
  // Odpojení (prázdné ID) vazbu zruší: relace z účtu se pak ukáže.
  const { applyClaudeLine, newFileState } = await import('../src/connectors/claude-code.js');
  const s = { bridgeId: remote };
  applyClaudeLine(newFileState(), s, { type: 'bridge-session', bridgeSessionId: '' });
  assert.equal(s.bridgeId, '');
});

test('bridge relace bez místního přepisu: Remote Control, nikdy „Běží v cloudu“', async () => {
  assert.equal(relaceZApi(surova({ environment_kind: 'bridge' })).environment_kind, 'bridge');
  assert.equal(relaceZApi(surova({ environment_kind: 'cokoli' })).environment_kind, undefined);
  const { envOf, ENV } = await import('../public/js/icons.js');
  assert.equal(envOf({ connector: 'claude-desktop-code', source: 'desktop-cache', bridge: true }), ENV.pocitac);
  assert.equal(envOf({ connector: 'claude-desktop-code', source: 'desktop-cache' }), ENV.cloud);
});

test('relace z účtu Claude má v okně tlačítko na tutéž relaci (claude.ai/code/<id>)', async () => {
  // A connector integration test uses the real clock and filters its rolling window.
  const now = Date.now();
  const day = 86400e3;
  const recent = surova({ worker_status: 'requires_action',
    created_at: new Date(now - 3600e3).toISOString(), last_event_at: new Date(now - 5e3).toISOString() });
  const old = surova({ id: 'session_019pjCMAW6NZjG9fzTFPyCe', worker_status: 'requires_action',
    created_at: new Date(now - 32 * day).toISOString(), last_event_at: new Date(now - 31 * day).toISOString() });
  assert.equal(relaceZApi(old)?.id, old.id, 'starý zápis má platný tvar');
  const server = await startTestServer({ AGENTEEQ_WINDOW_DAYS: '30' }, { claudeCloud: { enabled: true, intervalMs: 60e3,
    prihlaseni: async () => ({ accessToken: 'tok', expiresAt: Date.now() + 3600e3 }),
    fetchImpl: async () => odpoved(200, { data: [recent, old] }) } });
  try {
    const id = 'claude-desktop-code:session_019pjCMAW6NZjG9fzTfPLyCe';
    await waitFor(() => server.app.store.summary(id), 3000);
    const v = server.app.store.summary(id);
    assert.deepEqual(v.open?.map((t) => t.id), ['app']);
    assert.equal(v.open[0].label, 'Otevřít konverzaci');
    assert.equal(server.app.store.summary(`claude-desktop-code:${old.id}`), null, 'relace mimo okno se nezobrazuje');
  } finally { await server.close(); }
});
