// Jediné místo, kde Agenteeq ví, na jakém systému běží.
//
// Bez něj by se předpoklady o macOS rozlezly po konektorech: jeden by skládal cestu
// přes „Library/Application Support“, druhý by volal `ps`, třetí by hledal `.app`.
// Přidat Windows by pak znamenalo hledat je po celém repozitáři a na jeden zapomenout.
//
// Pravidlo: nikde jinde v src/ nestojí `process.platform` u něčeho, co se dá vyřešit tady.
// Výjimkou zůstává src/config.js, kde se podle systému jen zapínají a vypínají celé funkce.
//
// Co tu není a nebude: domněnky. Když pro nějaký systém mechanismus neznáme, funkce vrátí
// prázdno a volající se podle toho zachová. Nikdy nevrátí vymyšlenou cestu.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run, shellQuote } from './util.js';
import { ui } from './texty.js';

export const JE_MAC = process.platform === 'darwin';
export const JE_WINDOWS = process.platform === 'win32';
export const PLATFORM = process.platform;
export const ARCHITECTURE = process.arch;

/**
 * Složka, kde desktopové aplikace (VS Code, Cursor, Claude Desktop) drží svá data.
 *
 * Vychází se z `sourceHome`, ne z proměnných prostředí, aby testy mohly podstrčit
 * falešný domov přes AGENTEEQ_SOURCE_HOME a nikdy nesáhly na skutečný profil.
 *
 *   macOS    ~/Library/Application Support
 *   Windows  %USERPROFILE%\AppData\Roaming
 *   Linux    ~/.config
 */
export function appSupportDir(sourceHome) {
  if (JE_MAC) return path.join(sourceHome, 'Library', 'Application Support');
  if (JE_WINDOWS) return path.join(sourceHome, 'AppData', 'Roaming');
  return path.join(sourceHome, '.config');
}

// ── Běžící procesy ───────────────────────────────────────────────────────────
//
// Sjednocený tvar řádku, ať přijde odkudkoli:
//
//   <pid> <ppid> <běží[dd-]hh:mm:ss> <%cpu> <rss v kB> <celý příkaz s argumenty>
//
// PID rodiče je potřeba, aby jeden běh agenta byl jeden záznam: npm balíčky Codexu a Gemini CLI
// spouští pod obalem v Node vlastní dceřiný proces se stejnými argumenty (viz
// src/connectors/processes.js#agentniProcesy). Starší tvar bez PID rodiče (fixtury, výpis
// z dřívějška) se čte dál – `radkyProcesu` pozná oba, protože doba běhu vždy obsahuje dvojtečku.
//
// `ps -axo %cpu` na macOS udává průměr za celý život procesu, ne okamžitou zátěž.
// Windowsový výpočet níž dělá totéž (součet času v jádře i v uživatelském režimu
// děleno dobou běhu), takže obě čísla znamenají opravdu tutéž veličinu.

const PS_ARGS = ['-axo', 'pid=,ppid=,etime=,%cpu=,rss=,args='];

// PowerShell je na Windows 10 i 11 součástí systému, takže nepřibývá závislost.
// Win32_Process je jediný zdroj, který dá zároveň PID, celou příkazovou řádku,
// spotřebovaný čas i paměť; `tasklist` příkazovou řádku vůbec nevypisuje.
const PS_WINDOWS = `
$ErrorActionPreference = 'Stop'
$ted = Get-Date
Get-CimInstance Win32_Process | ForEach-Object {
  $start = $_.CreationDate
  if (-not $start) { return }
  $bezi = ($ted - $start).TotalSeconds
  if ($bezi -lt 1) { $bezi = 1 }
  # KernelModeTime a UserModeTime jsou ve stonanosekundách.
  $cpu = [math]::Round(((($_.KernelModeTime + $_.UserModeTime) / 1e7) / $bezi) * 100, 1)
  $t = [TimeSpan]::FromSeconds([math]::Floor($bezi))
  $doba = if ($t.Days -gt 0) { '{0}-{1:00}:{2:00}:{3:00}' -f $t.Days, $t.Hours, $t.Minutes, $t.Seconds }
          else { '{0:00}:{1:00}:{2:00}' -f $t.Hours, $t.Minutes, $t.Seconds }
  $rss = [math]::Round($_.WorkingSetSize / 1024)
  $radek = $_.CommandLine
  if (-not $radek) { $radek = $_.ExecutablePath }
  if (-not $radek) { $radek = $_.Name }
  '{0} {1} {2} {3} {4} {5}' -f $_.ProcessId, $_.ParentProcessId, $doba, $cpu, $rss, ($radek -replace '[\\r\\n]+', ' ')
}
`.trim();

/** Doba běhu z výpisu procesů („[dd-]hh:mm:ss“, „mm:ss“) v sekundách. */
export function etimeToSec(t) {
  const [d, rest] = t.includes('-') ? t.split('-') : ['0', t];
  const parts = rest.split(':').map(Number);
  while (parts.length < 3) parts.unshift(0);
  return Number(d) * 86400 + parts[0] * 3600 + parts[1] * 60 + parts[2];
}

/**
 * Řádky výpisu procesů v jednotném tvaru: [{ pid, ppid, uptimeSec, cpu, rssKB, args }].
 * `ppid` je 0, když ho výpis nenese (starší tvar bez PID rodiče).
 */
