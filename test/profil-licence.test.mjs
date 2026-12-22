import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { prostrediProfilu, prikazSProfilem, prikazVeSlozce, JE_WINDOWS } from '../src/platform.js';
import { planOpen, openTargets, jeAplikace, APPS } from '../src/openers.js';
import { planOdpovedi } from '../src/odpoved.js';
import { createClaudeCodeConnector } from '../src/connectors/claude-code.js';
import { createCodexConnector } from '../src/connectors/codex.js';
import { Store } from '../src/store.js';
import { fakeDatastore } from './helpers.mjs';

// Konverzace druhé licence leží v jiném profilu (CLAUDE_CONFIG_DIR, CODEX_HOME). Pokračovat musí
// tam; jinak by ji nástroj hledal pod výchozím přihlášením, tedy pod cizím účtem.
const ID = '01a0546a-6679-76d3-9454-ba9f37a24017';
const APKY = { codex: true, claude: true, cli: { claude: true, codex: true } };
const druhy = { domov: '/Users/me/Druhá licence & práce', vychozi: false };
const vychozi = { domov: '/Users/me/.claude', vychozi: true };
const claude = { id: `claude-code:${ID}`, connector: 'claude-code', app: 'Claude Code', cwd: '/Users/me/web' };
const codex = { id: `codex:${ID}`, connector: 'codex', app: 'Codex CLI', cwd: '/Users/me/web' };

test('Terminál pokračuje v profilu konverzace', () => {
  assert.equal(planOpen(claude, 'terminal', APKY, { profil: druhy }).command,
    `cd '/Users/me/web' && CLAUDE_CONFIG_DIR='/Users/me/Druhá licence & práce' claude --resume ${ID}`);
  assert.equal(planOpen(codex, 'terminal', APKY, { profil: druhy }).command,
    `cd '/Users/me/web' && CODEX_HOME='/Users/me/Druhá licence & práce' codex resume ${ID}`);
  assert.equal(planOpen(claude, 'terminal', APKY, { profil: vychozi }).command, `cd '/Users/me/web' && claude --resume ${ID}`);
  // Shell má natrvalo nastavený jiný profil: výchozí konverzace ho musí zrušit, ne zdědit.
  assert.equal(planOpen(claude, 'terminal', APKY, { profil: vychozi, shellEnv: { CLAUDE_CONFIG_DIR: '/Users/me/jiny' } }).command,
    `cd '/Users/me/web' && unset CLAUDE_CONFIG_DIR && claude --resume ${ID}`);
  assert.equal(planOpen(claude, 'terminal', APKY, { profil: vychozi, shellEnv: { CLAUDE_CONFIG_DIR: '/Users/me/.claude/' } }).command,
    `cd '/Users/me/web' && claude --resume ${ID}`);
});

test('aplikace Codex se nenabídne pro konverzaci, kterou nezná', () => {
  assert.equal(planOpen(codex, 'app', APKY, { profil: druhy }), null);
  assert.equal(planOpen(codex, 'app', APKY, { profil: { domov: '/Users/me/.codex', vychozi: true } }).args[0], `codex://threads/${ID}`);
  assert.deepEqual(openTargets(codex, APKY, { profil: druhy }).map((x) => x.id), ['terminal', 'folder']);
});

test('samostatná aplikace Codex i aplikace ve složce uživatele se rozpoznají', () => {
  const jen = (cesta) => (p) => p === cesta;
  assert.equal(jeAplikace(APPS.codex, '/Users/me', jen('/Applications/Codex.app')), true);
  assert.equal(jeAplikace(APPS.codex, '/Users/me', jen('/Users/me/Applications/ChatGPT.app')), true);
  assert.equal(jeAplikace(APPS.cursor, '/Users/me', jen('/Applications/Codex.app')), false);
});

test('odpověď z aplikace nese profil konverzace', () => {
  const s = { ...claude, localId: ID, profil: druhy };
  const r = planOdpovedi(s, { text: 'Pokračuj' }, { procesy: [], claude: '/usr/local/bin/claude', home: '/Users/jiny', system: 'macos' });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(prostrediProfilu('claude-code', r.plan.profil, {}), { nastav: { CLAUDE_CONFIG_DIR: druhy.domov }, zrus: [] });
});

