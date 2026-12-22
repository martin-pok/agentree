import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { korenyClaudeCode, korenZPrepisu } from '../src/connectors/claude-code.js';
import { domovyCodexu } from '../src/connectors/codex.js';
import { agentniProcesy, vedeKonverzaci, RUNTIMES, parsePs, createProcessesConnector } from '../src/connectors/processes.js';
import { nesparovane, createBeziciAgenti } from '../src/bezici-agenti.js';
import { detailyProcesu, promennaZPrikazu, slozkyZLsof } from '../src/platform.js';
import { rozbalCestu, createKorenyPrepisu } from '../src/koreny-prepisu.js';
import { watchTree, watchExactFile } from '../src/watch.js';
import { loadConfig } from '../src/config.js';
import { Store } from '../src/store.js';
import { startTestServer, api, tempDir, waitFor, writeJsonl, fakeDatastore, jenProcesy } from './helpers.mjs';

// Hlavní úděl Agenteeq: běžící agent na počítači musí být vidět. Tyhle testy hlídají všechny cesty,
// kudy by mohl propadnout – přepis v nečekané složce, hook s cestou mimo známé kořeny, proces bez
// přepisu – a skutečný živý proces „claude“ v Linuxu, kde to jde ověřit bez atrapy.

const H = 3600e3;
const radek = (sessionId, cwd, at = new Date().toISOString(), text = 'Oprav testy') => ({
  type: 'user', sessionId, cwd, timestamp: at, message: { role: 'user', content: text },
});

test('kořeny přepisů: CLAUDE_CONFIG_DIR, výchozí ~/.claude, starší ~/.config/claude; CODEX_HOME a ~/.codex', () => {
  // Očekávané cesty přes path.* – na Windows mají zpětná lomítka a písmeno disku.
  const eva = path.resolve('/Users/eva');
  assert.deepEqual(korenyClaudeCode({ home: eva }), [path.join(eva, '.claude', 'projects'), path.join(eva, '.config', 'claude', 'projects')]);
  assert.deepEqual(korenyClaudeCode({ home: eva, configDir: '~/Design & Web/claude' })[0], path.join(eva, 'Design & Web', 'claude', 'projects'));
  assert.equal(korenyClaudeCode({ home: eva, configDir: 'relativni' }).length, 2, 'relativní cestu bez složky procesu nehádáme');
  const data = path.resolve('/data/codex');
  assert.deepEqual(domovyCodexu({ home: eva, codexHome: data }), [data, path.join(eva, '.codex')]);
  assert.equal(rozbalCestu('~', eva), eva);
  assert.equal(rozbalCestu('  ', eva), '');
  const x = path.resolve('/x');
  assert.equal(korenZPrepisu(path.join(x, 'projects', '-Users-eva-web', 'abc12345.jsonl'), 'abc12345'), path.join(x, 'projects'));
  assert.equal(korenZPrepisu(path.join(x, 'projects', '-Users-eva-web', 'jiny.jsonl'), 'abc12345'), '', 'soubor musí patřit té konverzaci');
  assert.equal(korenZPrepisu(path.join(x, 'data', '-p', 'abc12345.jsonl'), 'abc12345'), '', 'kořen se jmenuje projects');
  assert.equal(korenZPrepisu('relativni/projects/p/abc12345.jsonl', 'abc12345'), '');
});

test('přepis z CLAUDE_CONFIG_DIR a ze starší ~/.config/claude se načte', async () => {
  const cfg = await tempDir('agenteeq-cfg-');
  const srv = await startTestServer({ AGENTEEQ_CLAUDE_CONFIG_DIR: cfg });
  try {
    await writeJsonl(path.join(cfg, 'projects', '-tmp-web', 'aaaa1111-0000-0000-0000-000000000001.jsonl'), [radek('aaaa1111-0000-0000-0000-000000000001', '/tmp/web')]);
    await writeJsonl(path.join(srv.sourceHome, '.config', 'claude', 'projects', '-tmp-api', 'bbbb2222-0000-0000-0000-000000000002.jsonl'), [radek('bbbb2222-0000-0000-0000-000000000002', '/tmp/api')]);
    await srv.app.connectors['claude-code'].scan();
    const ids = (await api(srv.url).get('/api/state')).body.sessions.map((s) => s.id);
    assert.ok(ids.includes('claude-code:aaaa1111-0000-0000-0000-000000000001'), 'CLAUDE_CONFIG_DIR');
    assert.ok(ids.includes('claude-code:bbbb2222-0000-0000-0000-000000000002'), '~/.config/claude');
  } finally {
    await srv.close();
  }
});

test('hook s přepisem mimo známé kořeny: kořen se přidá, přepis se načte i s tokeny', async () => {
  const jinde = await tempDir('agenteeq-jinde-');
  const srv = await startTestServer();
  try {
    const id = 'cccc3333-0000-0000-0000-000000000003';
    const soubor = path.join(jinde, 'projects', '-tmp-x', `${id}.jsonl`);
    await writeJsonl(soubor, [
      radek(id, '/tmp/x'),
      { type: 'assistant', sessionId: id, timestamp: new Date().toISOString(), message: { id: 'm1', role: 'assistant', model: 'claude-x', content: [{ type: 'text', text: 'Hotovo' }], stop_reason: 'end_turn', usage: { input_tokens: 120, output_tokens: 30 } } },
    ]);
    const r = await srv.app.connectors['claude-code'].ingestHook({ session_id: id, hook_event_name: 'Stop', transcript_path: soubor, cwd: '/tmp/x' });
    assert.equal(r.ok, true);
    assert.ok(srv.app.connectors['claude-code'].koreny().includes(path.join(jinde, 'projects')));
    const s = srv.app.store.summary(`claude-code:${id}`);
    assert.equal(s.tokens.input + s.tokens.output, 150);
    // Nová konverzace v témže kořeni se pak najde i bez hooku (kořen se sleduje).
    const id2 = 'dddd4444-0000-0000-0000-000000000004';
    await writeJsonl(path.join(jinde, 'projects', '-tmp-y', `${id2}.jsonl`), [radek(id2, '/tmp/y')]);
    // Sledování souborů na macOS pod zátěží občas nedoručí událost čerstvě založené podsložky
    // (test pak jednou za čas padal po 6 s). V provozu to jistí plný průchod každých 10 s – v testu
    // je nastavený na minutu, proto ho po krátkém čekání na watcher spustíme sami. Tvrzení zůstává:
    // kořen přidaný hookem patří do sledovaných, takže se v něm nová konverzace najde bez hooku.
    const nalezena = () => srv.app.store.summary(`claude-code:${id2}`);
    await waitFor(nalezena, 2000).catch(() => srv.app.connectors['claude-code'].scan());
    await waitFor(nalezena, 4000);
  } finally {
    await srv.close();
  }
});

