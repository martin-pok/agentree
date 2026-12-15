import { tr as translate } from './i18n.js';

// Explanations use only known actions. No log text is sent to a service or executed.
const COPY = {
  test: (tr) => tr('Spouští testy. Ty pomáhají zachytit chyby dřív, než se změny použijí.'),
  status: (tr) => tr('Zjišťuje, které změny ještě nejsou zaznamenané v Gitu. Příkaz nic nemění.'),
  diff: (tr) => tr('Porovnává změny v kódu. Díky tomu může zkontrolovat, co se skutečně změnilo.'),
  read: (tr) => tr('Čte soubor, aby se mohl orientovat v jeho obsahu.'),
  edit: (tr) => tr('Upravuje soubor. Přesný důvod změny z názvu nástroje nepoznáme.'),
  search: (tr) => tr('Hledá soubory nebo text, aby našel místo související s úkolem.'),
  web: (tr) => tr('Hledá nebo načítá informace z webu.'),
  agent: (tr) => tr('Předává část práce pomocnému agentovi. Stav a dostupný přepis najdeš u jeho konverzace.'),
  task: (tr) => tr('Mění stav nebo popis položky v plánu. Samotná položka plánu neznamená, že běží proces na pozadí.'),
  output: (tr) => tr('Zjišťuje stav nebo výstup dříve spuštěné úlohy. Z tohoto kroku samotného nepoznáme, jestli ještě běží.'),
  shell: (tr) => tr('Spouští příkaz v terminálu. Co přesně má příkaz udělat a proč, nelze z dostupných údajů spolehlivě určit.'),
  unknown: (tr) => tr('Záznam ukazuje volání nástroje. Co přesně dělá a proč jej agent použil, z dostupných údajů nepoznáme.'),
  scheduled: (tr) => tr('Tato konverzace patří k naplánované úloze. Počet ukazuje nalezená spuštění, ne počet procesů právě běžících na pozadí.'),
};
const KIND = new Map([
  ...['read', 'read_file'].map(n => [n, 'read']),
  ...['edit', 'write', 'multiedit', 'notebookedit', 'apply_patch', 'úprava souborů', 'file changes'].map(n => [n, 'edit']),
  ...['glob', 'grep', 'rg', 'grep_search'].map(n => [n, 'search']),
  ...['web', 'websearch', 'webfetch', 'web_search'].map(n => [n, 'web']),
  ...['task', 'agent', 'spawn_agent', 'spawn_agents'].map(n => [n, 'agent']),
  ...['taskcreate', 'taskupdate', 'todowrite', 'update_plan'].map(n => [n, 'task']),
  ...['taskoutput', 'write_stdin'].map(n => [n, 'output']),
  ...['bash', 'shell', 'exec_command', 'commandexecution'].map(n => [n, 'shell']),
]);

