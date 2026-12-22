import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../public/js/state.js';

globalThis.window ??= { addEventListener() {}, matchMedia: () => ({ matches: false }) };
const { phoneCard } = await import('../public/js/views/settings.js');

test('párování telefonu nabízí jen QR, bez viditelné IP adresy a ručního PINu', () => {
  const previous = state.lan;
  try {
    state.lan = {
      enabled: true, listening: true, addresses: ['192.168.100.160'], url: 'http://192.168.100.160:4620',
      pin: { code: '482913', expiresAt: Date.now() + 60_000 }, devices: [], error: '',
    };
    const phone = phoneCard();
    assert.match(phone, /class="pair-qr"/);
    assert.match(phone, /data-action="lan-pin"/);
    assert.doesNotMatch(phone, /192\.168\.100\.160|482913|Kopírovat adresu|Copy address|pin-box/);
  } finally {
    state.lan = { ...previous, pin: null };
    phoneCard(); // clear the expiry timer opened by the rendered QR
    state.lan = previous;
  }
});