test('tatáž konverzace ze dvou kořenů (symlink) se nezapočítá dvakrát', async (t) => {
  if (process.platform === 'win32') return t.skip('symlink složky vyžaduje práva');
  const home = await tempDir('agenteeq-sym-');
  const id = 'eeee5555-0000-0000-0000-000000000005';
  await writeJsonl(path.join(home, '.claude', 'projects', '-tmp-z', `${id}.jsonl`), [
    radek(id, '/tmp/z'),
    { type: 'assistant', sessionId: id, timestamp: new Date().toISOString(), message: { id: 'm1', role: 'assistant', model: 'm', content: [{ type: 'text', text: 'ok' }], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 } } },
  ]);
  await fs.mkdir(path.join(home, '.config'), { recursive: true });
  await fs.symlink(path.join(home, '.claude'), path.join(home, '.config', 'claude'));
  const srv = await startTestServer({ AGENTEEQ_SOURCE_HOME: home });
  try {
    await srv.app.connectors['claude-code'].scan();
    assert.equal(srv.app.store.summary(`claude-code:${id}`).tokens.input + srv.app.store.summary(`claude-code:${id}`).tokens.output, 15);
  } finally {
    await srv.close();
  }
});

test('Codex z CODEX_HOME i z domova, který prozradí proces až za běhu', async () => {
  const codexHome = await tempDir('agenteeq-codex-');
  const pozdejsi = await tempDir('agenteeq-codex2-');
  const srv = await startTestServer({ AGENTEEQ_CODEX_HOME: codexHome });
  const relace = (id) => [
    { timestamp: new Date().toISOString(), type: 'session_meta', payload: { id, cwd: '/tmp/c', timestamp: new Date().toISOString() } },
    { timestamp: new Date().toISOString(), type: 'event_msg', payload: { type: 'user_message', message: 'ahoj' } },
  ];
  try {
    const id1 = '11111111-2222-3333-4444-555555555555';
    await writeJsonl(path.join(codexHome, 'sessions', '2026', '09', '27', `rollout-2026-09-27T10-00-00-${id1}.jsonl`), relace(id1));
    await srv.app.connectors.codex.scan();
    assert.ok(srv.app.store.summary(`codex:${id1}`), 'CODEX_HOME');
    const id2 = '66666666-7777-8888-9999-000000000000';
    await writeJsonl(path.join(pozdejsi, 'sessions', '2026', '09', '27', `rollout-2026-09-27T11-00-00-${id2}.jsonl`), relace(id2));
    assert.equal(await srv.app.connectors.codex.pridejDomov(pozdejsi), true);
    assert.equal(await srv.app.connectors.codex.pridejDomov(pozdejsi), false, 'podruhé se nepřidává');
    assert.ok(srv.app.store.summary(`codex:${id2}`), 'domov z běžícího procesu');
  } finally {
    await srv.close();
  }
});

test('procesy: každý agent zvlášť, bez pomocných procesů a příkazů bez konverzace', () => {
  const vystup = [
    '  101 01:02:03 0.5 20480 /Users/e/.local/bin/claude',
    '  102 00:10 0.0 2048 claude auth status --json',
    '  103 1-00:00:00 1.0 4096 node /usr/local/bin/codex',
    '  104 00:05 0.0 100 /Applications/Claude.app/Contents/MacOS/Claude',
    '  105 00:05 0.0 100 /Users/e/.local/bin/claude --bg-spare',
    '  106 00:05 0.0 100 /opt/homebrew/bin/codex app-server',
    '  107 00:05 0.0 100 /Applications/ChatGPT.app/Contents/Resources/codex app-server',
    '  108 00:05 0.0 100 gemini',
    '  109 00:05 0.0 100 claude -p "auth"',
  ].join('\n');
  assert.deepEqual(agentniProcesy(vystup).map((p) => [p.pid, p.runtime]), [[101, 'claude-code'], [103, 'codex'], [108, 'gemini-cli'], [109, 'claude-code']]);
  assert.equal(vedeKonverzaci('claude daemon run', 'claude-code'), false);
  assert.equal(vedeKonverzaci('claude --resume abc', 'claude-code'), true);
  assert.equal(vedeKonverzaci('codex exec "oprav testy"', 'codex'), true);
});

