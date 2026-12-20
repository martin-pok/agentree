import crypto from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import { POCITAC } from './platform.js';
import { ui } from './texty.js';

// Přístup z telefonu. Výchozí stav je vypnuto – dokud ho uživatel sám nezapne, server poslouchá
// jen na 127.0.0.1 jako dřív. Zapnout jde dvě nezávislé cesty a obě přidají další listener:
//
//   settings.lanAccess        adresy tohoto Macu v domácí síti (10.x, 192.168.x, 172.16–31.x)
//   settings.tailscaleAccess  adresa tohoto Macu v jeho privátní síti Tailscale (100.64.0.0/10)
//
// Data z nich nedostane nikdo bez spárovaného zařízení:
//
//   1. Na Macu se ukáže šestimístný PIN s platností 5 minut a na jedno použití.
//   2. Telefon ho jednou zadá a dostane token do cookie (HttpOnly, SameSite=Strict).
//   3. V souboru aplikace leží jen SHA-256 hash tokenu – ze zálohy dat se přihlásit nedá.
//
// Zápisy navíc dál procházejí ochranou proti CSVF/CSRF (hlavička X-Agenteeq + kontrola Origin).

const PIN_TTL_MS = 5 * 60 * 1000;
const PIN_TRIES_MAX = 5;
const DEVICES_MAX = 10;
const TOKEN_TTL_MS = 90 * 24 * 3600 * 1000;
export const COOKIE = 'agenteeq_device';

const hash = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');
const sixDigits = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');

export const stripTrailingDot = (s) => String(s || '').replace(/\.$/, '');

// Jméno Macu v MagicDNS přichází z výstupu cizího programu (`tailscale status --json`) a míří
// rovnou do seznamu povolených hodnot hlavičky Host. Proto se napřed ověří jeho tvar: běžné DNS
// jméno malými písmeny, aspoň dvě části, nic jiného. Cokoli s portem, lomítkem, mezerou nebo
// prázdnou částí se zahodí – do ochrany proti DNS rebindingu se nesmí dostat nic neočekávaného.
const DNS_JMENO = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
export function magicDnsName(raw) {
  const jmeno = stripTrailingDot(raw).trim().toLowerCase();
  return jmeno.length <= 253 && DNS_JMENO.test(jmeno) ? jmeno : '';
}

// Adresy, na kterých je Agenteeq z místní sítě vidět. Veřejné adresy sem nepatří – vybíráme
// jen privátní rozsahy, aby se odkaz nedal omylem otevřít z internetu.
export function lanAddresses(interfaces = os.networkInterfaces()) {
  const out = [];
  for (const list of Object.values(interfaces)) {
    for (const ni of list || []) {
      if (ni.family !== 'IPv4' || ni.internal) continue;
      if (/^10\./.test(ni.address) || /^192\.168\./.test(ni.address) || /^172\.(1[6-9]|2\d|3[01])\./.test(ni.address)) out.push(ni.address);
    }
  }
  return out;
}

// Adresa tohoto Macu v jeho vlastní privátní síti Tailscale. Tailscale přiděluje zařízením IPv4
// z rozsahu 100.64.0.0/10 (CGNAT) – není to veřejná adresa: připojí se na ni jen zařízení
// přihlášená do stejného tailnetu. Bereme výhradně IPv4: Tailscale ji přiděluje vždy a odpadá
// s ní hranatá závorka v adrese i v hlavičce Host.
export function tailscaleAddresses(interfaces = os.networkInterfaces()) {
  const out = [];
  for (const list of Object.values(interfaces)) {
    for (const ni of list || []) {
      if (ni.family !== 'IPv4' || ni.internal) continue;
      if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ni.address)) out.push(ni.address);
    }
  }
  return out;
}

// Je požadavek z tohoto Macu? Jen takový smí dál bez tokenu (desktopová aplikace a prohlížeč na Macu).
export function isLoopback(address) {
  const a = String(address || '').replace(/^::ffff:/, '');
  return a === '127.0.0.1' || a === '::1' || /^127\./.test(a);
}

