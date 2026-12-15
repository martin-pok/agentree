// Pure, local-only view of Codex unified-exec responses for one conversation.
// https://github.com/openai/codex/blob/main/codex-rs/core/src/tools/context.rs
// Never executes commands, reads paths, infers liveness, or writes state to disk.
// Keep only the lifecycle signal: no command or terminal output is retained.
const STATE_LIMIT = 48;
const validSessionId = (id) => /^[1-9][0-9]{0,19}$/.test(String(id));
const validCall = (id) => typeof id === 'string' && id.length > 0 && id.length <= 160;
const has = (obj, key) => Object.hasOwn(obj, key);

function parseResponse(raw) {
  // Codex text formatting reserves the first header's Output marker; text after
  // it is payload. Never scan terminal payload for ids, exit codes, or commands.
  if (typeof raw === 'string') {
    const m = /^(?:Chunk ID: [A-Za-z0-9_-]+\r?\n)?Wall time: \d+(?:\.\d+)? seconds\r?\n(Process running with session ID ([0-9]{1,20})|Process exited with code (-?\d{1,10}))\r?\n(?:Original token count: \d+\r?\n)?(?:Final )?Output:\r?\n/.exec(raw.slice(0, 512));
    return m ? { id: m[2], exitCode: m[3] === undefined ? undefined : Number(m[3]) } : null;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !has(raw, 'output') || typeof raw.output !== 'string') return null;
  const hasId = has(raw, 'session_id');
  const hasExit = has(raw, 'exit_code');
  if (hasId === hasExit || typeof raw.chunk_id !== 'string' || !Number.isFinite(raw.wall_time_seconds)) return null;
  if (hasId && !(typeof raw.session_id === 'number' && Number.isSafeInteger(raw.session_id) && raw.session_id > 0)) return null;
  if (hasExit && !Number.isSafeInteger(raw.exit_code)) return null;
  return { id: hasId ? String(raw.session_id) : undefined, exitCode: raw.exit_code };
}

function putBounded(map, key, value) {
  map.delete(key);
  map.set(key, value);
  if (map.size > STATE_LIMIT) map.delete(map.keys().next().value);
}

export function createCodexTerminalTasks() {
  const pending = new Map();
  const tasks = new Map();
  let generation = 0;
  return {
    apply(entry) {
      if (entry?.type !== 'response_item') return false;
      const frame = entry.payload;
      if (!validCall(frame?.call_id)) return false;
      if (frame.type === 'function_call') {
        if (frame.name === 'exec_command') putBounded(pending, frame.call_id, { kind: 'start' });
        else if (frame.name === 'write_stdin' && typeof frame.arguments === 'string' && frame.arguments.length <= 128000) {
          try {
            const id = JSON.parse(frame.arguments)?.session_id;
            if (Number.isSafeInteger(id) && id > 0 && tasks.get(String(id))?.state === 'observed-running')
              putBounded(pending, frame.call_id, { kind: 'poll', id: String(id), generation: tasks.get(String(id)).generation });
          } catch { /* malformed call, not an observed poll */ }
        }
        return false;
      }
      if (frame.type !== 'function_call_output') return false;
      const call = pending.get(frame.call_id);
      if (!call) return false;
      pending.delete(frame.call_id);
      const event = parseResponse(frame.output);
      if (!event) return false;
      if (call.kind === 'start') {
        if (!event.id || !validSessionId(event.id)) return false;
        putBounded(tasks, event.id, { id: event.id, generation: ++generation, state: 'observed-running' });
        return true;
      }
      const task = tasks.get(call.id);
      if (!task || call.generation !== task.generation || task.state !== 'observed-running' || (event.id && event.id !== call.id)) return false;
      const state = event.exitCode === undefined ? 'observed-running' : event.exitCode === 0 ? 'completed' : 'failed';
      putBounded(tasks, call.id, {
        ...task, state, ...(event.exitCode === undefined ? {} : { exitCode: event.exitCode }),
      });
      return true;
    },
    latest() {
      const task = Array.from(tasks.values()).at(-1);
      if (!task) return null;
      const { id, state, exitCode } = task;
      return { id, state, ...(exitCode === undefined ? {} : { exitCode }) };
    },
    snapshot() {
      return Array.from(tasks.values(), ({ generation: _, ...task }) => task);
    },
  };
}