// Agent je proces, který program claude opravdu běží – sám, nebo jako skript pod interpretem (node,
// sh…). Shell, který ho jen spouští nebo o něm mluví, agent není: skutečný claude se ve výpisu objeví
// jako vlastní proces. Dřív se počítal každý řádek s cestou končící na /claude, takže obal spouštěcího
// skriptu v kontejneru Claude Code (`/bin/sh -c … ln -sf /opt/claude-code/bin/claude …`, ověřeno
// 28. 9. 2026) vypadal jako druhý agent.
test('procesy: agent je jen běžící program, ne shell nebo příkaz, který ho zmiňuje', () => {
  const obal = '/bin/sh -c if [ -d /opt/claude-code ]; then ln -sf /opt/claude-code/bin/claude /opt/node22/bin/claude; fi; mkdir -p /home/user ; cd /home/user && /usr/local/bin/environment-manager task-run --stdin';
  const agent = [
    '/opt/claude-code/bin/claude --output-format=stream-json --verbose',
    '/Users/e/.local/bin/claude',
    'claude --resume abc',
    'node /usr/local/bin/claude',
    'node --no-warnings /usr/local/bin/claude -p x',
    '/Users/Jana Nováková/.nvm/versions/node/v22.13.0/bin/node /Users/Jana Nováková/.nvm/versions/node/v22.13.0/bin/claude',
    'node /root/.npm/_npx/6a9f0c/node_modules/.bin/claude',
    '/bin/sh /tmp/agenteeq-zivy-x/bin/claude',
    '/bin/bash /home/u/.local/bin/claude --resume abc',
    '/Users/m/Library/Application Support/Claude/claude-code/2.1.260/claude.app/Contents/MacOS/claude --output-format stream-json',
    'C:\\Users\\jana\\AppData\\Roaming\\npm\\claude.exe -p',
    'C:\\Program Files\\nodejs\\node.exe C:\\Users\\jana\\AppData\\Roaming\\npm\\claude.exe',
  ];
  const neniAgent = [
    obal,
    '/bin/zsh -lc /usr/local/bin/claude',
    'bash -c /home/u/.local/bin/claude --resume abc',
    'sudo /usr/local/bin/claude',
    'caffeinate -i /usr/local/bin/claude',
    'vim /Users/e/.local/bin/claude',
    'ln -sf /opt/claude-code/bin/claude /usr/local/bin/claude',
    'tail -f /var/log/claude',
    'C:\\Windows\\System32\\cmd.exe /c C:\\Users\\jana\\AppData\\Roaming\\npm\\claude.exe -p',
  ];
  for (const a of agent) assert.equal(RUNTIMES.find((r) => r.test(a))?.id, 'claude-code', a);
  for (const a of neniAgent) assert.notEqual(RUNTIMES.find((r) => r.test(a))?.id, 'claude-code', a);
  // Stejné pravidlo platí pro ostatní nástroje příkazové řádky.
  assert.equal(RUNTIMES.find((r) => r.test('/bin/sh -c /opt/homebrew/bin/codex exec x'))?.id, undefined);
  assert.equal(RUNTIMES.find((r) => r.test('node /opt/homebrew/bin/gemini'))?.id, 'gemini-cli');

  // Výpis z kontejneru: obal a skutečný claude pod ním jsou jeden agent, ne dva.
  const vystup = [`   81 55:06 0.0 3000 ${obal}`, '  103 55:04 1.0 400000 /opt/claude-code/bin/claude --output-format=stream-json --verbose'].join('\n');
  assert.deepEqual(agentniProcesy(vystup).map((p) => p.pid), [103]);
  assert.equal(parsePs(vystup).find((r) => r.id === 'claude-code').processes, 1);
});

test('párování procesů s konverzacemi', () => {
  const ted = Date.now();
  const p = (pid, od, cwd = '/w', runtime = 'claude-code') => ({ pid, runtime, od, cwd });
  const s = (id, lastAt, cwd = '/w', connector = 'claude-code') => ({ id, connector, lastAt, cwd, hookAt: 0 });
  assert.deepEqual(nesparovane([p(1, ted - H)], []).map((x) => x.pid), [1], 'bez konverzace');
  assert.deepEqual(nesparovane([p(1, ted - H)], [s('a', ted)]), [], 'konverzace žila od startu procesu');
  assert.deepEqual(nesparovane([p(1, ted - H)], [s('a', ted - 2 * H)]).map((x) => x.pid), [1], 'stará konverzace z doby před startem');
  assert.deepEqual(nesparovane([p(1, ted - H)], [s('a', ted, '/jinde')]).map((x) => x.pid), [1], 'jiná složka');
  assert.deepEqual(nesparovane([p(1, ted - H, '')], [s('a', ted, '/cokoli')]), [], 'složku procesu neznáme (Windows): stačí čas');
  assert.deepEqual(nesparovane([p(1, ted - H), p(2, ted - 10 * 60e3)], [s('a', ted)]).map((x) => x.pid), [2], 'dva agenti v jedné složce = dva agenti; konverzaci drží starší');
  assert.deepEqual(nesparovane([p(1, ted - H), p(2, ted - 10 * 60e3)], [s('stara', ted - 30 * 60e3), s('nova', ted)]), [], 'každý svou: starší proces starší konverzaci');
  assert.deepEqual(nesparovane([p(1, ted - H, '/w', 'codex')], [s('a', ted)]).map((x) => x.pid), [1], 'jiný nástroj');
  assert.deepEqual(nesparovane([p(1, ted - H)], [{ ...s('a', 0), hookAt: ted }]), [], 'hook SessionStart stačí');
  assert.deepEqual(nesparovane([p(1, ted - H)], [{ ...s('a', ted), proces: { pid: 9 } }]).map((x) => x.pid), [1], 'procesový záznam se nepočítá');
  // Vlastník 24. 10. 2026: Claude Code spuštěný v repozitáři pracuje v pracovní kopii uvnitř něj.
  assert.deepEqual(nesparovane([p(1, ted - H, '/Users/eva/agentree')], [s('a', ted, '/Users/eva/agentree/.claude/worktrees/zevleni')]), [], 'přepis z podsložky téhož projektu');
  assert.deepEqual(nesparovane([p(1, ted - H, '/Users/eva/agentree')], [s('a', ted, '/Users/eva/agentree-jiny')]).map((x) => x.pid), [1], 'jen opravdová podsložka, ne podobné jméno');
  assert.deepEqual(nesparovane([p(1, ted - H, os.homedir())], [s('a', ted, path.join(os.homedir(), 'projekt'))]).map((x) => x.pid), [1], 'z domovské složky si proces cizí konverzaci nevezme');
  assert.deepEqual(nesparovane([p(1, ted - H, '/w'), p(2, ted - 10 * 60e3, '/w/sub')], [s('pod', ted - 60e3, '/w/sub'), s('w', ted, '/w')]), [], 'přesná složka má přednost před podsložkou');
});

