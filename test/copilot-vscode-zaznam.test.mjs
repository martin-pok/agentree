// Copilot ve VS Code, nový formát .jsonl (záznam změn, objectMutationLog.ts ve zdrojovém kódu VS Code).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { slozZaznamVsCode, applyVsCodeChat } from '../src/connectors/copilot.js';
import { createSession, deriveStatus } from '../src/model.js';
import { appSupportDir } from '../src/platform.js';
import { startTestServer, tempDir } from './helpers.mjs';

const radky = (...e) => e.map((x) => JSON.stringify(x)).join('\n') + '\n';
const T = Date.now() - 60e3;
const zaklad = (o = {}) => ({ version: 3, sessionId: 'vs-1', creationDate: T, requests: [], ...o });
const dotaz = (o = {}) => ({ requestId: 'r1', timestamp: T, message: { text: 'Přidej test' }, modelId: 'copilot/gpt-5', response: [], modelState: { value: 0 }, ...o });

test('záznam změn se složí: nastavení, přidání, zkrácení i smazání', () => {
  const v = slozZaznamVsCode(radky(
    { kind: 0, v: zaklad() },
    { kind: 2, k: ['requests'], v: [dotaz()] },
    { kind: 2, k: ['requests', 0, 'response'], v: [{ value: 'A' }, { value: 'B' }] },
    { kind: 2, k: ['requests', 0, 'response'], v: [{ value: 'C' }], i: 1 },
    { kind: 1, k: ['customTitle'], v: 'Testy' },
    { kind: 1, k: ['requests', 0, 'modelState'], v: { value: 1, completedAt: T + 5000 } },
    { kind: 3, k: ['creationDate'] },
  ));
  assert.deepEqual(v.requests[0].response, [{ value: 'A' }, { value: 'C' }]);
  assert.equal(v.customTitle, 'Testy');
  assert.equal('creationDate' in v, false);
});

test('rozepsaný konec se přeskočí, poškozený střed nebo cizí cesta znamená „nevím“', () => {
  const zacatek = radky({ kind: 0, v: zaklad({ customTitle: 'X' }) });
  assert.equal(slozZaznamVsCode(`${zacatek}{"kind":1,"k":["custom`).customTitle, 'X');
  assert.equal(slozZaznamVsCode(`${zacatek}{"kind":1,"k":["cus\n${radky({ kind: 1, k: ['customTitle'], v: 'Y' })}`), null);
  for (const e of [{ kind: 1, k: ['__proto__', 'zle'], v: 1 }, { kind: 1, k: ['constructor', 'prototype', 'zle'], v: 1 }, { kind: 1, k: ['neni', 'x'], v: 1 }, { kind: 2, k: ['requests'], i: 1e9 }, { kind: 9, k: ['a'] }]) {
    assert.equal(slozZaznamVsCode(zacatek + radky(e)), null, JSON.stringify(e));
  }
  assert.equal({}.zle, undefined);
  assert.equal(slozZaznamVsCode(''), null);
  assert.equal(slozZaznamVsCode(radky({ kind: 1, k: ['a'], v: 1 })), null, 'bez úvodního stavu');
});

test('stav odpovídá poslednímu zadání: pracuje, čeká, hotovo, zrušeno, selhalo, limit', () => {
  const stav = (o, stari = 5000) => {
    const now = Date.now();
    const s = createSession({ connector: 'vscode-copilot', localId: 'x', provider: 'github', app: 'Copilot · VS Code' });
    applyVsCodeChat(s, zaklad({ requests: [dotaz(o)] }), now - stari, now);
    const r = deriveStatus(s, now);
    return [r.done ? 'done' : r.status, r.stale, r.reason];
  };
  const hotovo = { response: [{ value: 'Hotovo.' }], result: {} };
  const konec = (value) => ({ value, completedAt: T + 5000 });
  assert.equal(stav({})[0], 'working');
  assert.deepEqual(stav({ modelState: { value: 4 } }).slice(0, 2), ['needs_input', false]);
  const stare = stav({ modelState: { value: 4 } }, 30 * 60e3);
  assert.deepEqual(stare.slice(0, 2), ['needs_input', true]);
  assert.match(stare[2], /stav z/);
  assert.equal(stav({ ...hotovo, modelState: konec(1) })[0], 'done');
  assert.equal(stav({ ...hotovo, modelState: konec(2) })[0], 'waiting', 'zrušené není hotovo');
  assert.equal(stav({ modelState: konec(3), result: { errorDetails: { message: 'Síť' } } })[0], 'failed');
  assert.equal(stav({ modelState: konec(3), result: { errorDetails: { message: 'Kvóta', isQuotaExceeded: true } } })[0], 'limited');
});

test('konverzace .jsonl je v seznamu jednou, se složkou, a živě se mění', async () => {
  const home = await tempDir('agenteeq-vsc-');
  const projekt = path.join(home, 'Design & Web');
  const ws = path.join(appSupportDir(home), 'Code', 'User', 'workspaceStorage', 'w1');
  await fs.mkdir(path.join(ws, 'chatSessions'), { recursive: true });
  await fs.writeFile(path.join(ws, 'workspace.json'), JSON.stringify({ folder: pathToFileURL(projekt).href }));
  const soubor = path.join(ws, 'chatSessions', 'vs-1.jsonl');
  await fs.writeFile(path.join(ws, 'chatSessions', 'vs-1.json'), JSON.stringify(zaklad({ customTitle: 'Starý soubor', requests: [dotaz()] })));
  await fs.writeFile(soubor, radky({ kind: 0, v: zaklad({ customTitle: 'Nový záznam', requests: [dotaz()] }) }));
  const srv = await startTestServer({ AGENTEEQ_SOURCE_HOME: home });
  try {
    const vse = () => srv.app.store.list().filter((s) => s.connector === 'vscode-copilot');
    assert.deepEqual(vse().map((s) => [s.title, s.cwd, s.status]), [['Nový záznam', projekt, 'working']]);
    await fs.appendFile(soubor, radky({ kind: 2, k: ['requests', 0, 'response'], v: [{ value: 'Hotovo.' }] }, { kind: 1, k: ['requests', 0, 'modelState'], v: { value: 1, completedAt: Date.now() } }));
    for (let i = 0; i < 100 && !vse()[0]?.done; i++) await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(vse().map((s) => s.done), [true]);
  } finally { await srv.close(); }
});
