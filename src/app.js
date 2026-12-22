import os from 'node:os';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadConfig, VERSION, EXTENSION_DIR, ROOT_DIR } from './config.js';
import { syncExtension } from './extension-install.js';
import { DataStore, EXTENSION_ORIGIN, EXTENSION_INSTALLATION_ID, EXTENSION_INSTALLATIONS_MAX } from './datastore.js';
import { Store } from './store.js';
import { AlertEngine } from './alerts.js';
import { createNotifier } from './notify.js';
import { createDetekce } from './detekce.js';
import { nalezeneNastroje } from './objev.js';
import { createRozhodnuti } from './rozhodnuti.js';
import { createHistorie } from './historie.js';
import { createSecrets } from './secrets.js';
import { spendSummary, spendCsv, SERVICES, KINDS, CURRENCIES, convert, monthKey } from './spend.js';
import { createRateFeed, rateInfo } from './rates.js';
import { readClaudeAccount, claudePlanFromAccount, describePlan, subscriptionPortfolio } from './subscriptions.js';
import { claudeIdentity, observeAccount, readCodexAccount, zapisUcetProfilu } from './provider-accounts.js';
import { createClaudeProfily } from './claude-profil.js';
import { claudeSettingsPath, hookHeadersPath, hooksStatus } from './hooks-installer.js';
import { run, debounce, clip, uid, HOUR } from './util.js';
import { repoInfo, createWorktree, workDiff, acceptWork, discardWork, cleanupWork, slugify } from './git.js';
import { pushEntry, touch } from './model.js';
import { createClaudeCodeConnector, korenyClaudeCode, STATUS_WINDOWS } from './connectors/claude-code.js';
import { createCodexConnector, domovyCodexu } from './connectors/codex.js';
import { createCodexAppThreadsConnector } from './connectors/codex-app-threads.js';
import { createCodexCloudConnector } from './connectors/codex-cloud.js';
import { najdiKonverzace, vetaOdpovedi } from './pomocnik.js';
import { createCursorConnector } from './connectors/cursor.js';
import { createGeminiFamilyConnector } from './connectors/gemini-family.js';
import { createCopilotCliConnector, createVsCodeCopilotConnector } from './connectors/copilot.js';
import { createWebConnector, WEB_SITES } from './connectors/web.js';
import { createCloudBillingConnector } from './connectors/cloud-billing.js';
import { createClaudeDesktopCodeConnector } from './connectors/claude-desktop-code.js';
import { createChatGptAppConnector } from './connectors/chatgpt-app.js';
import { createClaudeDesktopUsageConnector } from './connectors/claude-desktop-usage.js';
import { createProcessesConnector, sdilenyVypis } from './connectors/processes.js';
import { createLocalAgentsConnector } from './connectors/local-agents.js';
import { detectApps, openTargets, planOpen, executeOpen, planRuntimeFocus, RUNTIME_APPS, ALL_APPS, copyToClipboard } from './openers.js';
import { migrateLegacyData } from './migrate.js';
import { createOllamaClient } from './ollama.js';
import { RunManager } from './runs.js';
import { createLocalChat } from './local-chat.js';
import { createLanAccess } from './lan.js';
import { createPush } from './push.js';
import { detectTunnels, remoteAdvice, remoteUrl } from './tunnel.js';
import { AGENT_TYPES, MAX_AGENTS, normalizeAgent, probeAgent } from './custom-agents.js';
import { appInstalled, prostrediProfilu, oknoDoPopredi, otevritVProhlizeciSRozsirenim, idRozbalenehoRozsireni, SYSTEM, POCITAC } from './platform.js';
import { detectLaunchEnv, findCodexBinary, launchTargets, planLaunch, writePromptFile, promptFilePath, MODES, PROMPT_MAX } from './launcher.js';
import { verifyLicense } from './license.js';
import { PLANS, PAID_FEATURES, planOf, canUse } from './plans.js';
import { createUcet } from './ucet.js';
import { createNapojeni } from './napojeni.js';
import { createBeziciAgenti, AGENTI as AGENTI_PROCESU, PROMENNE_DOMOVA, jeProcesovyId } from './bezici-agenti.js';
import { createKonecProcesu } from './konec-procesu.js';
import { planOdpovedi, lzeOdpovedet, beziVeSlozce, oknoKonverzace } from './odpoved.js';
import { spustPrihlaseni, prostrediPro } from './prihlaseni.js';
import { adresaObchodu, CHROME_WEB_STORE_URL } from '../public/js/obchod.js';
import { createCloudSync, utrataPoMesicich } from './cloud-sync.js';
import { resolveProject, snapshotOf, projectsPayload, validateProject, assignSessions, deleteProject, reorderProjects, projectCsv, projectMonthTokens as mesicniTokenyProjektu, COVER_PRESETS, MEDIA_FILE, TEAM_AGENTS } from './projects.js';
import { installLaunchAgent, uninstallLaunchAgent, isLaunchAgentInstalled } from './launch-agent.js';
import { fullUserName, prihlaseniClaudeCodeSDuvodem } from './platform.js';
import { ui } from './texty.js';
import { ze } from '../public/js/predlozky.js';
import { UpdateService, compareVersions } from './updates.js';
import { prehledProRozsireni } from './prehled-rozsireni.js';
import { watchExactFile } from './watch.js';

export const BIN_PATH = path.join(ROOT_DIR, 'bin', 'agenteeq.mjs');
export const DIST_DIR = path.join(ROOT_DIR, 'dist');
// Bez licence Pro je možné mít tolik aktivních projektů – platí jen, když je `projectsUnlimited` v PAID_FEATURES.
export const FREE_PROJECT_LIMIT = 3;
const DRY_BINS = { claude: '/usr/local/bin/claude', codex: '/usr/local/bin/codex' };
// Přihlášení „nanečisto“ (AGENTEEQ_OPEN=dry): běží, dokud ho nic nezastaví, a nic nevypíše.
const PRIHLASENI_NASUCHO = Object.freeze({ ok: true, dry: true, odkaz: () => null, chceKod: () => false, posliKod: () => false, zastav() {}, bezi: () => true, vystup: () => '' });

// `scripts/build-macos.mjs` ukládá hotový instalační ZIP do `dist/Agenteeq-<verze>-macOS-<arch>.zip`.
// Server odvozuje přesný název sám (verze z package.json, architektura procesu) – nikdy z požadavku klienta.
export async function findInstallPackage(distDir = DIST_DIR, version = VERSION, arch = process.arch) {
  const name = `Agenteeq-${version}-macOS-${arch}.zip`;
  const file = path.join(distDir, name);
  try {
    const st = await fsp.stat(file);
    if (!st.isFile()) return null;
    return { name, path: file, size: st.size, createdAt: Math.round(st.birthtimeMs || st.mtimeMs), version, arch };
  } catch {
    return null;
  }
}
const HOME_HIDDEN = new Set(['Library']);
const hashToken = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');