test('pojistka: proces bez přepisu se ukáže, s přepisem zmizí, po skončení zmizí, při nejistotě zůstane', () => {
  const config = loadConfig({ AGENTEEQ_SOURCE_HOME: '/tmp/nic', AGENTEEQ_HOME: '/tmp/nic' });
  const store = new Store({ config, datastore: fakeDatastore() });
  const pojistka = createBeziciAgenti({ store });
  const od = Date.now() - 5 * 60e3;
  const proces = { pid: 4242, runtime: 'claude-code', od, cwd: '/Users/eva/Design & Web' };
  pojistka.upravit([proces]);
  const v = store.summary('claude-code:proces-4242');
  assert.equal(v.status, 'observed');
  assert.equal(v.title, 'Claude Code ve složce Design & Web');
  assert.match(v.reason, /Claude Code běží v Design & Web/);
  assert.match(v.reason, /Přepis zatím není/);
  assert.deepEqual(v.proces, { pid: 4242, od });
  assert.ok(store.list().some((x) => x.id === 'claude-code:proces-4242'), 'je v seznamu agentů');
  pojistka.upravit(null);
  assert.ok(store.summary('claude-code:proces-4242'), 'nepovedený výpis procesů nic neubere');
  // Přepis se objevil (první zadání): spáruje se a procesový záznam zmizí.
  const s = store.ensure({ connector: 'claude-code', localId: 'ffff', provider: 'anthropic', app: 'Claude Code' });
  s.cwd = proces.cwd;
  s.lastAt = Date.now();
  pojistka.upravit([proces]);
  assert.equal(store.summary('claude-code:proces-4242'), null);
  // Druhý agent ve stejné složce bez přepisu se ukáže; když skončí, zmizí.
  pojistka.upravit([proces, { ...proces, pid: 4343, od: Date.now() - 60e3 }]);
  assert.ok(store.summary('claude-code:proces-4343'));
  pojistka.upravit([proces]);
  assert.equal(store.summary('claude-code:proces-4343'), null);
  assert.equal(pojistka.pocet(), 0);
});

test('zmizelý proces bez přepisu vrací přesný stav místo nenalezené konverzace', async () => {
  const srv = await startTestServer();
  try {
    const id = 'claude-code:proces-4242';
    const klient = api(srv.url);
    const zmizel = await klient.get(`/api/sessions/${encodeURIComponent(id)}`);
    assert.equal(zmizel.status, 410);
    assert.equal(zmizel.body.error, 'Detekovaný proces už v přehledu není. Pokud vytvořil přepis, najdeš ho mezi agenty.');
    assert.equal((await srv.app.openSession(id, 'app')).status, 410);
  } finally {
    await srv.close();
  }
});

test('podrobnosti procesu: výstup lsof a ps -E z macOS', () => {
  assert.equal(promennaZPrikazu('/bin/claude --x HOME=/Users/eva CLAUDE_CONFIG_DIR=/Users/eva/Design & Web/c TERM=xterm', 'CLAUDE_CONFIG_DIR'), '/Users/eva/Design & Web/c');
  assert.equal(promennaZPrikazu('/bin/claude CLAUDE_CONFIG_DIR_X=/a', 'CLAUDE_CONFIG_DIR'), '');
  assert.deepEqual([...slozkyZLsof('p12\nfcwd\nn/Users/eva/Projekt A\np34\nfcwd\nn/tmp\n')], [[12, '/Users/eva/Projekt A'], [34, '/tmp']]);
});

test('podrobnosti procesu na macOS se skládají z lsof a ps -E', async () => {
  const volani = [];
  const runImpl = async (cmd, args) => {
    volani.push(cmd);
    if (cmd === 'lsof') return { ok: true, stdout: 'p7\nfcwd\nn/Users/eva/web\n' };
    return { ok: true, stdout: '    7 /Users/eva/.local/bin/claude HOME=/Users/eva CLAUDE_CONFIG_DIR=/Users/eva/cfg\n' };
  };
  const d = await detailyProcesu([7], ['CLAUDE_CONFIG_DIR'], { runImpl, jeMac: true, jeWindows: false });
  assert.deepEqual(d.get(7), { cwd: '/Users/eva/web', env: { CLAUDE_CONFIG_DIR: '/Users/eva/cfg' } });
  assert.deepEqual(volani, ['lsof', 'ps', 'ps']);
  const win = await detailyProcesu([7], ['X'], { runImpl, jeMac: false, jeWindows: true });
  assert.deepEqual(win.get(7), { cwd: '', env: {} }, 'Windows: nic se nehádá');
});

// Složka procesu se dřív zjišťovala jednou za jeho život: když lsof napoprvé vypršel, zůstal proces
// bez složky natrvalo – a s ním „nevím“ u odpovědi z aplikace i nespárovaná konverzace.
test('složka procesu, která se napoprvé nezjistila, se zkusí znovu – nejvýš třikrát', async () => {
  const store = { runtimes: [], setRuntimes(r) { this.runtimes = r; } };
  let pokus = 0;
  const vysledky = [];
  const detaily = async (pids) => {
    pokus += 1;
    // 1. a 2. pokus selže (lsof vypršel), třetí složku vrátí.
    return new Map(pids.map((pid) => [pid, pokus < 3 ? { cwd: '', env: {} } : { cwd: '/Users/eva/Design & Web', env: { CLAUDE_CONFIG_DIR: '/Users/eva/cfg' } }]));
  };
  const c = createProcessesConnector({
    store,
    config: { processIntervalMs: 60000 },
    procesy: async () => ({ ok: true, stdout: '4242 1 10:00 0.1 100 /Users/eva/.local/bin/claude' }),
    detaily,
    onAgenti: (p) => vysledky.push(p),
  });
  for (let i = 0; i < 5; i++) await c.scan();
  assert.equal(pokus, 3, 'po úspěchu se už neptá');
  assert.deepEqual(vysledky.map((p) => p[0].cwd), ['', '', '/Users/eva/Design & Web', '/Users/eva/Design & Web', '/Users/eva/Design & Web']);
  assert.equal(vysledky.at(-1)[0].env.CLAUDE_CONFIG_DIR, '/Users/eva/cfg');
  assert.equal('pokusy' in vysledky.at(-1)[0], false, 'počítadlo pokusů ven nejde');

  // Složka, kterou systém nevydá nikdy (Windows, cizí uživatel): po třech pokusech se přestane ptát.
  let nikdy = 0;
  const c2 = createProcessesConnector({
    store,
    config: { processIntervalMs: 60000 },
    procesy: async () => ({ ok: true, stdout: '4343 1 10:00 0.1 100 /Users/eva/.local/bin/claude' }),
    detaily: async (pids) => { nikdy += 1; return new Map(pids.map((pid) => [pid, { cwd: '', env: {} }])); },
  });
  for (let i = 0; i < 6; i++) await c2.scan();
  assert.equal(nikdy, 3);
});

