import fs from 'node:fs';
import { run, shellQuote } from './util.js';
import { openCommand, JE_MAC, jeAbsolutniCesta, prikazSProfilem, prostrediProfilu } from './platform.js';
import { ui } from './texty.js';

// Otevření session přímo v aplikaci, kde běží. Plán se skládá jen ze serverových dat – nikdy z textu od klienta.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Identifikátor konverzace se vkládá do příkazu (`claude --resume <id>`). Nesmí začínat pomlčkou,
// jinak by ho cílový program přečetl jako přepínač: session s ID „--dangerously-skip-permissions“
// dala příkaz, který spustil Claude Code bez ptaní na povolení (ověřeno bezpečnostním auditem).
const SAFE_ID = /^[A-Za-z0-9_][\w.-]{0,119}$/;

// Složka se otevírá jen jako složka. `open x.app` by program spustil a složka s podvrženým balíčkem
// (naklonovaný repozitář, rozbalený archiv) nemá karanténu, takže by Gatekeeper přeskočil.
const BALICEK = /\.(app|command|tool|terminal|workflow|action|scpt|scptd|pkg|mpkg|saver|prefPane|bundle|framework|xpc|appex|plugin|kext)$/i;
export function bezpecnaSlozka(cesta, { stat = fs.statSync, real = fs.realpathSync } = {}) {
  try {
    const skutecna = real(cesta);
    return stat(skutecna).isDirectory() && !BALICEK.test(String(skutecna).replace(/[\\/]+$/, ''));
  } catch {
    return false;
  }
}

export const APPS = {
  codex: { name: 'ChatGPT', path: '/Applications/ChatGPT.app', dalsi: ['/Applications/Codex.app'], label: ui('Otevřít v Codexu') },
  claude: { name: 'Claude', path: '/Applications/Claude.app', label: ui('Otevřít Claude') },
  cursor: { name: 'Cursor', path: '/Applications/Cursor.app', label: ui('Otevřít v Cursoru') },
  vscode: { name: 'Visual Studio Code', path: '/Applications/Visual Studio Code.app', label: ui('Otevřít ve VS Code') },
};

export const ALL_APPS = { codex: true, claude: true, cursor: true, vscode: true, cli: { claude: true, codex: true, copilot: true } };

// Přepnutí do okna běžící aplikace jedním klikem – hlavní důvod, proč uživatel Agenteeq drží
// otevřený: nemusí mezi desítkami oken hledat, které patří kterému agentovi.
// Název aplikace se nikdy nebere z požadavku, jen z tohoto pevného seznamu.
export const RUNTIME_APPS = {
  'claude-desktop': { app: 'Claude', label: 'Claude' },
  chatgpt: { app: 'ChatGPT', label: 'ChatGPT' },
  'codex-app': { app: 'Codex', label: 'Codex' },
  cursor: { app: 'Cursor', label: 'Cursor' },
  vscode: { app: 'Visual Studio Code', label: 'VS Code' },
  'ms-copilot': { app: 'Microsoft Copilot', label: 'Microsoft Copilot' },
  perplexity: { app: 'Perplexity', label: 'Perplexity' },
  grok: { app: 'Grok', label: 'Grok' },
  lmstudio: { app: 'LM Studio', label: 'LM Studio' },
  ollama: { app: 'Ollama', label: 'Ollama' },
};

export function planRuntimeFocus(id) {
  const r = RUNTIME_APPS[id];
  if (!r) return null;
  return { kind: 'open', args: ['-a', r.app], label: r.label, title: ui('Přepnout do {0}', r.label) };
}

// Aplikace může být i ve složce Aplikace přihlášeného uživatele; odkaz codex:// umí ChatGPT i Codex.
export const jeAplikace = (a, home = '', existuje = fs.existsSync) => [a.path, ...(a.dalsi || [])]
  .some((p) => existuje(p) || Boolean(home && existuje(home + p)));

export async function detectApps({ home = '' } = {}) {
  const apps = Object.fromEntries(Object.entries(APPS).map(([k, a]) => [k, jeAplikace(a, home)]));
  const r = await run('/bin/zsh', ['-lc', 'for c in claude codex copilot; do command -v "$c" >/dev/null 2>&1 && echo "$c"; done'], { timeout: 5000 });
  const found = new Set(r.stdout.split('\n').map((x) => x.trim()).filter(Boolean));
  apps.cli = { claude: found.has('claude'), codex: found.has('codex'), copilot: found.has('copilot') };
  return apps;
}

const localIdOf = (s) => String(s.id || '').slice(String(s.connector || '').length + 1);
const hasFolder = (s) => typeof s.cwd === 'string' && jeAbsolutniCesta(s.cwd) && !s.cwd.includes('\n');

