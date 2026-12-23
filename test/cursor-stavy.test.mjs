// Cursor nad skutečnou SQLite databází: každý stav, který z ní jde poznat, a nepovedené čtení.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createCursorConnector } from '../src/connectors/cursor.js';
import { appSupportDir } from '../src/platform.js';
import { Store } from '../src/store.js';
import { loadConfig } from '../src/config.js';
import { tempDir } from './helpers.mjs';

async function priprav() {
  const home = await tempDir('agenteeq-cursor-');
  const dir = path.join(appSupportDir(home), 'Cursor', 'User', 'globalStorage');
  await fs.mkdir(dir, { recursive: true });
  const soubor = path.join(dir, 'state.vscdb');
  const config = loadConfig({ AGENTEEQ_SOURCE_HOME: home, AGENTEEQ_HOME: home });
  const store = new Store({ config, datastore: { data: { sessions: {}, personas: {} }, save() {}, saveSoon() {} } });
  return { soubor, konektor: createCursorConnector({ config, store }), store };
}

test('Cursor: pracuje → čeká na schválení → schváleno → hotovo; zastavený běh není hotovo', async () => {
  const { soubor, konektor, store } = await priprav();
  const db = new DatabaseSync(soubor);
  db.exec('CREATE TABLE composerHeaders (composerId TEXT PRIMARY KEY, workspaceId TEXT, createdAt INTEGER, lastUpdatedAt INTEGER, isArchived INTEGER, isSubagent INTEGER, value TEXT); CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value TEXT)');
  const t = Date.now() - 60e3;
  const kv = db.prepare('INSERT OR REPLACE INTO cursorDiskKV VALUES (?, ?)');
  const zapis = async (data, head = {}, posun = 0) => {
    db.prepare('INSERT OR REPLACE INTO composerHeaders VALUES (?,?,?,?,0,0,?)').run('a', null, t, t + posun, JSON.stringify(head));
    kv.run('composerData:a', JSON.stringify({ name: 'Oprav build', fullConversationHeadersOnly: [{ bubbleId: '1' }, { bubbleId: '2' }], ...data }));
    await konektor.scan();
    const v = store.summary('cursor:a');
    return v.done ? 'hotovo' : v.status;
  };
  kv.run('bubbleId:a:1', JSON.stringify({ type: 1, text: 'Oprav build', createdAt: new Date(t).toISOString() }));
  kv.run('bubbleId:a:2', JSON.stringify({ type: 2, text: 'Opravuji.', createdAt: new Date(t + 500).toISOString() }));
  assert.equal(await zapis({ status: 'generating' }), 'working');
  assert.equal(await zapis({ status: 'completed' }, { hasBlockingPendingActions: true }), 'needs_input');
  // Schválení nezměnilo `lastUpdatedAt`: agent dřív „čekal na tebe“ dál.
  assert.equal(await zapis({ status: 'completed' }, { hasBlockingPendingActions: false }), 'hotovo');
  assert.equal(await zapis({ status: 'aborted' }, {}, 1000), 'waiting');
  assert.match(store.summary('cursor:a').reason, /Přerušeno/);
  db.close();
});

test('Cursor: nečitelná databáze je chyba, ne „žádní agenti“, a po opravě se načte sama', async () => {
  const { soubor, konektor } = await priprav();
  await fs.writeFile(soubor, 'tohle není databáze'.repeat(100));
  await konektor.scan();
  assert.equal(konektor.status().state, 'error');
  assert.match(konektor.status().detail, /nepodařilo přečíst/);
  await fs.rm(soubor);
  const db = new DatabaseSync(soubor);
  db.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value TEXT)');
  db.close();
  await konektor.scan();
  assert.notEqual(konektor.status().state, 'error', 'starší Cursor bez tabulky agentů výpadek není');
});