// Skutečný běžící proces „claude“ (skript) ve složce s ampersandem a s CLAUDE_CONFIG_DIR. Aplikace ho
// musí najít z výpisu procesů, ukázat ho jako běžícího agenta a po prvním zápisu do přepisu v jeho
// CLAUDE_CONFIG_DIR ho spárovat s konverzací. Na Linuxu přes /proc, bez jakékoli atrapy.
//
// Dřív server viděl procesy celého počítače, přidal si CLAUDE_CONFIG_DIR jiného souběžného běhu a jeho
// přepis s tímtéž pevným ID obsadil konverzaci – proces se nespároval nikdy. Teď test vidí jen své
// procesy (jenProcesy) a ID je náhodné jako u skutečných konverzací (UUID).
test('živý proces claude se zaregistruje, spáruje s přepisem a po skončení zmizí', async (t) => {
  if (process.platform !== 'linux') return t.skip('živý proces se ověřuje na Linuxu (/proc); macOS jde přes lsof');
  const dir = await tempDir('agenteeq-zivy-');
  const slozka = path.join(dir, 'Design & Web');
  const bin = path.join(dir, 'bin');
  const cfg = path.join(dir, 'claude cfg');
  await fs.mkdir(slozka, { recursive: true });
  await fs.mkdir(bin, { recursive: true });
  await fs.writeFile(path.join(bin, 'claude'), '#!/bin/sh\nsleep 60\n', { mode: 0o755 });
  const agent = spawn(path.join(bin, 'claude'), [], { cwd: slozka, env: { ...process.env, CLAUDE_CONFIG_DIR: cfg }, stdio: 'ignore' });
  // Cizí agent se svým CLAUDE_CONFIG_DIR – jako jiný souběžný běh nebo Claude Code uživatele. Server
  // vidí jen procesy testu (jenProcesy), takže jeho kořen ani přepisy nikdy nečte.
  const cizi = path.join(await tempDir('agenteeq-cizi-'), 'claude cfg');
  const cizak = spawn(path.join(bin, 'claude'), [], { cwd: slozka, env: { ...process.env, CLAUDE_CONFIG_DIR: cizi }, stdio: 'ignore' });
  // Hned po spawn() může v /proc ještě stát příkazová řádka rodiče (před exec) a sdílený výpis procesů
  // pak platí 4 s. Server se proto spustí, až proces opravdu běží jako „claude“ – podmínka, ne čas.
  const bezi = (p) => fs.readFile(`/proc/${p.pid}/cmdline`, 'utf8').catch(() => '').then((c) => c.includes(path.join(bin, 'claude')));
  await waitFor(async () => (await bezi(agent)) && bezi(cizak), 8000);
  const pidy = new Set([agent.pid]);
  let druhy = null;
  const srv = await startTestServer({ AGENTEEQ_PROCESSES: '1', AGENTEEQ_PROCESS_MS: '200' }, { vypisProcesu: jenProcesy(pidy) });
  try {
    const klient = api(srv.url);
    const najdi = async () => (await klient.get('/api/state')).body.sessions.find((s) => s.proces?.pid === agent.pid);
    const v = await waitFor(najdi, 8000);
    assert.equal(v.status, 'observed');
    assert.equal(v.title, 'Claude Code ve složce Design & Web');
    assert.equal(v.cwd, slozka);
    assert.match(v.reason, /Claude Code běží v Design & Web/);
    // Kořen z prostředí procesu se přidal – první zadání se najde a spáruje.
    assert.ok(srv.app.connectors['claude-code'].koreny().includes(path.join(cfg, 'projects')));
    // Žádný kořen mimo dočasné složky testu: cizí proces nic nepřidal.
    for (const k of srv.app.connectors['claude-code'].koreny()) {
      assert.ok(k.startsWith(srv.sourceHome) || k.startsWith(dir), `kořen mimo dočasnou složku testu: ${k}`);
    }
    assert.equal((await klient.get('/api/state')).body.sessions.some((s) => s.proces?.pid === cizak.pid), false, 'cizí proces se neukáže');
    const id = crypto.randomUUID();
    await writeJsonl(path.join(cfg, 'projects', '-Design---Web', `${id}.jsonl`), [radek(id, slozka)]);
    // Složka projects/ vznikla až teď, po přidání kořene. Sledování to zkusí znovu za 5 s a pravidelný
    // průchod přijde za 10 s (v testech 60 s); na tyhle hodiny test nečeká a jeden průchod spustí sám –
    // totéž, co dělá časovač v src/app.js. Že sledování kořen po vzniku převezme, hlídá test watchTree níž.
    await srv.app.connectors['claude-code'].scan();
    await waitFor(() => srv.app.store.summary(`claude-code:${id}`), 8000);
    assert.equal(srv.app.store.get(`claude-code:${id}`).cwd, slozka, 'konverzace se načetla z vlastního přepisu');
    await waitFor(async () => !(await najdi()), 8000);

    // Nespárovaný proces po skončení zmizí. Spárovaný zmizel už spárováním, takže konec musí ukázat
    // proces, ke kterému konverzace není: jiná složka, žádný přepis.
    const jinde = path.join(dir, 'Jiný projekt');
    await fs.mkdir(jinde);
    druhy = spawn(path.join(bin, 'claude'), [], { cwd: jinde, env: { PATH: process.env.PATH }, stdio: 'ignore' });
    pidy.add(druhy.pid);
    const druhyZaznam = async () => (await klient.get('/api/state')).body.sessions.find((s) => s.proces?.pid === druhy.pid);
    const z = await waitFor(druhyZaznam, 8000);
    assert.equal(z.cwd, jinde);
    assert.equal(z.status, 'observed', 'běží, zatím bez přepisu');
    const konec = new Promise((r) => druhy.once('exit', r));
    druhy.kill();
    await konec;
    await waitFor(async () => !(await druhyZaznam()), 8000);
  } finally {
    agent.kill();
    cizak.kill();
    druhy?.kill();
    await srv.close();
  }
});