export function radkyProcesu(out) {
  const radky = [];
  for (const line of String(out || '').split('\n')) {
    const m = line.trim().match(/^(\d+)\s+(?:(\d+)\s+)?((?:\d+-)?\d+(?::\d+)+)\s+([\d.]+)\s+(\d+)\s+(.*)$/);
    if (m) radky.push({ pid: Number(m[1]), ppid: Number(m[2]) || 0, uptimeSec: etimeToSec(m[3]), cpu: Number(m[4]), rssKB: Number(m[5]), args: m[6] });
  }
  return radky;
}

/**
 * Seznam běžících procesů v jednotném tvaru. Když ho systém neumí dát, vrátí
 * `{ ok: false }` – volající pak drží poslední známý stav a nic si nedomýšlí.
 */
// Jak často se zjišťuje, které AI nástroje běží. Nový agent se má v rozhraní objevit do 2 s
// (AGENTS.md: realtime), i v nejhorším případě: interval + výpis + vykreslení. `ps` na Macu trvá
// desítky ms; výpis přes PowerShell na Windows stovky, proto tam 5 s.
export const INTERVAL_PROCESU_MS = JE_WINDOWS ? 5000 : 1500;

export async function processList(runImpl = run) {
  if (JE_WINDOWS) {
    return runImpl('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', PS_WINDOWS], { timeout: 8000 });
  }
  return runImpl('ps', PS_ARGS);
}

// ── Podrobnosti běžícího procesu ─────────────────────────────────────────────
//
// Pojistka proti přehlédnutému agentovi (src/bezici-agenti.js) potřebuje u procesu agenta vědět,
// v jaké složce běží a kam zapisuje přepisy (CLAUDE_CONFIG_DIR, CODEX_HOME). Z prostředí se čtou
// jen vyžádané proměnné – nic dalšího se neukládá ani neposílá.

// `ps -E` na macOS připojí prostředí za příkaz: „/bin/claude --x HOME=/Users/eva PATH=…“. Hodnota
// sahá do další mezery, za kterou začíná další NÁZEV=, nebo do konce řádku (hodnota s mezerou projde).
export function promennaZPrikazu(radek, jmeno) {
  const m = new RegExp(`(?:^|\\s)${jmeno}=(.*?)(?=\\s[A-Za-z_][A-Za-z0-9_]*=|$)`).exec(radek || '');
  return m ? m[1].trim() : '';
}

// `lsof -Fpn` vypisuje „p<pid>“ a pod ním „n<cesta>“ pracovní složky.
export function slozkyZLsof(vystup) {
  const out = new Map();
  let pid = 0;
  for (const radek of String(vystup || '').split('\n')) {
    if (radek.startsWith('p')) pid = Number(radek.slice(1));
    else if (radek.startsWith('n') && pid) out.set(pid, radek.slice(1));
  }
  return out;
}

