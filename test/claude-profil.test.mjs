// Plán a účet Claude živě ze serveru Anthropicu (src/claude-profil.js): dva profily Claude Code =
// dva aktivní účty, každý se svým plánem, bez samostatného CLI. Síť je vždy atrapa.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createClaudeProfily, ucetZProfilu, vyuzitiZOdpovedi, PROFIL_API, VYUZITI_API } from '../src/claude-profil.js';
import { claudeIdentity } from '../src/provider-accounts.js';
import { startTestServer, tempDir } from './helpers.mjs';

const UUID_A = '11111111-aaaa-4aaa-8aaa-111111111111';
const UUID_B = '22222222-bbbb-4bbb-8bbb-222222222222';
const ORG = '33333333-cccc-4ccc-8ccc-333333333333';
const profil = (uuid, organization_type, rate_limit_tier = 'default_claude_ai') => ({
  account: { uuid, email: `${uuid.slice(0, 4)}@example.test`, display_name: 'Test', has_claude_max: organization_type === 'claude_max', has_claude_pro: organization_type === 'claude_pro' },
  organization: { uuid: ORG, name: 'Org', organization_type, rate_limit_tier, has_extra_usage_enabled: false },
});
const odpoved = (status, body) => ({ ok: status >= 200 && status < 300, status, headers: new Headers(), json: async () => body });

test('odpověď serveru se převede na účet; bez UUID účtu nic nevymýšlí', () => {
  const u = ucetZProfilu(profil(UUID_A, 'claude_max', 'default_claude_max_20x'));
  assert.equal(u.accountUuid, UUID_A);
  assert.equal(u.organizationType, 'claude_max');
  assert.equal(u.organizationRateLimitTier, 'default_claude_max_20x');
  assert.equal(ucetZProfilu({ account: { uuid: 'x' } }), null);
  assert.equal(ucetZProfilu(null), null);
  assert.equal(ucetZProfilu({ account: { uuid: UUID_A }, organization: { organization_type: '<script>' } }).organizationType, '');
});

test('dotaz jde jen na api.anthropic.com, bez přesměrování, a token se čte jednou', async () => {
  let cteni = 0;
  const volani = [];
  const p = createClaudeProfily({
    cist: async () => { cteni++; return { accessToken: 'tok-A', expiresAt: Date.now() + 3600e3 }; },
    fetchImpl: async (url, opts) => { volani.push({ url, opts }); return odpoved(200, profil(UUID_A, 'claude_pro')); },
  });
  assert.equal((await p.nacti('')).stav, 'ok');
  assert.equal((await p.nacti('')).ucet.accountUuid, UUID_A);
  assert.equal(cteni, 1, 'Klíčenka se nečte při každém obnovení');
  assert.equal(volani.length, 2, 'každé obnovení se ptá serveru – data jsou čerstvá');
  assert.equal(volani[0].url, PROFIL_API);
  assert.equal(new URL(volani[0].url).hostname, 'api.anthropic.com');
  assert.equal(volani[0].opts.redirect, 'error');
  assert.equal(volani[0].opts.headers.Authorization, 'Bearer tok-A');
  assert.ok(volani[0].opts.signal, 'dotaz má časový limit');
});

test('odmítnuté přihlášení ani chyba se nehlásí jako účet; krátký výpadek sítě účet drží', async () => {
  let t = 1_000_000;
  let dalsi = odpoved(200, profil(UUID_A, 'claude_pro'));
  const p = createClaudeProfily({
    now: () => t,
    cist: async () => ({ accessToken: 'tok', expiresAt: 0 }),
    fetchImpl: async () => { if (dalsi instanceof Error) throw dalsi; return dalsi; },
  });
  assert.equal((await p.nacti('')).stav, 'ok');
  dalsi = new Error('offline');
  t += 5 * 60e3;
  const vypadek = await p.nacti('');
  assert.equal(vypadek.stav, 'ok', 'pět minut bez sítě nepřepne účet na „Nelze ověřit“');
  assert.equal(vypadek.zCache, true);
  t += 20 * 60e3;
  assert.equal((await p.nacti('')).stav, 'chyba', 'dlouhý výpadek už je „nevím“, ne starý plán');
  dalsi = odpoved(200, profil(UUID_A, 'claude_pro'));
  assert.equal((await p.nacti('')).stav, 'ok');
  dalsi = odpoved(401, {});
  assert.equal((await p.nacti('')).stav, 'odmitnuto');
  dalsi = new Error('offline');
  assert.equal((await p.nacti('')).stav, 'bez-prihlaseni', 'po odmítnutí se token 10 minut znovu nečte a starý účet se nedrží');
});

