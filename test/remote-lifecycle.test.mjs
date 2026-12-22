import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, waitFor, openStream, povolTelefon, TELEFON } from './helpers.mjs';
import { COOKIE } from '../src/lan.js';

async function remoteStream(s, token) {
  const controller = new AbortController();
  const res = await fetch(`${s.url}/api/stream`, { headers: { ...TELEFON, Cookie: `${COOKIE}=${token}` }, signal: controller.signal });
  assert.equal(res.status, 200);
  const state = { text: '', closed: false, close: () => controller.abort() };
  (async () => {
    try { for await (const bytes of res.body) state.text += Buffer.from(bytes).toString(); }
    catch { /* socket revocation or explicit cleanup */ }
    finally { state.closed = true; }
  })();
  await waitFor(() => state.text.includes('event: hello'));
  return state;
}

test('remote stream: revocation closes only revoked device; local and other paired streams remain live', async (t) => {
  const s = await startTestServer(); t.after(() => s.close());
  povolTelefon(s);
  const first = await s.app.lan.pair(s.app.lan.newPin().code, 'first');
  const second = await s.app.lan.pair(s.app.lan.newPin().code, 'second');
  const a = await remoteStream(s, first.token); t.after(a.close);
  const b = await remoteStream(s, second.token); t.after(b.close);
  const local = await openStream(s.url); t.after(local.close);
  await s.app.lan.revoke(first.device.id);
  await waitFor(() => a.closed);
  // Souhrn konverzace (session) jde i spárovanému telefonu; přepis (transcript) jen hostiteli.
  s.app.store.emit('session', { id: 'fixture', title: 'after-revocation' });
  await waitFor(() => b.text.includes('after-revocation') && local.events.some((e) => e.event === 'session'));
  assert.equal(a.text.includes('after-revocation'), false);
});

test('remote stream: disabling LAN closes the stream, unpairs the phone and rejects reconnect', async (t) => {
  const s = await startTestServer({}, { networkInterfaces: () => ({}) }); t.after(() => s.close());
  povolTelefon(s);
  const pair = await s.app.lan.pair(s.app.lan.newPin().code, 'phone');
  const a = await remoteStream(s, pair.token); t.after(a.close);
  await s.app.setLanAccess(false);
  await waitFor(() => a.closed);
  const res = await fetch(`${s.url}/api/state`, { headers: { ...TELEFON, Cookie: `${COOKIE}=${pair.token}` } });
  assert.equal(res.status, 403);
  assert.equal(s.app.lan.tokenOk(pair.token), false);
  assert.equal((await fetch(`${s.url}/api/state`)).status, 200);
});

test('remote stream: expired token cannot receive another event', async (t) => {
  const s = await startTestServer(); t.after(() => s.close());
  povolTelefon(s);
  const pair = await s.app.lan.pair(s.app.lan.newPin().code, 'phone');
  const a = await remoteStream(s, pair.token); t.after(a.close);
  s.app.datastore.data.lanDevices[0].at = 0;
  s.app.store.emit('session', { id: 'fixture', title: 'after-expiry' });
  await waitFor(() => a.closed);
  assert.equal(a.text.includes('after-expiry'), false);
});
