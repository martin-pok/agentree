// Agent uprostřed dlouhého příkazu (sestavení, testy) nic nezapisuje. Nesmí se kvůli tomu ukázat jako
// „Hotovo“ – ani když Agenteeq záznam přečte až po chvíli – a dokud příkaz běží, má pracovat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, deriveStatus } from '../src/model.js';
import { applyGeminiChat, applyQwenJsonl } from '../src/connectors/gemini-family.js';
import { applyVsCodeChat, applyCopilotEvent } from '../src/connectors/copilot.js';
import { SLEDOVANE } from '../src/konec-procesu.js';

const MIN = 60e3;
const now = Date.now();
const iso = (min) => new Date(now - min * MIN).toISOString();
const nova = (connector, app) => createSession({ connector, localId: 'x', provider: 'x', app });

function gemini(min, status) {
  const s = nova('gemini-cli', 'Gemini CLI');
  applyGeminiChat(s, { messages: [{ id: '1', type: 'user', timestamp: iso(min + 1), content: 'Sestav to' },
    { id: '2', type: 'gemini', timestamp: iso(min), content: 'Spouštím.', toolCalls: [{ id: 't', name: 'shell', status }] }] }, now - min * MIN);
  return deriveStatus(s, now);
}
function qwen(min, ...dalsi) {
  const s = nova('qwen-code', 'Qwen Code');
  const r = [{ type: 'user', message: { parts: [{ text: 'Sestav to' }] } }, { type: 'assistant', message: { parts: [{ text: 'Spouštím.' }, { functionCall: { name: 'shell', args: {} } }] } }, ...dalsi];
  applyQwenJsonl(s, r.map((x, i) => JSON.stringify({ uuid: String(i), timestamp: iso(min), ...x })).join('\n'), now - min * MIN);
  return deriveStatus(s, now);
}

test('Gemini CLI a Qwen Code: běžící příkaz bez zápisu pracuje až 15 minut, pak „bez aktivity“, nikdy „Hotovo“', () => {
  for (const stav of [(m) => gemini(m, 'executing'), (m) => qwen(m)]) {
    assert.equal(stav(1).status, 'working');
    assert.equal(stav(10).status, 'working', 'desetiminutové sestavení');
    const pak = stav(20);
    assert.deepEqual([pak.status, pak.done, pak.stale], ['waiting', false, true]);
  }
});

test('Gemini CLI a Qwen Code: po výsledku nástroje se odpověď čeká 2 minuty a ani potom to není „Hotovo“', () => {
  for (const stav of [(m) => gemini(m, 'success'), (m) => qwen(m, { type: 'tool_result', message: { parts: [] } })]) {
    assert.equal(stav(1).status, 'working');
    const pak = stav(5);
    assert.deepEqual([pak.status, pak.done, pak.stale], ['waiting', false, true]);
  }
});

test('Copilot ve VS Code: nedokončené zadání starší než 2 minuty není „Hotovo“', () => {
  const stav = (min, o = {}) => {
    const s = nova('vscode-copilot', 'Copilot · VS Code');
    applyVsCodeChat(s, { requests: [{ timestamp: now - (min + 1) * MIN, message: { text: 'Sestav to' }, response: [{ value: 'Spouštím.' }], ...o }] }, now - min * MIN);
    return deriveStatus(s, now);
  };
  assert.equal(stav(1).status, 'working');
  assert.deepEqual([stav(5).status, stav(5).done], ['waiting', false]);
  assert.equal(stav(5, { result: {} }).done, true, 'dokončené zadání hotové je');
});

test('Copilot CLI: rozběhnuté nástroje se párují podle ID a konec tahu je zahodí', () => {
  const s = nova('copilot-cli', 'Copilot CLI');
  const e = (type, data = {}) => applyCopilotEvent(s, { type, timestamp: iso(1), data });
  e('user.message', { content: 'Sestav to' });
  e('tool.execution_start', { toolName: 'bash', toolCallId: 'a' });
  e('tool.execution_start', { toolName: 'bash', toolCallId: 'b' });
  e('tool.execution_complete', { toolCallId: 'a' });
  assert.equal(s.copilotBezi.size, 1, 'druhý příkaz pořád běží');
  e('tool.execution_complete', { toolCallId: 'b' });
  assert.equal(s.copilotBezi.size, 0);
  e('tool.execution_start', { toolName: 'bash', toolCallId: 'c' });
  e('abort');
  assert.equal(s.copilotBezi, null);
});

test('ukončený program pozná výpis procesů i u Gemini, Qwen a Copilot CLI', () => {
  for (const [id, app] of [['gemini-cli', 'Gemini CLI'], ['qwen-code', 'Qwen Code'], ['copilot-cli', 'Copilot CLI']]) {
    assert.equal(SLEDOVANE[id].runtime, id);
    assert.ok(SLEDOVANE[id].aplikace.includes(app));
  }
});