function terminalCommand(s, apps, { profil, shellEnv }) {
  // A process placeholder has no resumable thread ID. Never manufacture a
  // `codex resume proces-<pid>` command from its synthetic store key.
  if (s.proces) return null;
  const id = localIdOf(s);
  if (!SAFE_ID.test(id)) return null;
  const cd = hasFolder(s) ? `cd ${shellQuote(s.cwd)} && ` : '';
  // Konverzace pokračuje ve svém profilu, tedy pod svou licencí (src/platform.js#prostrediProfilu).
  const spust = (prikaz) => {
    const celek = prikazSProfilem(prikaz, prostrediProfilu(s.connector, profil, shellEnv), 'macos');
    return celek && `${cd}${celek}`;
  };
  if (s.connector === 'claude-code' && apps.cli?.claude) return spust(`claude --resume ${id}`);
  if (s.connector === 'codex' && apps.cli?.codex) return spust(`codex resume ${id}`);
  if (s.connector === 'copilot-cli' && apps.cli?.copilot) return `${cd}copilot --resume ${id}`;
  return null;
}

function appPlan(s, apps, profil) {
  // Proces bez přepisu nemá konverzaci: jen u aplikace Codex je jasné, kam se přepnout.
  if (s.proces) return s.connector === 'codex' && s.app === 'Codex · aplikace' ? planRuntimeFocus('codex-app') : null;
  const id = localIdOf(s);
  switch (s.connector) {
    case 'codex':
      // Aplikace zná jen výchozí ~/.codex: konverzaci z jiného profilu by nenašla.
      if (profil?.domov && !profil.vychozi) return null;
      return apps.codex && UUID.test(id) ? { kind: 'open', args: [`codex://threads/${id}`], label: 'Codex', title: ui('Otevřít v Codexu') } : null;
    case 'codex-cloud': {
      let url;
      try { url = new URL(s.url); } catch { return null; }
      return url.protocol === 'https:' && url.hostname === 'chatgpt.com' && url.pathname.startsWith('/codex/')
        ? { kind: 'open', args: [url.href], label: 'Codex', title: ui('Otevřít v Codexu') } : null;
    }
    case 'claude-code':
      return apps.claude ? { kind: 'open', args: ['-a', APPS.claude.name], label: 'Claude', title: ui('Otevřít Claude') } : null;
    case 'cursor':
      return apps.cursor && hasFolder(s) ? { kind: 'open', args: ['-a', APPS.cursor.name, s.cwd], label: 'Cursor', title: ui('Otevřít v Cursoru') } : null;
    case 'vscode-copilot':
      return apps.vscode && hasFolder(s) ? { kind: 'open', args: ['-a', APPS.vscode.name, s.cwd], label: 'VS Code', title: ui('Otevřít ve VS Code') } : null;
    case 'claude-desktop-code': {
      // `open -a Claude` pouze aktivuje poslední chat, často úplně jiný, a Claude Desktop nemá
      // zdokumentovaný odkaz na konkrétní existující relaci (jen claude://code/new). Na tutéž relaci
      // vede jen claude.ai/code/<id>. Nabízí se vždy, když je ID platné – i u relace známé jen z cache
      // Claude Desktopu (vlastník 14. 11. 2026: k agentovi, který čeká, se musím dostat jedním klikem;
      // ID z cache je skutečné ID relace v účtu). Adresa se skládá jen z ověřeného ID, nic jiného.
      if (!/^session_[A-Za-z0-9]{8,80}$/.test(id)) return null;
      let url;
      try { url = new URL(s.exactUrl || s.karta?.url || `https://claude.ai/code/${id}`); } catch { return null; }
      if (url.protocol !== 'https:' || url.hostname !== 'claude.ai' || url.port || url.username || url.password ||
          url.pathname !== `/code/${id}` || url.search || url.hash) return null;
      return { kind: 'open', args: [url.href], label: 'Claude', title: ui('Otevřít konverzaci') };
    }
    case 'chatgpt-app':
      // Chat z aplikace ChatGPT pro Mac: přepne do aplikace (odkaz na konkrétní chat neexistuje).
      return { kind: 'open', args: ['-a', RUNTIME_APPS.chatgpt.app], label: 'ChatGPT', title: ui('Otevřít v ChatGPT') };
    case 'web': {
      let url;
      try { url = new URL(s.url); } catch { return null; }
      return url.protocol === 'https:' ? { kind: 'open', args: [url.href], label: ui('prohlížeč'), title: ui('Otevřít konverzaci') } : null;
    }
    default:
      return null;
  }
}