test('bez přihlášení se Klíčenka 10 minut znovu neptá', async () => {
  let t = 1_000_000, cteni = 0;
  const p = createClaudeProfily({ now: () => t, cist: async () => { cteni++; return null; }, fetchImpl: async () => { throw new Error('nemá se volat'); } });
  assert.equal((await p.nacti('')).stav, 'bez-prihlaseni');
  t += 60e3;
  await p.nacti('');
  assert.equal(cteni, 1);
  t += 10 * 60e3;
  await p.nacti('');
  assert.equal(cteni, 2);
});

test('dva profily Claude Code = dva aktivní účty se svými plány, i bez samostatného CLI', async () => {
  const druhy = await tempDir('agenteeq-claude-druhy-');
  await fs.mkdir(path.join(druhy, 'projects'), { recursive: true });
  await fs.writeFile(path.join(druhy, '.claude.json'), JSON.stringify({ oauthAccount: { accountUuid: UUID_B } }));
  const sourceHome = await tempDir('agenteeq-claude-prvni-');
  await fs.mkdir(path.join(sourceHome, '.claude', 'projects'), { recursive: true });
  await fs.writeFile(path.join(sourceHome, '.claude.json'), JSON.stringify({ oauthAccount: { accountUuid: UUID_A, subscriptionCreatedAt: '2026-01-05T10:00:00Z' } }));
  const dotazy = [];
  const claudeProfily = { nacti: async (configDir) => {
    dotazy.push(configDir);
    if (configDir === '') return { stav: 'ok', ucet: ucetZProfilu(profil(UUID_A, 'claude_max', 'default_claude_max_5x')) };
    if (configDir === druhy) return { stav: 'ok', ucet: ucetZProfilu(profil(UUID_B, 'claude_pro')) };
    return { stav: 'bez-prihlaseni' };
  }, vyuziti: async (configDir) => (configDir === '' ? vyuzitiZOdpovedi({ five_hour: { utilization: 42, resets_at: new Date(Date.now() + 3600e3).toISOString() }, seven_day: { utilization: 7, resets_at: new Date(Date.now() + 86400e3).toISOString() } })
    : configDir === druhy ? vyuzitiZOdpovedi({ five_hour: { utilization: 91, resets_at: new Date(Date.now() + 1800e3).toISOString() } }) : null) };
  const srv = await startTestServer({ AGENTEEQ_SOURCE_HOME: sourceHome, AGENTEEQ_CLAUDE_CONFIG_DIR: druhy }, { claudeProfily });
  try {
    assert.ok(dotazy.includes('') && dotazy.includes(druhy), 'každý profil se ptá zvlášť');
    const data = srv.app.spendPayload();
    const claude = data.providerAccounts.filter((a) => a.service === 'claude');
    assert.equal(claude.filter((a) => a.active).length, 2, 'oba účty jsou aktivní');
    assert.equal(claude.some((a) => a.state === 'unavailable'), false, 'žádné „Nelze ověřit“');
    const plany = data.subscriptions.items?.filter?.((x) => x.service === 'claude') ?? data.subscriptions.filter?.((x) => x.service === 'claude');
    assert.ok(plany, 'Zjištěné plány obsahují Claude');
    const text = JSON.stringify(plany);
    assert.match(text, /max5x/);
    assert.match(text, /"pro"/);
    assert.match(text, /ověřený na serveru Anthropicu/);
    assert.match(text, /2026-01-05/, 'datum předplatného z místního účtu, jen když jde o stejný účet');
    // Vytížení: každý účet své okno, přesná procenta ze serveru, bez míchání licencí.
    const a = claude.find((x) => x.plan === 'max5x');
    const b = claude.find((x) => x.plan === 'pro');
    assert.equal(a.limits.find((l) => l.key.startsWith('claude:five_hour'))?.primary.usedPercent, 42);
    assert.equal(a.limits.find((l) => l.key.startsWith('claude:seven_day'))?.primary.usedPercent, 7);
    assert.equal(b.limits.find((l) => l.key.startsWith('claude:five_hour'))?.primary.usedPercent, 91);
    assert.equal(b.limits.some((l) => l.key.startsWith('claude:seven_day')), false, 'chybějící okno se nedosadí nulou');
  } finally {
    await srv.close();
  }
});