test('příkaz s profilem se nerozpadne na znacích shellu', { skip: JE_WINDOWS && 'POSIX shell a cesty, na Windows neběží' }, () => {
  const zrada = "/tmp/a'b $(echo x) `echo y` & c";
  const prikaz = prikazSProfilem("sh -c 'printf %s \"$CODEX_HOME\"'", { nastav: { CODEX_HOME: zrada }, zrus: [] }, 'macos');
  assert.equal(execFileSync('/bin/sh', ['-c', prikaz], { encoding: 'utf8' }), zrada);
  const zrusit = prikazSProfilem("sh -c 'printf %s \"[$CODEX_HOME]\"'", { nastav: {}, zrus: ['CODEX_HOME'] }, 'macos');
  assert.equal(execFileSync('/bin/sh', ['-c', zrusit], { encoding: 'utf8', env: { ...process.env, CODEX_HOME: '/x' } }), '[]');
  assert.equal(prikazSProfilem('codex', { nastav: { CODEX_HOME: 'a\nb' }, zrus: [] }, 'macos'), null);
  assert.equal(prikazVeSlozce('C:\\web', 'claude', ['--resume', 'a'], 'windows', { nastav: { CLAUDE_CONFIG_DIR: 'D:\\p $x' }, zrus: [] }),
    'Set-Location -LiteralPath "C:\\web"; $env:CLAUDE_CONFIG_DIR = "D:\\p `$x"; claude --resume a');
  assert.equal(prikazVeSlozce('C:\\web', 'claude', [], 'windows', { nastav: { CLAUDE_CONFIG_DIR: 'D:\\p"q' }, zrus: [] }), null);
});

test('konektory poznají profil ze složky přepisu a dají ho i do kopírovaného příkazu', { skip: JE_WINDOWS && 'POSIX shell a cesty, na Windows neběží' }, async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'agenteeq-profil-'));
  const jiny = path.join(home, 'druhy');
  const zapis = (f, radky) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, radky.map((r) => JSON.stringify(r)).join('\n') + '\n'); };
  const ted = new Date().toISOString();
  const [a, b] = [ID, ID.replace(/7$/, '8')];
  const zprava = (id) => [{ type: 'user', timestamp: ted, cwd: '/tmp', sessionId: id, message: { role: 'user', content: 'Ahoj' } }];
  zapis(path.join(home, '.claude', 'projects', '-tmp', `${a}.jsonl`), zprava(a));
  zapis(path.join(jiny, 'projects', '-tmp', `${b}.jsonl`), zprava(b));
  const vlakno = (id) => [{ timestamp: ted, type: 'session_meta', payload: { id, cwd: '/tmp', originator: 'codex_cli_rs' } }];
  zapis(path.join(home, '.codex', 'sessions', '2026', '12', '22', `rollout-2026-12-22T10-00-00-${a}.jsonl`), vlakno(a));
  zapis(path.join(jiny, 'sessions', '2026', '12', '22', `rollout-2026-12-22T10-00-00-${b}.jsonl`), vlakno(b));
  const config = { sourceHome: home, codexHome: '', claudeConfigDir: '', windowDays: 30 };
  const store = new Store({ config, datastore: fakeDatastore() });
  const cc = createClaudeCodeConnector({ config, store });
  const cx = createCodexConnector({ config, store });
  try {
    await cc.pridejKoren(path.join(jiny, 'projects'));
    await cx.pridejDomov(jiny);
    await cc.scan();
    await cx.scan();
    assert.deepEqual(store.get(`claude-code:${a}`).profil, { domov: path.join(home, '.claude'), vychozi: true });
    assert.deepEqual(store.get(`claude-code:${b}`).profil, { domov: jiny, vychozi: false });
    assert.equal(store.get(`claude-code:${a}`).resume, `cd '/tmp' && claude --resume ${a}`);
    assert.equal(store.get(`claude-code:${b}`).resume, `cd '/tmp' && CLAUDE_CONFIG_DIR='${jiny}' claude --resume ${b}`);
    assert.equal(store.get(`codex:${a}`).resume, `codex resume ${a}`);
    assert.equal(store.get(`codex:${b}`).resume, `CODEX_HOME='${jiny}' codex resume ${b}`);
  } finally {
    cc.stop();
    cx.stop();
    fs.rmSync(home, { recursive: true, force: true });
  }
});