// Výpis procesů se mezi konektory sdílí, ale nikdy není starší než jeden průchod: s pevnými 4 s by
// AGENTEEQ_PROCESS_MS kratší než 4 s nic neznamenal a skončený agent by v přehledu visel až 4 s.
test('výpis procesů není starší než jeden průchod', async () => {
  let volani = 0;
  const vypis = jenProcesy(new Set());
  const srv = await startTestServer({ AGENTEEQ_PROCESSES: '1', AGENTEEQ_PROCESS_MS: '200' }, { vypisProcesu: () => { volani++; return vypis(); } });
  try {
    const zacatek = volani;
    await new Promise((r) => setTimeout(r, 1200));
    assert.ok(volani - zacatek >= 3, `za 1,2 s při průchodu po 200 ms jen ${volani - zacatek} výpisů`);
  } finally {
    await srv.close();
  }
});

// Kořen z procesu často ještě neexistuje: Claude Code zakládá projects/ až s první zprávou. Sledování
// to pak zkouší znovu a po vzniku složky ohlásí plný průchod (null), který najde i soubor zapsaný dřív,
// než sledování začalo. Hodiny tu řídí test (retryMs), ne skutečných 5 s.
test('sledování kořene, který ještě neexistuje, začne, jakmile složka vznikne', async (t) => {
  const koren = path.join(await tempDir('agenteeq-koren-'), 'claude cfg', 'projects');
  const zmeny = [];
  const w = watchTree(koren, (soubor) => zmeny.push(soubor), { retryMs: 20 });
  t.after(() => w.close());
  assert.equal(w.active, false, 'složka zatím neexistuje');
  assert.deepEqual(zmeny, []);
  await writeJsonl(path.join(koren, '-Design---Web', 'a.jsonl'), [{}]);
  await waitFor(() => w.active, 4000);
  assert.ok(zmeny.includes(null), 'po vzniku složky se ohlásí plný průchod');
});

test('chybějící kořen není aktivní ani když fs.watch vrací falešně živý watcher', async (t) => {
  const koren = path.join(await tempDir('agenteeq-watch-missing-'), 'projects');
  let volani = 0;
  const watch = () => {
    volani++;
    return { on() { return this; }, unref() {}, close() {} };
  };
  const zmeny = [];
  const w = watchTree(koren, (soubor) => zmeny.push(soubor), { watch, retryMs: 3_600_000 });
  t.after(() => w.close());
  assert.equal(w.active, false);
  assert.equal(volani, 0, 'neexistující adresář se nesmí předat fs.watch');
  await fs.mkdir(koren);
  w.zkus();
  assert.equal(w.active, true);
  assert.equal(volani, 1);
  assert.deepEqual(zmeny, [null]);
});

// macOS FSEvents doručuje události až od rozběhu proudu – i sekundu po fs.watch. Zápis v té mezeře
// (agent hned po startu aplikace) by se ukázal až při dalším opakování. Proto po prvním zapnutí nad
// existujícím kořenem ještě jeden plný průchod; po obnově watcheru ani při dalších událostech už ne.
test('sledování existujícího kořene po startu jednou doskenuje (zápis před rozběhem FSEvents)', async (t) => {
  const handlers = [];
  const fakeWatch = (_dir, _opts, cb) => {
    const w = { on(ev, fn) { if (ev === 'error') handlers.push(fn); return this; }, unref() {}, close() {} };
    w.emit = cb;
    return w;
  };
  const zmeny = [];
  const stopy = [];
  const koren = await tempDir('agenteeq-watch-existing-');
  const w = watchTree(koren, (soubor) => zmeny.push(soubor), { watch: fakeWatch, retryMs: 10, onTrace: (e) => stopy.push(e) });
  t.after(() => w.close());
  assert.deepEqual(zmeny, [null], 'hned po zapnutí plný průchod');
  await waitFor(() => stopy.includes('start-rescan'), 3000);
  assert.deepEqual(zmeny, [null, null], 'a ještě jeden po rozběhu FSEvents');
  handlers[0]();
  await waitFor(() => w.active, 1000);
  await new Promise((r) => setTimeout(r, 1100));
  assert.equal(stopy.filter((e) => e === 'start-rescan').length, 1, 'po obnově watcheru se dosken neopakuje');
});

test('sledování jednoho účtového souboru ignoruje ostatní změny v domovské složce', () => {
  let callback = null;
  let closed = false;
  const fakeWatch = (_dir, cb) => {
    callback = cb;
    return { on() { return this; }, unref() {}, close() { closed = true; } };
  };
  const changes = [];
  const w = watchExactFile('/Users/test/.claude.json', (file) => changes.push(file), { watch: fakeWatch });
  assert.equal(w.active, true);
  callback('change', 'unrelated.json');
  assert.deepEqual(changes, []);
  callback('rename', '.claude.json');
  assert.deepEqual(changes, ['/Users/test/.claude.json']);
  callback('change', null);
  assert.equal(changes.length, 2, 'událost bez jména se bezpečně ověří');
  w.close();
  assert.equal(closed, true);
  assert.equal(w.active, false);
});

