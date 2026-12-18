import test from 'node:test';
import assert from 'node:assert/strict';
import { createLanAccess } from '../src/lan.js';

test('LAN: enumeration failure is unavailable, creates no listeners and retries on next read', async () => {
  let failing = true;
  const lan = createLanAccess({
    datastore: { data: { lanDevices: [], settings: { lanAccess: true, tailscaleAccess: true } } },
    config: { port: 18787 },
    tailscaleName: () => 'desktop.tailnet.ts.net',
    interfaces() {
      if (failing) throw new Error('uv_interface_addresses Unknown system error 1');
      return { eth0: [{ family: 'IPv4', address: '192.168.10.11', internal: false }] };
    },
  });
  assert.deepEqual(lan.hosts(), []);
  const unavailable = await lan.start((_req, res) => res.end());
  assert.deepEqual(unavailable.addresses, []);
  assert.equal(unavailable.url, '');
  assert.equal(unavailable.tailscale.url, '');
  assert.equal(lan.listening, false);
  assert.match(unavailable.error, /nepodařilo zjistit/);
  failing = false;
  assert.deepEqual(lan.status().addresses, ['192.168.10.11']);
  assert.equal(lan.status().error, '');
  assert.equal(lan.listening, false);
});
