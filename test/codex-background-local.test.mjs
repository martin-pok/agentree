import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { startTestServer, api, writeJsonl } from './helpers.mjs';
import { JEN_NA_HOSTITELI_UDALOSTI } from '../src/remote-scope.js';

test('local Codex detail and private transcript event carry background metadata, never terminal output', async () => {
  const server = await startTestServer({}, { networkInterfaces: () => ({}) });
  const id = randomUUID(), sessionId = `codex:${id}`;
  const file = path.join(server.sourceHome, '.codex', 'sessions', '2026', '12', '14', `rollout-${id}.jsonl`);
  const now = Date.now();
  let stamp = 0;
  const row = (type, payload) => ({ timestamp: new Date(now - 3000 + ++stamp).toISOString(), type, payload });
  const call = (call_id, name, args) => row('response_item', { type:'function_call', call_id, name, arguments: JSON.stringify(args) });
  const result = (call_id, output) => row('response_item', { type:'function_call_output', call_id, output });
  const background = output => 'Chunk ID: abc\nWall time: 0.2501 seconds\nProcess running with session ID 15891\nOutput:\n' + output;
  const req = api(server.url);
  const detail = async () => (await req.get(`/api/sessions/${encodeURIComponent(sessionId)}`)).body;
  const markers = body => body.transcript.filter(e => e.backgroundTask).map(e => e.backgroundTask);
  const pushed = [];
  server.app.store.on('transcript', e => { if(e.id === sessionId) pushed.push(e); });
  try {
    assert.ok(JEN_NA_HOSTITELI_UDALOSTI.has('transcript'));
    await writeJsonl(file, [
      row('session_meta', { id, cwd:'/synthetic',originator:'codex_cli_rs' }),
      row('event_msg', { type:'task_started' }),
      call('x', 'exec_command', { cmd:'npm test' }),
      result('x', background('SYNTHETIC_OUTPUT_DO_NOT_SHOW')),
      row('event_msg', {type:'item_completed',item:{type:'AgentMessage',content:[{type:'text',text:'Checking status'}]}}),
    ]);
    await server.app.connectors.codex.scan();
    let body = await detail();
    assert.deepEqual(markers(body), [{id:'15891',state:'observed-running'}]);
    assert.equal(JSON.stringify(body).includes('SYNTHETIC_OUTPUT_DO_NOT_SHOW'),false);
    assert.equal(JSON.stringify(body.session).includes('15891'),false);
    await writeJsonl(file, [
      call('y', 'write_stdin', { session_id:15891, chars:'' }),
      result('y', 'Chunk ID: def\nWall time: 0 seconds\nProcess exited with code 0\nOutput:\nPRIVATE_FINISH'),
    ], {append:true});
    await server.app.connectors.codex.scan();
    body = await detail();
    assert.deepEqual(markers(body).at(-1), {id:'15891',state:'completed',exitCode:0});
    assert.ok(pushed.some(p=>p.entries.some(e=>e.backgroundTask?.state==='completed')));
    assert.equal(JSON.stringify(pushed).includes('PRIVATE_FINISH'),false);
    const summary = await req.get('/api/state');
    assert.equal(summary.status,200);
    assert.equal(JSON.stringify(summary.body).includes('15891'),false);
  } finally { await server.close(); }
});
