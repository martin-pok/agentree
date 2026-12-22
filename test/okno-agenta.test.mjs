import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { agentniProcesy } from '../src/connectors/processes.js';
import { detailyProcesu, JE_MAC } from '../src/platform.js';
import { oknoKonverzace } from '../src/odpoved.js';
import { planOpen, openTargets, ALL_APPS, SKRIPTY_PANELU } from '../src/openers.js';

// Klik u běžícího agenta má skončit v okně, kde agent opravdu běží, ne vždy v Terminálu.
const radek = (pid, ppid, args) => `${pid} ${ppid} 05:00 0.0 1000 ${args}`;
const VYPIS = [
  radek(1, 0, '/sbin/launchd'),
  radek(10, 1, '/System/Applications/Utilities/Terminal.app/Contents/MacOS/Terminal'),
  radek(11, 10, 'login -pf eva'), radek(12, 11, '-zsh'), radek(13, 12, 'claude'),
  radek(20, 1, '/Users/eva/Library/Application Support/iTerm2/iTermServer-3.5.10 /Users/eva/x.socket'),
  radek(21, 20, '-zsh'), radek(22, 21, '/opt/homebrew/bin/codex'),
  radek(30, 1, '/Applications/Visual Studio Code.app/Contents/Frameworks/Code Helper (Plugin).app/Contents/MacOS/Code Helper (Plugin) --type=utility'),
  radek(31, 30, '/bin/zsh -il'), radek(32, 31, 'claude --resume abc'),
  radek(40, 1, 'tmux new -s prace'), radek(41, 40, '-zsh'), radek(42, 41, 'claude'),
  radek(50, 1, '/bin/zsh /tmp/iTerm.app'), radek(51, 50, 'claude'),
].join('\n');

test('aplikace, ve které agent běží, se pozná podle rodičů procesu', () => {
  assert.deepEqual(Object.fromEntries(agentniProcesy(VYPIS).map((p) => [p.pid, p.aplikace || null])),
    { 13: 'Terminal', 22: 'iTerm', 32: 'Visual Studio Code', 42: null, 51: null });
});

test('terminálové zařízení se čte jen v přesném tvaru', async () => {
  const runImpl = async (cmd, args) => ({ ok: true, stdout: cmd === 'lsof' ? 'p13\nn/Users/eva/web\n' : args.includes('pid=,tty=') ? '   13 ttys003\n   14 ??\n   15 ttys1;id\n' : '' });
  const d = await detailyProcesu([13, 14, 15], [], { runImpl, jeMac: true, jeWindows: false });
  assert.deepEqual([13, 14, 15].map((p) => d.get(p).tty), ['/dev/ttys003', undefined, undefined]);
});

const s = { id: 'claude-code:0b6a3c1e-1111-4222-8333-944455556666', connector: 'claude-code', app: 'Claude Code', cwd: '/Users/eva/web' };
const p = (pid, aplikace, tty, cwd = '/Users/eva/web', runtime = 'claude-code') => ({ pid, runtime, cwd, aplikace, tty });

test('přesný panel jen u jediného procesu ve složce; různé aplikace = neví se', () => {
  assert.deepEqual(oknoKonverzace(s, [p(1, 'iTerm', '/dev/ttys001'), p(2, 'Terminal', '/dev/ttys002', '/jinam')]), { app: 'iTerm', tty: '/dev/ttys001' });
  assert.deepEqual(oknoKonverzace(s, [p(1, 'iTerm', '/dev/ttys001'), p(2, 'iTerm', '/dev/ttys002')]), { app: 'iTerm', tty: '' });
  assert.equal(oknoKonverzace(s, [p(1, 'iTerm'), p(2, 'Terminal')]), null);
  assert.equal(oknoKonverzace(s, [p(1, undefined)]), null);
  assert.equal(oknoKonverzace(s, null), null);
});

test('plán přepnutí vede do správné aplikace a neznámé okno zůstane u Terminálu', () => {
  const plan = (okno) => planOpen(s, 'terminal', ALL_APPS, { bezi: true, okno });
  assert.deepEqual(plan({ app: 'iTerm', tty: '/dev/ttys001' }), { kind: 'open', args: ['-a', 'iTerm'], panel: '/dev/ttys001', label: 'iTerm', title: 'Přepnout do iTerm' });
  assert.equal(plan({ app: 'Warp', tty: '/dev/ttys001' }).panel, undefined, 'Warp panely podle zařízení hledat neumí');
  assert.deepEqual(plan(null).args, ['-a', 'Terminal']);
  assert.equal(planOpen(s, 'terminal', ALL_APPS, { bezi: false, okno: null }).kind, 'terminal');
});

test('agent bez přepisu: přepnout do jeho okna jde, pokračování se nevymýšlí', () => {
  const proces = { id: 'claude-code:proces-13', connector: 'claude-code', app: 'Claude Code', source: 'proces', proces: { pid: 13 }, cwd: '/Users/eva/web' };
  const okno = oknoKonverzace(proces, [p(13, 'Terminal', '/dev/ttys003'), p(14, 'iTerm', '/dev/ttys004')]);
  assert.deepEqual(okno, { app: 'Terminal', tty: '/dev/ttys003' });
  assert.equal(openTargets(proces, ALL_APPS, { okno, bezi: true })[0].label, 'Přepnout do Terminálu');
  assert.equal(planOpen(proces, 'terminal', ALL_APPS, { okno: null, bezi: true }), null);
});

test('skript pro panel Terminálu se na macOS přeloží', { skip: !JE_MAC && 'osacompile je jen na macOS' }, () => {
  execFileSync('osacompile', [...SKRIPTY_PANELU.Terminal.flatMap((l) => ['-e', l]), '-o', path.join(os.tmpdir(), `agenteeq-panel-${process.pid}.scpt`)]);
});