test('server nedostupný a CLI chybí: Claude zůstane „Nelze ověřit“, ne „žádný plán“', async () => {
  const sourceHome = await tempDir('agenteeq-claude-offline-');
  await fs.writeFile(path.join(sourceHome, '.claude.json'), JSON.stringify({ oauthAccount: { accountUuid: UUID_A, organizationType: 'claude_max' } }));
  const srv = await startTestServer({ AGENTEEQ_SOURCE_HOME: sourceHome }, { claudeProfily: { nacti: async () => ({ stav: 'chyba' }) } });
  try {
    const claude = srv.app.spendPayload().providerAccounts.filter((a) => a.service === 'claude');
    assert.equal(claude.some((a) => a.active), false, 'starý soubor na disku není ověřené přihlášení');
    assert.equal(claude.find((a) => !a.id)?.state, 'unavailable');
  } finally {
    await srv.close();
  }
});

test('vytížení: procenta 0–100 a čas obnovy přesně jako /usage v Claude Code', () => {
  const v = vyuzitiZOdpovedi({ five_hour: { utilization: 63.4, resets_at: '2026-11-11T03:00:00.000Z' }, seven_day: { utilization: 120, resets_at: null }, seven_day_sonnet: { utilization: 1 } });
  assert.deepEqual(v.five_hour, { usedPercent: 63.4, resetsAt: Date.parse('2026-11-11T03:00:00.000Z') });
  assert.deepEqual(v.seven_day, { usedPercent: 100, resetsAt: null });
  assert.equal(vyuzitiZOdpovedi({ five_hour: { utilization: null } }), null, 'bez čísla žádné vymyšlené 0 %');
  assert.equal(vyuzitiZOdpovedi({}), null);
  assert.equal(vyuzitiZOdpovedi({ five_hour: { utilization: 5, resets_at: 1794400000 } }).five_hour.resetsAt, 1794400000000, 'sekundy i milisekundy');
});

test('vytížení: dotaz jen na api.anthropic.com bez přesměrování; po 429 pauza, nic se nevymýšlí', async () => {
  let t = 1_000_000;
  const volani = [];
  let status = 200;
  const p = createClaudeProfily({
    now: () => t,
    cist: async () => ({ accessToken: 'tok', expiresAt: 0 }),
    fetchImpl: async (url, opts) => { volani.push({ url, opts }); return { ok: status === 200, status, headers: new Headers(status === 429 ? { 'retry-after': '600' } : {}), json: async () => ({ five_hour: { utilization: 12, resets_at: new Date(t + 3600e3).toISOString() } }) }; },
  });
  assert.equal((await p.vyuziti('')).five_hour.usedPercent, 12);
  assert.equal(volani[0].url, VYUZITI_API);
  assert.equal(volani[0].opts.redirect, 'error');
  assert.equal(volani[0].opts.headers['anthropic-beta'], 'oauth-2025-04-20');
  status = 429;
  assert.equal(await p.vyuziti(''), null);
  status = 200;
  t += 5 * 60e3;
  assert.equal(await p.vyuziti(''), null, 'server řekl 10 minut – do té doby se neptá');
  assert.equal(volani.length, 2);
  t += 6 * 60e3;
  assert.equal((await p.vyuziti('')).five_hour.usedPercent, 12);
});