// `aplikace` říká, jestli systém umí otevřít session v konkrétní aplikaci a Terminálu.
// Mimo macOS to neumí, ale složku a odkaz otevřít umí – a právě o ty by uživatel
// na Windows zbytečně přišel, kdyby o všem rozhodoval jeden vypínač.
//
// Výchozí je „umí“: tahle funkce jen skládá plán a o schopnostech systému rozhoduje
// volající (src/app.js podle config.openApps). Kdyby si to funkce zjišťovala sama,
// nešla by otestovat pro jiný systém, než na kterém zrovna běží test.
export function planOpen(s, target, apps = {}, { aplikace = true, bezi = null, okno = null, profil = null, shellEnv = {} } = {}) {
  if (!s) return null;
  if (target === 'app') {
    // Odkaz na webovou konverzaci otevře prohlížeč, a ten je všude – na rozdíl od `open -a`.
    const plan = appPlan(s, apps, profil);
    if (!plan) return null;
    return aplikace || (['web', 'desktop-cache', 'cloud'].includes(s.source) && plan.args.length === 1) ? plan : null;
  }
  if (target === 'terminal') {
    if (!aplikace) return null;
    // Konverzace z příkazové řádky, jejíž program ve složce právě běží, čeká v otevřeném okně.
    // Nový `--resume` by ji rozdvojil (dva procesy nad jednou konverzací), proto se Terminál
    // jen přepne do popředí. `--resume` jen když víme, že tam nic neběží, nebo když to nevíme
    // (dřívější chování – příkaz si jde vždy i zkopírovat).
    // `okno` = aplikace a panel, ve kterých proces opravdu běží (src/odpoved.js#oknoKonverzace);
    // bez nich se přepne do Terminálu.
    if (okno?.app && (s.proces || (zPrikazoveRadky(s) && bezi === true))) {
      const jeTerminal = okno.app === 'Terminal';
      return { kind: 'open', args: ['-a', okno.app], ...(okno.tty && SKRIPTY_PANELU[okno.app] ? { panel: okno.tty } : {}),
        label: jeTerminal ? ui('Terminál') : okno.app, title: jeTerminal ? ui('Přepnout do Terminálu') : ui('Přepnout do {0}', okno.app) };
    }
    if (zPrikazoveRadky(s) && bezi === true && !s.proces) {
      return { kind: 'open', args: ['-a', 'Terminal'], label: ui('Terminál'), title: ui('Přepnout do Terminálu') };
    }
    const command = terminalCommand(s, apps, { profil, shellEnv });
    return command ? { kind: 'terminal', command, label: ui('Terminál'), title: ui('Pokračovat v Terminálu') } : null;
  }
  if (target === 'folder') {
    if (!hasFolder(s) || s.source === 'web') return null;
    return { kind: 'open', args: [s.cwd], folderOnly: true, label: aplikace ? 'Finder' : ui('Správce souborů'), title: ui('Otevřít složku') };
  }
  return null;
}

// Konverzace z příkazové řádky (Claude Code nebo Codex v Terminálu): otázka na ni čeká v Terminálu.
// Claude.app konverzace z příkazové řádky neukazuje, takže „Otevřít Claude“ by uživatele poslalo
// jinam, než kde se čeká na jeho rozhodnutí. Konverzace z Claude Desktop (app „Claude Desktop · Code“)
// a z aplikace Codex se dál otevírají hlavně v aplikaci. Jména jsou pevná z konektorů
// (src/connectors/claude-code.js, src/connectors/codex.js#codexAppName).
export const zPrikazoveRadky = (s) => (s.connector === 'claude-code' && s.app === 'Claude Code')
  || (s.connector === 'codex' && s.app === 'Codex CLI');

// Nabídka akcí pro UI (pořadí = důležitost; první je hlavní tlačítko). U konverzace z příkazové
// řádky vede hlavní akce do Terminálu, kde konverzace pokračuje.
export function openTargets(s, apps = {}, moznosti = {}) {
  return (zPrikazoveRadky(s) ? ['terminal', 'app', 'folder'] : ['app', 'terminal', 'folder'])
    .map((id) => {
      const plan = planOpen(s, id, apps, moznosti);
      return plan ? { id, label: plan.title } : null;
    })
    .filter(Boolean);
}