// Aplikace, ve kterých na macOS běží příkazová řádka: `app` = jméno pro `open -a`. Klíč se hledá mezi
// rodiči procesu agenta, jméno se nikdy nebere z výpisu. iTerm drží shelly v pomocníkovi iTermServer.
export const APLIKACE_TERMINALU = [
  { app: 'Terminal', test: /^\/.*\/Terminal\.app\/Contents\// },
  { app: 'iTerm', test: /^\/.*\/(?:iTerm\.app\/Contents\/|iTermServer)/ },
  ...['Warp', 'Ghostty', 'kitty', 'WezTerm', 'Alacritty', 'Hyper', 'Tabby', 'Zed', 'Cursor', 'Windsurf', 'Visual Studio Code', 'IntelliJ IDEA', 'PyCharm', 'WebStorm']
    .map((app) => ({ app, test: new RegExp(`^/.*/${app}\\.app/Contents/`) })),
];

/** Ve které aplikaci proces běží: projde rodiče ve výpisu. '' = nezjištěno (tmux, ssh, jiný systém). */
export function aplikaceProcesu(pid, podlePid) {
  let p = podlePid.get(podlePid.get(pid)?.ppid);
  for (let i = 0; p && i < 24; i++) {
    const nalez = APLIKACE_TERMINALU.find((a) => a.test.test(p.args));
    if (nalez) return nalez.app;
    p = p.ppid === p.pid ? null : podlePid.get(p.ppid);
  }
  return '';
}

/**
 * Pracovní složka a vyžádané proměnné prostředí procesů: Map pid → { cwd, env, tty? }.
 * `tty` (jen macOS) = terminálové zařízení procesu, podle něj se najde přesný panel (src/openers.js).
 * macOS: lsof a ps -E (jen procesy téhož uživatele). Linux: /proc. Windows: prázdné – bez nativního
 * kódu cizí proces nepřečteme a hádat nebudeme; volající se pak obejde bez složky.
 */
export async function detailyProcesu(pids, jmena = [], { runImpl = run, cti = fs.promises, jeMac = JE_MAC, jeWindows = JE_WINDOWS } = {}) {
  const out = new Map(pids.map((pid) => [pid, { cwd: '', env: {} }]));
  if (!pids.length || jeWindows) return out;
  if (jeMac) {
    const seznam = pids.join(',');
    const lsof = await runImpl('lsof', ['-a', '-d', 'cwd', '-Fpn', '-p', seznam], { timeout: 4000 });
    for (const [pid, cwd] of slozkyZLsof(lsof.stdout)) if (out.has(pid)) out.get(pid).cwd = cwd;
    const tty = await runImpl('ps', ['-o', 'pid=,tty=', '-p', seznam], { timeout: 4000 });
    for (const radek of String(tty.stdout || '').split('\n')) {
      const m = /^\s*(\d+)\s+(ttys\d{1,5})\s*$/.exec(radek);
      if (m && out.has(Number(m[1]))) out.get(Number(m[1])).tty = `/dev/${m[2]}`;
    }
    if (jmena.length) {
      const ps = await runImpl('ps', ['-wwE', '-o', 'pid=,command=', '-p', seznam], { timeout: 4000 });
      for (const radek of String(ps.stdout || '').split('\n')) {
        const m = /^\s*(\d+)\s+(.*)$/.exec(radek);
        const d = m && out.get(Number(m[1]));
        if (!d) continue;
        for (const jmeno of jmena) {
          const hodnota = promennaZPrikazu(m[2], jmeno);
          if (hodnota) d.env[jmeno] = hodnota;
        }
      }
    }
    return out;
  }
  for (const pid of pids) {
    const d = out.get(pid);
    try { d.cwd = await cti.readlink(`/proc/${pid}/cwd`); } catch { /* proces skončil nebo patří jinému uživateli */ }
    if (!jmena.length) continue;
    try {
      for (const par of (await cti.readFile(`/proc/${pid}/environ`, 'utf8')).split('\0')) {
        const i = par.indexOf('=');
        if (i > 0 && jmena.includes(par.slice(0, i)) && par.slice(i + 1)) d.env[par.slice(0, i)] = par.slice(i + 1);
      }
    } catch { /* dtto */ }
  }
  return out;
}

/**
 * Otevře cestu nebo adresu v tom, co je pro ni v systému nastavené.
 * Vrací `null`, když to systém neumí – nikdy nehádá jiný příkaz.
 */
export function openCommand(cil) {
  if (JE_MAC) return { cmd: 'open', args: [cil] };
  // Nabízí se `cmd.exe /c start "" <cíl>`, ale cmd.exe si argumenty znovu rozebere:
  // ve složce pojmenované „Design & Web“ by se z ampersandu stal oddělovač příkazů
  // a spustilo by se to, co za ním následuje. Tudy se otevírají i cesty od uživatele,
  // takže to nesmí být bezpečné jen náhodou.
  //
  // explorer.exe je obyčejný program: argumenty dostane přímo, žádný shell je nečte.
  // Zvládne adresu i složku. Vrací nenulový kód i při úspěchu – volající se proto
  // nesmí řídit návratovým kódem, jen tím, že se okno otevře.
  if (JE_WINDOWS) return { cmd: 'explorer.exe', args: [cil] };
  return null;
}

/**
 * Jak se tenhle systém jmenuje navenek: v účtu Agenteeq (tabulka `devices`, src/cloud-sync.js)
 * i v rozhraní. Server ho vepíše do <html data-system> a pošle ve snímku stavu (`host.system`),
 * aby rozhraní psalo „tento Mac“ a ⌘, nebo „tento počítač“ a Ctrl (public/js/system.js).
 */
export const SYSTEM = JE_MAC ? 'macos' : JE_WINDOWS ? 'windows' : 'linux';
export const SYSTEM_UCTU = SYSTEM;

/**
 * Klávesová zkratka pro vložení ze schránky, jak ji uživatel na tomhle systému zná. Server ji
 * píše do nápověd, které sám skládá (src/launcher.js); klient má vlastní pomocníka se stejným
 * pravidlem (public/js/system.js#zkratka).
 */
export const ZKRATKA_VLOZIT = JE_MAC ? '⌘V' : 'Ctrl+V';

/**
 * Tenhle počítač v textech, které skládá server: na Macu „Mac“, jinde „počítač“, v pádech, jak je
 * věty potřebují – ui('Tailscale na {0} neběží.', POCITAC.tomto). Každý tvar je sám text rozhraní,
 * takže ho klient v angličtině přeloží (this Mac / this computer). Klient má pro své věty obdobné
 * pomocníky v public/js/i18n.js (tomtoPocitaci() …).
 */
export const POCITAC = JE_MAC
  ? { Tento: ui('Tento Mac'), tento: ui('tento Mac'), tohoto: ui('tohoto Macu'), tomto: ui('tomto Macu'), tvemu: ui('tvému Macu'), tvem: ui('tvém Macu'), naHostiteli: ui('na Macu') }
  : { Tento: ui('Tento počítač'), tento: ui('tento počítač'), tohoto: ui('tohoto počítače'), tomto: ui('tomto počítači'), tvemu: ui('tvému počítači'), tvem: ui('tvém počítači'), naHostiteli: ui('na počítači s Agenteeq') };

/**
 * Vrátí do popředí okno desktopové aplikace Agenteeq (po přihlášení v prohlížeči). Umí to macOS
 * přes identifikátor balíčku; jinde `null` – okno se nehledá podle názvu ani jinak odhadem.
 */
export function oknoDoPopredi() {
  if (JE_MAC) return { cmd: 'open', args: ['-b', 'cz.agenteeq.desktop'] };
  return null;
}

// ── Kde který nástroj bydlí ──────────────────────────────────────────────────

/**
 * Cesty, na kterých bývá Tailscale, když není v PATH. Prázdné pole znamená
 * „hledej jen v PATH“, ne „není nainstalovaný“.
 */
export function tailscalePaths() {
  if (JE_MAC) {
    return [
      '/Applications/Tailscale.app/Contents/MacOS/Tailscale',
      '/usr/local/bin/tailscale',
      '/opt/homebrew/bin/tailscale',
    ];
  }
  if (JE_WINDOWS) {
    const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
    return [path.join(programFiles, 'Tailscale', 'tailscale.exe')];
  }
  return ['/usr/bin/tailscale', '/usr/local/bin/tailscale'];
}

/**
 * Je to absolutní cesta – v POSIXovém i windowsovém tvaru?
 *
 * `path.isAbsolute` zná jen tvar toho systému, na kterém zrovna běží. To by ale
 * znamenalo, že rozhraní nabídne „Otevřít složku“ a server tutéž cestu odmítne,
 * protože se na ni každý dívá jinak. Obojí proto používá stejné pravidlo
 * (`jeAbsolutniCesta` v public/js/format.js je jeho protějšek pro prohlížeč).
 */
export const jeAbsolutniCesta = (p) => /^(\/|[A-Za-z]:[\\/]|\\\\)/.test(String(p || ''));

/**
 * Příkaz „přejdi do složky a pokračuj“, který si uživatel zkopíruje do terminálu svého systému
 * (např. `claude --resume <id>`). Vrací null, když ho bezpečně složit nejde.
 *
 * macOS a Linux: POSIX shell, `cd '…' && …`. Windows: PowerShell, výchozí terminál Windows.
 * `cd '…' && …` by tam nefungoval: PowerShell 5.1 `&&` nezná a cmd.exe apostrofy neuvozuje,
 * takže složka „Design & Web“ by se mu na ampersandu rozpadla na dva příkazy. Složka je proto
 * v uvozovkách – ty chrání `&` v cmd.exe i v PowerShellu. Uvnitř se zpětným apostrofem
 * zneplatní vše, co PowerShell v uvozovkách rozvíjí (`$`, zpětný apostrof), i typografické
 * uvozovky, které bere jako obyčejné. Uvozovka sama ve jméně složky na Windows být nemůže; kdyby
 * přesto přišla, příkaz se nesloží. `;` odděluje příkazy jen v PowerShellu – v cmd.exe celý řádek
 * jen skončí chybou a nic dalšího se nespustí. -LiteralPath, aby `[ ]` ve jméně nebyly zástupné
 * znaky. Na skutečném Windows neověřeno (docs/CONNECTORS.md).
 */
export function prikazVeSlozce(slozka, program, args = [], system = SYSTEM, profil = null) {
  const cil = String(slozka || '');
  if (!cil || /[\r\n\0]/.test(cil)) return null;
  const holy = (a) => /^[\w.-]+$/.test(String(a));
  if (system === 'windows') {
    if (cil.includes('"') || !args.every(holy)) return null;
    // \u0060 = zpětný apostrof, únikový znak PowerShellu; \u201c–\u201e typografické uvozovky.
    const uvnitr = cil.replace(/[\u0060$\u201c\u201d\u201e]/g, (z) => '\u0060' + z);
    const prikaz = prikazSProfilem([program, ...args].join(' '), profil, system);
    return prikaz && `Set-Location -LiteralPath "${uvnitr}"; ${prikaz}`;
  }
  const prikaz = prikazSProfilem([program, ...args.map((a) => (holy(a) ? a : shellQuote(a)))].join(' '), profil, system);
  return prikaz && `cd ${shellQuote(cil)} && ${prikaz}`;
}

// Profil nástroje = složka s přihlášením a konverzacemi. Druhá licence mívá vlastní.
export const PROMENNA_PROFILU = { 'claude-code': 'CLAUDE_CONFIG_DIR', codex: 'CODEX_HOME' };

/**
 * Co změnit v prostředí, aby nástroj pokračoval v profilu, ze kterého konverzace je. Bez toho by
 * `claude --resume` hledal konverzaci druhé licence ve výchozím profilu, tedy pod cizím účtem.
 * `profil` = { domov, vychozi } z konektoru, `env` = prostředí, ve kterém se příkaz spustí.
 * Výchozí profil proměnnou nenastavuje (Claude Code s ní hledá jiné přihlášení), jen ruší cizí.
 * Vrací { nastav: { PROMĚNNÁ: složka }, zrus: [PROMĚNNÁ] }.
 */
export function prostrediProfilu(connector, profil, env = {}) {
  const promenna = PROMENNA_PROFILU[connector];
  if (!promenna || !profil?.domov) return { nastav: {}, zrus: [] };
  if (!profil.vychozi) return { nastav: { [promenna]: profil.domov }, zrus: [] };
  const jina = env?.[promenna] && path.resolve(env[promenna]) !== path.resolve(profil.domov);
  return { nastav: {}, zrus: jina ? [promenna] : [] };
}

/** Příkaz pro terminál doplněný o profil (výsledek prostrediProfilu). null = bezpečně složit nejde. */
export function prikazSProfilem(prikaz, profil, system = SYSTEM) {
  const nastav = Object.entries(profil?.nastav || {});
  const zrus = profil?.zrus || [];
  if (nastav.some(([, v]) => /[\r\n\0]/.test(v) || (system === 'windows' && v.includes('"')))) return null;
  if (system === 'windows') {
    return [...zrus.map((k) => `Remove-Item Env:${k} -ErrorAction SilentlyContinue; `),
      ...nastav.map(([k, v]) => `$env:${k} = "${v.replace(/[\u0060$\u201c\u201d\u201e]/g, (z) => '\u0060' + z)}"; `), prikaz].join('');
  }
  // `unset`, ne `env -u`: program smí být v shellu jen zástupce (alias starší instalace Claude Code).
  return [...(zrus.length ? [`unset ${zrus.join(' ')} && `] : []), ...nastav.map(([k, v]) => `${k}=${shellQuote(v)} `), prikaz].join('');
}

/** Příkaz, kterým se v systému hledá program v PATH. */
export const whichCommand = JE_WINDOWS ? 'where.exe' : 'which';

/**
 * Co říká výsledek `whichCommand`: true = nalezen, false = není, null = nepodařilo se zjistit.
 * `which` i `where.exe` vrací kód 1 právě tehdy, když program nenašly. Cokoli jiného – vypršený
 * časový limit (run() pak vrátí neúspěch s kódem 0), chybějící `which`, jiná chyba – „není“ neznamená.
 */
export function nalezenoVPath(r) {
  if (r?.ok) return true;
  return r?.code === 1 ? false : null;
}

/**
 * Příkaz, kterým se nástroj pro vzdálený přístup na tomhle systému instaluje, nebo '' – pak
 * rozhraní odkáže jen na stránku nástroje. Homebrew je jen na Macu; winget podle návodu Cloudflare.
 */
export function prikazInstalace(nastroj, system = SYSTEM) {
  const prikazy = {
    macos: { cloudflared: 'brew install cloudflared', tailscale: 'brew install --cask tailscale' },
    windows: { cloudflared: 'winget install --id Cloudflare.cloudflared' },
  };
  return prikazy[system]?.[nastroj] || '';
}

/**
 * Kam instalátory dávají programy agentů (claude, codex…) na macOS a Linuxu.
 *
 * Aplikace spuštěná z Finderu hledá programy přihlašovacím shellem, jenže ten nečte ~/.zshrc –
 * a právě tam instalátor Claude Code přidává ~/.local/bin do PATH. Program pak „nebyl“, i když
 * v Terminálu běží. Tohle jsou místa, kam ho dávají známé způsoby instalace: vlastní instalátor
 * (~/.local/bin), starší místní instalace (~/.claude/local), Homebrew a globální npm, bun,
 * Volta, pnpm a nvm. Vrací jen cesty ke kandidátům; jestli tam program je, ověří volající.
 */
export function kandidatiProgramu(name, home, { readdir = (d) => fs.readdirSync(d) } = {}) {
  if (JE_WINDOWS || !home) return [];
  const nvm = path.join(home, '.nvm', 'versions', 'node');
  let verze = [];
  try { verze = readdir(nvm).sort().reverse(); } catch { /* nvm tu není */ }
  return [
    path.join(home, '.local', 'bin', name),
    path.join(home, '.claude', 'local', name),
    `/opt/homebrew/bin/${name}`,
    `/usr/local/bin/${name}`,
    path.join(home, '.npm-global', 'bin', name),
    path.join(home, '.bun', 'bin', name),
    path.join(home, '.volta', 'bin', name),
    path.join(home, 'Library', 'pnpm', name),
    ...verze.map((v) => path.join(nvm, v, 'bin', name)),
  ];
}

// ── Naslouchající porty ──────────────────────────────────────────────────────

const LSOF_ARGS = ['-nP', '-iTCP', '-sTCP:LISTEN'];

// Get-NetTCPConnection zná port i PID, jméno procesu ne – to se dopáruje z Get-Process.
// Výstup se skládá do téhož tvaru, jaký dává `lsof`, aby ho četl jeden parser.
const PORTY_WINDOWS = `
$ErrorActionPreference = 'SilentlyContinue'
$jmena = @{}
Get-Process | ForEach-Object { $jmena[$_.Id] = $_.ProcessName }
Get-NetTCPConnection -State Listen | ForEach-Object {
  $jmeno = $jmena[[int]$_.OwningProcess]
  if (-not $jmeno) { $jmeno = 'unknown' }
  '{0} {1} x x x x x {2}:{3} (LISTEN)' -f $jmeno, $_.OwningProcess, $_.LocalAddress, $_.LocalPort
}
`.trim();

/**
 * Výpis naslouchajících TCP portů v tvaru, jaký umí `parseListeningPorts`.
 * Když ho systém neumí dát, vrátí `{ ok: false }`.
 */
export async function listeningPorts(runImpl = run) {
  if (JE_WINDOWS) {
    return runImpl('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', PORTY_WINDOWS], { timeout: 8000 });
  }
  return runImpl('lsof', LSOF_ARGS);
}