test('agent druhého profilu se nikdy nepřipíše výchozímu účtu, ani když druhý profil nejde ověřit', async () => {
  const { writeJsonl } = await import('./helpers.mjs');
  const sourceHome = await tempDir('agenteeq-claude-vazba-');
  const druhy = await tempDir('agenteeq-claude-vazba2-');
  const ted = Date.now();
  const radek = (t) => [{ type: 'user', timestamp: new Date(ted - 60e3).toISOString(), message: { role: 'user', content: t } }];
  const A = 'aaaa1111-0000-4000-8000-000000000001', B = 'bbbb2222-0000-4000-8000-000000000002';
  await writeJsonl(path.join(sourceHome, '.claude', 'projects', 'p', `${A}.jsonl`), radek('první účet'));
  await writeJsonl(path.join(druhy, 'projects', 'p', `${B}.jsonl`), radek('druhý účet'));
  const start = (druhyPrihlasen) => startTestServer({ AGENTEEQ_SOURCE_HOME: sourceHome, AGENTEEQ_CLAUDE_CONFIG_DIR: druhy }, { claudeProfily: {
    nacti: async (d) => (d === '' ? { stav: 'ok', ucet: ucetZProfilu(profil(UUID_A, 'claude_max')) }
      : d === druhy && druhyPrihlasen ? { stav: 'ok', ucet: ucetZProfilu(profil(UUID_B, 'claude_pro')) } : { stav: 'bez-prihlaseni' }),
    vyuziti: async () => null } });
  // Druhý profil bez vlastního přihlášení: jeho agent je „nevím“, ne agent prvního účtu.
  let srv = await start(false);
  try {
    const ucetA = srv.app.store.summary(`claude-code:${A}`).accountBinding?.accountId;
    assert.ok(ucetA, 'agent výchozího profilu má svůj účet');
    assert.equal(srv.app.store.summary(`claude-code:${B}`).accountBinding, null);
  } finally { await srv.close(); }
  // Oba profily přihlášené: každý agent svůj účet.
  await fs.writeFile(path.join(druhy, '.claude.json'), JSON.stringify({ oauthAccount: { accountUuid: UUID_B } }));
  srv = await start(true);
  try {
    const a = srv.app.store.summary(`claude-code:${A}`).accountBinding?.accountId;
    const b = srv.app.store.summary(`claude-code:${B}`).accountBinding?.accountId;
    assert.ok(a && b && a !== b, 'dva profily, dva různé účty');
  } finally { await srv.close(); }
});

test('jiný účet přihlášený v témže profilu nedostane konverzace vedené pod předchozím', async () => {
  const sourceHome = await tempDir('agenteeq-claude-prepnuti-');
  const slozka = path.join(sourceHome, '.claude', 'projects', '-tmp');
  await fs.mkdir(slozka, { recursive: true });
  const zapis = (id, kdy) => fs.appendFile(path.join(slozka, `${id}.jsonl`), JSON.stringify({ type: 'user', timestamp: new Date(kdy).toISOString(), cwd: '/tmp', message: { role: 'user', content: 'Práce' } }) + '\n');
  const stara = '01a0546a-6679-46d3-9454-ba9f37a24011';
  const dalsi = '01a0546a-6679-46d3-9454-ba9f37a24012';
  await zapis(stara, Date.now() - 3600e3);
  let prihlaseny = UUID_A;
  const claudeProfily = { nacti: async () => ({ stav: 'ok', ucet: ucetZProfilu(profil(prihlaseny, 'claude_pro')) }), vyuziti: async () => null };
  const srv = await startTestServer({ AGENTEEQ_SOURCE_HOME: sourceHome }, { claudeProfily });
  const ucet = (id) => srv.app.store.summary(`claude-code:${id}`)?.accountBinding?.accountId || null;
  try {
    await srv.app.refreshSubscriptions();
    const a = ucet(stara);
    assert.ok(a, 'první účet profilu');
    prihlaseny = UUID_B;
    await new Promise((r) => setTimeout(r, 5));
    await srv.app.refreshSubscriptions();
    assert.equal(ucet(stara), a, 'dřívější konverzace zůstane prvnímu účtu');
    await zapis(dalsi, Date.now() + 5);
    await zapis(stara, Date.now() + 5);
    for (let i = 0; i < 100 && !(ucet(dalsi) && ucet(stara) !== a); i++) await new Promise((r) => setTimeout(r, 100));
    const b = ucet(dalsi);
    assert.ok(b && b !== a, 'nová konverzace patří druhému účtu');
    assert.equal(ucet(stara), b, 'konverzace, která pokračuje pod druhým účtem, se přepíše');
    assert.equal(srv.app.datastore.data.profileAccounts.filter((x) => x.root === path.join(sourceHome, '.claude', 'projects')).length, 2);
  } finally {
    await srv.close();
  }
});