// Schránku plní server, ne okno. WKWebView v aplikaci ani stránka otevřená z telefonu po síti
// do schránky zapsat nesmí (chybí gesto uživatele nebo zabezpečený kontext) a chyba je tichá.
//
// Kódování: změřeno na macOS 26 – `pbcopy` uloží text správně jen tehdy, když NEMÁ nastavené
// LANG/LC_*. S LANG=…UTF-8 (nebo cs_CZ.UTF-8) přečte vstup jako MacRoman a z „název“ je
// „n�zev“. Proměnné jazyka se proto odstraní, ať je aplikace spuštěná odkudkoli.
const LOCALE_VARS = new Set(['LANG', 'LC_ALL', 'LC_CTYPE', 'LC_MESSAGES', '__CF_USER_TEXT_ENCODING']);
export function clipboardEnv(base = process.env) {
  return Object.fromEntries(Object.entries(base).filter(([k]) => !LOCALE_VARS.has(k)));
}

export async function copyToClipboard(text, { dry = false } = {}) {
  if (dry) return { ok: true, dry: true };
  if (typeof text !== 'string' || !text) return { ok: false };
  const r = await run('pbcopy', [], { input: text, timeout: 4000, env: clipboardEnv() });
  return { ok: r.ok };
}

const TERMINAL_SCRIPT = ['on run argv', 'tell application "Terminal"', 'activate', 'do script (item 1 of argv)', 'end tell', 'end run'];

// Přesný panel podle terminálového zařízení. Umí to jen Terminal a iTerm; jinde (a když se panel
// nenajde nebo macOS ovládání nepovolí) se jen přepne do aplikace. Zařízení jde jako argument, ne do skriptu.
const najdiPanel = (id, uvnitr) => ['on run argv', 'set hledany to item 1 of argv', `tell application id "${id}"`, 'repeat with w in windows', 'try', 'repeat with t in tabs of w', ...uvnitr, 'end repeat', 'end try', 'end repeat', 'end tell', 'return "nenalezen"', 'end run'];
export const SKRIPTY_PANELU = {
  Terminal: najdiPanel('com.apple.Terminal', ['if tty of t is hledany then', 'set selected of t to true', 'set index of w to 1', 'activate', 'return "ok"', 'end if']),
  iTerm: najdiPanel('com.googlecode.iterm2', ['repeat with p in sessions of t', 'if tty of p is hledany then', 'select w', 'select t', 'select p', 'activate', 'return "ok"', 'end if', 'end repeat']),
};
async function ukazPanel(plan, runImpl = run) {
  const skript = SKRIPTY_PANELU[plan.args[1]];
  if (!skript || !/^\/dev\/ttys\d{1,5}$/.test(plan.panel || '')) return false;
  const r = await runImpl('osascript', [...skript.flatMap((l) => ['-e', l]), plan.panel], { timeout: 6000 });
  return r.ok && r.stdout.trim() === 'ok';
}

export async function executeOpen(plan, { dry = false } = {}) {
  if (dry) return { ok: true, dry: true };
  if (plan.kind === 'open') {
    if (plan.folderOnly && !bezpecnaSlozka(plan.args[plan.args.length - 1])) {
      return { ok: false, error: ui('{0}: tohle není obyčejná složka, a tak ji Agenteeq neotevře (balíček by se mohl spustit jako program).', plan.label) };
    }
    // Přepínače `open` (-a, -R) zná jen macOS. Jinde je plán vždycky jediný cíl –
    // cesta nebo adresa – a ten se předá tomu, co systém pro otevírání má.
    if (!JE_MAC) {
      const cil = plan.args[plan.args.length - 1];
      const prikaz = openCommand(cil);
      if (!prikaz) return { ok: false, error: ui('{0}: tenhle systém otevírání neumí', plan.label) };
      // explorer.exe vrací nenulový kód i při úspěchu, takže se podle něj nedá řídit.
      await run(prikaz.cmd, prikaz.args, { timeout: 8000 });
      return { ok: true };
    }
    if (plan.panel && await ukazPanel(plan)) return { ok: true };
    const r = await run('open', plan.args, { timeout: 8000 });
    return r.ok ? { ok: true } : { ok: false, error: r.stderr.trim() ? `${plan.label}: ${r.stderr.trim()}` : ui('{0}: aplikaci se nepodařilo otevřít', plan.label) };
  }
  if (plan.kind === 'terminal') {
    // Příkaz jde do AppleScriptu jako argument (argv), ne jako součást skriptu.
    const r = await run('osascript', [...TERMINAL_SCRIPT.flatMap((l) => ['-e', l]), plan.command], { timeout: 10000 });
    if (r.ok) return { ok: true };
    const denied = /not allowed|-1743|not authori/i.test(r.stderr);
    return {
      ok: false,
      error: denied
        ? ui('macOS nepovolil ovládání Terminálu. Povol ho v Nastavení systému → Soukromí a zabezpečení → Automatizace.')
        : ui('Terminál se nepodařilo otevřít: {0}', r.stderr.trim() || ui('neznámá chyba')),
    };
  }
  return { ok: false, error: ui('Neznámý typ akce.') };
}