export const cookieValue = (header, name = COOKIE) => {
  for (const part of String(header || '').split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return rest.join('=');
  }
  return '';
};

// `interfaces` a `tailscaleName` jdou vstřiknout, aby šly cesty ven otestovat bez skutečné sítě
// a bez nainstalovaného Tailscale – stejně jako se injektuje `run` v src/tunnel.js.
export function createLanAccess({ datastore, config, onListen = () => {}, onAuthorizationChange = () => {}, tailscaleName = () => '', tailscaleIps = null, interfaces = () => os.networkInterfaces() }) {
  const servers = new Map(); // adresa → naslouchající listener
  const errors = new Map(); // adresa → proč se ji nepodařilo otevřít
  let handler = null;
  let boundPort = 0;
  let pin = null; // { code, expiresAt, tries }
  let pouzityKod = ''; // hash posledního spotřebovaného kódu – jen kvůli pravdivé hlášce při druhém použití
  let pending = Promise.resolve();
  const serialize = (work) => {
    const next = pending.then(work);
    pending = next.catch(() => {});
    return next;
  };
  const devices = () => datastore.data.lanDevices;
  const lanOn = () => Boolean(datastore.data.settings.lanAccess);
  const tailscaleOn = () => Boolean(datastore.data.settings.tailscaleAccess);
  const readInterfaces = () => {
    try { return interfaces() || null; } catch { return null; }
  };
  // A CGNAT address alone is not proof of membership in this tailnet.
  const verifiedTailscaleAddresses = (snapshot) => tailscaleAddresses(snapshot || {}).filter((a) => !tailscaleIps || tailscaleIps().includes(a));
  const closeServer = (s) => new Promise((resolve) => {
    s.close(resolve);
    s.closeAllConnections(); // includes active SSE; close() alone waits forever for it
  });

  // Adresy, na kterých má Agenteeq naslouchat kromě 127.0.0.1. Vychází výhradně ze zapnutých
  // přepínačů: vypnutý přepínač znamená, že listener na té cestě vůbec nevznikne.
  function bindAddresses(snapshot) {
    const out = [];
    if (lanOn()) out.push(...lanAddresses(snapshot || {}));
    if (tailscaleOn()) out.push(...verifiedTailscaleAddresses(snapshot));
    return [...new Set(out)];
  }

  // Hodnoty hlavičky Host, které smí projít (ochrana proti DNS rebindingu). Kromě adres je to
  // u Tailscale i jméno v MagicDNS – bez něj by adresa mac.tailnet.ts.net skončila na 403.
  function hosts() {
    const snapshot = readInterfaces();
    const out = bindAddresses(snapshot);
    if (snapshot && tailscaleOn()) {
      const name = magicDnsName(tailscaleName());
      if (name) out.push(name);
    }
    return [...new Set(out)];
  }

  const firstError = (list) => list.map((a) => errors.get(a)).find(Boolean) || '';

  function prune(now = Date.now()) {
    const live = devices().filter((d) => d.at + TOKEN_TTL_MS > now);
    if (live.length !== devices().length) {
      datastore.data.lanDevices = live;
      datastore.save();
    }
  }

  function status(now = Date.now()) {
    prune(now);
    const snapshot = readInterfaces();
    const addresses = lanAddresses(snapshot || {});
    const tsAddresses = verifiedTailscaleAddresses(snapshot);
    const tsName = snapshot ? magicDnsName(tailscaleName()) : '';
    // Port bereme z běžícího listeneru – hlavní server mohl dostat jiný než z konfigurace.
    const port = [...servers.values()][0]?.address()?.port || boundPort || config.port;
    // Adresa pro Tailscale: přednost má jméno v MagicDNS (zapamatovatelné a přežije změnu IP),
    // teprve když ho tailnet nemá zapnuté, ukážeme adresu 100.x.
    const tsHost = tsName || tsAddresses[0] || '';
    return {
      enabled: lanOn(),
      listening: addresses.some((a) => servers.has(a)),
      error: lanOn() ? (!snapshot ? ui('Síťová rozhraní se nepodařilo zjistit.') : addresses.length ? firstError(addresses) : errors.get('lan') || '') : '',
      port,
      addresses,
      url: addresses.length ? `http://${addresses[0]}:${port}` : '',
      tailscale: {
        enabled: tailscaleOn(),
        available: tsAddresses.length > 0,
        listening: tsAddresses.some((a) => servers.has(a)),
        error: tailscaleOn() ? (!snapshot ? ui('Síťová rozhraní se nepodařilo zjistit.') : tsAddresses.length ? firstError(tsAddresses) : ui('Tailscale na {0} neběží nebo nejsi přihlášený.', POCITAC.tomto)) : '',
        addresses: tsAddresses,
        name: tsName,
        url: tsHost ? `http://${tsHost}:${port}` : '',
      },
      pin: pin && pin.expiresAt > now ? { code: pin.code, expiresAt: pin.expiresAt } : null,
      devices: devices().map((d) => ({ id: d.id, label: d.label, at: d.at })),
    };
  }

  function newPin(now = Date.now()) {
    pin = { code: sixDigits(), expiresAt: now + PIN_TTL_MS, tries: 0 };
    return { code: pin.code, expiresAt: pin.expiresAt };
  }

  // Spáruje telefon. Vrací token jen jednou – v datech zůstane pouze jeho hash.
  async function pair(code, label, now = Date.now()) {
    if (!lanOn() && !tailscaleOn()) return { status: 403, error: ui('Přístup z telefonu je vypnutý.') };
    // Druhé otevření téže adresy z QR (jiný telefon, obnovená karta) nesmí tvrdit „vypršel“, když
    // kód ve skutečnosti už jednou posloužil – uživatel by pak hledal chybu v hodinách.
    if (!pin && pouzityKod && hash(code) === pouzityKod) return { status: 410, error: ui('Tenhle kód už jednou posloužil. Platí jen na jedno spárování – vytvoř {0} nový.', POCITAC.naHostiteli) };
    if (!pin || pin.expiresAt <= now) return { status: 410, error: ui('Kód vypršel. Vytvoř {0} nový.', POCITAC.naHostiteli) };
    if (pin.tries >= PIN_TRIES_MAX) {
      pin = null;
      return { status: 429, error: ui('Příliš mnoho pokusů. Vytvoř {0} nový kód.', POCITAC.naHostiteli) };
    }
    pin.tries++;
    const given = Buffer.from(String(code || ''));
    const expected = Buffer.from(pin.code);
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
      const zbyva = PIN_TRIES_MAX - pin.tries;
      return { status: 401, error: zbyva === 1 ? ui('Kód nesouhlasí. Zbývá poslední pokus.') : zbyva <= 4 ? ui('Kód nesouhlasí. Zbývají {0} pokusy.', zbyva) : ui('Kód nesouhlasí. Zbývá {0} pokusů.', zbyva) };
    }
    pin = null; // na jedno použití
    pouzityKod = hash(code);
    const token = crypto.randomBytes(32).toString('base64url');
    const device = { id: crypto.randomUUID().slice(0, 8), label: String(label || 'Telefon').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 40) || 'Telefon', hash: hash(token), at: now };
    devices().push(device);
    if (devices().length > DEVICES_MAX) devices().splice(0, devices().length - DEVICES_MAX);
    onAuthorizationChange();
    await datastore.flush();
    return { token, device: { id: device.id, label: device.label, at: device.at }, maxAgeSec: Math.floor(TOKEN_TTL_MS / 1000) };
  }

  function tokenOk(token, now = Date.now()) {
    if (!token) return false;
    const h = hash(token);
    prune(now);
    return devices().some((d) => d.hash.length === h.length && crypto.timingSafeEqual(Buffer.from(d.hash), Buffer.from(h)));
  }

  // Které spárované zařízení token patří (upozornění na telefon váže odběr na zařízení).
  function zarizeniTokenu(token, now = Date.now()) {
    if (!token) return null;
    const h = hash(token);
    prune(now);
    return devices().find((d) => d.hash.length === h.length && crypto.timingSafeEqual(Buffer.from(d.hash), Buffer.from(h)))?.id || null;
  }
  const idZarizeni = () => new Set(devices().map((d) => d.id));

  async function revoke(id) {
    const i = devices().findIndex((d) => d.id === id);
    if (i === -1) return { status: 404, error: ui('Takové zařízení v seznamu není.') };
    devices().splice(i, 1);
    onAuthorizationChange();
    await datastore.flush();
    return { ok: true };
  }

  // Jeden listener na jednu adresu. Poslouchá přímo na síťových adresách tohoto Macu, ne na
  // 0.0.0.0 – ten by kolidoval s už obsazeným portem na 127.0.0.1 (EADDRINUSE) a tiše by se
  // nespustil. Listener na 127.0.0.1 běží nezávisle a nikdy se nevypíná.
  function open(address, port) {
    return new Promise((resolve) => {
      const s = http.createServer(handler);
      const selhalStart = (err) => {
        errors.set(address, err.code === 'EADDRINUSE' ? ui('Port {0} už někdo obsadil.', port) : ui('Nepodařilo se otevřít přístup: {0}', err.code || err.message));
        servers.delete(address);
        resolve();
      };
      s.once('error', selhalStart);
      s.listen(port, address, () => {
        // Obsluha selhání startu se hned odvěsí. Kdyby zůstala, pozdější chyba na už naslouchajícím
        // socketu (třeba došlé popisovače při přijetí spojení) by ho vyřadila z evidence, ale
        // nezavřela: `stop()` by ho pak neměl jak zavřít a další zapnutí by narazilo na obsazený
        // port. Listener se proto od téhle chvíle uklidí sám a teprve pak zmizí ze seznamu.
        s.off('error', selhalStart);
        s.on('error', (err) => {
          errors.set(address, ui('Spojení se přerušilo: {0}', err.code || err.message));
          servers.delete(address);
          closeServer(s).catch(() => {});
        });
        errors.delete(address);
        servers.set(address, s);
        resolve();
      });
    });
  }

  // Srovná skutečně otevřené listenery s tím, co mají zapnuté přepínače: zavře, co tam nepatří,
  // a otevře, co chybí. Volá se při startu i po každém přepnutí, takže zapnutí Tailscale nikdy
  // neshodí už fungující přístup z domácí sítě a naopak.
  // Vrací se teprve tehdy, když listenery skutečně naslouchají (nebo selhaly) – rozhraní tak
  // nikdy neohlásí „zapnuto", dokud to není pravda.
  async function reconcile(requestHandler, port = config.port) {
    if (requestHandler) handler = requestHandler;
    boundPort = port;
    const snapshot = readInterfaces();
    const want = handler ? bindAddresses(snapshot) : [];
    for (const [address, s] of [...servers]) {
      if (want.includes(address)) continue;
      servers.delete(address);
      await closeServer(s);
    }
    for (const address of [...errors.keys()]) if (!want.includes(address)) errors.delete(address);
    if (lanOn() && snapshot && !lanAddresses(snapshot).length) errors.set('lan', ui('{0} není v žádné místní síti.', POCITAC.Tento));
    else errors.delete('lan');
    await Promise.all(want.filter((a) => !servers.has(a)).map((a) => open(a, port)));
    const s = status();
    if (servers.size) onListen(s);
    return s;
  }

  async function closeListeners() {
    const list = [...servers.values()];
    servers.clear();
    errors.clear();
    await Promise.all(list.map(closeServer));
  }

  const start = (requestHandler, port = config.port) => serialize(() => reconcile(requestHandler, port));
  const stop = () => serialize(closeListeners);

  return { status, hosts, newPin, pair, tokenOk, zarizeniTokenu, idZarizeni, revoke, start, stop, get listening() { return servers.size > 0; } };
}