// Zátěž pro práci s více licencemi: 20 běhů ve dvou profilech, uprostřed se v jednom přihlásí třetí
// účet a u druhého vypadne ověření. Agent smí skončit u svého účtu nebo „nezjištěno“, nikdy u cizího.
test('20 běhů, 3 účty, změna přihlášení a výpadek ověření uprostřed: žádný agent u cizí licence', async () => {
  const UUID_C = '44444444-dddd-4ddd-8ddd-444444444444';
  const domov = await tempDir('agenteeq-zatez-');
  const druhy = await tempDir('agenteeq-zatez2-');
  const id = (i) => `01a0546a-6679-46d3-9454-ba9f37a25${String(100 + i)}`;
  const soubor = (i) => path.join(i % 2 ? druhy : path.join(domov, '.claude'), 'projects', '-tmp', `${id(i)}.jsonl`);
  const zapis = async (i, kdy) => {
    await fs.mkdir(path.dirname(soubor(i)), { recursive: true });
    await fs.appendFile(soubor(i), JSON.stringify({ type: 'user', timestamp: new Date(kdy).toISOString(), cwd: '/tmp', message: { role: 'user', content: `Běh ${i}` } }) + '\n');
  };
  await fs.writeFile(path.join(druhy, '.claude.json'), '{}');
  const zacatek = Date.now() - 60e3;
  await Promise.all(Array.from({ length: 20 }, (_, i) => zapis(i, zacatek)));
  const ucet = (uuid) => ucetZProfilu(profil(uuid, 'claude_max'));
  let vypadek = false;
  let vDruhem = UUID_B;
  const srv = await startTestServer({ AGENTEEQ_SOURCE_HOME: domov, AGENTEEQ_CLAUDE_CONFIG_DIR: druhy }, { claudeProfily: {
    nacti: async (d) => (d === druhy ? { stav: 'ok', ucet: ucet(vDruhem) } : vypadek ? { stav: 'chyba' } : { stav: 'ok', ucet: ucet(UUID_A) }),
    vyuziti: async () => null } });
  const [a, b, c] = [UUID_A, UUID_B, UUID_C].map((accountUuid) => claudeIdentity({ accountUuid }));
  const vazba = (i) => srv.app.store.summary(`claude-code:${id(i)}`)?.accountBinding?.accountId ?? null;
  const vsechny = () => Array.from({ length: 20 }, (_, i) => vazba(i));
  try {
    await srv.app.refreshSubscriptions();
    assert.equal(new Set([a, b, c]).size, 3);
    assert.equal(srv.app.store.list().length, 20, 'žádný běh nechybí ani není dvakrát');
    assert.deepEqual(vsechny(), Array.from({ length: 20 }, (_, i) => (i % 2 ? b : a)));

    vypadek = true;
    vDruhem = UUID_C;
    await new Promise((r) => setTimeout(r, 5));
    await Promise.all([srv.app.refreshSubscriptions(), srv.app.refreshSubscriptions(), srv.app.refreshSubscriptions()]);
    // Pokračuje jen polovina běhů druhého profilu a všechny běhy prvního.
    const pokracuje = (i) => i % 2 === 0 || i < 10;
    await Promise.all(Array.from({ length: 20 }, (_, i) => pokracuje(i) && zapis(i, Date.now() + 5)));
    for (let n = 0; n < 100 && !(vazba(1) === c && vazba(9) === c); n++) await new Promise((r) => setTimeout(r, 50));
    vsechny().forEach((v, i) => {
      if (i % 2) assert.equal(v, i < 10 ? c : b, `běh ${i}: ${i < 10 ? 'pokračuje pod třetím účtem' : 'zůstal u druhého'}`);
      else assert.ok(v === a || v === null, `běh ${i}: při výpadku jen svůj účet, nebo „nezjištěno“`);
    });

    vypadek = false;
    await srv.app.refreshSubscriptions();
    for (let n = 0; n < 100 && vsechny().some((v, i) => i % 2 === 0 && v !== a); n++) await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(vsechny(), Array.from({ length: 20 }, (_, i) => (i % 2 ? (i < 10 ? c : b) : a)), 'po obnovení spojení má každý běh zase svůj účet');
    assert.equal(srv.app.store.list().length, 20);
  } finally { await srv.close(); }
});
