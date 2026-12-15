import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';

test('content script watches provider lifecycle attributes without observing animation styles', async () => {
  const script = await fs.readFile(new URL('../extension/content.js', import.meta.url), 'utf8');
  const observations = [], callbacks = [], timers = [], updates = [];
  let generating = false;
  const adapter = { id:'claude', conversationId: () => 'synthetic', messages: () => [{role:'user',text:'QA'}], generating: () => generating, title: () => 'QA', model: () => '', limit: () => null };
  const ctx = vm.createContext({
    window: { AgenteeqSites: { detect:() => adapter }, addEventListener() {} },
    document: { documentElement: {} },
    location: { origin:'https://claude.ai',pathname:'/chat/synthetic' },
    chrome: { runtime: { onMessage: { addListener() {} }, sendMessage(m) { if (m.type==='agenteeq:update') updates.push(m.payload); return Promise.resolve({ok:true}); } } },
    MutationObserver: class { constructor(cb) { callbacks.push(cb); } observe(_node, options) { observations.push(options); } },
    setTimeout(cb, delay) { timers.push({cb,delay}); return timers.length; },
    setInterval() {}, clearTimeout() {},
  });
  vm.runInContext(script,ctx);
  vm.runInContext(script,ctx);
  assert.equal(observations.length,1);
  assert.equal(observations[0].attributes,true);
  assert.deepEqual([...observations[0].attributeFilter],['data-is-streaming','data-testid','aria-label']);
  assert.ok(observations[0].childList && observations[0].characterData && observations[0].subtree);
  assert.equal(timers[0].delay,400);
  await timers.shift().cb();
  generating = true;
  callbacks[0]();
  callbacks[0]();
  assert.equal(timers.length,1);
  await timers.shift().cb();
  generating = false;
  callbacks[0]();
  await timers.shift().cb();
  assert.deepEqual(updates.map(x=>x.generating),[false,true,false]);
});
