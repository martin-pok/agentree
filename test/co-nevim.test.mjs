import test from 'node:test';
import assert from 'node:assert/strict';
import { coNevim } from '../public/js/agent-selection.js';
import { stavAgentu } from '../public/js/stav-vety.js';
import { prehledProRozsireni } from '../src/prehled-rozsireni.js';

const ok = [{ id: 'processes', state: 'connected' }, { id: 'codex', name: 'Codex', state: 'connected', count: 2 }];

test('co nevím: vše čitelné = nic nechybí', () => {
  assert.deepEqual(coNevim(ok), { procesyNevim: false, cloudNevim: '', zdrojNevim: '' });
  assert.deepEqual(coNevim(undefined), { procesyNevim: false, cloudNevim: '', zdrojNevim: '' });
});

test('co nevím: výpadek Codex Cloudu ani nečitelná složka se neukážou jako „nikdo nepracuje“', () => {
  const pripady = [
    [{ id: 'codex-cloud', name: 'Codex Cloud', state: 'error', cloudNevim: true, detail: 'Přihlášení vypršelo' }, 'Agenty v cloudu teď nevidím', 'Přihlášení vypršelo'],
    [{ id: 'codex', name: 'Codex', state: 'error', count: 0, detail: 'Složku nejde přečíst' }, 'Část konverzací se nepodařilo přečíst', 'Codex: Složku nejde přečíst'],
    [{ id: 'cursor', name: 'Cursor', state: 'error', count: 0, detail: 'Databáze je zamčená' }, 'Část konverzací se nepodařilo přečíst', 'Cursor: Databáze je zamčená'],
  ];
  for (const [konektor, veta, poznamka] of pripady) {
    const nevim = coNevim([{ id: 'processes', state: 'connected' }, konektor]);
    const prehled = stavAgentu(nevim);
    assert.deepEqual([prehled.stav, prehled.veta, prehled.poznamka], ['nevim', veta, poznamka]);
    const okno = prehledProRozsireni([], nevim).zdravi;
    assert.deepEqual([okno.stav, okno.veta], ['nevim', veta], 'rozšíření říká totéž');
  }
});

test('co nevím: kdo cloudové úlohy nemá nebo zdroj částečně čte, výpadek trvale nevidí', () => {
  const nevim = coNevim([...ok, { id: 'codex-cloud', state: 'error', cloudNevim: false, detail: 'x' }, { id: 'claude-code', state: 'error', count: 3, detail: 'y' }]);
  assert.equal(stavAgentu(nevim).stav, 'ok');
});
