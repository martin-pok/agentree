import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { pocetProListu, cilPozornosti } from '../public/js/agent-selection.js';

test('native menu count is separate from attention badge and updates with sessions', async () => {
  const server = await fs.readFile(new URL('../desktop/server.mjs', import.meta.url), 'utf8');
  const swift = await fs.readFile(new URL('../desktop/Agenteeq.swift', import.meta.url), 'utf8');
  assert.ok(server.includes('pocetProListu(sessions)'), 'menu bar uses the same agent selection as overview and extension');
  assert.ok(server.includes("type: 'running-agents', count: running, uncertain: nejiste"));
  assert.ok(server.includes('app.coNevim()') && server.includes('uncertain: nejiste, unknown'), 'unreadable processes or cloud are reported');
  assert.ok(swift.includes('uncertain == 0 && !unknown ?'), 'unreadable source: never a confident 0');
  assert.ok(server.includes('setInterval(badge, 15_000)'), 'time-based status expiry must refresh the menu bar');
  assert.ok(server.includes('!== lastRunningKey'), 'unchanged counts must not produce duplicate events');
  assert.ok(server.includes("app.store.on('session', scheduleBadge)"));
  assert.ok(server.includes("app.store.on('session:remove', scheduleBadge)"));
  assert.ok(swift.includes('if type == "running-agents"'));
  assert.ok(swift.includes('statusItem.button?.title = title'));
  assert.ok(swift.includes('active == 0 ? " ?"'), 'only stale agents: unknown, never a confident 0');
  const badge = swift.slice(swift.indexOf('if type == "badge"'), swift.indexOf('if type == "running-agents"'));
  assert.ok(!badge.includes('statusItem.button?.title'), 'attention count never overwrites agent count');
  assert.ok(swift.includes('statusItem.button?.title = " —"'), 'unknown before first snapshot');
  assert.ok(swift.includes('self.statusItem.button?.title = " —"'), 'server failure must clear stale count');
  assert.ok(swift.includes('Agenteeq – spojení s agenty přerušeno'), 'disconnected status is explicit');
});

// Lišta dřív počítala `status === 'working'` přímo ze všech relací: podřízený agent i starší běh
// plánované úlohy se počítaly navíc a vzdálený Claude Code bez čerstvého stavu (stale) dal „0“,
// i když podle posledních dat pracoval.
test('menu bar count: same selection as overview, stale agents are uncertain, not zero', () => {
  const s = (id, status, extra = {}) => ({ id, status, lastAt: 1, stale: false, ...extra });
  assert.deepEqual(pocetProListu([]), { pracuje: 0, nejiste: 0 });
  assert.deepEqual(pocetProListu([
    s('rodic', 'working'),
    s('pod', 'working', { parentId: 'rodic' }),
    s('ukol-stary', 'working', { connector: 'x', taskName: 't', lastAt: 1 }),
    s('ukol-novy', 'working', { connector: 'x', taskName: 't', lastAt: 2 }),
    s('vzdaleny', 'waiting', { stale: true }),
    s('hotovy', 'waiting'),
    s('cekajici', 'needs_input'),
  ]), { pracuje: 2, nejiste: 1 });
  assert.deepEqual(pocetProListu([s('vzdaleny', 'waiting', { stale: true })]), { pracuje: 0, nejiste: 1 });
});

// Klik na ikonu v liště dřív jen ukázal okno a agenta, který čeká, si uživatel musel najít sám.
test('klik v liště vede na agenta, který čeká; na Macu i na Windows stejně', async () => {
  assert.equal(cilPozornosti([]), '', 'nikdo nečeká: okno zůstane, kde bylo');
  assert.equal(cilPozornosti([{ id: 'claude-code:a b' }]), '#/agent/claude-code%3Aa%20b');
  assert.equal(cilPozornosti([{ id: 'a' }, { id: 'b' }]), '#/prehled');
  const cti = (f) => fs.readFile(new URL(`../desktop/${f}`, import.meta.url), 'utf8');
  const [server, swift, win] = await Promise.all([cti('server.mjs'), cti('Agenteeq.swift'), cti('windows/Agenteeq.cpp')]);
  assert.match(server, /type: 'badge', count: attention\.length, route/);
  assert.match(swift, /action = #selector\(statusItemClicked\)/);
  assert.match(swift, /attentionRoute = data\["route"\]/);
  assert.match(win, /cestaPozornosti_ = zprava\.textPod\(L"route"\)/);
  assert.match(win, /NIN_SELECT\) \{\s*UkazOkno\(\);\s*if \(!cestaPozornosti_\.empty\(\)\) Naviguj\(cestaPozornosti_\)/);
});

// Klik na oznámení nebo na agenta v rozšíření během načítání okna se dřív ztratil: adresa se
// zapsala do načítací scény. Plášť pro Windows zprávu `focus-agent` navíc vůbec neznal.
test('klik během načítání okna se neztratí a rozšíření otevře agenta i na Windows', async () => {
  const cti = (f) => fs.readFile(new URL(`../desktop/${f}`, import.meta.url), 'utf8');
  const [swift, win] = await Promise.all([cti('Agenteeq.swift'), cti('windows/Agenteeq.cpp')]);
  assert.match(swift.slice(swift.indexOf('didReceive response')), /self\.openRoute\(route\)/, 'oznámení jde přes frontu, ne rovnou do stránky');
  assert.match(swift, /pendingAgentRoute, web != nil, web\.url != nil, !web\.isLoading/);
  assert.match(win, /if \(!web_ \|\| !aplikaceVOkne_\) \{ cekajiciCesta_ = hash; return; \}/);
  assert.match(win, /aplikaceVOkne_ = true;\s*if \(!cekajiciCesta_\.empty\(\)\)/);
  assert.match(win, /druh == L"focus-agent"[\s\S]*?L"#\/agent\/"[\s\S]*?UkazOkno\(\);\s*Naviguj\(cesta\);/);
});