// Kořen, jehož složka ještě neexistuje, ale rodič ano (Claude Code je nainstalovaný, projects/ založí až
// první zpráva; CLAUDE_CONFIG_DIR běžícího procesu): dřív se sledování zkoušelo znovu jen každých 5 s,
// takže nový agent se ukázal až po 5 s – mimo cíl 2 s z AGENTS.md. Teď rodiče hlídá nerekurzivní
// „strážce“ a sledování začne, jakmile složka vznikne. Hodiny řídí test: opakování je hodina daleko,
// takže projít může jen strážce.
test('sledování kořene převezme novou složku hned, bez čekání na opakování', async (t) => {
  const rodic = path.join(await tempDir('agenteeq-strazce-'), 'claude cfg');
  await fs.mkdir(rodic);
  const koren = path.join(rodic, 'projects');
  const zmeny = [];
  const w = watchTree(koren, (soubor) => zmeny.push(soubor), { retryMs: 3_600_000, hlidatVznik: true });
  t.after(() => w.close());
  assert.equal(w.active, false);
  assert.equal(w.strazi, rodic, 'hlídá se přímý rodič');
  const pokusy = w.pokusy;

  // Klid: soubory, které Claude Code píše vedle (todos, statsig…), nevyvolají žádný pokus navíc.
  for (let i = 0; i < 50; i++) await fs.writeFile(path.join(rodic, `vedle-${i}.json`), '{}');
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(w.pokusy, pokusy, 'jiná položka v rodiči sledování nezkouší');

  const zacatek = Date.now();
  await writeJsonl(path.join(koren, '-Design---Web', 'a.jsonl'), [{}]);
  await waitFor(() => w.active, 2000);
  assert.ok(Date.now() - zacatek < 2000, 'do 2 s');
  assert.ok(zmeny.includes(null), 'plný průchod najde i soubor zapsaný před začátkem sledování');
  assert.equal(w.strazi, '', 'strážce po převzetí skončí');

  // Strážce nikdy nad složkou, která chybí taky (nehlídá se nic širšího než rodič), ani nad domovem.
  const hluboko = watchTree(path.join(rodic, 'chybi', 'projects'), () => {}, { retryMs: 3_600_000, hlidatVznik: true });
  t.after(() => hluboko.close());
  assert.equal(hluboko.strazi, '');
  const domov = watchTree(path.join(rodic, 'projects-2'), () => {}, { retryMs: 3_600_000, hlidatVznik: true, bezStrazce: [rodic] });
  t.after(() => domov.close());
  assert.equal(domov.strazi, '', 'domov uživatele se nehlídá ani nerekurzivně');
});

