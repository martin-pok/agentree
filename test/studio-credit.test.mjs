import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const run=()=>{const nodes={};const document={documentElement:{},getElementById(id){return nodes[id]??={hidden:true,addEventListener(){},focus(){},setAttribute(){},removeAttribute(){},classList:{toggle(){}},style:{setProperty(){},removeProperty(){}}}}};const window={};vm.runInNewContext(fs.readFileSync(new URL('../public/js/nacitani.js', import.meta.url), 'utf8'),{document,window});return {window,nodes};};
test('studio credit is opt-in and does not interfere with retry or updates', () => {
  let {window:w,nodes:n}=run();
assert(n['nacitani-signature'].hidden);
w.agenteeqNacitani({text:'Ready later'}); w.agenteeqStudioCredit();assert(!n['nacitani-signature'].hidden);
w.agenteeqNacitani({znovu:true,text:'Failed'});assert(n['nacitani-signature'].hidden);assert(!n['nacitani-znovu'].hidden);
w.agenteeqNacitani({znovu:false}); w.agenteeqStudioCredit();assert(n['nacitani-signature'].hidden);
({window:w,nodes:n}=run()); w.agenteeqNacitani({progress:true,hodnota:.7});w.agenteeqStudioCredit();assert(n['nacitani-signature'].hidden);assert(!n['nacitani-progress'].hidden);
});
