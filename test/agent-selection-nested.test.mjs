import test from 'node:test';
import assert from 'node:assert/strict';
import { selectAgents } from '../public/js/agent-selection.js';
const agent = (id, status, parentId, more = {}) => ({id, status, parentId, lastAt:1, ...more});
test('strongest nested attention reaches a visible root with exact provenance', () => {
 const root = agent('root','waiting');
 const direct = agent('direct','failed','root');
 const nested = agent('nested','needs_input','direct',{reason:'approval',stale:true});
 assert.deepEqual(selectAgents([root,direct,nested]), [{...root,status:'needs_input',reason:'approval',stale:true,done:false,activity:'',pozornostOd:'nested'}]);
 assert.equal(root.status,'waiting');
});
test('root urgency and direct tie ordering stay intact', () => {
 const branch = agent('branch','working','root');
 const deep = agent('deep','failed','branch');
 const first = agent('first','failed','root');
 const second = agent('second','failed','root');
 assert.equal(selectAgents([deep,branch,agent('root','working'),first,second])[0].pozornostOd,'first');
 assert.equal(selectAgents([deep,branch,agent('root','limited'),first,second])[0].status,'limited');
});
test('orphan is a visible root; malformed cycles do not leak or hang', () => {
 const list=[agent('orphan','working','missing'),agent('child','working','orphan'),agent('deep','failed','child'),
 agent('a','working','b'),agent('b','needs_input','a'),agent('self','failed','self'),agent('loop-child','needs_input','a')];
 const visible = selectAgents(list);
 assert.equal(visible.length,1);
 assert.equal(visible[0].id,'orphan');
 assert.equal(visible[0].pozornostOd,'deep');
});
test('latest scheduled run still wins', () => {
 const task={connector:'codex',taskName:'QA'};
 const list=[agent('old','working',null,task),agent('new','working',null,{...task,lastAt:2}),agent('child','failed','old')];
 assert.deepEqual(selectAgents(list),[list[1]]);
});