// FSEvents may coalesce/drop the rename that announces "projects/" creation.
// A small fallback probes ONLY that exact missing folder, so the first agent
// is found promptly even when fs.watch(parent) never invokes its callback.
test('ztracená událost strážce: první projects/ se aktivuje bez pětisekundového fallbacku', async (t) => {
  const { performance } = await import('node:perf_hooks');
  const parent = path.join(await tempDir('agenteeq-ztracena-udalost-'), 'claude cfg');
  await fs.mkdir(parent);
  const root = path.join(parent, 'projects');
  const events = [];
  const trace = [];
  let rootCanWatch = false;
  let closedGuards = 0;
  const silentWatch = (dir, _options, _callback) => {
    if (dir !== parent && (dir !== root || !rootCanWatch)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    return {
      on() { return this; },
      unref() {},
      close() { if (dir === parent) closedGuards++; },
    };
  };
  const started = performance.now();
  const w = watchTree(root, (file) => events.push(file), {
    retryMs: 3_600_000, hlidatVznik: true, watch: silentWatch,
    onTrace: (kind) => trace.push({ kind, elapsedMs: performance.now() - started }),
  });
  t.after(() => w.close());
  assert.equal(w.active, false);
  assert.equal(w.strazi, parent);
  assert.ok(trace.some((x) => x.kind === 'guard-active'));

  // No callback is emitted by silentWatch: the only way to activate is the
  // bounded stat of the exact root, not a 5s retry or parent directory scan.
  await fs.mkdir(root);
  rootCanWatch = true;
  await waitFor(() => w.active, 1700);
  assert.ok(performance.now() - started < 2000, 'lost guard event must recover inside product 2s SLA');
  assert.equal(w.strazi, '', 'the parent guard is removed after activation');
  assert.ok(trace.some((x) => x.kind === 'guard-poll-found'), 'fallback actually recovered missing event');
  assert.ok(trace.some((x) => x.kind === 'watch-active'), 'full scan follows the recovered watcher');
  assert.ok(events.length >= 1 && events.length <= 2 && events.every((event) => event === null),
    'newly created root is scanned on activation with at most one bounded follow-up');
  assert.equal(closedGuards, 1, 'no accumulating fs.watch handles');

  // The guard must not walk above a forbidden directory even if it exists.
  const blockedRoot = path.join(parent, 'not-allowed-projects');
  const blocked = watchTree(blockedRoot, () => events.push('not-allowed'), {
    retryMs: 3_600_000, hlidatVznik: true, bezStrazce: [parent], watch: silentWatch,
  });
  t.after(() => blocked.close());
  assert.equal(blocked.strazi, '', 'no watch of user HOME or disallowed parent');
});

// Totéž celou cestou: aplikace s nainstalovaným Claude Code bez jediné konverzace ukáže první
// konverzaci do 2 s. Opakování sledování je 5 s po startu a plný průchod v testech 60 s, takže
// do 2 s od startu ji může přinést jen strážce.
test('první konverzace v kořeni bez projects/ se ukáže do 2 s', async () => {
  const home = await tempDir('agenteeq-src-');
  await fs.mkdir(path.join(home, '.claude'));
  const srv = await startTestServer({ AGENTEEQ_SOURCE_HOME: home });
  try {
    const id = crypto.randomUUID();
    const zacatek = Date.now();
    await writeJsonl(path.join(home, '.claude', 'projects', '-tmp-w', `${id}.jsonl`), [radek(id, '/tmp/w')]);
    await waitFor(() => srv.app.store.summary(`claude-code:${id}`), 2000);
    assert.ok(Date.now() - zacatek < 2000);
  } finally {
    await srv.close();
  }
});

// macOS can deliver "projects created" before Claude Code finishes writing its
// first JSONL and then silently drop/coalesce the child write event. This test
// intentionally withholds every child event; the new root must still be scanned
// after the initial write WITHOUT waiting for the 5-second periodic fallback.
test('první JSONL zapsaný až po vzniku projects/ se najde i bez druhé FSEvents události', async (t) => {
  const { performance } = await import('node:perf_hooks');
  const fsSync = await import('node:fs');
  const parent = path.join(await tempDir('agenteeq-prvni-zapis-'), 'claude cfg');
  await fs.mkdir(parent);
  const root = path.join(parent, 'projects');
  const first = path.join(root, '-tmp-w', 'first.jsonl');
  const observed = [];
  const trace = [];
  let guardEvent;
  let guardClosed = false;
  const fakeWatch = (dir, options, callback) => {
    if (dir === root && !fsSync.existsSync(root)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    if (dir === parent) guardEvent = typeof options === 'function' ? options : callback;
    return {
      on() { return this; },
      unref() {},
      close() { if (dir === parent) guardClosed = true; },
    };
  };
  const started = performance.now();
  const watcher = watchTree(root, (file) => {
    observed.push({ file, found: fsSync.existsSync(first), ms: performance.now() - started });
  }, {
    hlidatVznik: true, retryMs: 3_600_000, watch: fakeWatch,
    onTrace: (kind) => trace.push({ kind, ms: performance.now() - started }),
  });
  t.after(() => watcher.close());
  assert.equal(watcher.active, false);
  assert.equal(typeof guardEvent, 'function');
  await fs.mkdir(root);
  guardEvent('rename', 'projects');
  assert.equal(watcher.active, true);
  assert.equal(guardClosed, true, 'no leaked parent watch');
  assert.deepEqual(observed.map(x => x.found), [false], 'first full scan happened before JSONL write');

  await writeJsonl(first, [radek(crypto.randomUUID(), '/tmp/w')]);
  // No fake child callback: must NOT rely on another fs.watch event.
  await waitFor(() => observed.some(x => x.found), 1800);
  assert.deepEqual(observed.map(x => x.found), [false, true]);
  assert.ok(observed[1].ms < 2000, 'same 2 s discovery SLA even if child notification is lost');
  assert.ok(trace.some(x => x.kind === 'new-root-rescan'), 'explicitly exercised the bounded recovery');
  assert.ok(!trace.some(x => x.kind === 'guard-poll-found'), 'parent watch fast path was used');
});

test('new-root reconciliation is one-shot, not used on existing roots, and cancelled on close', async (t) => {
  const fsSync = await import('node:fs');
  const existing = await tempDir('agenteeq-stary-koren-');
  let firstCalls = 0;
  const passive = () => ({ on() { return this; }, unref() {}, close() {} });
  const old = watchTree(existing, () => { firstCalls++; }, { hlidatVznik: true, watch: passive });
  t.after(() => old.close());
  assert.equal(firstCalls, 1);
  await new Promise(resolve => setTimeout(resolve, 480));
  assert.equal(firstCalls, 1, 'existing projects/ must not pay for extra reconciliation');

  const parent = path.join(await tempDir('agenteeq-zruseny-koren-'), 'config');
  await fs.mkdir(parent);
  const root = path.join(parent, 'projects');
  let notifyGuard;
  let calls = 0;
  const fakeWatch = (dir, options, callback) => {
    if (dir === root && !fsSync.existsSync(root)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    if (dir === parent) notifyGuard = typeof options === 'function' ? options : callback;
    return passive();
  };
  const next = watchTree(root, () => { calls++; }, { hlidatVznik: true, watch: fakeWatch, retryMs: 3600000 });
  await fs.mkdir(root);
  notifyGuard('rename', 'projects');
  assert.equal(calls, 1);
  next.close();
  await new Promise(resolve => setTimeout(resolve, 480));
  assert.equal(calls, 1, 'closed watcher must never run the scheduled scan');
});

test('kořeny přepisů mají strop – podvržené cesty z hooků nevyčerpají sledování souborů', () => {
  const k = createKorenyPrepisu(['/a/projects'], { zmena() {}, max: 3 });
  assert.equal(k.pridej('/b/projects'), true);
  assert.equal(k.pridej('/b/projects'), false, 'tentýž kořen podruhé ne');
  assert.equal(k.pridej('/c/projects'), true);
  assert.equal(k.pridej('/d/projects'), false, 'nad strop se nepřidá');
  assert.equal(k.seznam().length, 3);
});

// Vlastník 24. 10. 2026: detekovaný proces musí říct, podle čeho se v něm vyznáš – složka a větev.
test('detekovaný proces: větev ze složky (repozitář i pracovní kopie), jinak nic', async () => {
  const { vetevSlozky } = await import('../src/bezici-agenti.js');
  const koren = await fs.mkdtemp(path.join(os.tmpdir(), 'agq-vetev-'));
  await fs.mkdir(path.join(koren, 'repo', '.git'), { recursive: true });
  await fs.writeFile(path.join(koren, 'repo', '.git', 'HEAD'), 'ref: refs/heads/claude/vychozi-aplikace\n');
  assert.equal(vetevSlozky(path.join(koren, 'repo')), 'claude/vychozi-aplikace');
  await fs.mkdir(path.join(koren, 'gd'), { recursive: true });
  await fs.writeFile(path.join(koren, 'gd', 'HEAD'), 'ref: refs/heads/main\n');
  await fs.mkdir(path.join(koren, 'wt'));
  await fs.writeFile(path.join(koren, 'wt', '.git'), `gitdir: ${path.join(koren, 'gd')}\n`);
  assert.equal(vetevSlozky(path.join(koren, 'wt')), 'main');
  await fs.mkdir(path.join(koren, 'nic'));
  assert.equal(vetevSlozky(path.join(koren, 'nic')), '');
  assert.equal(vetevSlozky('relativni/cesta'), '');
  await fs.rm(koren, { recursive: true, force: true });
});
