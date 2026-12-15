import test from 'node:test';
import assert from 'node:assert/strict';
import EN from '../public/js/i18n/en.js';
import { explainActivity, sessionHelpers, runningHelpers, backgroundTaskRows, explainBackground, mountActivityTips } from '../public/js/session-activity.js';

const en = (s) => EN.texty[s] || s;

test('known commands explain their typical purpose in both locales', () => {
  assert.match(explainActivity('Shell', 'git status --short'), /Gitu/);
  assert.match(explainActivity('Bash', 'git diff --cached', en), /^Compares/);
  assert.match(explainActivity('exec_command', 'npm test', en), /^Runs tests/);
  assert.match(explainActivity('Agent', '', en), /^Delegates/);
});

test('shell chains, arguments with secrets, and unknown tools are not guessed or reflected', () => {
  for (const command of ['npm test && exit 5', 'git status\nnot-a-status', 'git status; do-more', 'run --token=secret-value']) {
    assert.match(explainActivity('Shell', command, en), /^Runs a terminal command/);
    assert.doesNotMatch(explainActivity('Shell', command, en), /secret-value/);
  }
  assert.match(explainActivity('<img src=x>', 'something', en), /does not tell us exactly/);
});

test('scheduled runs, plan items and background status checks are not called running tasks', () => {
  assert.match(explainActivity('scheduled', '', en), /not background processes currently running/);
  assert.match(explainActivity('TaskUpdate', '', en), /does not mean a background process is running/);
  assert.match(explainActivity('TaskOutput', '', en), /does not tell us whether it is still running/);
});

test('working count includes only running, non-stale, unfinished helpers', () => {
  assert.equal(runningHelpers([
    { status: 'working' }, { status: 'working', stale: true }, { status: 'working', done: true },
    { status: 'needs_input' }, { status: 'waiting' }, { status: 'idle' }, { status: 'failed' },
  ]), 1);
  assert.equal(runningHelpers([]), 0);
});

test('background updates use latest event per task and ignore unrelated or malformed rows', () => {
  const marker = (id,state,seq) => ({ seq, at: seq * 1000, backgroundTask: { id,state } });
  assert.deepEqual(backgroundTaskRows([
    marker('1','completed',3), marker('1','observed-running',1),
    marker('2','observed-running',2), marker('3','unknown',5),
    marker('<img>', 'completed',6), {seq:7, text:'ordinary tool'},
  ]), [{ id:'1', state:'completed', seq:3, at:3000 }, { id:'2', state:'observed-running', seq:2, at:2000 }]);
  assert.match(explainBackground('observed-running', en), /needed to confirm/);
});

test('a session includes direct and nested helpers but never counts itself or unrelated agents', () => {
  const x = (id, parentId, status = 'working') => ({ id, parentId, status });
  const result = sessionHelpers([x('c','b'), x('a','c'), x('b','a','waiting'), x('other','else')], 'a');
  assert.deepEqual(result.map(e => e.id), ['b','c']);
  assert.equal(runningHelpers(result),1);
});

test('Escape dismisses a hovered tip without stealing keyboard input outside the session', () => {
  class Element extends EventTarget {
    attrs = new Map();
    style = {};
    dataset = { activityExplanation: 'Runs tests' };
    contains(node) { return node === this || (this.child != null && node === this.child); }
    closest() { return this; }
    setAttribute(key, value) { this.attrs.set(key, value); }
    removeAttribute(key) { this.attrs.delete(key); }
    getBoundingClientRect() { return { left: 10, top: 10, right: 40, bottom: 40, width: 30, height: 30 }; }
    remove() { this.removed = true; }
  }
  const doc = new EventTarget();
  const box = new Element();
  const root = new Element();
  const button = root.child = new Element();
  const outside = new Element();
  doc.createElement = () => box;
  doc.body = { append() {} };
  const globals = { document: doc, window: new EventTarget(), innerWidth: 1000, innerHeight: 700 };
  const previous = Object.entries(globals).map(([k, v]) => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { value: v, configurable: true });
    return [k, descriptor];
  });
  const dispatch = (on, type, target, props = {}) => {
    const event = new Event(type, { cancelable: true });
    Object.defineProperty(event, 'target', { value: target });
    Object.assign(event, props);
    on.dispatchEvent(event);
    return event;
  };
  let tips;
  try {
    tips = mountActivityTips(root);
    dispatch(root, 'pointerover', button, { pointerType: 'mouse' });
    assert.equal(box.hidden, false);
    assert.equal(button.attrs.has('aria-describedby'), true);
    assert.equal(dispatch(doc, 'keydown', outside, { key: 'Escape' }).defaultPrevented, false);
    assert.equal(box.hidden, true);
    assert.equal(button.attrs.has('aria-describedby'), false);
    dispatch(root, 'focusin', button);
    assert.equal(box.hidden, false);
    assert.equal(dispatch(doc, 'keydown', button, { key: 'Escape' }).defaultPrevented, true);
    assert.equal(box.hidden, true);
    tips.dispose();
    tips = null;
    assert.equal(box.removed, true);
  } finally {
    tips?.dispose();
    for (const [k, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, k, descriptor);
      else delete globalThis[k];
    }
  }
});