// ── Běží proces, jehož příkazová řádka odpovídá vzoru? ───────────────────────

/**
 * Protějšek `pgrep -f` – hledá ve VŠECH argumentech, ne jen ve jménu programu.
 *
 * Nabízelo by se volat `pgrep` tam, kde je, a výpis procesů jen na Windows. Jenže
 * převádět regulární výraz na vzor pro pgrep je křehké a obě cesty by se pak lišily
 * v tom, co ještě považují za shodu. Výpis procesů je společný, tak se hledá v něm
 * všude stejně – je to o něco dražší, ale volá se při obnově stavu, ne ve smyčce.
 *
 * Vrací `{ ok, bezi, stdout }`: `ok` = výpis procesů se povedl, `bezi` = našel se proces
 * (null, když se výpis nepovedl – „nepodařilo se zjistit“ není „neběží“). Nikdy nevyhodí výjimku.
 */
export async function bezziProces(vzor, runImpl = run) {
  const r = await processList(runImpl);
  if (!r?.ok) return { ok: false, bezi: null, stdout: '' };
  const radky = String(r.stdout || '').split('\n').filter((radek) => vzor.test(radek));
  return { ok: true, bezi: radky.length > 0, stdout: radky.join('\n') };
}

// ── Celé jméno uživatele ─────────────────────────────────────────────────────