export function explainActivity(tool, input = '', tr = translate) {
  let kind = KIND.get(String(tool || '').trim().toLowerCase()) || 'unknown';
  if (tool === 'scheduled') kind = 'scheduled';
  const cmd = typeof input === 'string' ? input.trim() : '';
  // Only recognize a complete simple command. A pipeline or second command may have different effects.
  if (kind === 'shell' && !/[\n\r;&|<>`$()"'\\]/.test(cmd)) {
    if (/^git status(?:\s+(?:--short|-s|--porcelain|--branch|-b))*$/.test(cmd)) kind = 'status';
    else if (/^git diff(?:\s+--(?:stat|cached|staged|name-only|check))*$/.test(cmd)) kind = 'diff';
    else if (/^(?:npm test|pnpm test|yarn test|node --test|pytest)$/.test(cmd)) kind = 'test';
  }
  return COPY[kind](tr);
}

export function sessionHelpers(sessions, rootId) {
  const byParent = new Map();
  for (const s of sessions) {
    if (!s.parentId) continue;
    if (!byParent.has(s.parentId)) byParent.set(s.parentId, []);
    byParent.get(s.parentId).push(s);
  }
  const seen = new Set([rootId]);
  const helpers = [];
  const parents = [rootId];
  for (let i = 0; i < parents.length; i++) {
    for (const s of byParent.get(parents[i]) || []) {
      if (seen.has(s.id)) continue;
      seen.add(s.id);
      helpers.push(s);
      parents.push(s.id);
    }
  }
  return helpers;
}

export function runningHelpers(helpers) {
  return helpers.filter(x => x.status === 'working' && !x.stale && !x.done).length;
}

const BACKGROUND_STATES = new Set(['observed-running', 'completed', 'failed']);
export function backgroundTaskRows(entries) {
  const tasks = new Map();
  for (const e of [...entries].slice(-400)) {
    const t = e.backgroundTask;
    if (!t || typeof t.id !== 'string' || !/^[1-9][0-9]{0,19}$/.test(t.id) || !BACKGROUND_STATES.has(t.state)) continue;
    const previous = tasks.get(t.id);
    if (!previous || previous.seq < e.seq) tasks.set(t.id, { id: t.id, state: t.state, at: e.at, seq: e.seq });
  }
  return [...tasks.values()].sort((a, b) => b.seq - a.seq).slice(0, 48);
}

export function explainBackground(status, tr = translate) {
  const labels = {
    'observed-running': (tr) => tr('Codex naposledy hlásil, že příkaz stále běžel. Bez novější odpovědi není aktuální stav potvrzený.'),
    completed: (tr) => tr('Codex potvrdil, že příkaz na pozadí skončil bez chyby.'),
    failed: (tr) => tr('Codex potvrdil, že příkaz na pozadí skončil s chybou. Technický výstup ověř v Codexu.'),
  };
  return (Object.hasOwn(labels, status) ? labels[status](tr) : '') || '';
}

// A single floating tooltip in the body keeps it clear of the scrolling transcript’s clipping.
export function mountActivityTips(root) {
  const box = document.createElement('span');
  box.id = 'session-activity-explanation';
  box.className = 'session-activity-explanation';
  box.setAttribute('role', 'tooltip');
  box.hidden = true;
  document.body.append(box);
  let hover = null, focus = null, pressed = null, dismissed = null, current = null, closeTimer;
  const trigger = e => e.target.closest?.('[data-activity-explanation]');
  const draw = () => {
    const next = [pressed, focus, hover].find(x => x && root.contains(x) && x !== dismissed);
    if (current !== next) {
      current?.removeAttribute('aria-describedby');
      current = next;
    }
    if (!current) { box.hidden = true; return; }
    current.setAttribute('aria-describedby', box.id);
    box.textContent = current.dataset.activityExplanation;
    box.hidden = false;
    const r = current.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) { box.hidden = true; return; }
    box.style.left = `${Math.max(8, Math.min(r.left, innerWidth - b.width - 8))}px`;
    const top = r.bottom + 8 + b.height <= innerHeight - 8 ? r.bottom + 8 : r.top - b.height - 8;
    box.style.top = `${Math.max(8, Math.min(top, innerHeight - b.height - 8))}px`;
  };
  const handlers = [
    [root, 'pointerover', e => { const t = trigger(e); if (e.pointerType === 'touch' || !t || t.contains(e.relatedTarget)) return; clearTimeout(closeTimer); hover = t; if (dismissed === t) dismissed = null; draw(); }],
    [root, 'pointerout', e => { const t = trigger(e); if (t && hover === t && !t.contains(e.relatedTarget)) { clearTimeout(closeTimer); closeTimer = setTimeout(() => { hover = null; draw(); }, 160); } }],
    [box, 'pointerenter', () => clearTimeout(closeTimer)],
    [box, 'pointerleave', () => { hover = null; draw(); }],
    [root, 'focusin', e => { const t = trigger(e); if (t) { focus = t; if (dismissed === t) dismissed = null; draw(); } }],
    [root, 'focusout', e => { if (trigger(e) === focus) { focus = null; draw(); } }],
    [document, 'click', e => { if (box.contains(e.target)) return; const t = trigger(e); if (!t || !root.contains(t)) { pressed = null; draw(); return; } if (pressed === t) { pressed = null; dismissed = t; } else { pressed = t; dismissed = null; } draw(); }],
    [document, 'keydown', e => { if (e.key === 'Escape' && current) { dismissed = current; pressed = null; draw(); if (root.contains(e.target)) { e.preventDefault(); e.stopPropagation(); } } }, true],
    [window, 'resize', draw], [window, 'scroll', draw, true],
  ];
  for (const [el, type, fn, capture] of handlers) el.addEventListener(type, fn, capture);
  return { refresh: () => { if (current && !root.contains(current)) draw(); }, dispose: () => {
    for (const [el, type, fn, capture] of handlers) el.removeEventListener(type, fn, capture);
    clearTimeout(closeTimer);
    current?.removeAttribute('aria-describedby');
    box.remove();
  } };
}
