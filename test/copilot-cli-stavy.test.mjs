// Stavy Copilotu CLI podle událostí, které skutečně zapisuje na disk (typy z @github/copilot-sdk
// 1.0.34): pracuje, čeká na tebe, hotovo, selhalo, limit, přerušeno, ukončeno.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCopilotEvent } from '../src/connectors/copilot.js';
import { createSession, deriveStatus } from '../src/model.js';

const T0 = Date.now() - 60e3;
function beh() {
  const s = createSession({ connector: 'copilot-cli', localId: 'c', provider: 'github', app: 'Copilot CLI' });
  s.staleMs = 180e3;
  let t = T0;
  const e = (type, data = {}, extra = {}) => { t += 1000; applyCopilotEvent(s, { type, timestamp: new Date(t).toISOString(), data, ...extra }); return stav(); };
  const stav = () => { const r = deriveStatus(s, t + 100); return r.done ? 'done' : r.status; };
  return { s, e, reason: () => deriveStatus(s, t + 100).reason };
}
const zadani = (b) => { b.e('session.start', { context: { cwd: '/x', branch: 'main' }, selectedModel: 'gpt-5' }); return b.e('user.message', { content: 'Oprav test' }); };
const nastroj = (b, id = 't1', toolName = 'bash', args = { command: 'npm test' }) => {
  b.e('assistant.turn_start', { turnId: '0' });
  b.e('assistant.message', { content: '', toolRequests: [{ toolCallId: id, name: toolName }] });
  return b.e('tool.execution_start', { toolCallId: id, toolName, arguments: args });
};

test('mezi nástroji Copilot pořád pracuje, hotovo je až po tahu bez nástrojů', () => {
  const b = beh();
  assert.equal(zadani(b), 'working');
  assert.equal(b.s.branch, 'main');
  assert.equal(nastroj(b), 'working');
  assert.equal(b.e('tool.execution_complete', { toolCallId: 't1' }), 'working');
  assert.equal(b.e('assistant.turn_end', { turnId: '0' }), 'working', 'konec dílčího tahu není konec práce');
  b.e('assistant.turn_start', { turnId: '1' });
  b.e('assistant.message', { content: 'Opraveno.' });
  assert.equal(b.e('assistant.turn_end', { turnId: '1' }), 'done');
});

test('žádost o povolení a otázka čekají na tebe, dokud nejsou vyřízené', () => {
  const b = beh();
  zadani(b); nastroj(b);
  assert.equal(b.e('permission.requested', { requestId: 'p0', resolvedByHook: true, permissionRequest: {} }), 'working');
  assert.equal(b.e('permission.requested', { requestId: 'p1', permissionRequest: { kind: 'shell', fullCommandText: 'rm -r dist', toolCallId: 't1' } }), 'needs_input');
  assert.match(b.reason(), /rm -r dist/);
  assert.equal(b.e('permission.completed', { requestId: 'jina' }), 'needs_input', 'cizí odpověď žádost neruší');
  assert.equal(b.e('permission.completed', { requestId: 'p1' }), 'working');
  b.e('tool.execution_complete', { toolCallId: 't1' });
  assert.equal(nastroj(b, 't2', 'ask_user', { question: 'Kterou větev?' }), 'needs_input');
  assert.match(b.reason(), /Kterou větev/);
  assert.equal(b.e('tool.execution_complete', { toolCallId: 't2' }), 'working');
});

test('chyba, limit a pád se nehlásí jako hotovo a nová práce je překryje', () => {
  for (const [data, cekam] of [[{ errorType: 'authentication', message: 'Bad token' }, 'failed'], [{ errorType: 'quota', message: 'Quota exceeded' }, 'limited'], [{ errorType: 'rate_limit', message: 'Slow down' }, 'limited']]) {
    const b = beh();
    zadani(b);
    assert.equal(b.e('session.error', data), cekam, data.errorType);
    assert.equal(b.reason(), data.message);
    assert.equal(b.e('user.message', { content: 'Zkus to znovu' }), 'working');
  }
  const b = beh();
  zadani(b);
  assert.equal(b.e('session.shutdown', { shutdownType: 'error', errorReason: 'Out of memory' }), 'failed');
});

test('přerušený tah a ukončená konverzace nejsou „hotovo“; pokračování ji zase oživí', () => {
  const b = beh();
  zadani(b); nastroj(b);
  assert.equal(b.e('abort', { reason: 'user_initiated' }), 'waiting');
  assert.equal(b.e('session.shutdown', { shutdownType: 'routine' }), 'idle');
  b.e('session.resume', {});
  assert.equal(b.e('user.message', { content: 'Pokračuj' }), 'working');
});

test('pomocný agent ani přehraná historie nemění stav hlavního agenta', () => {
  const b = beh();
  zadani(b); nastroj(b, 't1', 'task', { description: 'Průzkum' });
  const tahy = b.s.turns;
  b.e('user.message', { content: 'Zadání pomocníka' }, { agentId: 'a1' });
  b.e('assistant.message', { content: 'Výsledek pomocníka' }, { agentId: 'a1' });
  assert.equal(b.e('assistant.turn_end', {}, { agentId: 'a1' }), 'working');
  assert.equal(b.e('session.error', { errorType: 'query', message: 'x' }, { agentId: 'a1' }), 'working');
  assert.equal(b.e('abort', {}, { checkpoint: true }), 'working');
  assert.equal(b.s.turns, tahy);
  assert.equal(b.s.lastPrompt, 'Oprav test');
});