/**
 * Jméno pro pozdrav v rozhraní. Když ho systém nedá, vrátí prázdno – volající si
 * vystačí s přihlašovacím jménem a nic si nedomýšlí.
 */
export async function fullUserName(runImpl = run) {
  if (JE_MAC) {
    const r = await runImpl('id', ['-F'], { timeout: 2000 });
    return r?.ok ? r.stdout.trim() : '';
  }
  if (JE_WINDOWS) {
    // Get-LocalUser zná celé jméno u místních účtů; u účtů Microsoftu bývá prázdné
    // a to je v pořádku – prázdno je poctivější než přihlašovací jméno vydávané za jméno.
    const r = await runImpl('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      '(Get-LocalUser -Name $env:USERNAME -ErrorAction SilentlyContinue).FullName'], { timeout: 4000 });
    return r?.ok ? r.stdout.trim() : '';
  }
  return '';
}

// ── ID rozbaleného rozšíření ─────────────────────────────────────────────────
//
// Chrome dá rozšíření načtenému ze složky („Načíst rozbalené“) ID odvozené z cesty ke složce:
// SHA-256 bajtů cesty, prvních 32 šestnáctkových číslic převedených na písmena a–p. Na macOS
// a Linuxu jsou bajty cesty UTF-8 (ověřeno 27. 9. 2026 v Chromiu 140 – shoda s ID, které Chrome
// přidělil). Ve Windows jde o UTF-16LE s velkým písmenem disku – podle zdrojů Chromia, na
// skutečném Windows neověřeno; neshoda znamená jen jedno potvrzení párování v aplikaci navíc.
export function idRozbalenehoRozsireni(cesta, { jeWindows = JE_WINDOWS } = {}) {
  if (typeof cesta !== 'string' || !cesta) return '';
  let skutecna = cesta;
  try { skutecna = fs.realpathSync(cesta); } catch { /* složka ještě není – počítá se ze zadané cesty */ }
  const bajty = jeWindows
    ? Buffer.from(skutecna.replace(/^[a-z]:/, (d) => d.toUpperCase()), 'utf16le')
    : Buffer.from(skutecna, 'utf8');
  return crypto.createHash('sha256').update(bajty).digest('hex').slice(0, 32).replace(/[0-9a-f]/g, (c) => 'abcdefghijklmnop'[parseInt(c, 16)]);
}

// Je aplikace opravdu nainstalovaná? Hledá se v /Applications a v ~/Applications; `null` = nevím
// (jiný systém než macOS, nebo kontrola vypnutá), nikdy ne „ne“ jen proto, že se nehledalo.
/**
 * Otevře adresu v prohlížeči, který umí rozšíření z Chrome Web Store (Chrome, Brave, Edge, Arc,
 * Chromium). Výchozí prohlížeč to být nemusí – Safari by stránku obchodu jen odmítlo.
 * Vrací `null`, když takový prohlížeč na tomhle systému najít neumíme; volající pak otevře adresu
 * výchozím prohlížečem.
 */
export const PROHLIZECE_S_ROZSIRENIM = ['Google Chrome', 'Brave Browser', 'Microsoft Edge', 'Arc', 'Chromium'];
export function otevritVProhlizeciSRozsirenim(url, home, { fileExists = (p) => fs.existsSync(p) } = {}) {
  if (!JE_MAC) return null;
  const nazev = PROHLIZECE_S_ROZSIRENIM.find((n) => appInstalled(n, home, { fileExists }));
  return nazev ? { cmd: 'open', args: ['-a', nazev, url], prohlizec: nazev } : null;
}

export function appInstalled(names, home, { fileExists = (p) => fs.existsSync(p), enabled = JE_MAC } = {}) {
  if (!enabled) return null;
  return [].concat(names).some((n) => [`/Applications/${n}.app`, `${home}/Applications/${n}.app`].some((p) => fileExists(p)));
}

// ── Složky, ve kterých se agent z aplikace nespouští ─────────────────────────
//
// Agent spuštěný nebo obnovený z Agenteeq na pozadí je podproces Agenteeq. Když si při startu
// projde složku, ve které běží, a ta obsahuje soukromé složky macOS (Fotky, Zprávy, Kontakty,
// Plocha, Dokumenty…), systém se zeptá na povolení jménem Agenteeq – jeden dotaz za druhým. Proto
// se na pozadí nespouští v kořeni disku, v domovské složce, v ~/Library ani přímo v chráněných
// složkách a ve složkách médií. Projekt uvnitř Dokumentů nebo na Ploše projde: je to tvoje složka
// a macOS se na ni zeptá nejvýš jednou. V Terminálu se agent spustí kdekoli (ptá se Terminál).
const CHRANENE_KORENY = ['Desktop', 'Documents', 'Downloads'];
const CHRANENE_CELE = ['Library', 'Pictures', 'Movies', 'Music'];

// Složky, do kterých macOS pouští aplikaci až po dotazu „…chce přistupovat k souborům ve složce
// Stažené soubory“ (TCC). Agenteeq do nich sám od sebe, na pozadí, nikdy nesahá – dotaz by přišel
// bez toho, aby uživatel cokoli udělal, a aplikace by působila nedůvěryhodně (vlastník 12. 11. 2026).
// Platí jen pro čtení na pozadí (větev gitu u běžícího procesu); co uživatel otevře sám, projde.
const SOUKROME_SLOZKY = ['Desktop', 'Documents', 'Downloads', 'Pictures', 'Movies', 'Music', 'Library/Mobile Documents', 'Library/CloudStorage'];
export function soukromaSlozkaMacu(cwd, home, system = SYSTEM) {
  const p = path.posix;
  if (system !== 'macos' || typeof cwd !== 'string' || !p.isAbsolute(cwd) || !home) return false;
  const c = p.resolve(cwd);
  const h = p.resolve(home);
  if (c.startsWith('/Volumes/')) return true; // externí a síťové disky mají vlastní dotaz
  return SOUKROME_SLOZKY.some((d) => c === p.join(h, d) || c.startsWith(`${p.join(h, d)}/`));
}

export function slozkaSDotazySystemu(cwd, home, system = SYSTEM) {
  // Cesty macOS: vždy POSIX, i když se pravidlo ověřuje na jiném systému.
  const p = path.posix;
  if (system !== 'macos' || typeof cwd !== 'string' || !p.isAbsolute(cwd) || !home) return false;
  const c = p.resolve(cwd);
  const h = p.resolve(home);
  if (c === '/' || c === h || !c.startsWith(`${h}/`) && h.startsWith(`${c}/`)) return true;
  if (CHRANENE_KORENY.some((d) => c === p.join(h, d))) return true;
  return CHRANENE_CELE.some((d) => c === p.join(h, d) || c.startsWith(`${p.join(h, d)}/`));
}

/**
 * Přihlášení Claude Code (OAuth k účtu claude.ai), kterým Claude Code sám čte seznam cloudových
 * relací (`claude --teleport`). Agenteeq ho jen přečte pro tentýž dotaz; nikdy ho neobnovuje
 * (obnova by vyměnila refresh token a odhlásila Claude Code) a nikam neukládá.
 *
 *   macOS    Klíčenka, položka „Claude Code-credentials“ (účet = uživatel), tak ji zapisuje Claude
 *            Code; s CLAUDE_CONFIG_DIR má přívěsek prvních 8 znaků sha256 té složky. Čte se
 *            /usr/bin/security jako u Claude Code samotného, jen když je klíčenka povolená
 *            (`keychain`, v testech vypnutá).
 *   jinde    <domov Claude>/.credentials.json
 *
 * Vrací { accessToken, expiresAt } nebo null (nepřihlášeno / nečitelné) – nikdy vymyšlenou hodnotu.
 * `prihlaseniClaudeCodeSDuvodem` vrací navíc důvod, proč přihlášení přečíst nešlo: „nenalezeno“
 * (položka v Klíčence ani soubor nejsou), „pristup“ (macOS přístup ke Klíčence odepřel nebo na
 * povolení čeká) nebo „vypnuto“. Bez důvodu by se selhání tvářilo jako „žádný účet Claude“ a Přehled
 * mlčel, i když vzdálený agent právě pracuje (vlastník 25. 10. 2026).
 *
 * Na macOS se položka hledá nejdřív s účtem uživatele (tak ji zapisuje Claude Code), pak bez účtu
 * (aplikace spuštěná bez proměnné USER nebo položka zapsaná pod jiným jménem) a nakonec v souboru
 * .credentials.json, kam Claude Code ukládá přihlášení, když mu Klíčenka není k dispozici.
 */
export async function prihlaseniClaudeCodeSDuvodem({ sourceHome, claudeConfigDir = '', keychain = false, uzivatel = process.env.USER || '' } = {}, { runImpl = run, cti = fs.promises, jeMac = JE_MAC, systemovyUzivatel = () => { try { return os.userInfo().username; } catch { return ''; } } } = {}) {
  const vyber = (text) => {
    try {
      const o = JSON.parse(text)?.claudeAiOauth;
      if (!o || typeof o.accessToken !== 'string' || !o.accessToken) return null;
      return { accessToken: o.accessToken, expiresAt: Number(o.expiresAt) || 0 };
    } catch { return null; }
  };
  // Organizace účtu (`oauthAccount.organizationUuid` v globálním nastavení Claude Code): události
  // relace z účtu ji chtějí v hlavičce `x-organization-uuid`, stejně jako je čte Claude Code.
  const organizace = async () => {
    try {
      const soubor = claudeConfigDir ? path.join(claudeConfigDir, '.claude.json') : path.join(sourceHome, '.claude.json');
      const id = JSON.parse(await cti.readFile(soubor, 'utf8'))?.oauthAccount?.organizationUuid;
      return typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id) ? id : '';
    } catch { return ''; }
  };
  const sOrganizaci = async (p) => (p ? { ...p, orgUuid: await organizace() } : null);
  const zeSouboru = async () => {
    const slozka = claudeConfigDir || path.join(sourceHome, '.claude');
    try { return await sOrganizaci(vyber(await cti.readFile(path.join(slozka, '.credentials.json'), 'utf8'))); } catch { return null; }
  };
  if (jeMac) {
    let duvod = keychain ? 'nenalezeno' : 'vypnuto';
    if (keychain) {
      const pripona = claudeConfigDir ? `-${crypto.createHash('sha256').update(claudeConfigDir.normalize('NFC')).digest('hex').slice(0, 8)}` : '';
      const sluzba = `Claude Code-credentials${pripona}`;
      const jmena = [...new Set([uzivatel, systemovyUzivatel()])].filter((x) => /^[a-zA-Z0-9._-]+$/.test(x || ''));
      // Bez účtu se hledá jen tehdy, když s ním položka nalezena nebyla (kód 44), ne po odepření.
      const pokusy = [...jmena.map((u) => ['find-generic-password', '-a', u, '-w', '-s', sluzba]), ['find-generic-password', '-w', '-s', sluzba]];
      for (const args of pokusy) {
        const r = await runImpl('/usr/bin/security', args, { timeout: 5000 });
        if (r?.ok) {
          const p = await sOrganizaci(vyber(String(r.stdout || '').trim()));
          if (p) return { p, duvod: '' };
          continue;
        }
        // 44 = errSecItemNotFound; cokoli jiného (odepřeno, zamčeno, vypršel čas na povolení) je přístup.
        if (r?.code !== 44) { duvod = 'pristup'; break; }
      }
    }
    const p = await zeSouboru();
    return p ? { p, duvod: '' } : { p: null, duvod };
  }
  const p = await zeSouboru();
  return p ? { p, duvod: '' } : { p: null, duvod: 'nenalezeno' };
}
export async function prihlaseniClaudeCode(volby, zavislosti) {
  return (await prihlaseniClaudeCodeSDuvodem(volby, zavislosti)).p;
}

