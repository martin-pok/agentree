import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startTestServer, api, povolTelefon, TELEFON } from './helpers.mjs';
import { normalizeData } from '../src/datastore.js';
import { COOKIE } from '../src/lan.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const zeptejSe = (s, cesta, { method = 'GET', headers = {} } = {}) => new Promise((resolve, reject) => {
  const port = Number(new URL(s.url).port);
  const req = http.request({ host: '127.0.0.1', port, path: cesta, method, agent: false, headers: { Host: `127.0.0.1:${port}`, ...headers } }, (res) => {
    let data = '';
    res.on('data', (c) => { data += c; });
    res.on('end', () => resolve({ status: res.statusCode, body: data }));
  });
  req.on('error', reject);
  req.end();
});

// Ochrana proti DNS rebindingu: server odpoví jen na hlavičku Host, kterou sám zná.
test('HTTP: na cizí hlavičku Host server neodpoví, na vlastní adresu v domácí síti jen se zapnutým přístupem', async (t) => {
  const s = await startTestServer({}, { networkInterfaces: () => ({ en0: [{ family: 'IPv4', address: '192.168.1.20', internal: false }] }) });
  t.after(() => s.close());
  assert.equal((await zeptejSe(s, '/api/health')).status, 200);
  assert.equal((await zeptejSe(s, '/api/health', { headers: { Host: 'localhost' } })).status, 200);
  for (const Host of ['utocnik.example.com', '192.168.1.20', '100.64.0.5', 'mac.tailabcd.ts.net']) {
    assert.equal((await zeptejSe(s, '/api/health', { headers: { Host } })).status, 403, Host);
  }
  povolTelefon(s);
  assert.equal((await zeptejSe(s, '/api/health', { headers: { Host: '192.168.1.20', ...TELEFON } })).status, 200);
  assert.equal((await zeptejSe(s, '/api/health', { headers: { Host: 'utocnik.example.com', ...TELEFON } })).status, 403);
});

// Reverzní proxy nebo tunel na témž počítači se k serveru připojí z 127.0.0.1, ale požadavek za nimi
// je cizí. Nesmí dostat práva aplikace ani data – ani se zapnutým přístupem a platným spárováním.
test('HTTP: požadavek přeposlaný proxy nebo tunelem nedostane nic, ani se spárovaným zařízením', async (t) => {
  const s = await startTestServer();
  t.after(() => s.close());
  povolTelefon(s);
  const { token } = await s.app.lan.pair(s.app.lan.newPin().code, 'telefon');
  s.app.lan.newPin();
  const Cookie = `${COOKIE}=${token}`;
  assert.equal((await zeptejSe(s, '/api/state', { headers: { Host: '192.168.1.20', Cookie, ...TELEFON } })).status, 200, 'kontrola: přímo z domácí sítě token platí');
  const stopy = [{ Host: '192.168.1.20' }, { 'X-Forwarded-For': '100.64.0.9' }, { 'X-Forwarded-Proto': 'https' }, { Forwarded: 'for=1.2.3.4' }, { 'Tailscale-User-Login': 'a@b.cz' }];
  for (const stopa of stopy) {
    for (const [cesta, method] of [['/api/state', 'GET'], ['/api/lan', 'GET'], ['/api/health', 'GET'], ['/', 'GET'], ['/api/lan/pin', 'POST'], ['/api/lan/pair', 'POST'], ['/api/lan/enable', 'POST'], ['/api/launch', 'POST']]) {
      const r = await zeptejSe(s, cesta, { method, headers: { ...stopa, Cookie, 'X-Agenteeq': '1' } });
      assert.equal(r.status, 403, `${method} ${cesta} ${JSON.stringify(stopa)}`);
      assert.equal(r.body.includes('"pin"'), false);
    }
  }
});

test('data: starý přepínač Tailscale se zahodí a telefony spárované jen přes něj ztratí přístup', () => {
  const lanDevices = [{ id: 'a', label: 'iPhone', hash: 'a'.repeat(64), at: Date.now() }];
  const jenTailscale = normalizeData({ settings: { tailscaleAccess: true, lanAccess: false }, lanDevices });
  assert.equal('tailscaleAccess' in jenTailscale.settings, false);
  assert.deepEqual(jenTailscale.lanDevices, []);
  assert.equal(normalizeData({ settings: { tailscaleAccess: true, lanAccess: true }, lanDevices }).lanDevices.length, 1, 'telefon v domácí síti zůstává');
});

// Vlastník 22. 12. 2026: přístup mimo domácí síť do aplikace nepatří. Hlídá rozhraní, web i cesty API.
test('Tailscale ani rady k tunelům se nevrátily do rozhraní, webu ani API', async (t) => {
  const soubory = ['public/js/views/settings.js', 'public/js/hledani.js', 'public/js/assistant-guide.js', 'public/js/i18n/en.js', 'public/js/i18n/en-server.js', 'src/app.js', 'src/lan.js', 'site/index.html', 'site/en/index.html', 'site/llms.txt'];
  for (const f of soubory) assert.doesNotMatch(await fs.readFile(path.join(ROOT, f), 'utf8'), /tailscale|cloudflared|ngrok/i, f);
  const s = await startTestServer();
  t.after(() => s.close());
  for (const cesta of ['/api/tailscale/enable', '/api/remote/detect']) assert.equal((await api(s.url).send('POST', cesta, {})).status, 404, cesta);
  const stav = (await api(s.url).get('/api/state')).body;
  assert.equal('tunnels' in stav, false);
  assert.equal('tailscale' in stav.lan, false);
});