export async function createApp(config = loadConfig(), { licensePublicKey, distDir = DIST_DIR, tunnelDetector = detectTunnels, networkInterfaces, installed: installedOverride, hostIdentity, napojeniRun, vypisProcesu, updateService, updateFetch, codexAccountReader = readCodexAccount, claudeCloud, claudeProfily } = {}) {
  // Cesta, kterou má uživatel vybrat v Chromu. Do startu ukazuje na složku v balíčku, pak na kopii.
  let extensionPath = EXTENSION_DIR;
  try {
    const m = await migrateLegacyData({ dataDir: config.dataDir, legacyDirs: config.legacyDataDirs });
    if (m.migrated && !config.quiet) console.log(`Agenteeq: data převzata z ${m.from}`);
  } catch (err) {
    console.error('Agenteeq: převzetí dat ze staré složky selhalo:', err.message);
  }
  const datastore = new DataStore(config.dataDir);
  await datastore.load();
  const updates = updateService || new UpdateService({ version: VERSION, dataDir: config.dataDir, enabled: config.cloudFetch, channel: datastore.data.settings.updateChannel, ...(updateFetch ? { fetchImpl: updateFetch } : {}) });
  const store = new Store({ config, datastore });
  // Průběh stahování aktualizace jde do rozhraní stejnou cestou jako ostatní stav aktualizací.
  updates.onProgress = (value) => { if (store.ready) store.emit('updates', value); };
  const historie = createHistorie({ dataDir: config.dataDir, windowDays: config.windowDays });
  await historie.load();
  const secrets = createSecrets({ keychain: config.keychain });
  const klicenkaClaude = () => Boolean(config.keychain) && datastore.data.claudeKlicenka?.povoleno === true;
  const notifier = createNotifier({ enabled: config.nativeNotify });
  const alerts = new AlertEngine({
    store,
    datastore,
    notifier,
    projectNotify: (s) => (s.projectId ? datastore.data.projects.items.find((p) => p.id === s.projectId)?.settings.notify : null) || 'all',
  });
  // Prohlídka a snímky na web nesmí prozradit jméno majitele počítače ani název Macu.
  // `system` řídí v rozhraní „tento Mac“ proti „tento počítač“ a ⌘ proti Ctrl (public/js/system.js).
  const host = { name: os.hostname().replace(/\.local$/, ''), user: os.userInfo().username, fullName: '', home: config.sourceHome, system: SYSTEM, ...hostIdentity };
  const log = (...args) => { if (!config.quiet) console.log(...args); };
  const dry = config.openMode === 'dry';

  // Účet Agenteeq (přihlášení přes Google). Adresa se otevírá v prohlížeči stejně jako odkazy
  // z konverzací – přes plán „open“, v testech jen nanečisto.
  // Stav účtu nese i stav synchronizace souhrnů – rozhraní je ukazuje v jedné kartě.
  const ucetStav = () => ({ ...ucet.status(), sync: cloudSync.status() });
  let posledniStavUctu = '';
  const ucet = createUcet({
    config,
    secrets,
    emit: (stav) => {
      store.emit('ucet', { ...stav, sync: cloudSync.status() });
      // Ověření přihlášení se po výpadku (síť, zamčená Klíčenka po startu) samo vrátilo: souhrny se
      // pošlou hned, ne až s dalším pětiminutovým kolem – web jinak zbytečně ukazuje stará čísla.
      const predtim = posledniStavUctu;
      posledniStavUctu = stav.stav;
      if (stav.stav === 'prihlaseno' && predtim === 'nedostupne' && stav.udalost !== 'prihlaseno') {
        cloudSync.nactiVolbu().then(() => cloudSync.synchronizuj()).catch(() => {});
      }
      // Přihlášení přes Google synchronizaci souhrnů zapne – to, co se posílá, stojí u tlačítka
      // přihlášení (docs/ACCOUNTS.md). Vypnout ji jde jedním přepínačem v kartě účtu.
      if (stav.udalost === 'prihlaseno') {
        cloudSync.zapnoutPoPrihlaseni().catch(() => {});
        // Přihlášením si člověk vybral svou identitu z Googlu: profil v panelu ukáže jeho fotku
        // místo dříve vylosovaného obrázku (klepnutím se k obrázku vrátí).
        if (datastore.data.settings.avatar != null) {
          datastore.data.settings.avatar = null;
          datastore.save();
          store.emit('settings', datastore.data.settings);
        }
      }
    },
    open: (url) => executeOpen({ kind: 'open', args: [url], label: ui('prohlížeč') }, { dry }),
  });
  // Synchronizace souhrnů do účtu (src/cloud-sync.js): jen čísla; zapíná ji přihlášení.
  const cloudSync = createCloudSync({
    config,
    ucet,
    datastore,
    verze: VERSION,
    emit: () => store.emit('ucet', ucetStav()),
    zdroje: {
      sessions: () => store.list(),
      limity: () => store.limitList(),
      konektory: () => connectorList(),
      // Měsíce, které útrata počítá – synchronizace v nich z účtu uklidí řádky, které by už neposlala.
      mesiceUtraty: () => spend().months.map((m) => m.key),
      utrata: () => {
        const sp = datastore.data.spend;
        const mesice = spend().months.map((m) => m.key);
        const zaznamy = connectors['cloud-billing'].autoEntries();
        return utrataPoMesicich(zaznamy, { mesice, prevod: (e) => convert(e.amount, e.currency, sp), mena: sp.currency || 'CZK' });
      },
      // Služby s klíčem, jejichž náklady se nepodařilo načíst – jejich řádky v účtu se nemažou.
      utrataNezjistena: () => connectors['cloud-billing'].failedServices(),
    },
  });

  // Po přihlášení v prohlížeči se vrátí do popředí okno Agenteeq – jen desktopová aplikace, jinde
  // (Terminál, telefon) žádné okno k vrácení není.
  async function vratOkno() {
    const prikaz = config.desktop && config.openMode === 'exec' ? oknoDoPopredi() : null;
    if (!prikaz) return { ok: false };
    const r = await run(prikaz.cmd, prikaz.args, { timeout: 8000 });
    return { ok: r.ok };
  }

  const ollama = createOllamaClient({ baseUrl: config.ollamaUrl });
  const localChat = createLocalChat({ store, ollama });
  // Stav tunelů (Tailscale / Cloudflare / ngrok). Deklarovaný takhle vysoko schválně: čte ho
  // i přístup z telefonu níž, a `let` v dočasné mrtvé zóně by při čtení shodil celý start.
  let tunely = { at: 0, list: [], advice: null };

  // Jméno Macu v MagicDNS bere přístup z telefonu z detekce Tailscale (tunnelsPayload) – aby
  // adresa mac.tailnet.ts.net prošla kontrolou hlavičky Host. Když MagicDNS zapnutý není,
  // zůstane prázdné a pracuje se s adresou 100.x; nic se nedomýšlí.
  const lan = createLanAccess({
    datastore,
    config,
    tailscaleName: () => tunely.list.find((t) => t.id === 'tailscale' && t.running)?.url || '',
    tailscaleIps: () => tunely.list.find((t) => t.id === 'tailscale' && t.running)?.ips || [],
    ...(networkInterfaces ? { interfaces: networkInterfaces } : {}),
    onAuthorizationChange: () => store.emit('remote:authorization'),
    onListen: (s) => log(`Agenteeq: přístup z telefonu je zapnutý na ${[s.enabled && s.url, s.tailscale.enabled && s.tailscale.url].filter(Boolean).join(' a ')}`),
  });
  // Upozornění na telefon: odběry patří spárovaným zařízením, odpárováním zaniknou.
  const push = createPush({ datastore, zarizeni: () => lan.idZarizeni() });
  alerts.doTelefonu = (zprava) => push.posliVsem(zprava);
  // Pomocník (src/pomocnik.js): hledá v konverzacích přehledu i v přepisech na disku tohoto
  // počítače. Telefon dostane jen to, co vidí v přehledu – přepisy mu nepatří (remote-scope).
  async function pomocnik({ dotaz, smiPrepisy = true }) {
    const text = String(dotaz || '').trim().slice(0, 500);
    if (!text) return { status: 400, error: ui('Napiš, co hledáš.') };
    const koreny = [
      ...korenyClaudeCode({ home: config.sourceHome, configDir: config.claudeConfigDir }).map((cesta) => ({ cesta, app: 'Claude Code' })),
      ...domovyCodexu({ home: config.sourceHome, codexHome: config.codexHome }).map((d) => ({ cesta: path.join(d, 'sessions'), app: 'Codex' })),
    ];
    const v = await najdiKonverzace({ dotaz: text, sessions: store.list(), koreny, smiPrepisy });
    return { zamer: v.rozbor.zamer, rozbor: { slova: v.rozbor.slova, vzory: v.rozbor.vzory, aplikace: v.rozbor.aplikace, okno: v.rozbor.okno }, veta: vetaOdpovedi(v), vysledky: v.vysledky, prohledano: v.prohledano, nedokonceno: v.nedokonceno };
  }

  const runs = new RunManager({
    dataDir: config.dataDir,
    onChange: (_list, run) => {
      if (run?.status === 'failed') recordRunFailure(run);
      if (store.ready) store.emit('runs', runsPayload());
    },
  });
  const failedRuns = new Set();

  // Běh, který skončil chybou, se musí v session ukázat jako „Selhalo“ s důvodem – nikdy jako „Hotovo“.
  function recordRunFailure(run) {
    if (failedRuns.has(run.id)) return;
    failedRuns.add(run.id);
    const rawError = String(run.error || ui('Skončilo s kódem {0}', run.exitCode)).trim();
    // Původní chyba se zkracuje sama, aby rada za ní zůstala celá – a v angličtině šla přeložit.
    const raw = clip(/[.!?]$/.test(rawError) ? rawError : `${rawError}.`, 140);
    let text = raw;
    if (/authenticat|oauth|log ?in|unauthori|401|credential/i.test(raw)) {
      text = ui('{0} Přihlas se znovu tlačítkem Napojit v Nastavení → Propojení (otevře se v prohlížeči).', raw);
    } else if (/limit|quota|rate/i.test(raw)) {
      text = ui('{0} Nejspíš vyčerpaný limit předplatného.', raw);
    }
    const now = run.endedAt || Date.now();
    const [connector, localId] = run.sessionId ? [run.sessionId.split(':')[0], run.sessionId.slice(run.sessionId.indexOf(':') + 1)] : ['launch', run.id];
    const provider = run.agent === 'codex' ? 'openai' : run.agent === 'claude-code' ? 'anthropic' : 'other';
    const s = store.get(`${connector}:${localId}`) || store.ensure({ connector, localId, provider, app: run.label });
    if (!s.cwd && run.cwd) s.cwd = run.cwd;
    if (!s.title && !s.firstPrompt) s.title = run.prompt;
    if (!s.startedAt) s.startedAt = run.startedAt;
    s.running = false;
    s.failure = { text, at: now };
    pushEntry(s, { at: now, role: 'error', text: ui('Spuštění selhalo: {0}', text) });
    touch(s, now);
    store.commit(s, now);
    if (run.projectId && projects().assignments[s.id] === undefined) assignToProject([s.id], run.projectId);
  }
  const projects = () => datastore.data.projects;
  // Složky, ve kterých se pracuje (konverzace, projekty, repozitáře) – pro dovednosti uložené v projektu.
  const slozkyProjektu = () => [
    ...store.list().map((s) => s.cwd),
    ...(datastore.data.projects?.items || []).flatMap((p) => [...(p.folders || []), p.settings?.repo]),
  ].filter(Boolean);
  const worktreeRoot = path.join(config.dataDir, 'worktrees');
  const mediaRoot = path.join(config.dataDir, 'media');

  let apps = {};
  // Poslední výpis procesů pro volbu akce „Terminál“ (src/openers.js#planOpen). Objekt, ne proměnná
  // níž: decorate se může volat dřív, než createApp dojde k výpisu procesů.
  // `shellEnv` = CLAUDE_CONFIG_DIR a CODEX_HOME z přihlašovacího shellu, ve kterém poběží Terminál.
  const procesyProOtevreni = { seznam: null, shellEnv: {} };
  const moznostiOtevreni = (s) => ({ aplikace: config.openApps, bezi: config.processes ? beziVeSlozce(s, procesyProOtevreni.seznam) : null,
    okno: config.processes ? oknoKonverzace(s, procesyProOtevreni.seznam) : null,
    profil: store.get(s.id)?.profil || null, shellEnv: procesyProOtevreni.shellEnv });
  store.decorate = (summary) => {
    summary.open = openTargets(summary, apps, moznostiOtevreni(summary));
    Object.assign(summary, resolveProject(summary, projects(), { worktreeRoot }));
    if (summary.connector === 'local-chat') summary.chat = { available: localChat.has(summary.id) };
  };

  async function openSession(id, target) {
    const s = store.summary(id);
    if (!s) return { status: jeProcesovyId(id) ? 410 : 404, error: jeProcesovyId(id) ? ui('Detekovaný proces už v přehledu není. Pokud vytvořil přepis, najdeš ho mezi agenty.') : ui('Konverzace nenalezena.') };
    // Bez přepisu jde jen přepnout do okna nebo aplikace, ve které proces běží.
    if (s.proces && !(target !== 'folder' && planOpen(s, target, apps, moznostiOtevreni(s)))) return { status: 409, error: ui('Detekovaný proces nemá dostupný přepis ani konverzaci k otevření.') };
    if (config.openMode === 'off') return { status: 422, error: ui('Otevírání odsud tenhle systém neumí.') };
    // Otevřít aplikaci nebo Terminál umí jen macOS; složku a odkaz i Windows.
    if (!config.openApps && (target === 'terminal' || (target === 'app' && !['web', 'codex-cloud'].includes(s.connector)))) {
      return { status: 422, error: target === 'terminal'
        ? ui('Pokračovat v Terminálu umí Agenteeq zatím jen na macOS. Příkaz si můžeš zkopírovat.')
        : ui('Otevřít konverzaci přímo v aplikaci umí Agenteeq zatím jen na macOS.') };
    }
    const plan = planOpen(s, target, apps, moznostiOtevreni(s));
    if (!plan) return { status: 422, error: ui('Tuto akci pro konverzaci nelze provést.') };
    const r = await executeOpen(plan, { dry });
    if (!r.ok) return { status: 502, error: r.error };
    return { ok: true, label: plan.label, ...(r.dry ? { dry: true, plan } : {}) };
  }

  // Je nástroj opravdu nainstalovaný? `null` = zatím nevím (příkazy se hledají přes přihlašovací shell
  // až po startu; v testech a v suchém běhu se nehledá vůbec). Konektory z toho odvozují, jestli smí
  // říct „je nainstalovaný“ — samotná složka s daty to nedokazuje.
  let launchDetected = false;
  const installed = installedOverride || {
    bin: (name) => (launchDetected ? Boolean(launchEnv.bins?.[name]) : null),
    app: (names) => (config.openMode === 'exec' ? appInstalled(names, config.sourceHome) : null),
  };
  const ctx = {
    config, store, datastore, secrets, installed,
    // Admin API po obnově mění útratu i spotřebu tokenů organizace (integrations.cloud), proto se
    // pošlou obě – jinak by Nastavení a Statistiky ukazovaly tokeny z předchozího načtení.
    onSpendChanged: () => {
      spendChanged();
      if (store.ready) integrations().then((v) => store.emit('integrations', v)).catch(() => {});
    },
    extensionRecord: () => datastore.data.extension,
    codexCloudBin: () => dry ? null : launchEnv.bins?.codex || findCodexBinary(config.sourceHome),
    // Všechny známé domovy Codexu: každý CODEX_HOME může být přihlášený k jinému účtu.
    codexHomes: () => [...new Set([launchEnv.env?.CODEX_HOME || config.codexHome || path.join(config.sourceHome, '.codex'),
      ...connectors.codex.domovy()].map((d) => path.resolve(d)))].slice(0, 8),
  };
  const list = [
    createClaudeCodeConnector(ctx),
    createCodexConnector(ctx),
    createCodexAppThreadsConnector(ctx),
    createCodexCloudConnector({ ...ctx, bin: ctx.codexCloudBin, homes: ctx.codexHomes, ucetDomova: (home) => connectors.codex.ucetDomova(home) }),
    createCursorConnector(ctx),
    createCopilotCliConnector(ctx),
    createVsCodeCopilotConnector(ctx),
    createGeminiFamilyConnector(ctx, { id: 'gemini-cli', name: 'Gemini CLI', dir: '.gemini', provider: 'google', app: 'Gemini CLI', bin: 'gemini' }),
    createGeminiFamilyConnector(ctx, { id: 'qwen-code', name: 'Qwen Code', dir: '.qwen', provider: 'alibaba', app: 'Qwen Code', bin: 'qwen', format: 'qwen' }),
    createWebConnector(ctx),
    createCloudBillingConnector(ctx),
    createClaudeDesktopUsageConnector(ctx),
    createClaudeDesktopCodeConnector({ ...ctx, claudeCloud: { klicenka: () => klicenkaClaude(), ...claudeCloud } }),
    createChatGptAppConnector({ ...ctx, povoleno: () => Boolean(datastore.data.chatgptApp?.zapnuto) }),
  ];
  // Pojistka proti přehlédnutému agentovi (src/bezici-agenti.js): běžící proces bez konverzace se
  // ukáže sám. Proměnná domova z jeho prostředí (CLAUDE_CONFIG_DIR, CODEX_HOME) přidá konektoru kořen,
  // který aplikace spuštěná z Finderu jinak nevidí – přepis se pak najde a proces se spáruje.
  const bezici = createBeziciAgenti({ store });
  // Konverzace, jejíž proces skončil uprostřed tahu, už nepracuje (src/konec-procesu.js). Proces běhu
  // z Agenteeq eviduje běh sám; před rozhodnutím se přepisy přečtou znovu, ať má přednost řádný konec tahu.
  const konecProcesu = createKonecProcesu({
    store,
    behy: () => runs.list(),
    obnov: (ids) => Promise.all(ids.map((id) => connectors[id]?.scan())),
  });
  // Poslední výpis procesů agentů – podle něj se pozná, že konverzace neběží v otevřeném Terminálu
  // (odpověď z aplikace, src/odpoved.js). null = výpis zatím nebyl nebo se nepodařil.
  let posledniProcesy = null;
  async function beziciAgenti(procesy) {
    posledniProcesy = Array.isArray(procesy) ? procesy.map((p) => ({ pid: p.pid, runtime: p.runtime, cwd: p.cwd, aplikace: p.aplikace, tty: p.tty })) : null;
    procesyProOtevreni.seznam = posledniProcesy;
    let newClaudeProfile = false;
    for (const p of procesy || []) {
      const domov = AGENTI_PROCESU[p.runtime]?.domov && p.env?.[AGENTI_PROCESU[p.runtime].domov];
      if (!domov || !path.isAbsolute(domov)) continue;
      if (p.runtime === 'claude-code') newClaudeProfile = await connectors['claude-code']?.pridejKoren(path.join(domov, 'projects')) || newClaudeProfile;
      if (p.runtime === 'codex') await connectors.codex?.pridejDomov(domov);
    }
    if (newClaudeProfile) refreshSubscriptions().catch(() => {});
    bezici.upravit(procesy);
    // Běží agent, ke kterému se nenašel přepis: jeho kořen možná právě vznikl (první spuštění nástroje
    // založí ~/.claude i projects/ najednou a strážce nad neexistujícím rodičem hlídat nemohl).
    // Sledování se zkusí hned, ne až za 5 s – jinak by agent do té doby visel jen jako proces.
    if (bezici.pocet()) for (const id of ['claude-code', 'codex']) connectors[id]?.zkusKoreny?.();
    await konecProcesu.upravit(procesy);
  }
  if (config.processes) {
    // `vypisProcesu` podstrkují jen testy: omezí skutečný výpis na své procesy (test/helpers.mjs#jenProcesy).
    // Sdílený výpis nesmí být starší než jeden průchod – jinak by kratší AGENTEEQ_PROCESS_MS nic neznamenal
    // a skončený agent by visel až 4 s. Výchozích 5 s průchodu platnost 4 s nemění.
    const vypis = sdilenyVypis(vypisProcesu, config.processIntervalMs < 4000 ? config.processIntervalMs / 2 : 4000);
    // Když se výpis procesů změní z „zjištěno“ na „nepodařilo se“ (nebo zpět), přepočtou se hned i lokální
    // agenti, kteří jinak procházejí po 10 s – ať ani jejich seznam mezitím nehlásí „nic neběží“.
    const zmenaVypisu = () => { ohlasKonektory(); connectors['local-agents']?.scan().catch(() => {}); };
    list.push(createProcessesConnector({ ...ctx, ollama, procesy: vypis, promenne: PROMENNE_DOMOVA, onAgenti: (procesy) => beziciAgenti(procesy).catch(() => {}), onStav: zmenaVypisu }));
    // Detektor všeho ostatního, co na Macu běží jako AI agent – včetně vlastních a neznámých modelů.
    list.push(createLocalAgentsConnector({ ...ctx, procesy: vypis, onDetect: (found) => store.setLocalAgents(found), onStav: () => ohlasKonektory() }));
  }
  const connectors = Object.fromEntries(list.map((c) => [c.id, c]));

  // Počet u konektorů se sessions = sessions viditelné v okně sledování (ne počet souborů na disku).
  const SESSION_CONNECTORS = new Set(['claude-code', 'claude-desktop-code', 'codex', 'codex-cloud', 'cursor', 'copilot-cli', 'vscode-copilot', 'gemini-cli', 'qwen-code', 'web', 'chatgpt-app']);

  // Detekce agentů v činnosti: oznámí nástroj, o kterém Agenteeq zatím nic neví (src/detekce.js).
  // `connectorList` je deklarace funkce, takže tady už existuje.
  const detekce = createDetekce({
    store, datastore, alerts, notifier,
    pripojene: () => new Set(connectorList().filter((c) => c.state === 'connected').map((c) => c.id)),
  });

  // Rozhodnutí agenta přímo v Agenteeq (src/rozhodnuti.js): jen když je okno vidět a funkce zapnutá.
  const rozhodnuti = createRozhodnuti({
    emit: (l) => store.emit('rozhodnuti', l),
    zapnuto: () => datastore.data.settings?.notifications?.rozhodnuti !== false,
    videt: () => detekce.videt(),
  });

  function connectorList() {
    const visible = store.list();
    return list.map((c) => {
      let status;
      try { status = c.status(); } catch (err) { status = { state: 'error', detail: err.message }; }
      if (SESSION_CONNECTORS.has(c.id)) {
        const count = visible.filter((s) => s.connector === c.id).length;
        status = { ...status, count };
        if (status.state === 'connected' && c.id !== 'web') {
          // Tvar podle počtu je celý text (src/texty.js): „1 konverzace“ se v angličtině liší od „2 konverzace“.
          const days = config.windowDays;
          const pocet = count === 1 ? ui('1 konverzace s aktivitou za {0} dní.', days) : count > 1 && count < 5 ? ui('{0} konverzace s aktivitou za {1} dní.', count, days) : ui('{0} konverzací s aktivitou za {1} dní.', count, days);
          status.detail = status.hooksActive ? ui('{0} Propojení je aktivní.', pocet) : pocet;
        }
      }
      return { id: c.id, name: c.name, provider: c.provider, kind: c.kind, verified: c.verified, source: c.source, description: c.description, ...status };
    });
  }

  // Předplatné zjištěné z tohoto Macu (Claude z účtu Claude Code, ChatGPT z plánu, který hlásí Codex).
  let claudeAccounts = [];
  let codexAccounts = [];
  let claudeAuth = { loggedIn: null, checkedAt: 0 };
  const claudeAccountWatchers = new Map();
  const codexAccountWatchers = new Map();
  let subscriptionJson = '';
  let subscriptionRefreshGeneration = 0;
  let subscriptionAuthGeneration = 0;
  // Plán a účet Claude živě ze serveru Anthropicu, pro každý profil Claude Code zvlášť (src/claude-profil.js).
  // Síťová funkce: vypnutá s config.cloudFetch a v testech (dry), pokud ji test sám nepodstrčí.
  const profilyClaude = claudeProfily || (config.cloudFetch && !dry ? createClaudeProfily({ config,
    cist: async (configDir) => (await prihlaseniClaudeCodeSDuvodem({ ...config, keychain: klicenkaClaude(), claudeConfigDir: configDir })).p }) : null);
  // Svolení ke Klíčence (Útrata, Nastavení → Soukromí). Udělení i odebrání hned zapomene uložená
  // přihlášení a znovu načte plán, limity i agenty v cloudu – dotaz macOS přijde jako odpověď na klik.
  async function povolKlicenkuClaude(povolit) {
    datastore.data.claudeKlicenka = { povoleno: povolit === true };
    datastore.save();
    profilyClaude?.reset?.();
    await connectors['claude-desktop-code']?.scan?.(true);
    await refreshSubscriptions();
    spendChanged();
    return { claudeKlicenka: stavKlicenky() };
  }
  const stavKlicenky = () => ({ potreba: Boolean(config.keychain), povoleno: klicenkaClaude() });
  const rateFeed = createRateFeed({ spend: () => datastore.data.spend, save: () => datastore.save(), changed: () => spendChanged(), enabled: config.cloudFetch && !dry });
  async function refreshSubscriptions() {
    const generation = ++subscriptionRefreshGeneration;
    // Samotný starý ~/.claude.json nestačí: po odhlášení může na disku zůstat. Plán přijmeme
    // jen z právě ověřeného přihlášení – odpovědi serveru Anthropicu, nebo `claude auth status --json`.
    const codexHomes = [...new Set([config.codexHome || path.join(config.sourceHome, '.codex'), ...connectors.codex.domovy()])].slice(0, 8);
    for (const home of codexHomes) if (!codexAccountWatchers.has(home)) {
      codexAccountWatchers.set(home, watchExactFile(path.join(home, 'auth.json'), () => refreshSubscriptions().catch(() => {}), { retryMs: 1000 }));
    }
    const claudeHomes = [...new Set([config.sourceHome, ...connectors['claude-code'].koreny()
      .filter((root) => path.basename(root) === 'projects').map((root) => path.dirname(root))])].slice(0, 8);
    for (const home of claudeHomes) if (!claudeAccountWatchers.has(home)) {
      claudeAccountWatchers.set(home, watchExactFile(path.join(home, '.claude.json'), () => refreshSubscriptions().catch(() => {}), { retryMs: 1000 }));
    }
    const [claudeProfiles, codexResults] = await Promise.all([
      Promise.all(claudeHomes.map(async (home) => {
        // Výchozí profil (~/.claude.json) a každý CLAUDE_CONFIG_DIR, který má vlastní .claude.json.
        const vychozi = home === config.sourceHome;
        if (!vychozi) {
          try { await fsp.access(path.join(home, '.claude.json')); } catch { return { home, loggedIn: null, account: null }; }
        }
        // 1) Server Anthropicu: aktuální účet a plán, stejně jako je čte Claude Code. Nepotřebuje
        //    samostatné CLI, takže funguje i s Claude Code jen uvnitř Claude Desktop.
        if (profilyClaude) {
          const zivy = await profilyClaude.nacti(vychozi ? '' : home).catch(() => null);
          if (zivy?.stav === 'ok') {
            const mistni = await readClaudeAccount(home).catch(() => null);
            const stejny = mistni?.accountUuid === zivy.ucet.accountUuid;
            // Vytížení 5 h / týden téhož účtu: přesné měření serveru, i když žádný agent neběží.
            const vyuziti = zivy.zCache ? null : await profilyClaude.vyuziti?.(vychozi ? '' : home).catch(() => null);
            return { home, loggedIn: true, vyuziti, account: { ...zivy.ucet, overenoNaServeru: true,
              ...(stejny && mistni.subscriptionCreatedAt ? { subscriptionCreatedAt: mistni.subscriptionCreatedAt } : {}) } };
          }
        }
        // 2) Záloha: `claude auth status` samostatného CLI potvrdí přihlášení, plán z ~/.claude.json.
        if (!launchEnv.bins?.claude) return { home, loggedIn: null, account: null };
        const env = prostrediPro(launchEnv.bins.claude, { ...process.env, HOME: config.sourceHome });
        // The default CLI profile and each CLAUDE_CONFIG_DIR must be authenticated in their
        // own environment. A global auth check can otherwise authorize the wrong account file.
        if (vychozi) delete env.CLAUDE_CONFIG_DIR;
        else env.CLAUDE_CONFIG_DIR = home;
        try {
          const result = await (napojeniRun || run)(launchEnv.bins.claude, ['auth', 'status', '--json'], { timeout: 10000, env });
          if (result?.ok === false) return { home, loggedIn: null, account: null };
          const status = JSON.parse(result.stdout);
          if (typeof status.loggedIn !== 'boolean') return { home, loggedIn: null, account: null };
          return { home, loggedIn: status.loggedIn,
            account: status.loggedIn ? await readClaudeAccount(home) : null };
        } catch { return { home, loggedIn: null, account: null }; }
      })),
      (launchEnv.bins?.codex || codexAccountReader !== readCodexAccount
        ? Promise.all(codexHomes.map((home) => codexAccountReader(launchEnv.bins?.codex, { home }).catch(() => null)))
        : Promise.resolve([])),
    ]);
    if (generation !== subscriptionRefreshGeneration) return;
    const loggedIn = claudeProfiles.some((profile) => profile.loggedIn === true) ? true
      : claudeProfiles.some((profile) => profile.loggedIn === false) ? false : null;
    const authChanged = claudeAuth.loggedIn !== loggedIn;
    const authGeneration = authChanged ? ++subscriptionAuthGeneration : subscriptionAuthGeneration;
    claudeAuth = { loggedIn, checkedAt: Date.now() };
    const before = JSON.stringify([claudeAccounts, codexAccounts]);
    // Účet bez stabilního accountUuid nelze bezpečně odlišit od jiné licence.
    // Neoznačujeme jej jako aktivní ověřenou licenci ani mu nepřiřazujeme kvóty.
    const authenticatedClaudeProfiles = claudeProfiles.filter((item) => item?.account)
      .map(({ home, account }) => ({ home, accountId: claudeIdentity(account), plan: claudePlanFromAccount(account) }))
      .filter((item) => item.accountId);
    const mereno = Date.now();
    for (const { account, vyuziti } of claudeProfiles) {
      const accountId = vyuziti && claudeIdentity(account);
      if (!accountId) continue;
      for (const key of ['five_hour', 'seven_day']) {
        const w = vyuziti[key];
        if (!w || (w.resetsAt && w.resetsAt <= mereno)) continue;
        const def = STATUS_WINDOWS[key];
        store.setLimit({ id: `${def.id}:${accountId}`, accountId, provider: 'anthropic', app: 'Claude', label: def.label,
          usedPercent: w.usedPercent, windowMinutes: def.minutes, resetsAt: w.resetsAt, reached: w.usedPercent >= 100,
          plan: null, text: '', at: mereno, source: 'account-usage', kind: 'window' });
      }
    }
    claudeAccounts = [...new Map(authenticatedClaudeProfiles.map((item) =>
      [item.accountId, { id: item.accountId, provider: 'anthropic', service: 'claude',
        plan: item.plan?.plan || null, observedAt: Date.now(),
        evidence: item.plan?.evidence || '', since: item.plan?.since || null }])).values()];
    // An account is bound only where authenticated CLI profile and transcript root agree.
    // Never assign all agents to the currently signed-in global account.
    // Výchozí profil (~/.claude.json) vlastní jen své kořeny (~/.claude, ~/.config/claude), nikdy
    // kořen CLAUDE_CONFIG_DIR: ten má vlastní přihlášení. Dřív si ho výchozí účet přivlastnil, a když
    // druhý profil nešel ověřit, agenti druhé licence se hlásili k té první. Kořen, na který si dělají
    // nárok dva různé účty, zůstane bez účtu – raději „nevím“ než špatná licence.
    const observedAt = Date.now();
    const vlastnik = new Map(); // kořen → accountId | null (spor)
    const prirad = (root, accountId) => {
      const r = path.resolve(root);
      vlastnik.set(r, vlastnik.has(r) && vlastnik.get(r) !== accountId ? null : accountId);
    };
    for (const { home, accountId } of authenticatedClaudeProfiles) {
      if (home === config.sourceHome) for (const root of korenyClaudeCode({ home: config.sourceHome })) prirad(root, accountId);
      else prirad(path.join(home, 'projects'), accountId);
    }
    const drive = datastore.data.profileAccounts || [];
    let ucty = drive;
    for (const [root, accountId] of vlastnik) if (accountId) ucty = zapisUcetProfilu(ucty, { root, accountId, at: observedAt });
    if (ucty !== drive) {
      datastore.data.profileAccounts = ucty;
      datastore.save();
    }
    // Právě ověřený účet platí bez konce, dřívější jen do svého posledního ověření. Kořen se sporem se nečte.
    const roots = ucty.filter((x) => vlastnik.get(x.root) !== null).map((x) => ({ ...x, observedAt,
      do: x.do === observedAt && vlastnik.get(x.root) === x.accountId ? Infinity : x.do }));
    connectors['claude-code'].bindProfileAccounts(roots);
    codexAccounts = [...new Map(codexResults.filter((item) => item?.id).map((item) => [item.id, item])).values()];
    // Čas posledního zápisu přihlášení: starší konverzace mohla patřit jinému účtu (codex.js#priradUcet).
    const prihlaseno = await Promise.all(codexHomes.map((home) => fsp.stat(path.join(home, 'auth.json')).then((s) => s.mtimeMs, () => 0)));
    if (generation !== subscriptionRefreshGeneration) return;
    connectors.codex.bindAccounts?.(codexHomes.map((home, i) => ({ home, accountId: codexResults[i]?.id || null, od: prihlaseno[i] })));
    let history = datastore.data.providerAccounts;
    for (const claudeAccount of claudeAccounts) if (claudeAccount.id) history = observeAccount(history, claudeAccount);
    for (const codexAccount of codexAccounts) history = observeAccount(history, codexAccount);
    if (JSON.stringify(history) !== JSON.stringify(datastore.data.providerAccounts)) {
      datastore.data.providerAccounts = history;
      datastore.save();
    }
    if (JSON.stringify([claudeAccounts, codexAccounts]) !== before) {
      subscriptionJson = JSON.stringify(subscriptions());
      spendChanged();
    }
    if (authChanged && store.ready) {
      // Obnovení končí až doručením stavu. Jinak po startu dobíhá staré „odhlášen“
      // do nové změny přihlášení; pomalejší integrations() nesmí přepsat novější odečet.
      try {
        const value = await integrations();
        if (authGeneration === subscriptionAuthGeneration) store.emit('integrations', value);
      } catch {}
    }
  }
  // Ruční obnova (tlačítko v liště): znovu projde všechny zdroje, ověří účty a plány a vrátí,
  // co se opravdu změnilo – rozhraní to řekne nahlas, ať obnova není jen efekt.
  async function obnovVse() {
    const otisk = () => new Map(store.list().map((s) => [s.id, `${s.status}|${s.lastAt}|${s.title || ''}`]));
    const pred = otisk();
    const predUcty = JSON.stringify([claudeAccounts.map((a) => [a.id, a.plan]), codexAccounts.map((a) => [a.id, a.plan])]);
    const zdroje = Object.values(connectors);
    // Obnova nesmí zdržovat: nejvýš 1,5 s se čeká na zdroje i ověření účtů. Co nedoběhne (pomalý
    // `claude auth status`, síť, Klíčenka), dokončí se na pozadí a přijde živě přes proud.
    const prace = Promise.allSettled([...zdroje.map((c) => c.scan()), refreshSubscriptions()]);
    await Promise.race([prace, new Promise((r) => setTimeout(r, 1500))]);
    let nove = 0, zmenene = 0;
    for (const [id, v] of otisk()) {
      if (!pred.has(id)) nove++;
      else if (pred.get(id) !== v) zmenene++;
    }
    const ucty = JSON.stringify([claudeAccounts.map((a) => [a.id, a.plan]), codexAccounts.map((a) => [a.id, a.plan])]) !== predUcty;
    return { zdroje: zdroje.length, nove, zmenene, ucty, at: Date.now() };
  }
  function subscriptions(now = Date.now()) {
    // Historický přepis Codexu nemá identitu účtu. Po přepnutí licence by mohl patřit jinému
    // účtu; Útrata proto přijímá jen plán z aktuálního odečtu oficiálního app-serveru.
    const found = [...claudeAccounts.filter((account) => account.plan).map((account) => ({ service: 'claude', plan: account.plan,
      accountId: account.id, observedAt: account.observedAt, evidence: account.evidence, since: account.since })),
    ...codexAccounts.filter((account) => account.plan).map((account) => ({ service: 'chatgpt', plan: account.plan,
      accountId: account.id, observedAt: account.observedAt, evidence: ui('aktuální účet Codexu') }))].filter(Boolean);
    return subscriptionPortfolio(found);
  }

  function providerAccounts() {
    const current = new Map();
    for (const claudeAccount of claudeAccounts) if (claudeAccount.id) {
      const limits = store.limitList().filter((l) => l.provider === 'anthropic'
        && l.accountId === claudeAccount.id && (l.source === 'statusline' || l.source === 'account-usage')
        && Number.isFinite(l.usedPercent) && l.at <= Date.now()
        && Date.now() - l.at <= 5 * 60_000)
        .map((l) => ({ key: l.id, label: l.label, primary: {
          usedPercent: l.usedPercent, windowMinutes: l.windowMinutes, resetsAt: l.resetsAt,
        }, secondary: null }));
      current.set(claudeAccount.id, { plan: claudeAccount.plan, limits, credits: null,
        observedAt: claudeAccount.observedAt });
    }
    for (const codexAccount of codexAccounts) current.set(codexAccount.id, { plan: codexAccount.plan, limits: codexAccount.limits, credits: codexAccount.credits, observedAt: codexAccount.observedAt });
    const rows = datastore.data.providerAccounts.map((item) => ({ ...item, active: current.has(item.id),
      ...(current.get(item.id) || { limits: [], credits: null, observedAt: item.seenAt }) }));
    if (!rows.some((x) => x.provider === 'anthropic' && x.active)) rows.push({ provider: 'anthropic', service: 'claude', id: null, plan: null, active: false, state: claudeAuth.loggedIn === false ? 'signed_out' : 'unavailable', limits: [], credits: null, observedAt: null });
    if (!rows.some((x) => x.provider === 'openai' && x.active)) rows.push({ provider: 'openai', service: 'chatgpt', id: null, plan: null, active: false, state: 'unavailable', limits: [], credits: null, observedAt: null });
    return rows.map((row) => ({ ...row, planLabel: row.plan
      ? (row.service === 'claude' || row.service === 'chatgpt'
        ? describePlan(row).label : `${row.provider} · ${row.plan}`)
      : null }))
      .sort((a, b) => Number(b.active) - Number(a.active) || (b.observedAt || 0) - (a.observedAt || 0));
  }

  // Aktivní útrata pochází jen z Admin API. Staré ruční zápisy jsou exportovatelné,
  // ale nezvyšují ověřený součet ani nepředstírají cenu předplatného.
  const automatickeVydaje = () => connectors['cloud-billing'].autoEntries();

  function spend() {
    const now = Date.now();
    return spendSummary(datastore.data.spend, now, automatickeVydaje(now), connectors['cloud-billing'].modelEntries());
  }

  // Export zahrnuje vedle ověřených API nákladů i starší ruční záznamy se zdrojem v CSV.
  function exportSpend(mesicu, now = Date.now()) {
    return spendCsv(datastore.data.spend, now, automatickeVydaje(now), mesicu, datastore.data.settings.language);
  }

  function spendPayload() {
    const sp = datastore.data.spend;
    const sources = connectors['cloud-billing'].providers();
    const connected = Object.values(sources).filter((source) => source.state === 'connected');
    // Zdroj s klíčem, jehož náklady se nepodařilo načíst. Bez něj by Útrata neúplný součet ukázala
    // jako celý (jeden zdroj selže, druhý platí) nebo selhání jako „nepřipojeno“ – nevíme ≠ nic.
    const failed = Object.entries(sources).filter(([, source]) => source.state === 'error').map(([id, source]) => ({ id, detail: source.detail || '' }));
    return { ...spend(), billing: { connected: connected.length > 0, at: connected.length ? Math.max(...connected.map((source) => source.at || 0)) : null, failed }, ledger: sp.ledger, budgetsConfig: sp.budgets, rates: sp.rates, rateInfo: rateInfo(sp), subscriptions: subscriptions(), providerAccounts: providerAccounts(), claudeKlicenka: stavKlicenky(), services: SERVICES, kinds: KINDS, currencies: CURRENCIES };
  }

  function spendChanged() {
    if (!store.ready) return;
    alerts.checkBudgets(spend());
    store.emit('spend', spendPayload());
  }

  function subscriptionsChanged() {
    const next = JSON.stringify(subscriptions());
    if (next === subscriptionJson) return false;
    subscriptionJson = next;
    spendChanged();
    return true;
  }

  // Nová rate-limit událost Codexu nese i plan_type. Promítnout ji do Útraty okamžitě,
  // ne až při hodinovém přepočtu. Změny procent bez změny plánu další událost nevytvoří.
  store.on('limits', () => subscriptionsChanged());

  /* ---------- Licence ---------- */

  function licenseStatus() {
    const saved = datastore.data.license;
    const base = { paidFeatures: { ...PAID_FEATURES }, plans: PLANS };
    if (!saved) return { ...base, valid: false, hasKey: false, plan: 'free', planLabel: PLANS.free.label };
    const r = verifyLicense(saved.key, { publicKey: licensePublicKey });
    const plan = planOf(r);
    return { ...base, ...r, hasKey: true, plan, planLabel: PLANS[plan].label, activatedAt: saved.activatedAt, maskedKey: `${saved.key.slice(0, 9)}…${saved.key.slice(-6)}` };
  }

  const locked = (feature) => (canUse(feature, licenseStatus()) ? null : { status: 402, upgrade: true, error: ui('Tato funkce je součástí tarifu {0}. Aktivuj licenci v Nastavení.', PLANS[PAID_FEATURES[feature]]?.label || 'Pro') });

  function activateLicense(key) {
    const clean = typeof key === 'string' ? key.trim() : '';
    const r = verifyLicense(clean, { publicKey: licensePublicKey });
    if (!r.valid) return { status: 422, error: r.reason };
    datastore.data.license = { key: clean, activatedAt: Date.now() };
    datastore.save();
    const status = licenseStatus();
    store.emit('license', status);
    return { ok: true, license: status };
  }

  function removeLicense() {
    datastore.data.license = null;
    datastore.save();
    const status = licenseStatus();
    store.emit('license', status);
    return { ok: true, license: status };
  }

  /* ---------- Projekty ---------- */

  // Snímky konverzací v projektech se ukládají s odstupem – při živé práci se data.json nepřepisuje každou vteřinu.
  const persistSnapshots = debounce(() => datastore.save(), 15000);

  function syncSnapshots() {
    const pd = projects();
    const live = new Map(store.list().map((s) => [s.id, s]));
    for (const s of live.values()) {
      // Agent známý jen z běžícího procesu po skončení zmizí – do projektu se jako snímek neukládá.
      if (s.projectId && !s.parentId && !s.proces) pd.snapshots[s.id] = snapshotOf(s);
      else delete pd.snapshots[s.id];
    }
    for (const [sid, snap] of Object.entries(pd.snapshots)) {
      if (live.has(sid)) continue;
      const next = resolveProject(snap, pd, { worktreeRoot }).projectId;
      if (next) snap.projectId = next;
      else delete pd.snapshots[sid];
    }
  }

  function projectsChanged() {
    if (store.ready) {
      store.reevaluate();
      syncSnapshots();
      store.emit('projects', projectsPayload(projects()));
    }
    datastore.save();
  }

  function createProject(body) {
    const active = projects().items.filter((p) => !p.archived).length;
    if (active >= FREE_PROJECT_LIMIT && !canUse('projectsUnlimited', licenseStatus())) {
      return { status: 402, upgrade: true, error: ui('Ve verzi Zdarma můžeš mít {0} aktivní projekty. Pro neomezený počet aktivuj licenci Pro.', FREE_PROJECT_LIMIT) };
    }
    const r = validateProject(body, projects().items);
    if (!r.ok) return r;
    projects().items.push(r.value);
    projectsChanged();
    return { ok: true, project: r.value };
  }

  function updateProject(id, body) {
    const r = validateProject(body, projects().items, { id });
    if (!r.ok) return r;
    const items = projects().items;
    items[items.findIndex((p) => p.id === id)] = r.value;
    projectsChanged();
    return { ok: true, project: r.value };
  }

  function reorderProjectList(ids) {
    if (!reorderProjects(projects(), ids)) return { status: 422, error: ui('Pořadí se nepodařilo změnit.') };
    projectsChanged();
    return { ok: true };
  }

  function removeProject(id) {
    if (!/^[\w-]{1,64}$/.test(id) || !deleteProject(projects(), id)) return { status: 404, error: ui('Projekt neexistuje.') };
    fsp.rm(path.join(mediaRoot, id), { recursive: true, force: true }).catch(() => {});
    projectsChanged();
    return { ok: true };
  }

  const findProject = (id) => projects().items.find((p) => p.id === id) || null;
  const repoOf = (p) => p.settings.repo || p.folders[0] || '';

  /* Vzhled projektu: vlastní pozadí karty a logo (PNG, JPG, WebP – obsah se ověřuje podle hlavičky souboru, ne podle přípony). */

  const MEDIA_TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };
  const MEDIA_MAX = { cover: 4_000_000, logo: 1_500_000 };

  function sniffImage(buf) {
    if (buf.length > 8 && buf[0] === 0x89 && buf.toString('latin1', 1, 4) === 'PNG') return 'png';
    if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
    if (buf.length > 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
    return null;
  }

  async function setProjectMedia(id, kind, buf) {
    const p = findProject(id);
    if (!p || !MEDIA_MAX[kind]) return { status: 404, error: ui('Projekt neexistuje.') };
    if (!buf.length) return { status: 422, error: ui('Soubor je prázdný.') };
    if (buf.length > MEDIA_MAX[kind]) return { status: 413, error: ui('Obrázek je příliš velký (nejvýš {0} MB).', MEDIA_MAX[kind] / 1e6) };
    const ext = sniffImage(buf);
    if (!ext) return { status: 415, error: ui('Nahraj obrázek ve formátu PNG, JPG nebo WebP.') };
    const dir = path.join(mediaRoot, p.id);
    await fsp.mkdir(dir, { recursive: true, mode: 0o700 });
    const file = `${kind}-${Date.now()}.${ext}`;
    await fsp.writeFile(path.join(dir, file), buf, { mode: 0o600 });
    const old = p[kind]?.file;
    p[kind] = { file };
    if (old && old !== file) await fsp.rm(path.join(dir, old), { force: true });
    p.updatedAt = Date.now();
    projectsChanged();
    return { ok: true, project: p, projects: projectsPayload(projects()) };
  }

  async function removeProjectMedia(id, kind) {
    const p = findProject(id);
    if (!p || !MEDIA_MAX[kind]) return { status: 404, error: ui('Projekt neexistuje.') };
    const old = p[kind]?.file;
    if (old) await fsp.rm(path.join(mediaRoot, p.id, old), { force: true });
    p[kind] = kind === 'cover' ? { preset: COVER_PRESETS[0] } : null;
    p.updatedAt = Date.now();
    projectsChanged();
    return { ok: true, project: p, projects: projectsPayload(projects()) };
  }

  async function readProjectMedia(id, kind) {
    const p = findProject(id);
    const file = p?.[kind]?.file;
    if (!file || !MEDIA_FILE.test(file) || !file.startsWith(`${kind}-`)) return { status: 404, error: ui('Obrázek neexistuje.') };
    const body = await fsp.readFile(path.join(mediaRoot, p.id, file)).catch(() => null);
    if (!body) return { status: 404, error: ui('Obrázek neexistuje.') };
    return { ok: true, type: MEDIA_TYPES[file.split('.').pop()], body };
  }

  /* Git a tým agentů v projektu. */

  async function projectGit(id) {
    const p = findProject(id);
    if (!p) return { status: 404, error: ui('Projekt neexistuje.') };
    const dir = repoOf(p);
    const repo = dir ? await repoInfo(dir) : null;
    const active = p.work.filter((w) => w.status === 'active');
    const work = await Promise.all(active.slice(-12).map(async (w) => {
      const s = w.sessionId ? store.summary(w.sessionId) : null;
      const r = w.runId ? runs.get(w.runId) : null;
      return {
        ...w,
        diff: await workDiff({ dir: w.path, base: w.base }).catch(() => null),
        session: s ? { id: s.id, status: s.status, reason: s.reason, title: s.title, lastAt: s.lastAt } : null,
        run: r ? { id: r.id, status: r.status, error: r.error } : null,
      };
    }));
    return { ok: true, repo, repoPath: dir, work, history: p.work.filter((w) => w.status !== 'active').slice(-10).reverse() };
  }

  function composePrompt(p, prompt, attachBrief) {
    const parts = [prompt.trim()];
    if (p.settings.instructions.trim()) parts.push(`---\nPravidla projektu ${p.name}:\n${p.settings.instructions.trim()}`);
    if (attachBrief && p.notes.trim()) parts.push(`---\nPodklady projektu ${p.name}:\n${p.notes.trim()}`);
    return parts.join('\n\n');
  }

  const AGENT_SHORT = { 'claude-code': 'claude', codex: 'codex', 'gemini-cli': 'gemini', 'qwen-code': 'qwen' };

  async function launchTeam(id, input) {
    const p = findProject(id);
    if (!p) return { status: 404, error: ui('Projekt neexistuje.') };
    const b = input && typeof input === 'object' ? input : {};
    const prompt = typeof b.prompt === 'string' ? b.prompt.trim() : '';
    if (!prompt) return { status: 422, error: ui('Napiš, co mají agenti udělat.'), field: 'prompt' };
    const agents = Array.isArray(b.agents) ? [...new Set(b.agents)] : p.settings.agents;
    if (!agents.length || agents.length > 4 || agents.some((a) => !TEAM_AGENTS.includes(a))) return { status: 422, error: ui('Vyber 1 až 4 agenty.'), field: 'agents' };
    const targets = new Map(launchPayload().targets.map((t) => [t.id, t]));
    const missing = agents.filter((a) => !targets.has(a));
    if (missing.length) return { status: 422, error: ui('Na {0} není k dispozici: {1}. Nainstaluj ho nebo ho z týmu odeber.', POCITAC.tomto, missing.join(', ')), field: 'agents' };
    const isolate = typeof b.isolate === 'boolean' ? b.isolate : p.settings.isolate;
    const attachBrief = typeof b.attachBrief === 'boolean' ? b.attachBrief : p.settings.attachBrief;
    const text = composePrompt(p, prompt, attachBrief);
    if (text.length > PROMPT_MAX) return { status: 422, error: ui('Zadání s pravidly a podklady je delší než {0} znaků.', PROMPT_MAX.toLocaleString('cs-CZ')), field: 'prompt' };
    const repoDir = repoOf(p);
    if (!repoDir) return { status: 422, error: ui('Nastav projektu složku repozitáře (Nastavení projektu → Repozitář).'), field: 'repo' };
    let info = null;
    let base = '';
    if (isolate) {
      info = await repoInfo(repoDir);
      if (!info.isRepo) return { status: 422, error: ui('Složka projektu není Git repozitář. Vyber repozitář, nebo vypni „Každý agent ve vlastní větvi“.'), field: 'repo' };
      base = p.settings.baseBranch || info.branch;
      if (!base) return { status: 422, error: ui('Repozitář není na žádné větvi. Přepni ho na větev (např. main) nebo ji nastav v projektu.'), field: 'repo' };
    }
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    const slug = slugify(prompt, 20);
    const results = [];
    // Postupně: `git worktree add` si zamyká repozitář, souběh by zbytečně selhával.
    for (const agent of agents) {
      const t = targets.get(agent);
      const wanted = ['terminal', 'background'].includes(b.mode) ? b.mode : p.settings.mode;
      const mode = t.modes.includes(wanted) ? wanted : t.modes.includes('terminal') ? 'terminal' : t.modes[0];
      let cwd = info?.root || repoDir;
      let work = null;
      if (isolate) {
        const branch = `agenteeq/${AGENT_SHORT[agent]}-${slug}-${stamp}`;
        const dir = path.join(worktreeRoot, p.id, `${AGENT_SHORT[agent]}-${slug}-${stamp}`);
        if (!dry) {
          const wt = await createWorktree({ repo: info.root, base, branch, dir });
          if (!wt.ok) {
            results.push({ agent, ok: false, error: wt.error });
            continue;
          }
          cwd = dir;
        }
        work = { branch, path: dir, base };
      }
      const r = await launch({ agent, mode, prompt: text, cwd, projectId: p.id, permission: p.settings.permission, sandbox: p.settings.sandbox, skipProjectRules: true });
      if (r.status) {
        if (work && !dry) await discardWork({ repo: info.root, dir: work.path, branch: work.branch });
        results.push({ agent, ok: false, error: r.error });
        continue;
      }
      if (work) {
        work = { id: uid(), agent, label: r.label, ...work, runId: r.run?.id || null, sessionId: r.sessionId || null, prompt: clip(prompt, 240), status: 'active', createdAt: Date.now(), closedAt: null };
        if (!dry) p.work.push(work);
      }
      results.push({ agent, ok: true, label: r.label, mode, kind: r.kind, sessionId: r.sessionId, run: r.run, work, ...(dry ? { dry: true, plan: r.plan } : {}) });
    }
    if (p.work.length > 60) p.work.splice(0, p.work.length - 60);
    projectsChanged();
    const ok = results.filter((x) => x.ok).length;
    if (!ok) return { status: 502, error: results.map((x) => `${x.agent}: ${x.error}`).join(' · ') };
    return { ok: true, results, started: ok, failed: results.length - ok, ...(dry ? { dry: true } : {}) };
  }

  async function projectWorkAction(id, workId, action) {
    const p = findProject(id);
    const w = p?.work.find((x) => x.id === workId && x.status === 'active');
    if (!w) return { status: 404, error: ui('Pracovní větev nenalezena.') };
    if (!w.path.startsWith(worktreeRoot + path.sep)) return { status: 422, error: ui('Pracovní kopie leží mimo Agenteeq – uprav ji ručně.') };
    const running = (w.runId && ['running', 'stopping'].includes(runs.get(w.runId)?.status)) || (w.sessionId && store.summary(w.sessionId)?.status === 'working');
    if (running) return { status: 409, error: ui('Agent na této větvi ještě pracuje. Počkej, až skončí, nebo ho zastav.') };
    if (dry) return { ok: true, dry: true };
    const info = await repoInfo(repoOf(p));
    if (!info.isRepo) return { status: 422, error: ui('Repozitář projektu není dostupný.') };
    let r;
    if (action === 'accept') {
      r = await acceptWork({ repo: info.root, dir: w.path, branch: w.branch, base: w.base, message: `Agenteeq: ${w.label || w.agent} – ${clip(w.prompt, 72)}` });
      if (r.ok) await cleanupWork({ repo: info.root, dir: w.path, branch: w.branch });
    } else {
      r = await discardWork({ repo: info.root, dir: w.path, branch: w.branch });
    }
    if (!r.ok) return { status: r.conflict ? 409 : 422, error: r.error };
    w.status = action === 'accept' ? 'accepted' : 'discarded';
    w.closedAt = Date.now();
    projectsChanged();
    return { ok: true, merged: Boolean(r.merged), nothing: Boolean(r.nothing) };
  }

  // Měsíční rozpočet tokenů projektu: upozornění při 80 % a 100 %, měsíc je místní (src/projects.js).
  function projectMonthTokens(pid, now = Date.now()) {
    return mesicniTokenyProjektu(store.list(now), pid, now);
  }

  function checkProjectBudgets(now = Date.now()) {
    if (!datastore.data.settings.notifications.budget) return;
    const month = monthKey(now);
    for (const p of projects().items) {
      const budget = p.settings.tokenBudget;
      if (!budget || p.archived) continue;
      const used = projectMonthTokens(p.id, now);
      const pct = (used / budget) * 100;
      const hit = [100, 80].find((t) => pct >= t);
      if (!hit) continue;
      alerts.raise({
        key: `project_budget:${p.id}:${month}:${hit}`,
        level: hit === 100 ? 'critical' : 'warning',
        kind: 'budget',
        title: hit === 100 ? ui('Projekt {0}: rozpočet tokenů vyčerpán', p.name) : ui('Projekt {0}: {1} % rozpočtu tokenů', p.name, Math.round(pct)),
        body: ze(budget) ? ui('{0} ze {1} tokenů tento měsíc.', used.toLocaleString('cs-CZ'), budget.toLocaleString('cs-CZ')) : ui('{0} z {1} tokenů tento měsíc.', used.toLocaleString('cs-CZ'), budget.toLocaleString('cs-CZ')),
      });
    }
  }

  function assignToProject(sessionIds, projectId) {
    const r = assignSessions(projects(), sessionIds, projectId, (sid) => store.summary(sid));
    if (!r.ok) return { status: 422, error: r.error };
    projectsChanged();
    return { ok: true, count: r.count };
  }

  function exportProject(id) {
    const p = projects().items.find((x) => x.id === id);
    if (!p) return { status: 404, error: ui('Projekt neexistuje.') };
    const gate = locked('projectExport');
    if (gate) return gate;
    const live = store.list().filter((s) => s.projectId === id);
    const liveIds = new Set(live.map((s) => s.id));
    const older = Object.values(projects().snapshots).filter((s) => s.projectId === id && !liveIds.has(s.id));
    return { ok: true, project: p, csv: projectCsv([...live, ...older].sort((a, b) => b.lastAt - a.lastAt), Date.now(), datastore.data.settings.language) };
  }

  /* ---------- Spouštění agentů ---------- */

  let launchEnv = { bins: {}, chatgptApp: false, ollama: { ok: false, models: [] } };
  // Prošlo už hledání programů aspoň jednou? Do té doby prázdné `bins` znamená „nevíme“, ne „není“.
  let launchHledano = false;

  function launchPayload() {
    let targets = launchTargets(launchEnv);
    if (!config.launchAgents) targets = targets.filter((t) => t.group === 'local' || t.group === 'web');
    return { targets, modes: MODES, openMode: config.openMode };
  }

  // Napojení modelů tlačítkem (src/napojeni.js). Přihlašuje se vždy u dodavatele; tady se jen
  // spustí jeho přihlášení a hlídá, kdy je hotovo. V testech dotazy na stav odpovídá atrapa.
  const napojeni = createNapojeni({
    aplikace: () => ({ chatgpt: connectors['chatgpt-app']?.stavOkna?.() }),
    zapniAplikaci: async (id) => {
      if (id !== 'chatgpt') return;
      datastore.data.chatgptApp = { zapnuto: true };
      datastore.save();
      await connectors['chatgpt-app']?.scan();
    },
    // Dokud se programy nehledaly (jiný systém než macOS, nebo spouštění vypnuté), nevíme – ne „není“.
    bins: () => (launchDetected || dry ? launchEnv.bins : null),
    // Kdy agent na tomhle Macu naposledy pracoval (z konverzací v úložišti, ne z času načtení).
    posledni: (id) => store.list().reduce((m, s) => (s.connector === id && !s.proces && s.lastAt > m ? s.lastAt : m), 0),
    oknoDni: config.windowDays,
    run: napojeniRun || run,
    // Přihlášení běží na pozadí, bez Terminálu; v testech (dry) se nic nespouští.
    prihlas: (bin, args, moznosti) => (dry ? Promise.resolve(PRIHLASENI_NASUCHO) : spustPrihlaseni(bin, args, moznosti)),
    open: (url) => executeOpen({ kind: 'open', args: [url], label: ui('prohlížeč') }, { dry }),
    // A completed CLI login must re-read subscriptions/accounts before the success
    // SSE is sent. This works for both Claude Code and Codex; no stale-plan modal.
    onVerified: async (id) => {
      await refreshSubscriptions();
      return store.list().reduce((latest, session) =>
        session.connector === id && !session.proces && session.lastAt > latest ? session.lastAt : latest, 0);
    },
    emit: (u) => store.emit('napojeni', u),
    extension: () => ({ ...extensionStatus(), sites: connectors.web.status().sites || {} }),
    plan: async (id) => {
      if (id === 'claude-code') {
        const found = claudeAccounts.filter((account) => account.plan);
        return found.length === 1 ? describePlan(found[0]).label : '';
      }
      const found = codexAccounts.filter((account) => account.plan);
      return found.length === 1 ? describePlan(found[0]).label : '';
    },
  });

  // Okno „Našli jsme na tvém Macu“ (src/objev.js). Stav přihlášení dodá napojeni.prehled().
  async function objev() {
    const prehled = await napojeni.prehled().catch(() => []);
    return nalezeneNastroje({
      runtimes: store.runtimes || [],
      zaznamy: datastore.data.nastroje || {},
      bins: () => (launchDetected || dry ? launchEnv.bins : null),
      app: installed.app || (() => null),
      napojeni: prehled.filter((n) => n.druh === 'agent'),
      pripojene: new Set(connectorList().filter((c) => c.state === 'connected').map((c) => c.id)),
      webStav: extensionStatus().state,
    });
  }

  async function refreshLaunch() {
    if (config.launchAgents && config.openMode === 'exec') {
      launchEnv = await detectLaunchEnv({ ollama, home: config.sourceHome });
      launchDetected = true;
      procesyProOtevreni.shellEnv = launchEnv.env || {};
      if (launchEnv.env?.CLAUDE_CONFIG_DIR) await connectors['claude-code']?.pridejKoren(path.join(launchEnv.env.CLAUDE_CONFIG_DIR, 'projects'));
      if (launchEnv.env?.CODEX_HOME) await connectors.codex?.pridejDomov(launchEnv.env.CODEX_HOME);
    } else launchEnv = { bins: dry ? DRY_BINS : {}, chatgptApp: dry, claudeApp: dry, ollama: await ollama.models() };
    if (!dry) connectors['codex-cloud']?.scan(true).catch(() => {});
    launchHledano = launchDetected || dry;
    const payload = launchPayload();
    if (store.ready) store.emit('launch', payload);
    return payload;
  }

  const runsPayload = () => runs.list().map(({ logFile, ...r }) => r);

  async function launch(input) {
    const body = input && typeof input === 'object' ? { ...input } : {};
    const projectId = typeof body.projectId === 'string' && body.projectId ? body.projectId : null;
    const project = projectId ? findProject(projectId) : null;
    if (projectId && !project) return { status: 422, error: ui('Projekt neexistuje.'), field: 'projectId' };
    // Pravidla projektu jdou s každým zadáním z projektu (tým je skládá sám).
    if (project && !body.skipProjectRules && typeof body.prompt === 'string' && body.prompt.trim() && project.settings.instructions.trim()) {
      body.prompt = `${body.prompt.trim()}\n\n---\nPravidla projektu ${project.name}:\n${project.settings.instructions.trim()}`;
    }
    const uuid = crypto.randomUUID();
    const promptDir = path.join(config.dataDir, 'prompts');
    const r = await planLaunch(body, launchEnv, { promptFile: promptFilePath(promptDir, uuid), sessionUuid: uuid });
    if (!r.ok) return { status: 422, error: r.error, field: r.field };
    const plan = r.plan;
    const webOpen = plan.kind === 'open' && plan.mode === 'web';
    if (!config.launchAgents && plan.kind !== 'local' && !webOpen) return { status: 422, error: ui('Spouštění agentů na pozadí umí Agenteeq zatím jen na macOS.') };
    if (config.openMode === 'off' && plan.kind !== 'local') return { status: 422, error: ui('Otevírání odsud tenhle systém neumí.') };
    const gate = plan.kind === 'background' ? locked('launchBackground') : plan.kind === 'local' ? locked('localChat') : null;
    if (gate) return gate;

    let sessionId = plan.sessionId || null;
    let runInfo = null;
    let copied = false;
    if (plan.kind === 'terminal') {
      if (!dry) await writePromptFile(promptDir, plan.prompt, uuid);
      const x = await executeOpen({ kind: 'terminal', command: plan.command, label: ui('Terminál') }, { dry });
      if (!x.ok) return { status: 502, error: x.error };
    } else if (plan.kind === 'open') {
      // Zadání musí být ve schránce dřív, než se okno služby otevře a uživatel sáhne po ⌘V.
      if (plan.copyPrompt) copied = (await copyToClipboard(plan.prompt, { dry })).ok;
      if (plan.mode === 'web') offerWebHandoff(plan.agent, plan.prompt, plan.handoff === 'confirm-or-paste');
      const x = await executeOpen({ kind: 'open', args: plan.args, label: plan.label }, { dry });
      if (!x.ok) return { status: 502, error: x.error };
    } else if (plan.kind === 'background') {
      if (!dry) {
        const started = runs.start({ agent: plan.agent, label: plan.label, argv: plan.argv, cwd: plan.cwd, prompt: plan.prompt, sessionId, projectId });
        const { logFile, ...rest } = started;
        runInfo = rest;
        if (started.status === 'failed') return { status: 502, error: ui('{0} se nepodařilo spustit: {1}', plan.label, started.error) };
      }
    } else if (plan.kind === 'local') {
      sessionId = localChat.start({ model: plan.model, prompt: plan.prompt });
    }

    if (projectId && sessionId) assignToProject([sessionId], projectId);
    datastore.data.usage.launches++;
    datastore.save();
    if (store.ready) store.emit('usage', datastore.data.usage);
    const { prompt, argv, command, ...publicPlan } = plan;
    return {
      ok: true,
      kind: plan.kind,
      mode: plan.mode,
      label: plan.label,
      sessionId,
      run: runInfo,
      copyPrompt: Boolean(plan.copyPrompt),
      copied,
      autofill: plan.mode === 'web' && extensionConnected(),
      handoff: plan.handoff || null,
      ...(dry ? { dry: true, plan: { ...publicPlan, argv, command } } : {}),
    };
  }

  // Odpověď agentovi z aplikace (src/odpoved.js): konverzace Claude Code pokračuje na pozadí.
  // Program claude: cesta = nalezen, false = hledal se a nenašel, null = ještě se nehledal.
  function kontextOdpovedi() {
    const vypisOk = connectors.processes?.status?.().state !== 'error';
    return {
      procesy: config.processes && vypisOk ? posledniProcesy : null,
      behy: runs.list(),
      dostupne: config.launchAgents,
      claude: launchHledano ? launchEnv.bins?.claude || false : null,
      home: os.homedir(),
    };
  }
  // Otevřený detail cloudového agenta: konektor načte přepis z účtu hned a pak ho drží čerstvý.
  async function sledujDetail(id) {
    const s = store.sessions.get(id);
    if (s?.connector === 'claude-desktop-code') await connectors['claude-desktop-code']?.sledujDetail?.(s.localId);
  }
  function muzeOdpovedet(id) {
    return lzeOdpovedet(store.sessions.get(id), kontextOdpovedi());
  }
  async function odpovedet(id, input) {
    const s = store.sessions.get(id);
    if (!s) return { status: 404, error: ui('Konverzace nenalezena.') };
    if (!config.launchAgents) return { status: 422, error: ui('Spouštění agentů na pozadí umí Agenteeq zatím jen na macOS.') };
    const gate = locked('launchBackground');
    if (gate) return gate;
    const r = planOdpovedi(s, input, kontextOdpovedi());
    if (!r.ok) return { status: r.status, error: r.error, field: r.field, kod: r.kod };
    const plan = r.plan;
    // Odpověď běží v profilu konverzace, tedy pod její licencí, ne pod výchozím přihlášením.
    const { nastav, zrus } = prostrediProfilu('claude-code', plan.profil, process.env);
    if (dry) return { ok: true, dry: true, plan: { argv: plan.argv, cwd: plan.cwd, nastav, zrus } };
    const env = { ...process.env, ...nastav };
    for (const k of zrus) delete env[k];
    const started = runs.start({ agent: plan.agent, label: plan.label, argv: plan.argv, cwd: plan.cwd, prompt: plan.prompt, sessionId: plan.sessionId, projectId: null, env });
    if (started.status === 'failed') return { status: 502, error: ui('{0} se nepodařilo spustit: {1}', plan.label, started.error) };
    const { logFile, ...run } = started;
    return { ok: true, run };
  }

  // Kódex spuštěný na pozadí nemá předem známé ID session – spáruje se podle složky a času startu.
  function linkRun(summary) {
    if (summary.connector !== 'codex' || !summary.cwd) return;
    for (const r of runs.list()) {
      if (r.agent !== 'codex' || r.sessionId || r.cwd !== summary.cwd) continue;
      if (summary.startedAt < r.startedAt - 10000 || summary.startedAt > r.startedAt + 120000) continue;
      runs.update(r.id, { sessionId: summary.id });
      for (const p of projects().items) {
        for (const w of p.work) if (w.runId === r.id && !w.sessionId) { w.sessionId = summary.id; datastore.save(); }
      }
      if (r.projectId && projects().assignments[summary.id] === undefined) assignToProject([summary.id], r.projectId);
      break;
    }
  }

  store.on('session', (value) => {
    const pd = projects();
    if (value.projectId && !value.proces) {
      pd.snapshots[value.id] = snapshotOf(value);
      persistSnapshots();
    } else if (pd.snapshots[value.id]) {
      delete pd.snapshots[value.id];
      persistSnapshots();
    }
    linkRun(value);
  });

  /* ---------- Systém ---------- */

  async function listFolders(requested) {
    const home = path.resolve(config.sourceHome);
    if (requested && (typeof requested !== 'string' || !path.isAbsolute(requested))) return { status: 400, error: ui('Cesta musí začínat lomítkem.') };
    const target = requested ? path.resolve(requested) : home;
    if (target !== home && !target.startsWith(home + path.sep)) return { status: 403, error: ui('Procházet lze jen složky v domovském adresáři. Jinou cestu zadej ručně.') };
    let entries;
    try {
      entries = await fsp.readdir(target, { withFileTypes: true });
    } catch (err) {
      return { status: err.code === 'ENOENT' || err.code === 'ENOTDIR' ? 404 : 403, error: err.code === 'ENOENT' || err.code === 'ENOTDIR' ? ui('Složka neexistuje.') : ui('Do této složky nemá Agenteeq přístup.') };
    }
    const atHome = target === home;
    const dirs = entries
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !(atHome && HOME_HIDDEN.has(e.name)))
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b, 'cs'))
      .slice(0, 500);
    // Ve vlastním domovském adresáři se do podsložek nenahlíží (macOS by u Dokumentů/Plochy žádal o povolení).
    const items = await Promise.all(dirs.map(async (name) => {
      const full = path.join(target, name);
      const git = atHome ? false : await fsp.access(path.join(full, '.git')).then(() => true, () => false);
      return { name, path: full, git };
    }));
    return { ok: true, path: target, home, parent: atHome ? null : path.dirname(target), dirs: items };
  }

  async function autostart(action) {
    if (config.desktop) return { status: 422, error: ui('Desktopovou aplikaci přidej v Nastavení systému → Obecné → Přihlašovací položky.') };
    if (!config.autostart) return { status: 422, error: ui('Spuštění po přihlášení umí Agenteeq zatím jen na macOS (přes LaunchAgent).') };
    if (!dry) {
      try {
        if (action === 'install') await installLaunchAgent({ script: BIN_PATH, home: config.sourceHome });
        else await uninstallLaunchAgent({ home: config.sourceHome });
      } catch (err) {
        return { status: 500, error: err.message };
      }
    }
    const value = await integrations();
    store.emit('integrations', value);
    return { ok: true, ...(dry ? { dry: true } : {}), integrations: value };
  }

  // „Přidat do Chromu“: stránka rozšíření v Chrome Web Store, rovnou v prohlížeči, který ho umí.
  async function otevriObchod() {
    const url = adresaObchodu();
    if (!url) return { status: 409, error: ui('Rozšíření zatím v Chrome Web Store není. Použij ruční instalaci.') };
    const vChromu = otevritVProhlizeciSRozsirenim(url, config.sourceHome);
    if (vChromu && !dry) {
      const r = await run(vChromu.cmd, vChromu.args, { timeout: 8000 });
      if (r.ok) return { ok: true, prohlizec: vChromu.prohlizec };
    }
    const r = await executeOpen({ kind: 'open', args: [url], label: ui('prohlížeč') }, { dry });
    return r.ok ? { ok: true, prohlizec: vChromu?.prohlizec || '', dry: Boolean(r.dry) } : { status: 422, error: r.error || ui('Prohlížeč se nepodařilo otevřít.') };
  }

  // Propojení s Claude Code a od kdy platí. Čas zapnutí zapisuje instalace z Agenteeq
  // (zaznamenejHooky); propojení zapnuté jinak dostane čas, kdy ho Agenteeq poprvé viděl, a příznak,
  // že přesný čas neznáme. Nepřečtený settings.json nic nemění – „nevím“ není „vypnuto“.
  const spusteno = Date.now();
  async function claudeHooks() {
    const h = await hooksStatus(claudeSettingsPath(config.sourceHome), datastore.data.ingestToken, hookHeadersPath(config.dataDir));
    if (!h.error) {
      const zaznam = datastore.data.claudeHooks;
      if (h.installed && !zaznam) datastore.data.claudeHooks = { od: Date.now(), presne: false };
      else if (!h.installed && !h.partial && zaznam) datastore.data.claudeHooks = null;
      if (zaznam !== datastore.data.claudeHooks) datastore.save();
      const z = datastore.data.claudeHooks;
      store.setHooky(h.installed && z ? { od: z.od, presne: z.presne, start: spusteno } : null);
    }
    const z = datastore.data.claudeHooks;
    return { ...h, since: z?.od || null, sinceExact: Boolean(z?.presne) };
  }

  function zaznamenejHooky(zapnuto, now = Date.now()) {
    datastore.data.claudeHooks = zapnuto ? { od: now, presne: true } : null;
    datastore.save();
  }

  async function integrations() {
    return {
      claudeHooks: await claudeHooks(),
      claudeAuth,
      extension: { path: extensionPath, sites: WEB_SITES, obchod: adresaObchodu(), port: config.port, ...extensionStatus() },
      cloud: connectors['cloud-billing'].providers(),
      keychain: secrets.available,
      nativeNotify: config.desktop || notifier.enabled,
      desktop: config.desktop,
      selfInstall: config.selfInstall,
      autostart: {
        supported: !config.desktop && config.autostart,
        installed: await isLaunchAgentInstalled(config.sourceHome),
        command: `"${process.execPath}" "${BIN_PATH}" install-agent`,
      },
      install: { bin: BIN_PATH, root: ROOT_DIR, dataDir: config.dataDir, node: process.version, package: await findInstallPackage(distDir) },
    };
  }

  // „Ukázat ve Finderu“ pro instalační balíček v Nastavení → Instalace pro další lidi.
  // Cesta se nikdy nebere z požadavku – server ji odvodí sám ze složky dist (distDir), jinak by šlo
  // přes tento endpoint otevřít ve Finderu cokoli na disku.
  async function revealInstallPackage() {
    const pkg = await findInstallPackage(distDir);
    // V nainstalované aplikaci žádné `dist/` není – hotový balíček leží jen ve vývojovém repu.
    // Uživateli proto ukážeme samotnou aplikaci: ve Finderu si ji zabalí a výsledný ZIP pošle dál.
    const bundle = path.resolve(ROOT_DIR, '..', '..', '..');
    const target = pkg?.path || (config.desktop && bundle.endsWith('.app') ? bundle : null);
    if (!target) return { status: 404, error: ui('Instalační balíček nenalezen. Vytvoř ho příkazem npm run build:mac.') };
    if (config.openMode === 'off') return { status: 422, error: ui('Ukázat balíček ve správci souborů tenhle systém neumí.') };
    // -R (ukázat v nadřazené složce) zná jen `open` na macOS; jinde se otevře samotná složka.
    const plan = config.openApps
      ? { kind: 'open', args: ['-R', target], label: 'Finder' }
      : { kind: 'open', args: [path.dirname(target)], label: ui('Správce souborů') };
    const r = await executeOpen(plan, { dry });
    if (!r.ok) return { status: 502, error: r.error };
    return { ok: true, ...(r.dry ? { dry: true, plan } : {}) };
  }

  async function checkForUpdates() {
    const value = await updates.check(datastore.data.settings.updateChannel === 'preview' ? 'preview' : 'stable');
    store.emit('updates', value);
    // Automatická volba znamená stažení ověřeného balíčku, nikdy tichou výměnu běžící aplikace.
    if (value.status === 'available' && datastore.data.settings.updateMode === 'automatic') {
      await downloadUpdate();
      return updates.state();
    }
    return value;
  }

  async function downloadUpdate() {
    const result = await updates.download();
    store.emit('updates', updates.state());
    return result;
  }

  // Instalace a restart: balíček je stažený a ověřený otiskem SHA-256 z vydání (src/updates.js).
  // Výměnu aplikace v Aplikacích a nové spuštění udělá okno aplikace pro Mac (desktop/Agenteeq.swift),
  // protože jen ono může skončit samo a spustit novou verzi. Server mu pošle cestu k balíčku a verzi.
  let desktopReport = null;
  function nastavDesktop(report) { desktopReport = typeof report === 'function' ? report : null; }

  // A Chrome extension click is NOT a browser session and must never receive
  // the WKWebView window key. Send a one-way, strictly scoped navigation request
  // to the existing native shell instead. No agent process or shell command runs.
  function focusExtensionAgent(id) {
    if (!config.desktop || !desktopReport) return { status: 409, error: ui('Nejprve otevři nativní aplikaci Agenteeq na tomto počítači.') };
    if (typeof id !== 'string' || !id || id.length > 200) return { status: 422, error: ui('Neplatný agent.') };
    // Allow only an ID actually offered to the extension now. An arbitrary
    // history ID, hidden child session or archived transcript is not eligible.
    const summary = prehledProRozsireni(store.list());
    const visible = [...summary.rozhodnuti, ...summary.pracuji, ...summary.nedavne].some((s) => s.id === id);
    if (!visible) return { status: 404, error: ui('Agent už není v aktuálním přehledu. Obnov seznam.') };
    desktopReport({ type: 'focus-agent', route: `#/agent/${encodeURIComponent(id)}` });
    return { ok: true, focused: true };
  }
  // Klik v okně rozšíření vede rovnou do konverzace, pokud známe její přesnou adresu: webový
  // chat a vzdálená relace Claude ověřená kartou vrátí adresu pro Chrome; ostatní
  // se otevřou hlavní akcí z karty agenta (aplikace Codex, Terminál s konverzací…) – stejný plán jako
  // tlačítko „Otevřít“ v aplikaci (openers.js#planOpen). Jen agent, kterého okno právě ukazuje.
  async function openExtensionAgent(id) {
    if (typeof id !== 'string' || !id || id.length > 200) return { status: 422, error: ui('Neplatný agent.') };
    const nabidka = prehledProRozsireni(store.list());
    if (![...nabidka.rozhodnuti, ...nabidka.pracuji, ...nabidka.nedavne].some((x) => x.id === id)) return { status: 404, error: ui('Agent už není v aktuálním přehledu. Obnov seznam.') };
    const s = store.summary(id);
    if (!s) return { status: 404, error: ui('Konverzace nenalezena.') };
    const plan = planOpen(s, 'app', apps, moznostiOtevreni(s));
    if (plan?.kind === 'open' && plan.args.length === 1 && /^https:\/\//.test(plan.args[0])) return { ok: true, url: plan.args[0], label: plan.label };
    const cil = (s.open || []).find((x) => x.id !== 'folder');
    if (cil) {
      const r = await openSession(id, cil.id);
      if (r.ok) return { ok: true, opened: true, label: r.label };
      if (r.status !== 422) return r;
    }
    // Bez místa, kde konverzace žije (detekovaný proces, neznámá aplikace): aspoň detail v Agenteeq.
    const f = focusExtensionAgent(id);
    return f.ok ? { ok: true, focused: true } : f;
  }
  function openExtensionApp() {
    if (!config.desktop || !desktopReport) return { status: 409, error: ui('Nejprve otevři nativní aplikaci Agenteeq na tomto počítači.') };
    desktopReport({ type: 'open-app', route: '#/prehled' });
    return { ok: true, opened: true };
  }
  async function installUpdate() {
    if (!config.selfInstall || !desktopReport) return { status: 422, error: ui('Aktualizaci tu nainstaluje jen aplikace pro Mac. Otevři balíček a nahraď aplikaci ručně.') };
    const previouslyDownloaded = Boolean(updates.downloadedPath());
    // Persist user state before the final ZIP hash check, minimizing the gap
    // between verification and native app replacement.
    if (previouslyDownloaded) await datastore.flush?.();
    const target = await updates.verifiedDownloadedPath();
    if (previouslyDownloaded && !target) {
      store.emit('updates', updates.state());
      return { status: 409, error: ui('Stažený aktualizační balíček se změnil nebo zmizel. Stáhni aktualizaci znovu.') };
    }
    const updatesDir = path.resolve(config.dataDir, 'updates');
    if (!target || path.dirname(path.resolve(target)) !== updatesDir || path.extname(target) !== '.zip') return { status: 404, error: ui('Aktualizační balíček zatím není stažený.') };
    try { if (!(await fsp.stat(target)).isFile()) throw new Error('missing'); } catch { return { status: 404, error: ui('Aktualizační balíček už na disku není.') }; }
    const version = updates.state().latestVersion;
    if (!/^\d+\.\d+\.\d+$/.test(version || '')) return { status: 409, error: ui('Nová aktualizace zatím není připravená ke stažení.') };
    desktopReport({ type: 'install-update', zip: path.resolve(target), version });
    return { ok: true, restarting: true };
  }

  async function revealUpdate() {
    const previouslyDownloaded = Boolean(updates.downloadedPath());
    const target = await updates.verifiedDownloadedPath();
    if (previouslyDownloaded && !target) {
      store.emit('updates', updates.state());
      return { status: 409, error: ui('Stažený aktualizační balíček se změnil nebo zmizel. Stáhni aktualizaci znovu.') };
    }
    const updatesDir = path.resolve(config.dataDir, 'updates');
    if (!target || path.dirname(path.resolve(target)) !== updatesDir || path.extname(target) !== '.zip') return { status: 404, error: ui('Aktualizační balíček zatím není stažený.') };
    try { if (!(await fsp.stat(target)).isFile()) throw new Error('missing'); } catch { return { status: 404, error: ui('Aktualizační balíček už na disku není.') }; }
    if (config.openMode === 'off') return { status: 422, error: ui('Ukázat aktualizaci ve správci souborů tenhle systém neumí.') };
    const plan = config.openApps ? { kind: 'open', args: ['-R', target], label: 'Finder' } : { kind: 'open', args: [updatesDir], label: ui('Správce souborů') };
    const r = await executeOpen(plan, { dry });
    if (!r.ok) return { status: 502, error: r.error };
    return { ok: true, ...(r.dry ? { dry: true, plan } : {}) };
  }

  /* ---------- Vlastní agenti (ComfyUI, Ollama, OpenAI-kompatibilní servery) ---------- */
  // Agenteeq od nich jen čte stav. Adresa smí mířit výhradně na tenhle počítač nebo do místní sítě
  // (kontroluje `validateEndpoint` v custom-agents.js), dotaz je vždy GET bez přesměrování, s časovým
  // limitem a stropem na velikost odpovědi. Žádné přihlašovací údaje se neukládají.
  const customStatus = new Map();
  let customJson = '';

  function customAgentsPayload() {
    return datastore.data.customAgents.map((a) => {
      const st = customStatus.get(a.id) || {};
      return {
        id: a.id,
        name: a.name,
        type: a.type,
        typeLabel: AGENT_TYPES[a.type]?.label || a.type,
        origin: a.origin,
        addedAt: a.addedAt,
        running: Boolean(st.running),
        ok: Boolean(st.ok),
        detail: st.detail || '',
        at: st.at || 0,
      };
    });
  }

  function emitCustomAgents() {
    const payload = customAgentsPayload();
    const json = JSON.stringify(payload);
    if (json === customJson) return payload;
    customJson = json;
    if (store.ready) store.emit('customAgents', payload);
    return payload;
  }

  async function probeCustomAgents() {
    const list = datastore.data.customAgents;
    for (const a of list) customStatus.set(a.id, await probeAgent(a));
    for (const id of [...customStatus.keys()]) if (!list.some((a) => a.id === id)) customStatus.delete(id);
    emitCustomAgents();
  }

  async function addCustomAgent(input) {
    const list = datastore.data.customAgents;
    if (list.length >= MAX_AGENTS) return { status: 422, error: ui('Víc než {0} vlastních agentů Agenteeq nesleduje.', MAX_AGENTS) };
    const r = normalizeAgent({ ...input, origin: input?.url ?? input?.origin });
    if (!r.ok) return { status: 400, error: r.error, field: 'url' };
    if (list.some((a) => a.origin === r.agent.origin && a.type === r.agent.type)) return { status: 409, error: ui('Tenhle agent už je v seznamu.'), field: 'url' };
    list.push(r.agent);
    await datastore.flush();
    customStatus.set(r.agent.id, await probeAgent(r.agent));
    return { agents: emitCustomAgents() };
  }

  async function removeCustomAgent(id) {
    const list = datastore.data.customAgents;
    const i = list.findIndex((a) => a.id === id);
    if (i === -1) return { status: 404, error: ui('Takový agent v seznamu není.') };
    list.splice(i, 1);
    customStatus.delete(id);
    await datastore.flush();
    return { agents: emitCustomAgents() };
  }

  // Přepnutí do okna běžící aplikace. Plán se skládá jen z pevného seznamu (openers.js),
  // z požadavku přichází výhradně id běhového prostředí.
  async function focusRuntime(id) {
    const plan = planRuntimeFocus(id);
    if (!plan) return { status: 404, error: ui('Tuhle aplikaci Agenteeq neumí přepnout do popředí.') };
    const bezi = store.runtimes.find((r) => r.id === id && r.running);
    if (!bezi) return { status: 409, error: ui('{0} teď neběží.', plan.label) };
    const r = await executeOpen(plan, { dry });
    if (!r.ok) return { status: 502, error: r.error };
    return { ok: true, label: plan.label, ...(r.dry ? { dry: true } : {}) };
  }

  // Vzdálený přístup mimo domácí síť: Agenteeq nic neotvírá sám, jen zjistí, jestli má uživatel
  // nainstalovaný tunel (Tailscale / Cloudflare / ngrok) a poradí, co s tím. Zjišťuje se na
  // vyžádání a po startu, ne v každém cyklu – jsou to volání externích binárek.
  async function refreshTunnels() {
    const port = lanPort();
    const list = await tunnelDetector({ port });
    tunely = {
      at: Date.now(),
      list: list.map((t) => ({ ...t, remoteUrl: t.running ? remoteUrl(t, port) : '' })),
      advice: remoteAdvice(list),
    };
    return tunely;
  }
  const tunnelsPayload = () => tunely;

  /* ---------- Přístup z telefonu ---------- */
  // Zapnutí přidá druhý listener na místní síť; vypnutí ho zavře a odpáruje všechna zařízení,
  // aby po vypnutí nezůstal nikde platný token. Požadavek na zapnutí smí přijít jen z tohoto Macu
  // (hlídá to src/http.js) a bez zapnutí se z místní sítě nedá načíst vůbec nic.
  let lanHandler = null;
  let lanPort = () => config.port;
  const bindLan = (handler, portFn) => { lanHandler = handler; if (portFn) lanPort = portFn; };
  let restoringRemote = null;
  let stoppingRemote = false;
  let dokonceniStartu = Promise.resolve();
  let prvniStav = () => {};
  function restoreRemoteAccess() {
    if (stoppingRemote || !lanHandler || (!datastore.data.settings.lanAccess && !datastore.data.settings.tailscaleAccess)) return Promise.resolve();
    if (restoringRemote) return restoringRemote;
    restoringRemote = (async () => {
      if (datastore.data.settings.tailscaleAccess) {
        try { await refreshTunnels(); }
        catch { tunely = { at: Date.now(), list: [], advice: null }; }
      }
      if (stoppingRemote) return;
      store.emit('remote:authorization');
      await lan.start(lanHandler, lanPort());
    })().finally(() => { restoringRemote = null; });
    return restoringRemote;
  }

  async function setLanAccess(enabled) {
    if (enabled && !lanHandler) return { status: 503, error: ui('Server ještě není připravený, zkus to za chvíli.') };
    if (enabled && !lan.status().addresses.length) return { status: 422, error: ui('{0} není v žádné místní síti – připoj se na Wi-Fi.', POCITAC.Tento) };
    return applyAccess('lanAccess', enabled, ui('Přístup z telefonu se nepodařilo otevřít.'));
  }

  // Přístup z vlastní privátní sítě Tailscale. Chová se stejně jako přístup z domácí sítě –
  // jen se naslouchá na adrese 100.x místo 192.168.x a adresa nikde veřejně neexistuje.
  // Párování kódem a token platí i tady: bez spárovaného zařízení se nepřečte nic.
  async function setTailscaleAccess(enabled) {
    if (enabled && !lanHandler) return { status: 503, error: ui('Server ještě není připravený, zkus to za chvíli.') };
    if (enabled) {
      // Adresa z rozsahu 100.64.0.0/10 sama o sobě Tailscale nedokazuje: je to rozsah pro
      // CGNAT (RFC 6598) a od některých operátorů ji Mac dostane i bez něj. Zeptáme se proto
      // přímo Tailscale, jestli běží – jinak bychom otevřeli naslouchání do sítě operátora
      // a v rozhraní tvrdili, že je to „adresa v síti Tailscale“.
      const stav = (await refreshTunnels()).list.find((t) => t.id === 'tailscale');
      if (!stav?.running) {
        return {
          status: 422,
          error: stav?.installed === null
            ? ui('Stav Tailscale se nepodařilo zjistit.')
            : stav?.installed
            ? ui('Tailscale je nainstalovaný, ale nejsi přihlášený. Spusť „tailscale up“ a zkus to znovu.')
            : ui('Tailscale na {0} neběží. Nainstaluj ho, přihlas se („tailscale up“) a zkus to znovu.', POCITAC.tomto),
        };
      }
      if (!lan.status().tailscale.available) return { status: 422, error: ui('Tailscale běží, ale {0} zatím nemá adresu v tailnetu. Zkus to za chvíli.', POCITAC.tento) };
    }
    return applyAccess('tailscaleAccess', enabled, ui('Přístup přes Tailscale se nepodařilo otevřít.'));
  }

  // Společné přepnutí obou cest. Odpárování zařízení nastává, teprve když se zavírá poslední
  // otevřená cesta – jinak by vypnutí Tailscale odhlásilo i telefon spárovaný v domácí síti.
  async function applyAccess(key, enabled, selhani) {
    const druhy = key === 'lanAccess' ? 'tailscaleAccess' : 'lanAccess';
    datastore.data.settings[key] = Boolean(enabled);
    if (!enabled && !datastore.data.settings[druhy]) datastore.data.lanDevices = [];
    if (!enabled) store.emit('remote:authorization');
    await datastore.flush();
    if (datastore.data.settings.lanAccess || datastore.data.settings.tailscaleAccess) await lan.start(lanHandler, lanPort());
    else await lan.stop();
    store.emit('settings', datastore.data.settings);
    const s = lan.status();
    const bezi = key === 'lanAccess' ? s.listening : s.tailscale.listening;
    if (enabled && !bezi) {
      datastore.data.settings[key] = false;
      await datastore.flush();
      if (!datastore.data.settings[druhy]) await lan.stop();
      else await lan.start(lanHandler, lanPort());
      const chyba = key === 'lanAccess' ? s.error : s.tailscale.error;
      return { status: 502, error: chyba || selhani };
    }
    return { lan: lan.status() };
  }

  // Předání zadání do webové služby, která ho neumí převzít z adresy (Gemini, Qwen) nebo je na
  // adresu příliš dlouhé. Rozšíření si ho po otevření stránky vyzvedne a vloží do pole zprávy.
  // Drží se jen v paměti, jednou, dvě minuty a jen pro tu službu – nikam se neukládá.
  const HANDOFF_TTL = 2 * 60 * 1000;
  const HANDOFF_SITE = { 'claude-web': 'claude' };
  const webHandoffs = new Map();

  function offerWebHandoff(agent, prompt, prefilled) {
    webHandoffs.set(HANDOFF_SITE[agent] || agent, { prompt, prefilled, at: Date.now() });
  }

  function takeWebHandoff(site) {
    const h = typeof site === 'string' ? webHandoffs.get(site) : null;
    if (!h) return { prompt: null };
    webHandoffs.delete(site);
    return Date.now() - h.at <= HANDOFF_TTL ? { prompt: h.prompt, prefilled: Boolean(h.prefilled) } : { prompt: null };
  }

  // Rozšíření se ozývá při startu Chromu, každých 30 minut a při každé konverzaci. Dvě hodiny ticha
  // tedy znamenají, že Chrome neběží nebo je rozšíření vypnuté – to se uživateli řekne na rovinu.
  const EXTENSION_QUIET_MS = 2 * 60 * 60 * 1000;

  // Spárované je jen rozšíření s platným tokenem instalace. Záznam `pairedAt` bez něj zbyl po verzích,
  // kdy rozšíření sdílelo token s hooky – takové rozšíření server odmítá, takže ho nelze hlásit
  // jako připojené. `repair` říká rozhraní, že ho stačí spárovat znovu.
  function extensionStatus(now = Date.now()) {
    const e = datastore.data.extension;
    const paired = datastore.data.extensionInstallations.length > 0;
    const active = connectors.web.status().state === 'connected';
    const state = !paired ? 'missing' : active ? 'active' : now - e.seenAt <= EXTENSION_QUIET_MS ? 'ready' : 'quiet';
    return {
      state,
      pairedAt: paired ? e.pairedAt : 0,
      seenAt: e.seenAt,
      version: e.version,
      expectedVersion: VERSION,
      // Jen když má aplikace novější verzi. Rozšíření z obchodu bývá novější než Stable aplikace
      // a rada „aktualizuj rozšíření“ by pak byla nepravdivá.
      outdated: paired && compareVersions(VERSION, e.version) === 1,
      repair: !paired && e.pairedAt > 0,
    };
  }

  // Volá se po každém požadavku, který prokázal token rozšíření. Na disk jen při změně nebo jednou
  // za minutu, aby konverzace posílaná každých pár sekund nezapisovala pořád dokola.
  // Co se teď nepodařilo zjistit. Lišta i rozšíření podle toho nesmějí tvrdit „nikdo nepracuje“.
  function coNevim() {
    const stav = (id) => connectors[id]?.status?.() || {};
    return { procesyNevim: stav('processes').state === 'error', cloudNevim: Boolean(stav('claude-desktop-code').cloudNevim) };
  }

  function extensionSeen(body, now = Date.now()) {
    const e = datastore.data.extension;
    const version = body && typeof body.version === 'string' && /^\d+\.\d+\.\d+$/.test(body.version) ? body.version : e.version;
    const before = extensionStatus(now).state;
    const persist = !e.pairedAt || version !== e.version || now - e.seenAt > 60 * 1000;
    if (!e.pairedAt) e.pairedAt = now;
    e.seenAt = now;
    e.version = version;
    if (persist) datastore.save();
    const after = extensionStatus(now);
    if (persist || before !== after.state) integrations().then((v) => store.emit('integrations', v)).catch(() => {});
    return after;
  }

  function extensionConnected() {
    const st = extensionStatus().state;
    return st === 'active' || st === 'ready';
  }

  // A browser extension must prove a short-lived code deliberately shown in the
  // local dashboard. Its long-lived ingest token is never part of /api/state.
  async function createExtensionPairCode() {
    const code = crypto.randomBytes(12).toString('base64url');
    const expiresAt = Date.now() + 10 * 60 * 1000;
    datastore.data.extensionPairing = { code, expiresAt };
    await datastore.flush();
    return { code, expiresAt };
  }

  // Každé spárování vydá nový token jen pro tuto instalaci a jen pro její původ. Token hooků
  // rozšíření nikdy nedostane, takže jeho únik neotevře hooky ani ostatní prohlížeče. Nové
  // spárování téže instalace její starý token zneplatní.
  async function pairExtension({ code, origin, installationId } = {}) {
    const pair = datastore.data.extensionPairing;
    if (!pair || pair.expiresAt <= Date.now() || typeof code !== 'string') return null;
    // Hashe mají vždy stejnou délku; samotný text s diakritikou by porovnání shodil výjimkou.
    const equal = crypto.timingSafeEqual(Buffer.from(hashToken(code), 'hex'), Buffer.from(hashToken(pair.code), 'hex'));
    if (!equal || typeof origin !== 'string' || !EXTENSION_ORIGIN.test(origin)) return null;
    datastore.data.extensionPairing = null;
    return vydejTokenRozsireni(origin, installationId);
  }

  // ── Párování bez kódu ──────────────────────────────────────────────────────
  // Rozšíření o spárování požádá samo (po instalaci, po startu Chromu, při otevření svého okna).
  // Původ požadavku (chrome-extension://<ID>) nastavuje prohlížeč a web ani jiné rozšíření ho
  // nepodvrhnou. Naše rozšíření – z Chrome Web Store, nebo ze složky, kterou připravila aplikace –
  // se proto spáruje hned a bez kódu. Jakékoli jiné dostane odpověď „kód“: spárovat ho jde jen
  // jednorázovým kódem, který člověk vytvoří na Macu. Schvalovací tlačítko pro cizí rozšíření tu
  // záměrně není – jiné rozšíření by mohlo svou žádost podstrčit těsně před kliknutím.
  // ID položky v obchodě přiděluje Google a známe ho už během kontroly. Důvěra v něj proto nečeká
  // na příznak zveřejnění (ten řídí jen to, jestli aplikace a web obchod nabízejí): verze aplikace
  // vydaná před schválením spáruje instalaci z obchodu sama, hned jak ji Google zveřejní.
  function duveryhodnaRozsireni() {
    const puvody = new Set();
    const obchod = adresaObchodu(CHROME_WEB_STORE_URL).match(/([a-p]{32})$/)?.[1];
    if (obchod) puvody.add(`chrome-extension://${obchod}`);
    const rozbalene = idRozbalenehoRozsireni(extensionPath);
    if (rozbalene) puvody.add(`chrome-extension://${rozbalene}`);
    return puvody;
  }

  async function pozadatOSparovani({ origin, installationId } = {}) {
    if (typeof origin !== 'string' || !EXTENSION_ORIGIN.test(origin) || !duveryhodnaRozsireni().has(origin)) return null;
    return vydejTokenRozsireni(origin, installationId);
  }

  async function vydejTokenRozsireni(origin, installationId) {
    const id = typeof installationId === 'string' && EXTENSION_INSTALLATION_ID.test(installationId) ? installationId : '';
    const token = crypto.randomBytes(32).toString('base64url');
    const now = Date.now();
    datastore.data.extensionInstallations = [
      ...datastore.data.extensionInstallations.filter((x) => !(x.origin === origin && x.id === id)),
      { id, origin, tokenHash: hashToken(token), pairedAt: now },
    ].slice(-EXTENSION_INSTALLATIONS_MAX);
    Object.assign(datastore.data.extension, { pairedAt: now, seenAt: now });
    await datastore.flush();
    integrations().then((v) => store.emit('integrations', v)).catch(() => {});
    return { token, version: VERSION };
  }

  // Token platí jen z původu, pro který byl vydán. Porovnávají se hashe stejné délky v konstantním čase.
  function extensionInstallation(token, origin) {
    if (typeof token !== 'string' || !token || typeof origin !== 'string' || !EXTENSION_ORIGIN.test(origin)) return null;
    const given = Buffer.from(hashToken(token), 'hex');
    return datastore.data.extensionInstallations.find((x) => x.origin === origin && crypto.timingSafeEqual(given, Buffer.from(x.tokenHash, 'hex'))) || null;
  }

  // `local: false` znamená požadavek z telefonu – ten nesmí dostat párovací kód ani seznam
  // spárovaných zařízení, jinak by si mohl přizvat další.
  function storageStatus() {
    const r = datastore.recovery;
    return {
      ok: !datastore.writeError,
      error: datastore.writeError ? datastore.writeError.message : null,
      recovery: r ? { at: r.at, from: r.from, preserved: path.basename(r.preserved) } : null,
    };
  }

  async function state({ local = true } = {}) {
    // První stažení stavu oknem: teprve teď se rozběhne dočítání starších konverzací (start()).
    // Okno po stavu ještě načítá písma, obrázky a další data: dočítání začne až po krátké pauze.
    setTimeout(() => prvniStav(), 1200).unref?.();
    return {
      version: VERSION,
      now: Date.now(),
      ready: store.ready,
      // Úložiště: rozhraní musí ukázat, když se data nedaří zapsat, a jednou i obnovu po poškození.
      storage: storageStatus(),
      windowDays: config.windowDays,
      host,
      sessions: store.list(),
      runtimes: store.runtimes,
      limits: store.limitList(),
      credits: store.creditList(),
      connectors: connectorList(),
      spend: spendPayload(),
      alerts: { unread: alerts.unread(), items: alerts.list().slice(0, 100) },
      settings: datastore.data.settings,
      // Stáhnutý soubor i informace o verzi zůstávají na hostitelském Macu; telefon je nepotřebuje.
      updates: local ? updates.state() : { status: 'disabled', currentVersion: VERSION, checkedAt: 0, latestVersion: '', asset: null, downloaded: null, error: '' },
      integrations: await integrations(),
      projects: projectsPayload(projects()),
      launch: launchPayload(),
      runs: runsPayload(),
      license: licenseStatus(),
      // Telefon uvidí jen, jestli je účet přihlášený – e-mail a jméno zůstávají na Macu.
      ucet: local ? ucetStav() : { stav: ucet.status().stav },
      usage: datastore.data.usage,
      customAgents: customAgentsPayload(),
      localAgents: store.localAgents,
      detekce: detekce.payload(),
      rozhodnuti: local ? rozhodnuti.seznam() : [],
      lan: local ? lan.status() : { ...lan.status(), pin: null, devices: [] },
      tunnels: local ? tunnelsPayload() : { at: 0, list: [], advice: null },
    };
  }

  const timers = [];
  let connectorsJson = '';
  // Okamžité ohlášení změny stavu zdroje (např. výpis procesů přestal fungovat) – jinak by ji
  // rozhraní uvidělo až při pravidelném porovnání po 5 s.
  function ohlasKonektory() {
    if (!store.ready) return;
    const next = JSON.stringify(connectorList());
    if (next !== connectorsJson) { connectorsJson = next; store.emit('connectors', JSON.parse(next)); }
  }

  async function start() {
    const t0 = Date.now();
    // Kopie rozšíření mimo balíček aplikace, ať ho aktualizace Agenteeq nerozbije.
    const ext = await syncExtension({ zdroj: EXTENSION_DIR, dataDir: config.dataDir });
    extensionPath = ext.path;
    if (ext.reason && !config.quiet) console.error('Agenteeq:', ext.reason);
    const whoami = hostIdentity ? Promise.resolve() : fullUserName().then((jmeno) => { if (jmeno) host.fullName = jmeno; });
    const launchReady = refreshLaunch().catch((err) => console.error('Agenteeq: zjištění spustitelných agentů selhalo:', err.message));
    apps = dry ? ALL_APPS : config.openApps && config.openMode === 'exec' ? await detectApps({ home: config.sourceHome }) : {};
    const results = await Promise.allSettled(list.map((c) => c.start()));
    results.forEach((r, i) => { if (r.status === 'rejected') console.error(`Agenteeq: konektor ${list[i].id} selhal:`, r.reason?.message || r.reason); });
    // Okno se otevře hned, jakmile konektory načtou nedávné konverzace. Hledání nainstalovaných
    // agentů (přihlašovací shell zsh -lc, na Macu i několik sekund) a jméno uživatele dorazí do
    // okna živě (launch, me) – start na ně nečeká (vlastník 8. 11. 2026: „žádné zdržovačky“).
    whoami.catch(() => {});
    let hookyJson = JSON.stringify(await claudeHooks().catch(() => null));
    store.reevaluate();
    store.ready = true;
    // Starší konverzace (plný průchod sledovaného období) se dočítají na pozadí a do okna přibývají
    // průběžně. Upozornění, souhrny projektů, historie Statistik a ohlášení nových nástrojů se
    // zapnou až po dočtení: jinak by se každá dočtená stará chyba nebo limit ohlásily jako nové.
    // Dočítání začne, jakmile okno stáhne první stav (nejpozději za 3 s): první vykreslení tak
    // nesoupeří s parsováním starších přepisů o jediné vlákno serveru.
    let startDocteni;
    const doctiPozadi = new Promise((resolve) => { startDocteni = resolve; });
    prvniStav = () => startDocteni();
    setTimeout(() => startDocteni(), 3000).unref?.();
    const dokonceno = doctiPozadi.then(() => { store.dociteni = true; return Promise.allSettled([launchReady, ...list.map((c) => c.dokoncit?.())]); }).then(() => {
      store.dociteni = false;
      if (stoppingRemote) return;
      // Okna si stáhnou úplný stav jednou (místo stovek jednotlivých zpráv během dočítání).
      store.emit('resync', { at: Date.now() });
      store.reevaluate();
      historie.aktualizuj(store.list());
      syncSnapshots();
      alerts.start();
      detekce.start();
      alerts.checkBudgets(spend());
      connectorsJson = JSON.stringify(connectorList());
      store.emit('connectors', JSON.parse(connectorsJson));
      log(`Agenteeq: dočteno ${store.list().length} konverzací za ${Date.now() - t0} ms.`);
    });
    // Výsledek aktualizace se promítne přes SSE hned po startu. Síť nesmí brzdit načtení lokálních dat.
    checkForUpdates().catch(() => {});
    // Ověření uloženého přihlášení jde po síti – start aplikace na něj nečeká.
    ucet.start().then(() => cloudSync.nactiVolbu()).then(() => cloudSync.synchronizuj()).catch(() => {});
    cloudSync.start();
    connectorsJson = JSON.stringify(connectorList());

    // Chyba pravidelné úlohy se zapíše jednou (stejná hláška se neopakuje) – tiše spolknutá by
    // v provozu zůstala neviditelná, i kdyby úloha padala při každém průchodu.
    const nahlasene = new Set();
    const every = (fn, ms) => {
      const t = setInterval(() => {
        Promise.resolve().then(fn).catch((err) => {
          const zprava = err?.stack || String(err);
          if (nahlasene.has(zprava)) return;
          nahlasene.add(zprava);
          console.error('Agenteeq: pravidelná úloha selhala:', zprava);
        });
      }, ms);
      t.unref?.();
      timers.push(t);
    };
    every(() => store.reevaluate(), 5000);
    // settings.json může přepsat jiný nástroj nebo ho uživatel upraví ručně. Změna propojení se
    // tak v Nastavení i u konverzací ukáže do 30 s, ne až po dalším načtení stránky.
    every(async () => {
      const json = JSON.stringify(await claudeHooks());
      if (json === hookyJson) return;
      hookyJson = json;
      store.emit('integrations', await integrations());
    }, 30000);
    // Historie Statistik: den se mění pomalu, souhrn za posledních 28 dní stačí přepočítat jednou za pár minut.
    every(() => historie.aktualizuj(store.list()), 5 * 60e3);
    // Restore after Wi-Fi changes, sleep or Tailscale starting after Agenteeq.
    every(() => restoreRemoteAccess(), 30000);
    if (datastore.data.customAgents.length) probeCustomAgents().catch(() => {});
    every(() => (datastore.data.customAgents.length ? probeCustomAgents() : null), 30000);
    every(() => alerts.checkLimitResets(), 20000);
    // Souhrn po skončení nočního ticha a po nárazu upozornění (src/alerts.js#tick). Po probuzení
    // Macu doběhne hned při prvním průchodu.
    every(() => alerts.tick(), 5000);
    every(() => checkProjectBudgets(), 60000);
    every(async () => {
      for (const c of list) if (c.kind === 'local' && c.id !== 'processes' && c.id !== 'cursor') await c.scan();
    }, config.scanIntervalMs);
    every(() => {
      const next = JSON.stringify(connectorList());
      if (next !== connectorsJson) { connectorsJson = next; store.emit('connectors', JSON.parse(next)); }
    }, 5000);
    every(() => spendChanged(), HOUR);
    // Ověření přihlášení (`claude auth status`, Codex) spouští samostatné procesy – okno na ně nečeká,
    // plán a limity se do Útraty promítnou, jakmile doběhnou.
    subscriptionJson = JSON.stringify(subscriptions());
    const predplatne = refreshSubscriptions().catch(() => {}).then(() => subscriptionsChanged());
    // Celé dočtení startu (testy, diagnostika): konverzace na pozadí i ověření předplatného.
    dokonceniStartu = Promise.allSettled([dokonceno, predplatne]);
    // Časem může zestárnout poslední pozorování plánu Codexu i bez nového souboru.
    every(() => subscriptionsChanged(), 60_000);
    every(() => refreshSubscriptions(), 2 * 60e3);
    // Nová verze se má ukázat nahoře sama, bez ruční kontroly (vlastník 24. 10. 2026): každých 15 min
    // (4 dotazy za hodinu, hluboko pod limitem GitHubu 60/h) a navíc při návratu do aplikace (app.js).
    every(() => checkForUpdates(), 15 * 60e3);
    rateFeed.start();
    // Selhání zápisu na pozadí (upozornění, projekty, výdaje) dřív skončilo jen v logu.
    let storageJson = JSON.stringify(storageStatus());
    every(() => {
      const next = JSON.stringify(storageStatus());
      if (next !== storageJson) { storageJson = next; store.emit('storage', JSON.parse(next)); }
    }, 5000);
    log(`Agenteeq: načteno ${store.list().length} konverzací za ${Date.now() - t0} ms.`);
  }

  async function stop() {
    rozhodnuti.stop();
    stoppingRemote = true;
    for (const t of timers) clearInterval(t);
    rateFeed.stop();
    for (const watcher of claudeAccountWatchers.values()) watcher.close();
    claudeAccountWatchers.clear();
    for (const watcher of codexAccountWatchers.values()) watcher.close();
    codexAccountWatchers.clear();
    ucet.stop();
    cloudSync.stop();
    napojeni.stop();
    await restoringRemote;
    await lan.stop();
    for (const c of list) {
      try { c.stop(); } catch { /* ignorovat při ukončení */ }
    }
    persistSnapshots.cancel();
    historie.aktualizuj(store.list());
    await historie.flush();
    await datastore.flush();
  }

  return {
    dokonceno: () => { prvniStav(); return dokonceniStartu; },
    config, host, datastore, store, alerts, secrets, notifier, connectors, runs, localChat, detekce, rozhodnuti,
    installInfo: () => ({ bin: BIN_PATH, root: ROOT_DIR, dataDir: config.dataDir }),
    connectorList, obnovVse, povolKlicenkuClaude, stavKlicenky, slozkyProjektu, spendPayload, exportSpend, rateFeed, refreshSubscriptions, spendChanged, integrations, zaznamenejHooky, state, start, stop, openSession, createExtensionPairCode, pairExtension, pozadatOSparovani, extensionInstallation, otevriObchod, takeWebHandoff, coNevim, extensionSeen, extensionStatus,
    licenseStatus, activateLicense, removeLicense, ucet, ucetStav, cloudSync, vratOkno, napojeni, objev,
    createProject, updateProject, reorderProjectList, removeProject, assignToProject, exportProject, projectsPayload: () => projectsPayload(projects()),
    setProjectMedia, removeProjectMedia, readProjectMedia, projectGit, launchTeam, projectWorkAction, checkProjectBudgets, projectMonthTokens,
    launch, launchPayload, refreshLaunch, runsPayload, listFolders, autostart, revealInstallPackage, checkForUpdates, downloadUpdate, revealUpdate, installUpdate, nastavDesktop, focusExtensionAgent, openExtensionAgent, openExtensionApp,
    // Dotaz rozhraní přepočítá dny v okně z živých konverzací, aby dnešek nebyl o minuty pozadu.
    historie: () => { historie.aktualizuj(store.list()); return historie.snapshot(); },
    planUsageHistory: (opts) => connectors['claude-desktop-usage']?.series(opts) ?? null,
    lan, push, pomocnik, odpovedet, muzeOdpovedet, sledujDetail, setLanAccess, setTailscaleAccess, bindLan, restoreRemoteAccess, focusRuntime, refreshTunnels, tunnelsPayload,
    runtimeFocusable: (id) => Boolean(RUNTIME_APPS[id]),
    customAgentsPayload, addCustomAgent, removeCustomAgent, probeCustomAgents, customAgentTypes: () => Object.entries(AGENT_TYPES).map(([id, t]) => ({ id, label: t.label })),
  };
}
