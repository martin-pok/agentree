import test from 'node:test';
import assert from 'node:assert/strict';
import { createCodexTerminalTasks } from '../src/connectors/codex-terminal-tasks.js';
const frame = (type, p) => ({ type: 'response_item', payload: { type, ...p } });
const call = (call_id, name, args) => frame('function_call', { call_id, name, arguments: JSON.stringify(args) });
const result = (call_id, output) => frame('function_call_output', { call_id, output });
const raw = 'Chunk ID: 88cd0b\nWall time: 0.2508 seconds\nProcess running with session ID 15891\nOriginal token count: 3\nOutput:\nqa-start\n';
const done = 'Chunk ID: abc\nWall time: 0.0000 seconds\nProcess exited with code 0\nOutput:\nqa-finish\n';
const spawn = (r) => { r.apply(call('x', 'exec_command', { cmd: 'ignored' })); assert.equal(r.apply(result('x', raw)), true); };

test('starts and finalizes an observed background session through the exact call id', () => {
  const r = createCodexTerminalTasks(); spawn(r);
  assert.deepEqual(r.snapshot(), [{ id: '15891', state: 'observed-running' }]);
  r.apply(call('y', 'write_stdin', { session_id: 15891, chars: '' }));
  assert.equal(r.apply(result('y', done)), true);
  assert.deepEqual(r.snapshot(), [{ id: '15891', state: 'completed', exitCode: 0 }]);
  assert.equal(r.apply(result('y', done)), false);
});
test('accepts structured local exec and poll output, without retaining terminal stdout', () => {
  const r = createCodexTerminalTasks();
  r.apply(call('x', 'exec_command', {}));
  assert.equal(r.apply(result('x', { chunk_id: 'a', wall_time_seconds: 0.25, session_id: 10, output: 'x'.repeat(5000) })), true);
  r.apply(call('y', 'write_stdin', { session_id: 10 }));
  assert.equal(r.apply(result('y', { chunk_id: 'b', wall_time_seconds: 0, exit_code: 3, output: 'error' })), true);
  assert.deepEqual(r.latest(), { id: '10', state: 'failed', exitCode: 3 });
  assert.equal('output' in r.snapshot()[0], false);
  assert.equal(r.snapshot()[0].state, 'failed');
});
test('ignores normal foreground exits, unassociated output, wrong tools, and recipe text', () => {
  const r = createCodexTerminalTasks();
  assert.equal(r.apply(result('x', raw)), false);
  r.apply(call('x', 'other_tool', {}));
  assert.equal(r.apply(result('x', raw)), false);
  r.apply(call('x', 'exec_command', {}));
  assert.equal(r.apply(result('x', done + raw)), false);
  r.apply(call('x', 'exec_command', {}));
  assert.equal(r.apply(result('x', 'recipe says:\n' + raw)), false);
  assert.deepEqual(r.snapshot(), []);
});
test('does not reassign the session due to stale, conflicting or foreign poll output', () => {
  const r = createCodexTerminalTasks(); spawn(r);
  r.apply(call('y', 'write_stdin', { session_id: 99 }));
  assert.equal(r.apply(result('y', done)), false);
  r.apply(call('z', 'write_stdin', { session_id: 15891 }));
  assert.equal(r.apply(result('z', raw.replace('15891', '99'))), false);
  assert.equal(r.snapshot()[0].state, 'observed-running');
  assert.deepEqual(createCodexTerminalTasks().snapshot(), []);
});
test('a late poll from a prior generation cannot overwrite a reused session id', () => {
  const r = createCodexTerminalTasks(); spawn(r);
  r.apply(call('old', 'write_stdin', { session_id: 15891 }));
  spawn(r);
  assert.equal(r.apply(result('old', done)), false);
  assert.equal(r.snapshot()[0].state, 'observed-running');
});