// Aplikace ChatGPT pro Mac (com.openai.chat) si chaty ukládá zašifrované, takže z disku nejde
// poznat ani název, ani jestli právě odpovídá. Spolehlivý zdroj je její okno přes Zpřístupnění
// macOS (System Events): název okna a probíhající odpověď poznaná podle ukazatele průběhu (bez
// ohledu na jazyk) nebo tlačítka Stop/Zastavit. Skript je pevný, nic zvenku se do něj nevkládá;
// čte jen popisky ovládacích prvků, ne text konverzace. Bez povolení vrací `povoleni` – nikdy
// „nic neběží“. Jen macOS; jinde `nepodporovano`.
const SKRIPT_CHATGPT = `function run() {
  const se = Application('System Events');
  const ps = se.applicationProcesses.whose({ bundleIdentifier: 'com.openai.chat' })();
  if (!ps.length) return JSON.stringify({ stav: 'nebezi' });
  const okna = [];
  let seznam = [];
  try { seznam = ps[0].windows(); } catch (e) { return JSON.stringify({ stav: 'povoleni' }); }
  for (const w of seznam.slice(0, 4)) {
    let nazev = '';
    try { nazev = String(w.name() || ''); } catch (e) {}
    const bezi = [];
    let stop = false;
    let prvky = [];
    try { prvky = w.entireContents(); } catch (e) {}
    for (const e of prvky.slice(0, 6000)) {
      let role = '';
      try { role = e.role(); } catch (x) { continue; }
      if (role === 'AXProgressIndicator' || role === 'AXBusyIndicator') {
        let text = '';
        try {
          const rodic = e.attributes.byName('AXParent').value();
          for (const t of rodic.staticTexts()) { const v = t.value() || t.name(); if (v) { text = String(v); break; } }
        } catch (x) {}
        bezi.push(text);
      } else if (role === 'AXButton') {
        let d = '';
        try { d = [e.description(), e.name()].filter(Boolean).join(' '); } catch (x) {}
        if (/^\\s*(stop|zastavit)/i.test(d)) stop = true;
      }
    }
    okna.push({ nazev, bezi, stop });
  }
  return JSON.stringify({ stav: 'ok', okna });
}`;
const text = (v, max = 200) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');
export function prectiOknaChatGPT(r) {
  if (!r?.ok) {
    const chyba = `${r?.stderr || ''}`;
    // -1743: Agenteeq nesmí ovládat System Events; -1719 / -25211: nemá Zpřístupnění.
    return /-1743|-1719|-25211|assistive|not allowed|není povolen|nemá povolen/i.test(chyba) ? { stav: 'povoleni' } : { stav: 'chyba' };
  }
  let j;
  try { j = JSON.parse(String(r.stdout || '').trim()); } catch { return { stav: 'chyba' }; }
  if (j?.stav === 'nebezi' || j?.stav === 'povoleni') return { stav: j.stav };
  if (j?.stav !== 'ok' || !Array.isArray(j.okna)) return { stav: 'chyba' };
  return {
    stav: 'ok',
    okna: j.okna.slice(0, 4).map((o) => ({
      nazev: text(o?.nazev),
      bezi: Array.isArray(o?.bezi) ? o.bezi.slice(0, 20).map((t) => text(t)) : [],
      stop: o?.stop === true,
    })),
  };
}
export async function oknaChatGPT({ runImpl = run, jeMac = JE_MAC } = {}) {
  if (!jeMac) return { stav: 'nepodporovano' };
  return prectiOknaChatGPT(await runImpl('/usr/bin/osascript', ['-l', 'JavaScript', '-e', SKRIPT_CHATGPT], { timeout: 8000 }));
}
// Nastavení systému → Soukromí a zabezpečení → Zpřístupnění.
export const NASTAVENI_ZPRISTUPNENI = JE_MAC ? 'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility' : '';
