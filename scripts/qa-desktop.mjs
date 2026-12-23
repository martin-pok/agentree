import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { startTestServer, api } from '../test/helpers.mjs';
import { addTokens } from '../src/model.js';
import { normalizeCodexAccount } from '../src/provider-accounts.js';
const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const out = process.env.QA_OUTPUT_DIR || 'dist/qa';
await fs.mkdir(out, { recursive: true });
const results = [];
const engines = process.env.QA_ENGINE ? [process.env.QA_ENGINE] : ['chromium', 'webkit'];

// Nabídka výběru (projekt ve spouštěči) běží ve vrchní vrstvě s pevnou polohou. Kolečko na
// konci jejího seznamu nesmí posunout stránku pod ní a při posunu stránky (dojezd, klávesnice)
// nabídka jede s kapslí – nikdy nezůstane viset uprostřed obrazovky (0.46.80 se v aplikaci na
// Macu „odepnula“).
async function zkontrolujNabidkuPriPosunu(browser, engine, errors) {
  const server = await startTestServer();
  try {
    const a = api(server.url);
    await a.send('PUT', '/api/settings', { welcomeCompleted: true, objevHotovo: true, onboardingDismissed: true, lastSeenVersion: '999.0.0', language: 'cs' });
    const { PROJECT_COLORS } = await import('../src/projects.js');
    for (let i = 0; i < 12; i++) assert.equal((await a.send('POST', '/api/projects', { name: `QA projekt ${i + 1}`, color: PROJECT_COLORS[i % PROJECT_COLORS.length] })).status, 201);
    for (const [w, h] of [[1440, 900], [375, 812]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'no-preference', serviceWorkers: 'block' });
      await ctx.route('**/*', (route) => route.request().url().startsWith(server.url) ? route.continue() : route.abort());
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errors.push(`nabídka ${w}: ${e.message}`));
      await p.goto(`${server.url}/#/prehled`);
      const spoustec = p.locator('.lselect .picker-trigger').first();
      await spoustec.waitFor();
      await spoustec.scrollIntoViewIfNeeded();
      await spoustec.click();
      const menu = p.locator('.picker-menu');
      await menu.waitFor();
      const y0 = await p.evaluate(() => scrollY);
      const box = await menu.boundingBox();
      await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, 300); await p.waitForTimeout(40); }
      await p.waitForTimeout(450);
      assert.equal(await p.evaluate(() => scrollY), y0, `${engine} ${w}: kolečko v nabídce posunulo stránku pod ní`);
      await p.evaluate(() => scrollBy(0, 60));
      await p.waitForTimeout(250);
      const poloha = await p.evaluate(() => {
        const m = document.querySelector('.picker-menu');
        const k = document.querySelector('.picker-trigger[aria-expanded="true"]')?.closest('.lselect');
        if (!m || !k) return { zavreno: true };
        const mr = m.getBoundingClientRect(), kr = k.getBoundingClientRect();
        return { mezera: Math.round(mr.top >= kr.bottom ? mr.top - kr.bottom : kr.top - mr.bottom) };
      });
      assert.ok(poloha.zavreno || (poloha.mezera >= 0 && poloha.mezera <= 10), `${engine} ${w}: nabídka se od kapsle odpojila ${JSON.stringify(poloha)}`);
      await ctx.close();
    }
  } finally {
    await server.close();
  }
}

// Rozhodnutí v Agenteeq (src/rozhodnuti.js): skutečná žádost Claude Code se ukáže všude, kde jde
// rozhodnout, vždy s přesným příkazem, pravidlem pro „příště se neptat“ a odpočtem – nikdy se
// neschvaluje naslepo podle popisu. Klepnutí v okně dojde až do odpovědi hooku. Na úzkém okně
// karta v rohu nepřeteče přes okraj a tlačítka mají cílovou plochu aspoň 40 px.
async function zkontrolujRozhodnuti(browser, engine, errors) {
  const server = await startTestServer();
  try {
    const a = api(server.url);
    await a.send('PUT', '/api/settings', { welcomeCompleted: true, objevHotovo: true, onboardingDismissed: true, lastSeenVersion: '999.0.0', language: 'cs' });
    const SID = 'aaaaaaaa-2222-4222-8222-000000000001';
    const PRIKAZ = 'rm -rf node_modules && npm ci';
    const cc = server.app.connectors['claude-code'];
    const zad = { session_id: SID, hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command: PRIKAZ, description: 'Přeinstalovat balíčky' }, cwd: '/Users/jan/Design & Web',
      permission_suggestions: [{ type: 'addRules', rules: [{ toolName: 'Bash', ruleContent: 'npm ci:*' }], behavior: 'allow', destination: 'localSettings' }] };
    await cc.ingestHook({ session_id: SID, hook_event_name: 'UserPromptSubmit', prompt: 'QA rozhodnutí', cwd: zad.cwd });
    await cc.ingestHook({ session_id: SID, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_use_id: 'toolu_qa1', tool_input: zad.tool_input, cwd: zad.cwd });
    await cc.ingestHook(zad);
    assert.equal((await a.send('POST', '/api/ui/pritomnost', { videt: true })).status, 200);
    const odpoved = server.app.rozhodnuti.zadost(zad, { toolUseId: 'toolu_qa1' });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await ctx.route('**/*', (route) => route.request().url().startsWith(server.url) ? route.continue() : route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`rozhodnutí: ${e.message}`));
    await p.goto(`${server.url}/#/prehled`);
    const karta = p.locator('.decision', { has: p.locator('.decision-rozh') });
    await karta.waitFor();
    assert.equal((await karta.locator('.rozh-prikaz').textContent()).trim(), PRIKAZ, `${engine}: Přehled neukazuje přesný příkaz`);
    assert.match(await karta.locator('.rozh-pravidlo').textContent(), /Bash\(npm ci:\*\)/, `${engine}: Přehled neukazuje trvalé pravidlo`);
    assert.match(await karta.locator('[data-rozh-cas]').textContent(), /zeptá v terminálu/);
    await p.waitForFunction(() => document.querySelector('.rozh-oblast')?.hidden === true, null, { timeout: 3000 });
    // Jinde v aplikaci: karta v rohu, s týmiž podrobnostmi.
    await p.goto(`${server.url}/#/nastaveni`);
    const roh = p.locator('.rozh-oblast .rozh-karta');
    await roh.waitFor();
    assert.equal((await roh.locator('.rozh-prikaz').textContent()).trim(), PRIKAZ);
    await roh.locator('[data-rozh-akce="povolit"]').click();
    const vysledek = await Promise.race([odpoved, new Promise((r) => setTimeout(() => r('timeout'), 5000))]);
    assert.deepEqual(vysledek?.hookSpecificOutput?.decision, { behavior: 'allow' }, `${engine}: klepnutí na Povolit nedošlo do hooku`);
    await p.waitForFunction(() => !document.querySelector('.rozh-oblast [data-rozh]'), null, { timeout: 3000 });
    // Úzké okno: druhá žádost, karta v rohu se vejde a tlačítka jsou dost velká.
    await p.setViewportSize({ width: 375, height: 812 });
    const druha = server.app.rozhodnuti.zadost(zad, { toolUseId: 'toolu_qa1' });
    await roh.waitFor();
    const mira = await p.evaluate(() => {
      const k = document.querySelector('.rozh-oblast .rozh-karta').getBoundingClientRect();
      const tl = [...document.querySelectorAll('.rozh-oblast [data-rozh-akce]')].map((b) => b.getBoundingClientRect().height);
      return { vlevo: k.left, vpravo: innerWidth - k.right, nejmensi: Math.min(...tl), siroke: document.documentElement.scrollWidth > innerWidth };
    });
    assert.ok(mira.vlevo >= 8 && mira.vpravo >= 8 && !mira.siroke, `${engine}: karta v rohu přetéká na 375 px: ${JSON.stringify(mira)}`);
    assert.ok(mira.nejmensi >= 40, `${engine}: tlačítko rozhodnutí na 375 px má jen ${mira.nejmensi} px`);
    await p.locator('.rozh-oblast [data-rozh-akce="zamitnout"]').click();
    assert.equal((await druha)?.hookSpecificOutput?.decision?.behavior, 'deny');
    await ctx.close();
  } finally {
    server.app.rozhodnuti.stop();
    await server.close();
  }
}

// Postranní panel: poslední položka nabídky (Nastavení) je celá vidět na každé výšce okna
// 620–1200 px při šířce 881, 1180 i 1440 px, česky i anglicky. Dřív se nabídka potichu rolovala
// a na okně 1440 × 950 Nastavení schovala celé. Měří se nejhorší obsah: dva řádky zdrojů tokenů,
// patička s hlášením o výpadku spojení a nakonec i víc zdrojů, než se kdy vypíše. Profil, který
// místo uvolňuje, se přitom nesmí oříznout – musí se přeskládat, ne „nějak vejít“. Zátěžový případ
// (patička o 48 px vyšší, jako by prohlížeč měřil písmo jinak) ověří, že profil místo ořezu
// zvolí menší podobu, nebo se schová celý.
//
// Po změně velikosti okna se měří až v ustáleném stavu: okno má novou velikost, panel výšku
// podle ní a rozvržení panelu se dva snímky po sobě nezměnilo. Hned po velké změně okna má i
// Chromium panel už v nové výšce, ale profil ještě ve staré podobě (avatar 80 px v kontejneru
// 60 px) – ustálí se až o snímek později. Pevné čekání proto nestačilo a WebKit na pomalém stroji
// měřil ještě během přeskládání (jednorázově „Nastavení skryté o 86 px“ při 1180 × 650).
async function zkontrolujPostranniPanel(browser, engine, errors) {
  const server = await startTestServer();
  try {
    for (const [id, app, provider] of [['a', 'Codex', 'openai'], ['b', 'Claude Code', 'anthropic'], ['c', 'Cursor', 'cursor']]) {
      const s = server.app.store.ensure({ connector: 'codex', localId: `qa-panel-${id}`, provider, app });
      Object.assign(s, { title: `QA panel ${id}`, lastAt: Date.now(), startedAt: Date.now() - 60000 });
      addTokens(s, Date.now(), { input: 1200000, output: 300000 });
      server.app.store.commit(s);
    }
    await api(server.url).send('PUT', '/api/settings', { welcomeCompleted: true, objevHotovo: true, onboardingDismissed: true, lastSeenVersion: '999.0.0' });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await ctx.route('**/*', (route) => route.request().url().startsWith(server.url) ? route.continue() : route.abort());
    for (const jazyk of ['cs', 'en']) {
      assert.equal((await api(server.url).send('PUT', '/api/settings', { language: jazyk })).status, 200);
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errors.push(`postranní panel ${jazyk}: ${e.message}`));
      await p.goto(`${server.url}/#/prehled`);
      await p.waitForFunction(() => document.querySelectorAll('.budget-src span').length === 2);
      await p.evaluate(() => document.fonts.ready);
      assert.equal(await p.evaluate(() => document.documentElement.lang), jazyk);
      const zmer = () => p.evaluate(() => {
        const sb = document.querySelector('.sidebar');
        const sbr = sb.getBoundingClientRect();
        const dole = sbr.bottom - parseFloat(getComputedStyle(sb).paddingBottom);
        const nav = document.querySelector('.nav');
        const nr = nav.getBoundingClientRect();
        const polozky = [...nav.querySelectorAll('a')].filter((a) => getComputedStyle(a).display !== 'none');
        const posledni = polozky.at(-1).getBoundingClientRect();
        const pr = document.querySelector('.profile').getBoundingClientRect();
        const obsah = document.querySelector('.profile-in');
        const schovany = getComputedStyle(obsah).visibility === 'hidden';
        const zdroje = document.querySelector('.budget-src');
        const popisek = document.querySelector('.budget-label');
        return {
          polozek: polozky.length,
          posledni: polozky.at(-1).getAttribute('href'),
          skryto: Math.round(Math.max(0, posledni.bottom - Math.min(nr.bottom, dole), nr.top - posledni.top)),
          roluje: nav.scrollHeight > nav.clientHeight + 1,
          paticka: Math.round(Math.max(0, document.querySelector('.side-foot').getBoundingClientRect().bottom - dole)),
          schovany,
          profil: schovany ? 0 : Math.round(Math.max(0, obsah.getBoundingClientRect().bottom - pr.bottom)),
          pres: Math.round(Math.max(0, Math.min(pr.bottom, nr.bottom) - Math.max(pr.top, nr.top))),
          radkyZdroju: zdroje && getComputedStyle(zdroje).display !== 'none' ? Math.round(zdroje.getBoundingClientRect().height / 16.8) : 0,
          popisekUseknuty: !schovany && popisek.scrollWidth > popisek.clientWidth + 1,
        };
      });
      const chyby = [];
      for (const [pripad, priprava] of [
        ['', () => {}],
        // Patička s hlášením o výpadku spojení je nejvyšší, jakou může mít.
        [' bez spojení', () => document.getElementById('side-foot').insertAdjacentHTML('afterbegin', '<span class="source-state" data-qa-panel><i class="dot dot--down"></i>Bez spojení se serverem</span>')],
        // K tomu víc zdrojů, než aplikace vypisuje: rozpis má i tak nejvýš dva celé řádky.
        [' bez spojení a se šesti zdroji', () => { document.querySelector('.budget-src').insertAdjacentHTML('beforeend', '<span data-qa-panel>Gemini CLI <b>1 M</b></span><span data-qa-panel>Qwen Code <b>1 M</b></span><span data-qa-panel>Copilot CLI <b>1 M</b></span><span data-qa-panel>Ollama <b>1 M</b></span>'); }],
        // Zátěž: patička o 48 px vyšší. Profil smí ustoupit do menší podoby nebo se schovat, ne oříznout.
        [' s patičkou vyšší o 48 px', () => document.getElementById('side-foot').insertAdjacentHTML('beforeend', '<div data-qa-panel style="height:48px"></div>')],
      ]) {
        await p.evaluate(priprava);
        for (const sirka of [881, 1180, 1440]) {
          for (let vyska = 620; vyska <= 1200; vyska += 30) {
            await p.setViewportSize({ width: sirka, height: vyska });
            await p.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h
              && Math.abs(document.querySelector('.sidebar').getBoundingClientRect().height - (h - 24)) < 1, [sirka, vyska]);
            await p.evaluate(() => new Promise((hotovo) => {
              const podpis = () => ['.sidebar', '.profile', '.profile-in', '.profile-in .avatar', '.nav', '.side-foot']
                .map((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? `${r.top},${r.width},${r.height}` : '-'; }).join('|');
              let pred = '';
              let stejne = 0;
              (function snimek() {
                const ted = podpis();
                stejne = ted === pred ? stejne + 1 : 0;
                pred = ted;
                if (stejne >= 2) hotovo(); else requestAnimationFrame(snimek);
              })();
            }));
            const m = await zmer();
            const kde = `${engine} ${jazyk} ${sirka}×${vyska}${pripad}`;
            if (m.polozek !== 8 || !/nastaveni$/.test(m.posledni)) chyby.push(`${kde}: v nabídce je ${m.polozek} položek, poslední ${m.posledni}`);
            if (m.skryto || m.roluje) chyby.push(`${kde}: Nastavení je skryté o ${m.skryto} px${m.roluje ? ', nabídka roluje' : ''}`);
            if (m.paticka) chyby.push(`${kde}: patička přečnívá z panelu o ${m.paticka} px`);
            if (m.profil) chyby.push(`${kde}: profil je oříznutý o ${m.profil} px`);
            // V běžném stavu má panel na každé výšce místo aspoň na profil na jeden řádek.
            if (!pripad && m.schovany) chyby.push(`${kde}: profil se schoval, ač má být vidět`);
            if (m.pres) chyby.push(`${kde}: profil zasahuje do nabídky o ${m.pres} px`);
            if (m.radkyZdroju > 2) chyby.push(`${kde}: rozpis zdrojů má ${m.radkyZdroju} řádky`);
            if (m.popisekUseknuty) chyby.push(`${kde}: popisek dnešních tokenů je uříznutý`);
          }
        }
      }
      await p.close();
      assert.deepEqual(chyby, [], `${engine}: postranní panel\n${chyby.join('\n')}`);
    }
    await ctx.close();
  } finally {
    await server.close();
  }
}

// Proces bez přepisu není konverzace. Musí mít vlastní ověřený stav, bez falešného „čeká na
// zadání“, bez otevření aplikace a bez přiřazení k projektu. Po skončení se místo obecného 404
// zobrazí přesný důvod. Výpis procesů je řízený, takže QA nečte data z počítače, na kterém běží.
async function zkontrolujProcesBezPrepisu(browser, engine, errors) {
  const vypisProcesu = async () => ({ ok: true, stdout: ' 4242 00:01 0.0 100 /usr/local/bin/claude' });
  const server = await startTestServer({ AGENTEEQ_PROCESSES: '1', AGENTEEQ_PROCESS_MS: '60000' }, { vypisProcesu });
  try {
    // Snímek má kontrolovat detail procesu, ne překrytý úvodní průvodce nového profilu.
    await api(server.url).send('PUT', '/api/settings', { welcomeCompleted: true, objevHotovo: true, onboardingDismissed: true, lastSeenVersion: '999.0.0' });
    const id = 'claude-code:proces-4242';
    await new Promise((resolve, reject) => {
      const end = Date.now() + 3000;
      (async function check() {
        if (server.app.store.summary(id)) return resolve();
        if (Date.now() > end) return reject(new Error(`${engine}: proces bez přepisu se neobjevil`));
        setTimeout(check, 25);
      })();
    });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await ctx.route('**/*', (route) => route.request().url().startsWith(server.url) ? route.continue() : route.abort());
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`proces bez přepisu: ${e.message}`));
    await page.goto(`${server.url}/#/agent/${encodeURIComponent(id)}`);
    await page.getByText('Detekovaný proces bez přepisu', { exact: true }).waitFor();
    assert.equal(await page.getByText('Čeká na zadání', { exact: true }).count(), 0, `${engine}: proces se vydává za čekající konverzaci`);
    assert.equal(await page.locator('[data-open-target], [data-action="assign"]').count(), 0, `${engine}: proces nabízí akci pro neexistující konverzaci`);
    assert.equal(await page.getByText('Bez přepisu nelze ověřit hlavního ani pomocného agenta.', { exact: true }).count(), 1, `${engine}: detail procesu nepopisuje hranici jistoty`);
    await page.screenshot({ path: `dist/qa/${engine}-detected-process.png` });
    server.app.store.remove(id);
    await page.reload();
    await page.getByText('Detekovaný proces už není aktivní', { exact: true }).waitFor();
    await page.getByText('Detekovaný proces už v přehledu není. Pokud vytvořil přepis, najdeš ho mezi agenty.', { exact: true }).waitFor();
    await ctx.close();
  } finally {
    await server.close();
  }
}

// Počítadla v nástupu obrazovky: každá číslice má písmo svého čísla po celou dobu animace.
// Dřív obecné „.pb-stat span“ zmenšilo číslice v Přehledu na 12 px a až po animaci naskočily
// na 26 px. Měří se ve chvíli, kdy počítadlo ještě jede (pohyb povolený), na každé obrazovce.
async function zkontrolujPocitadla(browser, engine) {
  const server = await startTestServer();
  const ses = server.app.store.ensure({ connector: 'codex', localId: 'qa-odo', provider: 'openai', app: 'Codex' });
  Object.assign(ses, { title: 'QA – počítadla', lastAt: Date.now(), startedAt: Date.now() - 60000 });
  addTokens(ses, Date.now(), { input: 1234567, output: 89012 });
  server.app.store.commit(ses);
  const chyby = [];
  let mereni = 0;
  try {
    for (const sirka of [1440, 375]) {
      const ctx = await browser.newContext({ viewport: { width: sirka, height: 900 }, reducedMotion: 'no-preference', serviceWorkers: 'block' });
      const p = await ctx.newPage();
      for (const trasa of ['prehled', 'agenti', 'projekty', 'statistiky', 'utrata', 'upozorneni', 'nastaveni']) {
        await p.goto(`${server.url}/#/${trasa}`);
        await p.waitForSelector('.odo-cislo', { timeout: 3000 }).catch(() => {});
        const vys = await p.evaluate(() => [...document.querySelectorAll('.odo-cislo')].map((c) => {
          const hf = getComputedStyle(c.parentElement).fontSize;
          const zle = [c, ...c.querySelectorAll('.odo, .odo span')].filter((s) => getComputedStyle(s).fontSize !== hf).map((s) => getComputedStyle(s).fontSize);
          return { kde: c.parentElement.parentElement?.className || c.parentElement.tagName, hf, zle: [...new Set(zle)] };
        }));
        mereni += vys.length;
        for (const v of vys) if (v.zle.length) chyby.push(`${sirka}px /${trasa} ${v.kde}: číslo ${v.hf}, číslice ${v.zle.join(', ')}`);
      }
      await ctx.close();
    }
  } finally {
    await server.close();
  }
  assert.ok(mereni > 0, `${engine}: žádné počítadlo v nástupu se nenašlo`);
  assert.deepEqual(chyby, [], `${engine}: číslice počítadla mají během nástupu jinou velikost než číslo\n${chyby.join('\n')}`);
  results.push({ engine, check: 'počítadla v nástupu mají písmo svého čísla', mereni });
}

// Plynulost (0.33.0). Měří se na seznamu 140 agentů s povoleným pohybem:
//   - živá událost na Agentech vymění v DOM jen pár uzlů (dřív přes 800 a WebKit na to potřeboval
//     snímek nad 50 ms; kurzor ztrácel najetí),
//   - u odrolované stránky zůstane řádek pod čtenářem na místě, i když se seznam nad ním
//     přeskládá (WebKit overflow-anchor neuplatní, obsah dřív poskočil o řádek),
//   - po živé události nezůstane rozjetý přesun ani průhledný řádek,
//   - změna motivu po sobě nenechá vypnuté přechody,
//   - Chromium: přepnutí obrazovky bez dlouhé úlohy nad 50 ms, načtení bez posunu rozvržení
//     (CLS) a opakované návštěvy Projektů bez úniku posluchačů a uzlů.
async function zkontrolujPlynulost(browser, engine) {
  const server = await startTestServer();
  const store = server.app.store;
  const radky = [];
  const ted = Date.now();
  for (let i = 0; i < 140; i++) {
    const s = store.ensure({ connector: i % 2 ? 'codex' : 'claude-code', localId: `qa-plyn-${i}`, provider: i % 2 ? 'openai' : 'anthropic', app: i % 2 ? 'Codex' : 'Claude Code' });
    Object.assign(s, { title: `QA plynulost ${i + 1}`, startedAt: ted - 9e6, lastAt: ted - (i + 1) * 6e5 });
    addTokens(s, ted - (i + 1) * 6e5, { input: 1000 * (i + 1), output: 100 });
    store.commit(s);
    radky.push(s);
  }
  await api(server.url).send('PUT', '/api/settings', { welcomeCompleted: true, objevHotovo: true, onboardingDismissed: true, lastSeenVersion: '999.0.0' });
  assert.equal((await api(server.url).send('POST', '/api/projects', { name: 'QA plynulost' })).status, 201);
  const ozivit = (s) => { s.lastAt = Date.now(); addTokens(s, Date.now(), { input: 500, output: 50 }); store.commit(s); };
  const mereni = {};
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference', serviceWorkers: 'block' });
  try {
    await ctx.addInitScript(() => {
      const P = (window.__qaPlyn = { lt: [], cls: 0 });
      try { new PerformanceObserver((l) => l.getEntries().forEach((e) => P.lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); } catch { /* WebKit longtask nemá */ }
      try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) P.cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch { /* WebKit layout-shift nemá */ }
    });
    const p = await ctx.newPage();
    const chyby = [];
    p.on('pageerror', (e) => chyby.push(e.message));
    await p.goto(`${server.url}/#/agenti`);
    await p.waitForFunction(() => document.querySelectorAll('[data-region="table"] [data-key]').length >= 140, null, { timeout: 5000 });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(2400);
    if (engine === 'chromium') {
      mereni.clsNacteni = await p.evaluate(() => +window.__qaPlyn.cls.toFixed(4));
      assert.ok(mereni.clsNacteni < 0.01, `${engine}: načtení posunulo rozvržení (CLS ${mereni.clsNacteni})`);
    }

    // Živá událost: počet vyměněných uzlů v tabulce.
    await p.evaluate(() => {
      window.__qaMut = 0;
      // Kolik řádků živá událost skutečně rozebírá z HTML (#401): nezměněné jdou do šablony jen jako
      // zástupka s klíčem. Počítá se u šablon s hlavičkou tabulky, tedy jen u seznamu agentů.
      window.__qaRozbor = [];
      const vlastnost = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
      Object.defineProperty(HTMLTemplateElement.prototype, 'innerHTML', { configurable: true, get: vlastnost.get, set(html) {
        if (html.includes('row-head')) window.__qaRozbor.push((html.match(/data-key=/g) || []).length - (html.match(/data-key="[^"]*" data-beze-zmeny/g) || []).length);
        vlastnost.set.call(this, html);
      } });
      new MutationObserver((ms) => { for (const m of ms) window.__qaMut += m.addedNodes.length + m.removedNodes.length; })
        .observe(document.querySelector('[data-region="table"]'), { childList: true, subtree: true });
    });
    for (const i of [60, 61, 62]) {
      ozivit(radky[i]);
      await p.waitForFunction((t) => document.querySelector('[data-region="table"] [data-key]:nth-child(2)')?.textContent.includes(t), `QA plynulost ${i + 1}`, { timeout: 3000 });
    }
    mereni.mutaciNaUdalost = Math.round((await p.evaluate(() => window.__qaMut)) / 3);
    assert.ok(mereni.mutaciNaUdalost <= 60, `${engine}: živá událost vyměnila ${mereni.mutaciNaUdalost} uzlů tabulky (seznam se má slučovat, ne přepisovat)`);
    const rozbor = await p.evaluate(() => window.__qaRozbor);
    mereni.rozebranychRadku = Math.max(...rozbor);
    assert.ok(rozbor.length >= 3 && mereni.rozebranychRadku <= 3, `${engine}: živá událost znovu rozebrala ${mereni.rozebranychRadku} řádků ze 140 (má jen změněné)`);
    // Změna textu nesmí překreslit robota: zůstane tentýž uzel (jinak začne pohyb od začátku) a právě
    // jeden. Totéž pro karty v pásu na Přehledu, kam robota, jméno a model doplňuje home-studio.js.
    const robotiZustali = async (karta, id, text) => {
      await p.waitForFunction(([k, i]) => document.querySelector(`${k}[data-key="${i}"] .robot`), [karta, id], { timeout: 5000 });
      await p.evaluate(([k, i]) => { document.querySelector(`${k}[data-key="${i}"] .robot`).__qaRobot = 1; }, [karta, id]);
      const s = radky.find((x) => x.id === id);
      s.title = text; s.lastAt = Date.now(); store.commit(s);
      await p.waitForFunction(([k, i, t]) => document.querySelector(`${k}[data-key="${i}"]`)?.textContent.includes(t), [karta, id, text], { timeout: 3000 });
      const v = await p.evaluate(([k, i]) => { const li = document.querySelector(`${k}[data-key="${i}"]`); const q = (x) => li.querySelectorAll(x).length; return { tentyz: li.querySelector('.robot')?.__qaRobot === 1, robotu: q('.robot'), jmen: q('.agent-jmeno, .studio-jmeno'), modelu: q('.studio-model'), zastupek: q('[data-beze-zmeny]') }; }, [karta, id]);
      assert.deepEqual(v, { tentyz: true, robotu: 1, jmen: 1, modelu: karta.includes('pb-agents') ? 1 : 0, zastupek: 0 }, `${engine}: živá událost překreslila robota v ${karta}`);
    };
    await robotiZustali('[data-region="table"] ', radky[62].id, 'QA robot zůstal');
    const poradi = await p.evaluate(() => { const t = document.querySelector('[data-region="table"]'); return { zastupky: t.querySelectorAll('[data-beze-zmeny]').length, radku: t.querySelectorAll('[data-key]').length, ruznych: new Set([...t.querySelectorAll('[data-key]')].map((n) => n.dataset.key)).size }; });
    assert.deepEqual(poradi, { zastupky: 0, radku: 140, ruznych: 140 }, `${engine}: sloučení nechalo zástupku nebo ztratilo řádek`);
    await p.waitForTimeout(600);
    // Klidový život robotů (dech, rozhlížení) běží záměrně pořád; hlídá se přesun řádků.
    const zbytky = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.target?.closest?.('[data-region="table"]') && !a.effect.target.closest('.robot')).length);
    assert.equal(zbytky, 0, `${engine}: po živé události zůstal v tabulce rozjetý přesun`);
    const pruhledne = await p.evaluate(() => [...document.querySelectorAll('[data-region="table"] [data-key]')].filter((n) => getComputedStyle(n).opacity !== '1').length);
    assert.equal(pruhledne, 0, `${engine}: po živé události zůstal průhledný řádek`);

    // Kotva: řádek pod čtenářem zůstane týž a na stejném místě.
    await p.mouse.move(700, 450);
    await p.mouse.wheel(0, 1400);
    await p.waitForFunction(() => scrollY > 1000, null, { timeout: 3000 });
    // Plynulý dojezd kolečka musí doběhnout, jinak se měří pohyb stránky, ne skok obsahu.
    const ustalit = () => p.evaluate(() => new Promise((hotovo) => {
      let posledni = -1, klid = 0;
      const krok = () => { klid = scrollY === posledni ? klid + 1 : 0; posledni = scrollY; if (klid >= 8) hotovo(scrollY); else requestAnimationFrame(krok); };
      requestAnimationFrame(krok);
    }));
    await ustalit();
    // Agenti jsou karty v mřížce: pevný bod by mohl padnout do mezery mezi kartami. Měří se
    // ve středu karty, která je v polovině výšky okna.
    const [mx, my] = await p.evaluate(() => {
      const vzdal = (r) => { const b = r.getBoundingClientRect(); return Math.abs(b.top + b.height / 2 - innerHeight / 2); };
      const k = [...document.querySelectorAll('[data-region="table"] [data-key]')].sort((a, b) => vzdal(a) - vzdal(b))[0];
      const b = k.getBoundingClientRect();
      return [Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2)];
    });
    await p.mouse.move(mx, my);
    const pod = () => p.evaluate(([x, y]) => { const r = document.elementFromPoint(x, y)?.closest('[data-key]'); return r ? { klic: r.dataset.key, top: Math.round(r.getBoundingClientRect().top) } : null; }, [mx, my]);
    for (const i of [120, 121]) {
      const pred = await pod();
      assert.ok(pred, `${engine}: pod kurzorem není řádek`);
      ozivit(radky[i]);
      await p.waitForFunction(([id, at]) => document.querySelector(`[data-key="${id}"] [data-ago]`)?.dataset.ago === String(at), [radky[i].id, radky[i].lastAt], { timeout: 3000 });
      // Přesun řádků (dojezd) musí doběhnout: jeho doznívající transform by se jinak četl jako skok.
      // Nekonečné smyčky (život robotů, pracovní dílna) nikdy neskončí – čeká se jen na konečné.
      await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
      await ustalit();
      const po = await pod();
      assert.equal(po?.klic, pred.klic, `${engine}: živá událost nad čtenářem posunula obsah (pod kurzorem byl ${pred.klic}, je ${po?.klic})`);
      assert.ok(Math.abs(po.top - pred.top) <= 1, `${engine}: řádek pod čtenářem poskočil o ${po.top - pred.top} px`);
    }
    mereni.kotva = 'drží';

    // Změna motivu nenechá vypnuté přechody.
    for (const vzhled of ['dark', 'light']) {
      await api(server.url).send('PUT', '/api/settings', { appearance: vzhled });
      await p.waitForFunction((v) => document.documentElement.dataset.theme === v, vzhled, { timeout: 3000 });
      await p.waitForFunction(() => !document.documentElement.classList.contains('meni-motiv'), null, { timeout: 1500 });
    }

    if (engine === 'chromium') {
      // Přepnutí obrazovek: obrazovka neprojde, jen když dlouhou úlohu nad 50 ms měla při obou
      // návštěvách (jednorázový úklid paměti na sdíleném stroji CI tak test neshodí).
      const dlouhe = {};
      for (const kolo of [0, 1]) {
        for (const trasa of ['prehled', 'agenti', 'projekty', 'statistiky', 'utrata', 'upozorneni', 'dovednosti', 'nastaveni']) {
          await p.evaluate(() => { window.__qaPlyn.lt = []; });
          await p.click(`.nav [data-nav="${trasa}"]`);
          await p.waitForTimeout(900);
          const lt = await p.evaluate(() => window.__qaPlyn.lt.filter((d) => d > 50));
          (dlouhe[trasa] ||= []).push(lt.length ? Math.max(...lt) : 0);
        }
      }
      mereni.dlouheUlohyMs = dlouhe;
      const spatne = Object.entries(dlouhe).filter(([, v]) => v.every((d) => d > 50));
      assert.deepEqual(spatne, [], `${engine}: přepnutí obrazovky má dlouhou úlohu nad 50 ms: ${JSON.stringify(spatne)}`);

      // Únik: deset návštěv Projektů a Agentů nesmí přidávat posluchače ani uzly.
      const cdp = await ctx.newCDPSession(p);
      await cdp.send('Performance.enable');
      const stav = async () => {
        // Počkej na dávky řádků (700 ms) i dokončení gest (1600 ms);
        // měření během přechodu počítalo dočasné SVG jako únik.
        await p.waitForTimeout(2000);
        // The real entrance lasts 2200 ms. Measure settled screens, not live odometer SVGs.
        await p.waitForFunction(() => !document.querySelector('#view.is-entering'));
        await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        // Tři měření po úklidu paměti, platí nejnižší: obrazovka, kterou prohlížeč v pomalém CI
        // uvolní až o chvíli později, se tak nepočítá jako únik. Skutečný únik zůstane ve všech třech.
        const vzorky = [];
        for (let i = 0; i < 3; i++) {
          await cdp.send('HeapProfiler.collectGarbage');
          vzorky.push(Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])));
          if (i < 2) await p.waitForTimeout(500);
        }
        return { posluchacu: Math.min(...vzorky.map((m) => m.JSEventListeners)), uzlu: Math.min(...vzorky.map((m) => m.Nodes)) };
      };
      const kolo = async () => { for (const t of ['projekty', 'agenti']) { await p.click(`.nav [data-nav="${t}"]`); await p.waitForTimeout(500); } };
      await kolo();
      const zacatek = await stav();
      for (let i = 0; i < 5; i++) await kolo();
      const konec = await stav();
      mereni.unik = { posluchacu: konec.posluchacu - zacatek.posluchacu, uzlu: konec.uzlu - zacatek.uzlu };
      assert.ok(mereni.unik.posluchacu <= 2, `${engine}: návštěvy Projektů přidávají posluchače (${JSON.stringify(mereni.unik)})`);
      assert.ok(mereni.unik.uzlu <= 300, `${engine}: návštěvy Projektů nechávají v paměti uzly (${JSON.stringify(mereni.unik)})`);
    }
    Object.assign(radky[62], { running: true, runningAt: Date.now(), lastAt: Date.now(), staleMs: 6e5 });
    store.commit(radky[62]);
    await p.click('.nav [data-nav="prehled"]');
    await robotiZustali('.pb-agents ', radky[62].id, 'QA robot v pásu zůstal');
    assert.deepEqual(chyby, [], `${engine}: chyby skriptu při měření plynulosti`);
  } finally {
    await ctx.close();
    await server.close();
  }
  results.push({ engine, check: 'plynulost: slučování, kotva, motiv, dlouhé úlohy, únik', mereni });
  console.log(`${engine} plynulost: ${JSON.stringify(mereni)}`);
}

// Horní lišta při posouvání (public/js/lista-pri-posunu.js) s povoleným pohybem: dolů se schová
// mimo okno a nejde do Tabu, nahoru vyjede na své místo s gradientem, šum trackpadu ji nerozhodí,
// na začátku stránky stojí v toku. V Nastavení na telefonu záložky skupin nikdy nezajedou pod lištu.
async function zkontrolujListuPriPosunu(browser, engine) {
  const { pripravUkazku } = await import('./demo-fixture.mjs');
  const server = await pripravUkazku();
  let mereni = 0;
  try {
    for (const [sirka, vyska] of [[1440, 900], [375, 812]]) {
      const ctx = await browser.newContext({ viewport: { width: sirka, height: vyska }, reducedMotion: 'no-preference', serviceWorkers: 'block', hasTouch: sirka < 500 });
      const p = await ctx.newPage();
      for (const trasa of ['prehled', 'nastaveni']) {
        await p.goto(`${server.url}/#/${trasa}`);
        await p.locator('.view').waitFor();
        await p.waitForTimeout(400);
        const stav = () => p.evaluate(() => {
          const t = document.querySelector('.topbar').getBoundingClientRect();
          const nav = document.querySelector('.set-nav')?.getBoundingClientRect();
          return { lista: document.documentElement.dataset.lista, top: Math.round(t.top), bottom: Math.round(t.bottom), inert: document.querySelector('.topbar').inert,
            gradient: Number(getComputedStyle(document.querySelector('.topbar'), '::before').opacity), nav: nav && Math.round(nav.top), y: scrollY };
        });
        const kde = `${engine} ${sirka} /${trasa}`;
        // Posun po krocích jako kolečko nebo prst. WebKit s dotykovou emulací kolečko nedoručí,
        // proto scrollBy. WebKit v CI po `instant` posunu nevyšle událost scroll v každém běhu
        // (viz níže u Nastavení) – doplní se, aby test měřil tutéž cestu jako skutečné gesto.
        const posun = (dy) => p.evaluate((d) => { scrollBy({ top: d, behavior: 'instant' }); dispatchEvent(new Event('scroll')); }, dy);
        const zacatek = await stav();
        assert.equal(zacatek.lista, 'nahore', `${kde}: na začátku stránky lišta stojí v toku`);
        for (let i = 0; i < 6; i++) { await posun(120); await p.waitForTimeout(60); }
        await p.waitForTimeout(500);
        const dolu = await stav();
        assert.equal(dolu.lista, 'skryta', `${kde}: posun dolů lištu neschoval`);
        // WebKit může při vytíženém runneru dokončit compositing déle po změně atributu.
        // Čekej na skutečnou polohu mimo viewport, ne na pevný počet milisekund.
        await p.waitForFunction(() => document.querySelector('.topbar').getBoundingClientRect().bottom <= 0, null, { timeout: 1500 });
        const skryta = await stav();
        assert.ok(skryta.bottom <= 0, `${kde}: schovaná lišta zůstala v okně (${skryta.bottom} px)`);
        assert.equal(skryta.inert, true, `${kde}: schovaná lišta jde do Tabu`);
        for (let i = 0; i < 2; i++) { await posun(-60); await p.waitForTimeout(60); }
        await p.waitForTimeout(500);
        // On a busy CI runner WebKit can still be mid-transform after the timer.
        // Measure the actual sticky position only after the reveal transition settles;
        // the final coordinate and gradient assertions below must still pass.
        await p.waitForFunction(() => {
          const el = document.querySelector('.topbar');
          const transform = getComputedStyle(el).transform;
          return document.documentElement.dataset.lista === 'vysunuta'
            && (transform === 'none' || Math.abs(new DOMMatrixReadOnly(transform).m42) < 0.5);
        }, null, { timeout: 5000 });
        const nahoru = await stav();
        assert.equal(nahoru.lista, 'vysunuta', `${kde}: posun nahoru lištu nevysunul`);
        assert.ok(Math.abs(nahoru.top - zacatek.top) <= 1, `${kde}: vysunutá lišta stojí jinde (${nahoru.top}) než v toku (${zacatek.top})`);
        assert.equal(nahoru.gradient, 1, `${kde}: pod vysunutou lištou chybí gradient`);
        if (nahoru.nav != null && sirka < 1181) assert.ok(nahoru.nav >= nahoru.bottom - 1, `${kde}: záložky Nastavení zajely pod lištu (${nahoru.nav} < ${nahoru.bottom})`);
        await posun(3); await p.waitForTimeout(300);
        assert.equal((await stav()).lista, 'vysunuta', `${kde}: 3 px šumu lištu schovaly`);
        await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await p.waitForFunction(() => document.documentElement.dataset.lista === 'nahore');
        mereni += 1;
      }
      await ctx.close();
    }
  } finally {
    await server.close();
  }
  results.push({ engine, check: 'horní lišta: dolů schovat, nahoru vysunout s gradientem', mereni });
  console.log(`${engine} lišta při posouvání: ${mereni} obrazovek`);
}

// Nadpis obrazovky se na telefonu nikdy nezkracuje („Stat…“): u spojení v pořádku mu lišta nechá místo.
async function zkontrolujNadpisy(browser, engine) {
  const server = await startTestServer();
  const chyby = [];
  try {
    for (const jazyk of ['cs', 'en']) {
      assert.equal((await api(server.url).send('PUT', '/api/settings', { language: jazyk })).status, 200);
      for (const sirka of [375, 360]) {
        const ctx = await browser.newContext({ viewport: { width: sirka, height: 800 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
        const p = await ctx.newPage();
        for (const trasa of ['prehled', 'agenti', 'projekty', 'statistiky', 'utrata', 'upozorneni', 'dovednosti', 'nastaveni']) {
          await p.goto(`${server.url}/#/${trasa}`);
          await p.waitForFunction(() => document.querySelector('#conn-pill .dot--live'), null, { timeout: 5000 }).catch(() => {});
          const t = await p.evaluate(() => { const h = document.querySelector('.page-title'); return { txt: h.textContent.trim(), uriznuto: h.scrollWidth > h.clientWidth + 1 }; });
          if (t.uriznuto) chyby.push(`${jazyk} ${sirka}px /${trasa}: „${t.txt}“ je zkrácený`);
        }
        await ctx.close();
      }
    }
  } finally {
    await server.close();
  }
  assert.deepEqual(chyby, [], `${engine}: nadpis obrazovky se na telefonu zkracuje\n${chyby.join('\n')}`);
  results.push({ engine, check: 'nadpisy obrazovek se na telefonu nezkracují' });
}

// Přepínače období ve Statistikách: čísla odpovídají vybranému tlačítku hned po kliknutí (do 500 ms),
// i při rychlém přepínání. Dřív se změnil jen cíl animovaného čísla a text zůstal ze starého období,
// dokud nepřišla další živá událost; při rychlém klikání stará animace přepsala novou hodnotu.
async function zkontrolujObdobi(browser, engine) {
  const server = await startTestServer();
  const H = 3600e3, ted = Date.now();
  for (let i = 0; i < 60; i++) {
    const s = server.app.store.ensure({ connector: 'codex', localId: `qa-obdobi-${i}`, provider: i % 3 ? 'openai' : 'anthropic', app: i % 3 ? 'Codex' : 'Claude Code' });
    const vek = (i % 30) * 24 * H + (i % 24) * H;
    Object.assign(s, { title: `QA období ${i}`, lastAt: ted - vek, startedAt: ted - vek - H, turns: 2 + (i % 5) });
    for (let h = 0; h < 6; h++) addTokens(s, ted - vek - h * H, { input: 1000 * (i + 1), output: 300 * (i + 1) });
    server.app.store.commit(s);
  }
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference', serviceWorkers: 'block' });
  const p = await ctx.newPage();
  try {
    await p.goto(`${server.url}/#/statistiky`);
    // Průvodce prvního spuštění zavřít a počkat, až po sobě uklidí (odchod na Přehled).
    await p.locator('.welcome-dialog[open]').waitFor({ timeout: 3000 }).then(() => p.keyboard.press('Escape'), () => {});
    await p.waitForFunction(() => !document.querySelector('.welcome-dialog[open]'), null, { timeout: 3000 });
    // Po průvodci se otevře „Našli jsme na tvém Macu“ (public/js/objev-ui.js) – zavřít jako člověk.
    await p.locator('.objev-dialog[open] [data-objev-hotovo]').click({ timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = '#/statistiky'; });
    await p.waitForFunction(() => location.hash === '#/statistiky' && document.querySelector('[data-period]') && !document.querySelector('dialog[open]'), null, { timeout: 5000 });
    await p.waitForTimeout(800);
    const kpi = () => p.evaluate(() => [...document.querySelectorAll('[data-region="kpis"] .val')].map((x) => x.textContent.trim()).join(' | '));
    const obdobi = await p.$$eval('[data-period]', (b) => b.map((x) => x.dataset.period));
    const cil = {};
    for (const k of obdobi) { await p.click(`[data-period="${k}"]`); await p.waitForTimeout(1200); cil[k] = await kpi(); }
    assert.ok(new Set(Object.values(cil)).size >= 3, `${engine}: období se v číslech neliší: ${JSON.stringify(cil)}`);
    for (const k of [...obdobi].reverse()) {
      const t0 = Date.now();
      await p.click(`[data-period="${k}"]`);
      await p.waitForFunction((c) => [...document.querySelectorAll('[data-region="kpis"] .val')].map((x) => x.textContent.trim()).join(' | ') === c, cil[k], { timeout: 500 })
        .catch(() => { throw new Error(`${engine}: po přepnutí na ${k} čísla do 500 ms neodpovídají `); });
      results.push({ engine, check: `období ${k} do ${Date.now() - t0} ms` });
    }
    for (let kolo = 0; kolo < 6; kolo++) {
      const poradi = kolo % 2 ? obdobi : [...obdobi].reverse();
      for (const k of poradi) await p.click(`[data-period="${k}"]`, { delay: 0 });
      const posledni = poradi.at(-1);
      await p.waitForTimeout(600);
      const stisknute = await p.getAttribute('[data-period][aria-pressed="true"]', 'data-period');
      assert.equal(stisknute, posledni, `${engine}: po rychlém přepínání je vybrané ${stisknute}, ne ${posledni}`);
      assert.equal(await kpi(), cil[posledni], `${engine}: po rychlém přepínání čísla neodpovídají období ${posledni}`);
    }
  } finally {
    await ctx.close();
    await server.close();
  }
}

// Ovládací prvky ve stejném řádku mají stejnou výšku (přepínač zdroje 32 px vedle čipů 40 px
// působil jako jiný, menší prvek). Kontroluje se každá obrazovka na 1440 i 375 px.
async function zkontrolujVyskyRadku(browser, engine) {
  // Ukázková scéna má poskytovatele, projekty i výdaje – bez dat by řádky čipů vůbec nevznikly.
  const { pripravUkazku } = await import('./demo-fixture.mjs');
  const server = await pripravUkazku();
  const nalezy = new Set();
  try {
    for (const sirka of [1440, 375]) {
      const ctx = await browser.newContext({ viewport: { width: sirka, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
      const p = await ctx.newPage();
      for (const trasa of ['prehled', 'agenti', 'projekty', 'statistiky', 'utrata', 'upozorneni', 'dovednosti', 'nastaveni']) {
        await p.goto(`${server.url}/#/${trasa}`);
        await p.waitForTimeout(500);
        const vys = await p.evaluate(() => {
          // Tlačítka uvnitř segmentového přepínače s obalem měří jako celek (obal má 40 px).
          const ctrl = [...new Set([...document.querySelectorAll('#view button, #view .chip, #view a.btn, #view select, #view .picker-trigger')].map((x) => x.closest('.seg:not(.seg--light)') || x))]
            .filter((x) => { const r = x.getBoundingClientRect(); return r.width && r.height && getComputedStyle(x).visibility !== 'hidden' && !x.closest('dialog, .welcome-dialog'); });
          const skupiny = new Map();
          // Řádek = lišta nebo skupina akcí; přepínač a čipy mají každý svůj obal, ale stojí v jedné liště.
          for (const c of ctrl) { const k = c.closest('.toolbar, .set-actions, .sec-head, .actions, .project-list-bar, .head-actions') || c.parentElement; if (!skupiny.has(k)) skupiny.set(k, []); skupiny.get(k).push(c); }
          const out = [];
          for (const [rodic, cs] of skupiny) {
            const linky = [];
            for (const c of cs) { const r = c.getBoundingClientRect(); const stred = r.top + r.height / 2; let l = linky.find((x) => Math.abs(x.stred - stred) < 6); if (!l) linky.push(l = { stred, v: new Set(), n: [] }); l.v.add(Math.round(r.height)); l.n.push((c.textContent || c.getAttribute('aria-label') || '').trim().slice(0, 16)); }
            for (const l of linky) if (l.v.size > 1) out.push(`${rodic.className || rodic.tagName}: ${[...l.v].join('/')} px (${l.n.join(', ')})`);
          }
          return out;
        });
        for (const v of vys) nalezy.add(`${sirka}px /${trasa} ${v}`);
      }
      await ctx.close();
    }
  } finally {
    await server.close();
  }
  assert.deepEqual([...nalezy], [], `${engine}: prvky ve stejném řádku mají různou výšku\n${[...nalezy].join('\n')}`);
  results.push({ engine, check: 'ovládací prvky v jednom řádku mají stejnou výšku' });
}

// Regresní kontrola: primární CTA má v Noci světlé pozadí, takže výchozí
// automatické invertování monochromatických log vytvářelo bílou na bílé.
// Měříme skutečné vykreslené CSS pro všechny čtyři vzhledy, monochromatická
// loga různých poskytovatelů, běžné tlačítko i vektorový fallback.
async function zkontrolujKontrastLogVCTA(page, engine) {
  const result = await page.evaluate(async () => {
    const { openButtons } = await import('/js/ui.js');
    const root = document.documentElement;
    const original = { theme: root.dataset.theme, look: root.dataset.look };
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;top:-2000px;left:0;display:flex;gap:8px';
    document.body.append(host);
    const issues = [];
    const colors = (input) => {
      const values = String(input).match(/[\d.]+/g)?.slice(0, 3).map(Number);
      return values?.length === 3 ? values : null;
    };
    const luminance = (rgb) => {
      const linear = rgb.map((n) => {
        const c = n / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
    };
    const contrast = (a, b) => {
      const x = luminance(a), y = luminance(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    try {
      const mono = ['openai', 'githubcopilot', 'grok', 'cursor', 'ollama', 'lmstudio', 'windsurf', 'zed', 'goose', 'opencode', 'aistudio', 'notebooklm', 'trae', 'v0'];
      for (const look of ['obloha', 'koncert']) for (const theme of ['light', 'dark']) {
        root.dataset.look = look;
        root.dataset.theme = theme;
        for (const key of mono) for (const primary of [true, false]) {
          const session = { id: 'qa-logo-' + key, logo: key, open: [{ id: 'app', label: 'Otevřít konverzaci' }] };
          host.innerHTML = openButtons(session, { small: true, primary });
          const button = host.querySelector('button');
          const logo = button?.querySelector('svg.logo--mono');
          if (!logo) { issues.push(look + '/' + theme + '/' + key + ': logo missing'); continue; }
          const filter = getComputedStyle(logo).filter;
          const expected = (primary ? theme === 'light' : theme === 'dark') ? 'invert(1)' : 'none';
          if (filter !== expected) issues.push(look + '/' + theme + '/' + key + (primary ? '/primary' : '/secondary') + ': filter=' + filter + ', expected ' + expected);
          if (primary) {
            const bg = colors(getComputedStyle(button).backgroundColor);
            if (!bg) issues.push(look + '/' + theme + '/' + key + ': no solid CTA background');
            else {
              const logoColor = filter === 'invert(1)' ? [255, 255, 255] : [0, 0, 0];
              const ratio = contrast(logoColor, bg);
              if (ratio < 4.5) issues.push(look + '/' + theme + '/' + key + ': logo contrast ' + ratio.toFixed(2) + ':1');
            }
          }
        }
        const session = { id: 'qa-fallback', provider: 'other', open: [{ id: 'app', label: 'Otevřít konverzaci' }] };
        host.innerHTML = openButtons(session, { primary: true });
        const fallback = host.querySelector('.btn--primary .glyph');
        const buttonColor = getComputedStyle(host.querySelector('button')).color;
        if (!fallback || getComputedStyle(fallback).color !== buttonColor) issues.push(look + '/' + theme + ': fallback glyph differs from CTA text');
      }
    } finally {
      host.remove();
      if (original.theme === undefined) delete root.dataset.theme; else root.dataset.theme = original.theme;
      if (original.look === undefined) delete root.dataset.look; else root.dataset.look = original.look;
    }
    return issues;
  });
  assert.deepEqual(result, [], `${engine}: kontrast poskytovatelských log na tlačítkách\n${result.join('\n')}`);
}

async function zkontrolujHoverNovinek(browser, engine) {
  const server = await startTestServer();
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  try {
    await api(server.url).send('PUT', '/api/settings', { welcomeCompleted: true, objevHotovo: true, onboardingDismissed: true, lastSeenVersion: '999.0.0', language: 'cs' });
    const page = await ctx.newPage();
    await page.goto(server.url);
    await page.waitForSelector('[data-whats-new]');
    for (const width of [1440, 375]) for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(async (t) => {
        (await import('/js/appearance.js')).applyAppearance(t);
        void (await import('/js/whats-new.js')).showWhatsNew();
      }, theme);
      const button = page.locator('.modal-scrim:not(.is-leaving) .btn--ack').filter({ hasText: /Rozumím|Got it/ });
      await button.hover();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.modal-scrim:not(.is-leaving) .btn--ack')).backgroundColor === 'rgb(98, 96, 216)');
      const colors = () => button.evaluate(b => ({ bg: getComputedStyle(b).backgroundColor, fg: getComputedStyle(b).color }));
      assert.deepEqual(await colors(), { bg: 'rgb(98, 96, 216)', fg: 'rgb(255, 255, 255)' }, `${engine} ${theme} ${width}: fialový hover s bílým textem`);
      await page.screenshot({ path: `${out}/${engine}-novinky-${theme}-${width}.png` });
      await button.click();
      await page.waitForSelector('.modal-scrim:not(.is-leaving) .btn--ack', { state: 'hidden' });
    }
  } finally { await ctx.close(); await server.close(); }
}

for (const engine of engines) {
  console.log(`QA ${engine}`);
  let accountSnapshot = null;
  const server = await startTestServer({}, { codexAccountReader: async () => accountSnapshot });
  const sample = server.app.store.ensure({ connector: 'codex', localId: 'qa-layout', provider: 'openai', app: 'Codex' });
  Object.assign(sample, { title: 'QA – kontrola rozložení', lastAt: Date.now(), startedAt: Date.now() - 60000 });
  addTokens(sample, Date.now(), { input: 1200000, output: 300000 });
  server.app.store.commit(sample);
  const failed = server.app.store.ensure({ connector: 'codex', localId: 'qa-failed-no-question', provider: 'openai', app: 'Codex' });
  Object.assign(failed, { title: 'QA – limit zastavil agenta', lastAt: Date.now(), failure: { at: Date.now(), text: 'Limit vyčerpán' } });
  server.app.store.commit(failed);
  const qaProjectResponse = await api(server.url).send('POST', '/api/projects', { name: 'QA projekt' });
  assert.equal(qaProjectResponse.status, 201);
  const qaProjectId = qaProjectResponse.body.project.id;
  for (const [id, label, pct] of [['five', 'Limit 5 h', 8], ['week', 'Týdenní limit', 1]]) server.app.store.setLimit({ id, label, app: 'Codex', provider: 'openai', usedPercent: pct, at: Date.now(), resetsAt: Date.now() + 86400000 });
  const browser = await (engine === 'chromium' ? chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) : webkit.launch());
  if (!process.env.QA_SKIP_PREFLIGHT) {
  await zkontrolujPocitadla(browser, engine);
  await zkontrolujNadpisy(browser, engine);
  await zkontrolujListuPriPosunu(browser, engine);
  await zkontrolujObdobi(browser, engine);
  await zkontrolujVyskyRadku(browser, engine);
  await zkontrolujHoverNovinek(browser, engine);
  await zkontrolujPlynulost(browser, engine);
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.error(`${engine}: ${page.url()}\n${e.stack || e.message}`); });
  page.on('requestfailed', (r) => { if (r.resourceType() === 'script') console.error(`${engine}: modul ${r.url()} ${r.failure()?.errorText}`); });
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('500') && !m.text().includes('net::')) errors.push(m.text()); });
  // Prove fonts and UI require no internet.
  await context.route('**/*', (route) => route.request().url().startsWith(server.url) ? route.continue() : route.abort());
  try {
    await page.goto(server.url);
    await page.locator('.welcome-dialog[open]').waitFor();
    await page.screenshot({ path: `dist/qa/${engine}-welcome.png` });
    const welcomeSteps = await page.locator('.welcome-dots span').count();
    assert.ok(welcomeSteps >= 2, 'průvodce má skutečný postup');
    for (let i = 0; i < welcomeSteps - 1; i++) {
      await page.locator('[data-welcome-next]').click();
      await page.waitForFunction((n) => document.querySelectorAll('.welcome-dots span')[n]?.getAttribute('aria-current') === 'step', i + 1);
    }
    await page.route('**/api/settings', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"QA failure"}' }));
    await page.locator('[data-welcome-next]').click();
    await page.locator('.welcome-error:not([hidden])').waitFor();
    assert.equal(await page.locator('.welcome-dialog[open]').count(), 1);
    await page.unroute('**/api/settings');
    await page.locator('[data-welcome-next]').click();
    await page.locator('.welcome-dialog').waitFor({ state: 'detached' });
    // První spuštění pokračuje oknem „Našli jsme na tvém Macu“: nalezené nástroje, potvrzení
    // přístupu před každým napojením, a po „Hotovo“ se samo už neukáže. Obnovit stránku až po
    // otevření okna – WebKit přerušený dotaz hlásí v konzoli jako chybu.
    await page.locator('.objev-dialog[open] .objev-row').first().waitFor();
    await page.screenshot({ path: `dist/qa/${engine}-objev.png` });
    assert.ok(await page.locator('.objev-dialog .objev-row').count() >= 2, 'okno ukazuje nalezené nástroje i webové chaty');
    await page.locator('.objev-dialog [data-objev-napojit="web"]').click();
    await page.locator('.objev-dialog [data-objev-povolit="web"]').waitFor();
    assert.equal(await page.locator('.objev-dialog .objev-pravo').count(), 2, 'potvrzení říká, co Agenteeq uvidí a co ne');
    await page.locator('.objev-dialog [data-objev-zpet]').first().click();
    await page.locator('.objev-dialog [data-objev-hotovo]').click();
    await page.locator('.objev-dialog').waitFor({ state: 'detached' });
    await page.waitForFunction(async () => (await (await fetch('/api/state')).json()).settings?.objevHotovo === true);
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#conn-pill')?.textContent.includes('Připojeno'));
    await page.waitForFunction(() => document.querySelectorAll('svg.logo').length >= 4);
    await zkontrolujKontrastLogVCTA(page, engine);
    const malePismo = await page.evaluate(() => {
      const nodes = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim()) continue;
        const element = node.parentElement;
        const style = getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const size = Number.parseFloat(style.fontSize);
        if (size < 12) nodes.push({ text: node.textContent.trim().slice(0, 48), size, selector: element.tagName.toLowerCase() + (element.className ? `.${String(element.className).split(/\s+/u)[0]}` : '') });
      }
      return nodes;
    });
    assert.deepEqual(malePismo, [], `${engine}: viditelný text menší než 12 px: ${JSON.stringify(malePismo)}`);
    // Vektor musí být vykreslený hned v DOM, bez dalšího požadavku nebo dekódování obrázku.
    const loga = await page.evaluate(() => {
      return [...document.querySelectorAll('svg.logo')].filter((logo) => logo.getClientRects().length > 0).map((logo) => ({
        key: logo.dataset.logoKey,
        width: logo.getBoundingClientRect().width,
        height: logo.getBoundingClientRect().height,
        shape: Boolean(logo.querySelector('path, circle, rect, polygon, ellipse')),
      }));
    });
    assert.ok(loga.length >= 4 && loga.every((logo) => logo.key && logo.width > 0 && logo.height > 0 && logo.shape), `${engine}: některé logo se nevykreslilo: ${JSON.stringify(loga)}`);
    const obrazekPriAktualizaci = await page.evaluate(async () => {
      const { fill } = await import('/js/ui.js');
      const vzory = [...document.querySelectorAll('svg.logo')];
      const druhy = vzory.find((logo) => logo.dataset.logoKey !== vzory[0]?.dataset.logoKey);
      if (!druhy) return null;
      const host = document.createElement('div');
      host.innerHTML = '<section data-region="qa-logo"></section>';
      document.body.append(host);
      const prvniHtml = vzory[0].outerHTML;
      fill(host, 'qa-logo', `${prvniHtml}<span>První stav</span>`);
      const prvni = host.querySelector('svg.logo');
      fill(host, 'qa-logo', `${prvniHtml}<span>Druhý živý stav</span>`);
      const zachovany = host.querySelector('svg.logo')?.dataset.logoKey === prvni.dataset.logoKey;
      fill(host, 'qa-logo', `${druhy.outerHTML}<span>Jiné logo</span>`);
      const zmeneny = host.querySelector('svg.logo')?.dataset.logoKey === druhy.dataset.logoKey;
      host.remove();
      return { zachovany, zmeneny };
    });
    assert.deepEqual(obrazekPriAktualizaci, { zachovany: true, zmeneny: true }, `${engine}: živá aktualizace ztratila logo nebo ponechala staré`);
    // Odpověď podržíme jeden snímek, aby se ověřil i mezistav: tlačítko neztratí rozměr ani
    // hover přes disabled, ale druhá obnova se během prvního požadavku nespustí.
    await page.route('**/api/connectors/rescan', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 120));
      await route.continue();
    });
    const obnova = page.waitForResponse((r) => r.url().endsWith('/api/connectors/rescan') && r.request().method() === 'POST');
    const adresaPredObnovou = page.url();
    await page.locator('#refresh-app').click();
    await page.waitForFunction(() => document.querySelector('#refresh-app')?.getAttribute('aria-busy') === 'true');
    assert.equal(await page.locator('#refresh-app').isDisabled(), false, `${engine}: obnova nesmí změnit tlačítko na zakázaný prvek`);
    assert.equal(await page.locator('#refresh-app').evaluate((el) => el.classList.contains('is-refreshing')), true, `${engine}: obnova nemá viditelný stav`);
    assert.equal((await obnova).status(), 200, `${engine}: tlačítko obnovy nespustilo nové načtení konektorů`);
    await page.unroute('**/api/connectors/rescan');
    await page.waitForFunction(() => !document.querySelector('#refresh-app')?.hasAttribute('aria-busy'));
    assert.equal(page.url(), adresaPredObnovou, `${engine}: ruční obnova nesmí znovu načíst stránku`);
    await page.waitForFunction(() => document.querySelector('#conn-pill')?.textContent.includes('Připojeno'));
    assert.equal(await page.locator('.welcome-dialog[open]').count(), 0);
    // P0 change: failed/limited agents belong in the attention panel. Previous
    // test required an empty-state card and missed the very issue being fixed.
    assert.equal(await page.locator('.token-card').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    assert.equal(await page.locator('.pb-stat').nth(0).locator('b').textContent(), '0', `${engine}: selhání není otázka pro uživatele`);
    assert.equal(await page.locator('.pb-stat').nth(1).locator('b').textContent(), '1', `${engine}: selhání zůstává v hlavním pásu`);
    assert.equal(await page.locator('.decision').count(), 1, `${engine}: selhání musí být viditelné v panelu pozornosti`);
    assert.match(await page.locator('.decision-kicker').first().textContent(), /selhal|Selhalo|Failed|Spuštění/i, `${engine}: pozornost musí uvádět skutečný důvod selhání`);
    assert.equal(await page.locator('.calm--empty').count(), 0, `${engine}: kritická chyba nesmí být nahrazena prázdným stavem`);
    assert.equal(await page.locator('.decision').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)', `${engine}: panel pozornosti musí zachovat povrch karet`);
    const odsazeniOdznaku = await page.locator('.nav [data-nav="upozorneni"]').evaluate((item) => {
      const row = item.getBoundingClientRect();
      const badge = item.querySelector('.nav-badge').getBoundingClientRect();
      return Math.round((row.right - badge.right) * 10) / 10;
    });
    assert.equal(odsazeniOdznaku, 12, `${engine}: odznak upozornění musí mít stejný pravý vizuální odstup od pilulky`);
    assert.equal(await page.locator('.metric-note, .lwin-hint, .token-card .note').count(), 0, `${engine}: Přehled znovu ukazuje dlouhé vysvětlivky`);
    assert.match(await page.locator('.budget-label').textContent(), /tokenů z přepisů dnes/);
    await page.locator('.nav [data-nav="agenti"]').click();
    await page.locator('[data-status-filter="failed"]').click();
    await page.locator('[data-region="table"] .row:not(.row-head)').first().waitFor();
    assert.equal(await page.locator('[data-region="table"] .row:not(.row-head)').count(), 1, `${engine}: klik na selhání filtruje skutečně selhané agenty`);
    await page.goto(`${server.url}/#/prehled`);
    await page.locator('.home-history > summary').click();
    await page.locator('.token-card').waitFor();
    // Nástěnka widgetů: řádky bez děr; tažení hranice mění šířku obou sousedů (součet drží);
    // přesun za hlavičku s puštěním mimo nástěnku se uloží a po obnovení stránky platí dál.
    const nastenka = page.locator('.home-board');
    const sirky = () => nastenka.evaluate((b) => [...b.querySelectorAll(':scope > .widget:not([hidden])')].map((w) => ({ id: w.dataset.card, span: Number(getComputedStyle(w).getPropertyValue('--span')), row: Number(w.dataset.row) })));
    const plne = (list) => { const r = {}; for (const w of list) r[w.row] = (r[w.row] || 0) + w.span; return Object.values(r).every((n) => n === 12); };
    const pred = await sirky();
    assert.ok(pred.length >= 4 && plne(pred), `${engine}: řádky nástěnky musí být plné: ${JSON.stringify(pred)}`);
    const [a, b] = pred;
    assert.equal(a.row, b.row, `${engine}: první dva widgety sdílejí řádek`);
    const okraj = page.locator(`.widget[data-card="${a.id}"] > .widget-resize`);
    await okraj.scrollIntoViewIfNeeded();
    const ob = await okraj.boundingBox();
    const sloupec = (await nastenka.boundingBox()).width / 12;
    await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(ob.x + ob.width / 2 - (sloupec * 2 * i) / 8, ob.y + ob.height / 2);
    await page.mouse.up();
    const poOkraji = await sirky();
    const a2 = poOkraji.find((w) => w.id === a.id);
    const b2 = poOkraji.find((w) => w.id === b.id);
    assert.equal(a2.span, a.span - 2, `${engine}: tažení hranice o dva sloupce zúží widget`);
    assert.equal(a2.span + b2.span, a.span + b.span, `${engine}: soused převezme uvolněné sloupce`);
    assert.ok(plne(poOkraji), `${engine}: po změně šířky zůstanou řádky plné`);
    const posledni = pred[pred.length - 1].id;
    const hlava = page.locator(`.widget[data-card="${posledni}"] .sec-head h2`).first();
    await hlava.scrollIntoViewIfNeeded();
    const hb = await hlava.boundingBox();
    const cil = await page.locator(`.widget[data-card="${a.id}"]`).boundingBox();
    await page.mouse.move(hb.x + 10, hb.y + hb.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 20; i++) await page.mouse.move(hb.x + 10 + ((cil.x + 30 - hb.x - 10) * i) / 20, hb.y + hb.height / 2 + ((cil.y + 30 - hb.y - hb.height / 2) * i) / 20);
    await page.mouse.move(4, 4); // puštění mimo nástěnku (u horního okraje okna)
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector('.widget.is-lifted'));
    const poradi = (await sirky()).map((w) => w.id);
    assert.ok(poradi.indexOf(posledni) < poradi.indexOf(a.id) || poradi.indexOf(posledni) === 0, `${engine}: přesunutý widget je vpředu: ${poradi.join(',')}`);
    const ulozene = () => server.app.datastore.data.settings.layout?.home || [];
    for (let i = 0; i < 40 && !ulozene().length; i++) await page.waitForTimeout(50);
    assert.equal(ulozene()[0]?.split('-')[0], poradi[0], `${engine}: rozvržení se uložilo na server`);
    await page.reload();
    await page.locator('.home-history > summary').waitFor();
    await page.evaluate(() => { document.querySelector('details.home-history').open = true; });
    await page.locator('.token-card').waitFor();
    assert.deepEqual((await sirky()).map((w) => w.id), poradi, `${engine}: po obnovení stránky drží rozvržení`);
    server.app.datastore.data.settings.layout = {};
    // Změna, kterou server sám nevyslal do SSE, se po návratu nativního okna do popředí musí
    // propsat bez kliknutí na obnovu. Simulujeme ji přímo v úložišti testovacího serveru.
    server.app.datastore.data.settings.avatar = 7;
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => document.querySelector('[data-face]')?.dataset.face === '7');
    // Široká kapsle odhalí regresi, kterou test při 1440 px neviděl: tlačítko mělo limit 240 px.
    await page.setViewportSize({ width: 1628, height: 1000 });
    const projectPicker = page.locator('[data-l-project] + .picker-trigger');
    assert.ok(await projectPicker.evaluate(el => parseFloat(getComputedStyle(el).paddingRight) >= 16));
    await projectPicker.screenshot({ path: `dist/qa/${engine}-project-picker.png` });
    await projectPicker.click();
    const pickerMenu = page.locator('.picker-menu');
    await pickerMenu.waitFor();
    assert.equal(await projectPicker.evaluate(el => getComputedStyle(el).boxShadow), 'none', `${engine} otevřený picker nekreslí druhý obrys`);
    const [sourceBox, shellBox, menuBox] = await Promise.all([
      projectPicker.boundingBox(),
      projectPicker.evaluate(el => {
        const r = el.closest('.lselect').getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }),
      pickerMenu.boundingBox(),
    ]);
    assert.ok(shellBox.width > 260, `${engine} test potřebuje kapsli širší než starý limit 240 px`);
    assert.ok(sourceBox.x + sourceBox.width >= shellBox.x + shellBox.width - 2, `${engine} tlačítko projektu vyplňuje celou kapsli`);
    assert.ok(menuBox.width >= shellBox.width - 1, `${engine} nabídka projektu není užší než kapsle (${menuBox.width} < ${shellBox.width})`);
    assert.ok(Math.abs(menuBox.x - shellBox.x) <= 1, `${engine} nabídka projektu začíná na levém okraji kapsle`);
    assert.ok(menuBox.y >= shellBox.y + shellBox.height + 6, `${engine} nabídka začíná až pod zdrojem`);
    assert.equal(await pickerMenu.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(18, r.height / 2))?.closest('.picker-menu') === el;
    }), true, `${engine} nabídka je v horní vrstvě`);
    await page.screenshot({ path: `dist/qa/${engine}-project-picker-open.png` });
    await page.evaluate(() => {
      const chart = document.querySelector('[data-region="chart"]');
      window.__qaChartMutations = 0;
      new MutationObserver((entries) => { window.__qaChartMutations += entries.length; }).observe(chart, { childList: true, subtree: true });
    });
    for (let i = 0; i < 12; i++) {
      sample.tokens.input += 1;
      sample.hourly[new Date().toISOString().slice(0, 13)] = (sample.hourly[new Date().toISOString().slice(0, 13)] || 0) + 1;
      sample.lastAt = Date.now();
      server.app.store.commit(sample);
      await page.waitForTimeout(35);
    }
    await page.waitForTimeout(550);
    assert.equal(await pickerMenu.count(), 1, `${engine} živá data nezavřou otevřený picker`);
    assert.equal(await projectPicker.getAttribute('aria-expanded'), 'true');
    assert.ok(await page.evaluate(() => window.__qaChartMutations <= 4), `${engine} graf se nepřekresluje při každé živé události`);
    await page.keyboard.press('Escape');
    await pickerMenu.waitFor({ state: 'detached' });
    await page.setViewportSize({ width: 1440, height: 1000 });
    // Long project names must truncate without pushing the chevron out of the pill.
    await page.evaluate(() => {
      const select = document.querySelector('[data-l-project]');
      select.options[0].textContent = 'Dlouhý název projektu pro kontrolu bezpečného odsazení';
      select.dispatchEvent(new Event('change'));
    });
    assert.ok(await projectPicker.evaluate(el => el.scrollWidth <= el.clientWidth));
    await page.evaluate(() => { const s = document.querySelector('[data-l-project]'); s.options[0].textContent = 'Bez projektu'; s.dispatchEvent(new Event('change')); });
    await page.locator('[data-action="period"] + .picker-trigger').click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('[data-action="period"]').inputValue(), 'month');
    await page.locator('[data-action="period"] + .picker-trigger').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.picker-menu').count(), 0);
    await page.screenshot({ path: `dist/qa/${engine}-overview.png`, fullPage: true });
    // Nabídka na monitoru na výšku musí vypadat stejně jako na šířku – jinak uživatel přechází
    // mezi dvěma různými aplikacemi podle toho, jak má otočený monitor.
    const vzhledNabidky = () => page.evaluate(() => {
      const aktivni = document.querySelector('.nav a[aria-current="page"]');
      const bezny = [...document.querySelectorAll('.nav a')].find((a) => !a.hasAttribute('aria-current'));
      const st = (el, pseudo) => { const c = getComputedStyle(el, pseudo); return [c.backgroundColor, c.color, c.fontWeight, c.fontSize, c.borderRadius, c.padding, c.width].join('|'); };
      const sb = document.querySelector('.sidebar').getBoundingClientRect();
      const r = bezny.getBoundingClientRect();
      return { aktivni: st(aktivni), bezny: st(bezny), pruh: st(aktivni, '::before'), odstup: `${Math.round(r.left - sb.left)}/${Math.round(sb.right - r.right)}` };
    });
    const naSirku = await vzhledNabidky();
    await page.setViewportSize({ width: 1440, height: 2560 });
    await page.waitForTimeout(400);
    const naVysku = await vzhledNabidky();
    for (const klic of ['aktivni', 'bezny', 'odstup']) {
      assert.equal(naVysku[klic], naSirku[klic], `${engine} nabídka na výšku (${klic}) vypadá jinak než na šířku`);
    }
    assert.equal(naVysku.pruh.split('|')[0], naSirku.pruh.split('|')[0], `${engine} označení aktivní stránky má jinou barvu`);
    assert.equal(await page.evaluate(() => { const a = [...document.querySelectorAll('.nav a')].map((x) => x.getBoundingClientRect()); return a.some((x, i) => i && x.top < a[i - 1].bottom - 0.5); }), false, `${engine} položky nabídky se překrývají`);
    assert.equal(await page.evaluate(() => { const n = document.querySelector('.nav'); return n.scrollHeight > n.clientHeight + 1; }), false, `${engine} nabídka se na výšku musí vejít bez rolování`);
    await page.screenshot({ path: `dist/qa/${engine}-portrait-rest.png` });
    await page.setViewportSize({ width: 1440, height: 1000 });
    // Full-page screenshots, project pickers and viewport changes can leave the document
    // scrolled. The auto-hiding topbar deliberately makes its search button inert offscreen.
    // Reset to the top before exercising the *visible* search button; keyboard search
    // while scrolled is verified independently below.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForFunction(() => document.documentElement.dataset.lista === 'nahore');
    assert.equal(await page.locator('.launch-kbd').isVisible(), false, `${engine}: simplified composer keeps the shortcut decoration hidden`);
    await page.locator('[data-action="palette"]').click();
    const paletteOptions = page.locator('.palette-list [role="option"]');
    await page.evaluate(() => {
      window.__qaPaletteMutations = 0;
      new MutationObserver((entries) => { window.__qaPaletteMutations += entries.filter((entry) => entry.type === 'childList').length; }).observe(document.querySelector('.palette-list'), { childList: true, subtree: true });
    });
    await paletteOptions.nth(1).hover();
    assert.equal(await paletteOptions.nth(1).getAttribute('aria-selected'), 'true', `${engine} paleta reaguje na hover`);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.palette-list [role="option"][aria-selected="true"]')).backgroundColor !== 'rgba(0, 0, 0, 0)');
    assert.equal(await page.evaluate(() => window.__qaPaletteMutations), 0, `${engine} hover palety nepřepisuje seznam a nebliká`);
    await page.screenshot({ path: `dist/qa/${engine}-palette-hover.png` });
    await page.keyboard.press('Escape');
    await page.locator('.palette').waitFor({ state: 'hidden' });
    // Hledání do hloubky (public/js/hledani.js): „limity“ najdou sekci ve Statistikách, výběr na ni
    // skočí a zvýrazní ji, stránka po výběru zůstane posouvatelná a ⌘K funguje dál.
    await page.keyboard.press('ControlOrMeta+k');
    await page.locator('.palette input').pressSequentially('lim');
    assert.match(await page.locator('.palette-ghost-rest').textContent(), /^ity/, `${engine} hledání našeptává zbytek názvu`);
    await page.locator('.palette input').pressSequentially('ity');
    const limity = page.locator('.palette-list [role="option"]', { hasText: 'Limity a kredity' });
    assert.equal(await limity.count(), 1, `${engine} „limity“ najdou sekci ve Statistikách`);
    assert.equal(await limity.locator('mark').first().textContent(), 'Limity', `${engine} shoda je zvýrazněná`);
    await limity.click();
    await page.waitForFunction(() => location.hash === '#/statistiky' && document.querySelector('#limity')?.classList.contains('is-called-out'));
    assert.equal(await page.evaluate(() => document.body.classList.contains('has-modal')), false, `${engine} po výběru z hledání nesmí zůstat stránka zamčená`);
    await page.keyboard.press('ControlOrMeta+k');
    await page.locator('.palette').waitFor({ state: 'visible' });
    await page.locator('.palette input').pressSequentially('nocni ticho');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.dataset?.setting === 'quietHours');
    // Karta Nastavení se po skoku může jednou překreslit (dočtený stav); zvýraznění se pak obnoví
    // v dalším snímku (settings.js#v.zvyrazneni). WebKit v CI to občas zachytil právě mezi snímky.
    const zvyrazneno = await page.waitForFunction(() => document.activeElement?.closest('.set-row')?.classList.contains('is-called-out'), null, { timeout: 1500 }).then(() => true, () => false);
    assert.equal(zvyrazneno, true, `${engine} nastavení z hledání zvýrazní přepínač`);
    await page.goto(`${server.url}/#/utrata`);
    await page.locator('.toolbar').waitFor();
    assert.match(await page.locator('.spend-hero').textContent(), /Náklady za API nejsou připojené/);
    assert.doesNotMatch(await page.locator('.spend-hero').textContent(), /0 Kč/, `${engine} bez billing zdroje nesmí tvrdit nulovou útratu`);
    assert.equal(await page.locator('[data-action="add"], [data-action="license-add"], [data-action="plan-edit"]').count(), 0, `${engine} Útrata nesmí chtít ruční zápis`);
    assert.equal(await page.locator('.plans').count(), 0, `${engine} bez potvrzeného plánu se karta nenačítá`);
    assert.equal(await page.locator('[data-region="ledger-section"]').isHidden(), true, `${engine} bez API a záznamů nesmí zůstat prázdná karta`);
    const observedAt = Date.now();
    server.app.store.setLimit({ id: 'openai:five_hour', provider: 'openai', app: 'Codex', kind: 'time', label: '5 h', plan: 'plus', at: observedAt, resetsAt: observedAt + 3600e3, usedPercent: 10 });
    accountSnapshot = normalizeCodexAccount({ accountId: 'qa-codex-account-001', rateLimits: { planType: 'plus', credits: { balance: '12' } },
      rateLimitsByLimitId: { codex: { primary: { usedPercent: 10, windowDurationMins: 300, resetsAt: Math.floor((observedAt + 3600e3) / 1000) } } } });
    await server.app.refreshSubscriptions();
    await page.locator('.plans .plan-row').waitFor();
    assert.match(await page.locator('.provider-accounts').textContent(), /Claude Code|Codex/);
    assert.match(await page.locator('.plans').textContent(), /ChatGPT Plus/);
    // Cena je jen ceník poskytovatele (src/cenik.js, rozhodnutí vlastníka 4. 10. 2026): vždy
    // s označením, odkazem na zdroj a datem ověření – nikdy jako platba ani ruční licence.
    const planyText = await page.locator('.plans').textContent();
    assert.doesNotMatch(planyText, /Další licence|Přidat licenci/);
    assert.match(planyText, /20\s?\$/, `${engine} ChatGPT Plus má cenu z ceníku`);
    assert.match(planyText, /\d\s?€/, `${engine} hlavní částka je v měně aplikace (výchozí euro)`);
    assert.match(planyText, /veřejného ceníku/, `${engine} cena je označená jako ceník`);
    assert.equal(await page.locator('.plans .plan-foot a[href="https://chatgpt.com/pricing"]').count(), 1, `${engine} u ceny je odkaz na ceník`);
    await page.screenshot({ path: `dist/qa/${engine}-automatic-plans.png` });
    await page.setViewportSize({ width: 375, height: 812 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${engine} účty na telefonu nepřetékají`);
    assert.equal(await page.locator('.provider-accounts').evaluate((root) => [...root.querySelectorAll('*')].every((el) =>
      !el.getClientRects().length || Number.parseFloat(getComputedStyle(el).fontSize) >= 12)), true, `${engine} účty nemají text pod 12 px`);
    await page.screenshot({ path: `dist/qa/${engine}-provider-accounts-mobile.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
    const budgetsButton = page.locator('button[data-action="budgets"]').first();
    await budgetsButton.click();
    await page.locator('.modal-scrim').waitFor();
    await page.locator('.modal [data-close]').first().click();
    await page.locator('.modal-scrim').waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => document.activeElement?.matches('button[data-action="budgets"]')), true, `${engine} křížek zavře modal a vrátí fokus`);
    await budgetsButton.click();
    await page.locator('.modal-scrim').waitFor();
    await page.mouse.click(12, 12);
    await page.locator('.modal-scrim').waitFor({ state: 'detached' });
    await page.waitForTimeout(100);
    assert.equal(await page.locator('.modal-scrim').count(), 0, `${engine} click mimo modal jej zavře bez druhého dialogu`);
    await budgetsButton.click();
    await page.locator('.modal-scrim').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.modal-scrim').waitFor({ state: 'detached' });
    await page.goto(`${server.url}/#/agent/codex%3Aqa-layout`);
    await page.locator('.gauges--sm .gauge').first().waitFor();
    for (const width of [375, 900, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.ok(await page.locator('.gauges--sm').evaluate(el => [...el.querySelectorAll('.gauge')].every(g => {
        const dial = g.querySelector('.gauge-dial').getBoundingClientRect();
        const value = g.querySelector('.gauge-value').getBoundingClientRect();
        const label = g.querySelector('.gauge-label').getBoundingClientRect();
        const sub = g.querySelector('.gauge-sub').getBoundingClientRect();
        return value.top > dial.top + 16 && value.bottom < dial.bottom - 16 && label.top >= dial.bottom + 7 && sub.top >= label.bottom + 7;
      })), `${engine} ${width} gauge safe zone`);
    }
    // Po změně šířky se karta limitů překreslí asynchronně (nový uzel). Fotit až ustálenou;
    // když se uzel během snímku vymění, vzít ten nový – kontrola rozložení proběhla výše.
    await page.waitForTimeout(400);
    for (let pokus = 0; ; pokus++) {
      try { await page.locator('.gauges--sm').screenshot({ path: `dist/qa/${engine}-limits-safe-zone.png` }); break; } catch (e) {
        if (pokus >= 2 || !/not attached/i.test(e.message)) throw e;
        await page.waitForTimeout(300);
      }
    }
    for (const route of ['agenti', 'projekty', 'statistiky', 'utrata', 'upozorneni', 'nastaveni']) {
      if (route === 'statistiky') {
        await page.route('**/api/usage/claude*', (request) => request.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
          available: true,
          samples: 3,
          latestDay: { dateAt: Date.UTC(2026, 9, 6, 12), samples: 3, observedAt: Date.UTC(2026, 9, 6, 13, 56), isToday: false, fiveHour: 62, sevenDay: 81 },
          fiveHour: [{ at: Date.UTC(2026, 9, 6, 12), value: 55 }, { at: Date.UTC(2026, 9, 6, 13), value: 62 }],
          sevenDay: [{ at: Date.UTC(2026, 9, 6, 12), value: 79 }, { at: Date.UTC(2026, 9, 6, 13), value: 81 }],
          extraUsage: [],
        }) }));
      }
      await page.goto(`${server.url}/#/${route}`);
      await page.waitForTimeout(100);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${engine} desktop overflow ${route}`);
      assert.equal(await page.locator('select:visible').count(), 0, `${engine} native select visible ${route}`);
      if (route === 'projekty') assert.equal(await page.locator('.pcard--ghost').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
      if (route === 'nastaveni') {
        for (const id of ['perplexity', 'grok']) assert.equal(await page.locator(`[data-web-source="${id}"]`).count(), 1, `${engine} ${id} je samostatný webový zdroj`);
        const choices = await page.locator('[data-avatar-pick]').evaluateAll((nodes) => nodes.map((el) => ({ value: el.dataset.avatarPick, name: el.getAttribute('aria-label') || el.title || el.textContent.trim() })));
        assert.ok(choices.length >= 25, `${engine} zachovává iniciály a kolekci avatarů`);
        assert.equal(new Set(choices.map((choice) => choice.value)).size, choices.length, `${engine} každá volba má vlastní stabilní hodnotu`);
        assert.ok(choices.every((choice) => choice.name), `${engine} každá volba má přístupný název`);
        await page.click('.set-nav [data-jump="set-vzhled"]');
        // Půlnoc = tmavá podoba Oblohy. Vzhled se překreslí hned, uložení na server ho jen potvrdí.
        // Měří se v rozhraní samotném – od klepnutí do změny atributu na <html> – ne čas
        // Playwrightu na klik a čekání, který na pomalém runneru přidá stovky ms.
        await page.evaluate(() => {
          window.__vzhled = {};
          document.addEventListener('click', () => { window.__vzhled.klik ??= performance.now(); }, { capture: true, once: true });
          new MutationObserver((_, o) => { if (document.documentElement.dataset.theme === 'dark') { window.__vzhled.zmena = performance.now(); o.disconnect(); } }).observe(document.documentElement, { attributes: true });
        });
        await page.locator('button[data-theme-pick="pulnoc"]').click();
        await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark' && document.documentElement.dataset.look === 'obloha');
        const prodleva = await page.evaluate(() => window.__vzhled.zmena - window.__vzhled.klik);
        assert.ok(prodleva < 100, `${engine}: vzhled se po klepnutí přepnul za ${Math.round(prodleva)} ms`);
        await page.waitForFunction(() => document.querySelector('button[data-theme-pick="pulnoc"]')?.getAttribute('aria-checked') === 'true');
        assert.equal(await page.locator('.theme-pick[aria-checked="true"]').count(), 1, `${engine}: vybraný je právě jeden vzhled`);
        const ratios = await page.evaluate(() => {
          const hex = (value) => {
            const match = value.trim().match(/^#([0-9a-f]{6})$/i);
            if (!match) throw new Error(`Neplatná barva ${value}`);
            return [0, 2, 4].map((offset) => parseInt(match[1].slice(offset, offset + 2), 16) / 255).map((part) => part <= .04045 ? part / 12.92 : ((part + .055) / 1.055) ** 2.4);
          };
          const luminance = (value) => { const [r, g, b] = hex(value); return .2126 * r + .7152 * g + .0722 * b; };
          const ratio = (foreground, background) => (Math.max(luminance(foreground), luminance(background)) + .05) / (Math.min(luminance(foreground), luminance(background)) + .05);
          const css = getComputedStyle(document.documentElement);
          const v = (name) => css.getPropertyValue(name);
          return {
            body: ratio(v('--ink'), v('--card')),
            secondary: ratio(v('--ink-2'), v('--card')),
            muted: ratio(v('--mute'), v('--card')),
            teal: ratio(v('--teal-ink'), v('--teal-tint')),
            velvet: ratio(v('--velvet-ink'), v('--velvet-tint')),
            brass: ratio(v('--brass-ink'), v('--brass-tint')),
          };
        });
        for (const [name, ratio] of Object.entries(ratios)) assert.ok(ratio >= 4.5, `${engine} dark ${name} kontrast ${ratio.toFixed(2)}:1 je AA`);
        await page.screenshot({ path: `dist/qa/${engine}-dark-settings.png`, fullPage: true });
        await page.reload();
        await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
        await page.goto(`${server.url}/#/prehled`);
        await page.waitForFunction(() => document.querySelector('#conn-pill')?.textContent.includes('Připojeno'));
        await page.screenshot({ path: `dist/qa/${engine}-dark-overview.png`, fullPage: true });
        const tmavaSirka = await page.locator('.nav a[aria-current="page"]').evaluate((el) => getComputedStyle(el).backgroundColor);
        await page.setViewportSize({ width: 1440, height: 2560 });
        await page.waitForTimeout(300);
        assert.equal(await page.locator('.nav a[aria-current="page"]').evaluate((el) => getComputedStyle(el).backgroundColor), tmavaSirka, `${engine} tmavý režim na výšku mění vzhled aktivní položky`);
        await page.screenshot({ path: `dist/qa/${engine}-dark-portrait-rest.png` });
        await page.setViewportSize({ width: 1440, height: 1000 });
        await page.goto(`${server.url}/#/utrata`);
        await page.locator('.spend-hero').waitFor();
        assert.equal(await page.locator('.plans [data-action]').count(), 0, `${engine} tmavá Útrata nenabízí ruční licenci`);
        await page.screenshot({ path: `dist/qa/${engine}-dark-automatic-plans.png` });
        await page.goto(`${server.url}/#/nastaveni`);
        await page.emulateMedia({ colorScheme: 'dark' });
        await page.click('.set-nav [data-jump="set-vzhled"]');
        // Střídání podle systému: pár Úsvit/Půlnoc sleduje systém, vypnutí nechá to, co je vidět.
        await page.locator('[data-setting="appearanceSystem"]').click();
        await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark' && document.documentElement.dataset.appearance === 'system');
        await page.waitForFunction(() => document.querySelector('.theme-pick.is-pair[data-theme-pick="usvit"]'));
        await page.emulateMedia({ colorScheme: 'light' });
        await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
        await page.waitForFunction(() => document.querySelector('button[data-theme-pick="usvit"]')?.getAttribute('aria-checked') === 'true');
        // Klepnutí na Eben při střídání přepne celý pár na Koncert – ve dne je vidět Slonovina se scénou.
        await page.locator('button[data-theme-pick="eben"]').click();
        await page.waitForFunction(() => document.documentElement.dataset.look === 'koncert' && document.documentElement.dataset.theme === 'light' && document.documentElement.dataset.appearance === 'system');
        assert.equal(await page.locator('.stage').evaluate((el) => getComputedStyle(el).display), 'none', `${engine}: nový vzhled ponechává čistou plochu i v motivu Koncert`);
        await page.screenshot({ path: `dist/qa/${engine}-koncert-settings.png` });
        await page.locator('[data-setting="appearanceSystem"]').click();
        await page.waitForFunction(() => document.documentElement.dataset.appearance === 'light' && document.documentElement.dataset.theme === 'light');
        await page.locator('button[data-theme-pick="usvit"]').click();
        await page.waitForFunction(() => document.documentElement.dataset.look === 'obloha' && document.documentElement.dataset.theme === 'light' && document.documentElement.dataset.appearance === 'light');
        assert.equal(await page.locator('.stage').evaluate((el) => getComputedStyle(el).display), 'none', `${engine}: Obloha scénu nemá`);
        await page.reload();
        await page.waitForFunction(() => document.documentElement.dataset.look === 'obloha' && document.documentElement.dataset.theme === 'light');
        await page.locator('.set-main').waitFor();
        await page.setViewportSize({ width: 2528, height: 1390 });
        await page.waitForFunction(() => innerWidth === 2528 && Math.abs(document.querySelector('.set-main').getBoundingClientRect().width - 880) < 1);
        // WebKit přepočítá pravidla pro šířku okna až o snímek později než šířku sloupce – počkat na ustálení.
        await page.waitForFunction(() => {
          const box = document.querySelector('.set-main').getBoundingClientRect();
          return Math.abs(box.left + box.width / 2 - innerWidth / 2) <= 2;
        }, null, { timeout: 3000 }).catch(() => {});
        const [settingsCenter, rozvrzeni] = await page.locator('.set-main').evaluate((el) => {
          const box = el.getBoundingClientRect();
          return [Math.abs(box.left + box.width / 2 - innerWidth / 2), `left ${box.left}, margin ${getComputedStyle(el).marginLeft}, look ${document.documentElement.dataset.look}, scrollX ${scrollX}`];
        });
        assert.ok(settingsCenter <= 2, `${engine} široké Nastavení je ve středu okna (odchylka ${settingsCenter}px; ${rozvrzeni})`);
        await page.setViewportSize({ width: 1440, height: 1000 });
      }
      if (route === 'upozorneni') {
        const row = page.locator('.alert-item').first();
        if (await row.count()) {
          // Hover je během posouvání záměrně vypnutý (html.is-scrolling, 160 ms po posunu). Po přechodu
          // na stránku se ještě posouvá – najet myší až po jeho konci a na změnu podkladu počkat
          // (přechod trvá 180 ms), ne porovnávat po pevných 60 ms. V CI to jinak padalo časově.
          await page.waitForFunction(() => !document.documentElement.classList.contains('is-scrolling'), null, { timeout: 3000 });
          const before = await row.evaluate((el) => getComputedStyle(el).backgroundColor);
          await row.hover();
          const after = await page.waitForFunction((pred) => {
            const bg = getComputedStyle(document.querySelector('.alert-item')).backgroundColor;
            return bg !== pred && bg;
          }, before, { timeout: 1000 }).then((h) => h.jsonValue()).catch(() => before);
          assert.notEqual(after, before, `${engine}: řádek upozornění musí reagovat na hover`);
          await page.screenshot({ path: `dist/qa/${engine}-notification-hover.png` });
          results.push({ engine, check: 'hover upozornění mění podklad' });
          await page.mouse.move(0, 0);
        }
      }
      if (route === 'statistiky') {
        const souhrn = page.locator('.usage-today');
        await souhrn.waitFor();
        assert.match(await souhrn.locator('h4').textContent(), /2026/, `${engine}: zpětná data musí nést skutečné datum`);
        assert.match(await souhrn.textContent(), /62\s?%/);
        assert.match(await souhrn.textContent(), /81\s?%/);
        assert.doesNotMatch(await souhrn.textContent(), /token|Kč|\$/i, `${engine}: procenta limitů se nesmí vydávat za tokeny ani cenu`);
        await page.screenshot({ path: `dist/qa/${engine}-claude-backfill.png`, fullPage: true });
        results.push({ engine, check: 'zpětné limity Claude mají datum a netvrdí tokeny ani cenu' });
        await page.unroute('**/api/usage/claude*');
      }
      await page.screenshot({ path: `dist/qa/${engine}-${route}.png` });
    }
    await page.goto(`${server.url}/#/projekt/${encodeURIComponent(qaProjectId)}`);
    await page.locator('.session-actions [data-action="edit"]').waitFor();
    // Posun dolů tak, aby tlačítko Upravit zůstalo vidět: kdyby bylo mimo obrazovku, Playwright by
    // stránku před kliknutím posunul sám a test by měřil jeho posun, ne zavření modalu.
    await page.evaluate(() => {
      const b = document.querySelector('.session-actions [data-action="edit"]');
      window.scrollTo(0, Math.max(1, b.getBoundingClientRect().top + window.scrollY - 120));
    });
    await page.waitForTimeout(120);
    const projectScrollBefore = await page.evaluate(() => window.scrollY);
    assert.ok(projectScrollBefore > 0, `${engine}: projektový detail musí mít skutečný scroll pro regresní test`);
    await page.locator('.session-actions [data-action="edit"]').click();
    await page.locator('.modal-scrim').waitFor();
    await page.locator('.modal [data-close]').first().click();
    await page.locator('.modal-scrim').waitFor({ state: 'detached' });
    await page.waitForTimeout(220);
    const projectScrollAfter = await page.evaluate(() => window.scrollY);
    assert.ok(Math.abs(projectScrollAfter - projectScrollBefore) <= 1,
      `${engine}: zavření projektového modalu změnilo scroll z ${projectScrollBefore} na ${projectScrollAfter}`);
    results.push({ engine, check: 'zavření modalu projektu zachová přesnou pozici stránky' });
    // Nevratné potvrzení nesmí mít fokus na potvrzovacím tlačítku: Enter hned po otevření by projekt smazal.
    await page.evaluate(() => document.querySelector('.session-actions [data-action="delete"]').click());
    await page.locator('.modal-scrim').waitFor();
    await page.waitForFunction(() => document.activeElement?.closest('.modal-foot'));
    assert.equal(await page.evaluate(() => document.activeElement.matches('.modal-foot [data-close]')), true,
      `${engine}: dialog Smazat projekt má fokus na „Zrušit“, ne na nevratné akci`);
    await page.keyboard.press('Enter');
    await page.locator('.modal-scrim').waitFor({ state: 'detached' });
    assert.equal((await api(server.url).get('/api/projects')).body.projects.items.some((p) => p.id === qaProjectId), true,
      `${engine}: Enter v dialogu Smazat projekt projekt nesmazal`);
    results.push({ engine, check: 'nevratné potvrzení má fokus na Zrušit a Enter nic nesmaže' });
    for (const width of [375, 900, 1180]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ['prehled', 'agenti', 'projekty', 'statistiky', 'utrata', 'nastaveni']) {
        await page.goto(`${server.url}/#/${route}`); await page.waitForTimeout(50);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${engine} ${width} overflow ${route}`);
      }
    }
    await page.setViewportSize({ width: 375, height: 812 });
    // Nativní menu Nápověda otevírá průvodce touto událostí; banner v Nastavení už neexistuje.
    await page.evaluate(() => window.dispatchEvent(new Event('agenteeq-welcome')));
    await page.locator('.welcome-dialog[open]').waitFor();
    await page.screenshot({ path: `dist/qa/${engine}-welcome-mobile.png` });
    assert.equal(await page.locator('.welcome-dialog').evaluate((el) => el.scrollWidth > el.clientWidth), false);
    await page.locator('[data-welcome-skip]').click();
    await page.locator('.welcome-dialog').waitFor({ state: 'detached' });
    const snapshot = await api(server.url).get('/api/state');
    assert.equal(snapshot.body.settings.welcomeCompleted, true);
    // Menu Nastavení přepíná skupiny a nic se přitom nehne: nadpis, menu ani stránka. Dřív klik
    // posunul stránku ke kotvě a nadpis „Nastavení“ odjel z obrazovky.
    for (const [sirka, vyska] of [[1440, 900], [375, 812]]) {
      await page.setViewportSize({ width: sirka, height: vyska });
      await page.goto(`${server.url}/#/nastaveni`);
      // WebKit dokončuje asynchronní boot.js až po load. Reload před připojením zrušil
      // jeho health probe a vyvolal chybu importu ve starém dokumentu. Nejprve dokončit start.
      await page.waitForFunction(() => document.querySelector('#conn-pill')?.textContent.includes('Připojeno'));
      await page.reload();
      await page.locator('.settings2').waitFor();
      await page.waitForFunction(() => document.querySelector('#conn-pill')?.textContent.includes('Připojeno'));
      await page.waitForTimeout(300);
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      const poloha = () => page.evaluate(() => ({
        y: scrollY,
        nadpis: Math.round(document.getElementById('page-title').getBoundingClientRect().top),
        menu: Math.round(document.querySelector('.set-nav').getBoundingClientRect().top),
        menuStickyTop: parseFloat(getComputedStyle(document.querySelector('.set-nav')).top),
      }));
      const pred = await poloha();
      const skupiny = await page.$$eval('.set-nav [data-jump]', (b) => b.map((x) => x.dataset.jump));
      for (const skupina of [...skupiny.slice(1), skupiny[0]]) {
        await page.click(`.set-nav [data-jump="${skupina}"]`);
        await page.waitForTimeout(100);
        assert.deepEqual(await poloha(), pred, `${engine} ${sirka}: klik na ${skupina} v menu Nastavení pohnul stránkou`);
        assert.deepEqual(await page.$$eval('.set-group', (g) => g.filter((x) => !x.hidden).map((x) => x.id)), [skupina], `${engine} ${sirka}: ${skupina} neukázala svou skupinu`);
        assert.equal(await page.getAttribute(`.set-nav [data-jump="${skupina}"]`, 'aria-current'), 'true');
      }
      // Posunutý dolů v dlouhé skupině: menu zůstane, kde je, a nová skupina začne u něj.
      await page.evaluate(() => scrollTo({ top: 700, behavior: 'instant' }));
      await page.waitForTimeout(100);
      const menuPred = (await poloha()).menu;
      await page.click(`.set-nav [data-jump="${skupiny[1]}"]`);
      await page.waitForTimeout(100);
      const po = await page.evaluate(() => ({
        menu: Math.round(document.querySelector('.set-nav').getBoundingClientRect().top),
        menuStickyTop: parseFloat(getComputedStyle(document.querySelector('.set-nav')).top),
        skupina: Math.round(document.querySelector('.set-group:not([hidden])').getBoundingClientRect().top),
      }));
      assert.equal(po.menu, menuPred, `${engine} ${sirka}: posunuté menu Nastavení se po kliknutí pohnulo`);
      assert.ok(po.skupina >= 0 && po.skupina < vyska / 2, `${engine} ${sirka}: nová skupina nezačíná u menu (${po.skupina} px)`);
      await page.click(`.set-nav [data-jump="${skupiny.at(-1)}"]`);
      // Skok na kartu rozšíření odjinud (průvodce, „Co je nového“) ukáže její skupinu.
      await page.evaluate(() => { sessionStorage.setItem('agenteeq.jump', 'extension'); window.dispatchEvent(new Event('agenteeq-jump')); });
      await page.waitForFunction(() => !document.querySelector('[data-region="extension"]').closest('.set-group').hidden, null, { timeout: 3000 });
    }
    // Kontrola aktualizace se může vrátit se stejným výsledkem; fill() potom zachová
    // původní DOM uzel. Tlačítko musí být po každém úspěchu i po chybě znovu aktivní.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${server.url}/#/nastaveni`);
    await page.locator('.settings2').waitFor();
    await page.locator('.set-nav [data-jump="set-aplikace"]').click();
    // Linuxový testovací server nemá instalační balíček a kontrolu vypíná;
    // samotné ovládání zkoušíme ve stavu, který dostane podporovaný Mac.
    await page.evaluate(async () => {
      const { state, emit } = await import('/js/state.js');
      state.updates = { status: 'current', currentVersion: '0.46.58', latestVersion: '', checkedAt: Date.now() };
      emit('updates');
    });
    const checkButton = page.locator('[data-action="check-updates"]');
    await checkButton.waitFor();
    await page.route('**/api/updates/check', (route) => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ updates: { status: 'current', currentVersion: '0.46.58', latestVersion: '', checkedAt: Date.now() } }),
    }));
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await Promise.all([page.waitForResponse((response) => response.url().endsWith('/api/updates/check')), checkButton.click()]);
      await page.waitForFunction(() => !document.querySelector('[data-action="check-updates"]')?.disabled);
      assert.equal(await checkButton.isEnabled(), true, `${engine}: opakovaná kontrola aktualizací zůstala zablokovaná`);
    }
    await page.unroute('**/api/updates/check');
    // Vadná odpověď procvičí chybovou cestu bez 503 v globální konzoli, kterou QA
    // právem považuje za nečekanou chybu stránky.
    await page.route('**/api/updates/check', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    await Promise.all([page.waitForResponse((response) => response.url().endsWith('/api/updates/check')), checkButton.click()]);
    await page.waitForFunction(() => !document.querySelector('[data-action="check-updates"]')?.disabled);
    assert.equal(await checkButton.isEnabled(), true, `${engine}: chyba kontroly aktualizací zablokovala další pokus`);
    await page.unroute('**/api/updates/check');
    // Na širokém desktopu má svislé podmenu zůstat ve výšce, kde se otevřelo.
    // Původní sticky top: 24 px ho při dlouhé skupině vytáhl až k hornímu okraji
    // okna, zatímco hlavní postranní panel stál na místě.
    for (const [sirka, vyska] of [[375, 812], [1181, 620], [1440, 900], [1893, 1337]]) {
      await page.setViewportSize({ width: sirka, height: vyska });
      await page.goto(`${server.url}/#/nastaveni`);
      await page.locator('.settings2').waitFor();
      await page.waitForFunction(() => document.querySelector('#conn-pill')?.textContent.includes('Připojeno'));
      await page.locator('.set-nav [data-jump="set-propojeni"]').click();
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(100);
      const merit = () => page.evaluate(() => ({
        y: scrollY,
        nadpis: Math.round(document.getElementById('page-title').getBoundingClientRect().top),
        menu: Math.round(document.querySelector('.set-nav').getBoundingClientRect().top),
        menuStickyTop: parseFloat(getComputedStyle(document.querySelector('.set-nav')).top),
        posledni: Math.round(document.querySelector('.set-nav button:last-child').getBoundingClientRect().bottom),
        max: document.documentElement.scrollHeight - innerHeight,
      }));
      const vychozi = await merit();
      assert.equal(await page.locator('.topbar-actions').isVisible(), true, `${engine} ${sirka}: akce v horním řádku musí být nahoře dostupné`);
      assert.ok(vychozi.max > 300, `${engine} ${sirka}: dlouhé Nastavení se musí dát posouvat`);
      for (const y of [300, vychozi.max]) {
        // WebKit v CI po `behavior: 'instant'` polohu nastaví, ale ne v každém běhu
        // vyšle DOM událost scroll. Skutečné gesto ji vždy vyšle; zde ji doplníme, aby
        // test měřil stejnou cestu, která přepíná neblokující stav horní lišty.
        await page.evaluate((top) => { scrollTo({ top, behavior: 'instant' }); dispatchEvent(new Event('scroll')); }, y);
        await page.waitForTimeout(100);
        // WebKit na vytíženém CI runneru doručí scroll, ale přepočet třídy pro horní
        // lištu může přijít až po dalším vykreslení. Čekáme na skutečný stav místo
        // křehkého pevného času; rozbitý scroll ani překrývající akce tím neprojdou.
        if (sirka > 1180) await page.waitForFunction(() => document.documentElement.classList.contains('has-page-scroll'), null, { timeout: 1000 });
        const po = await merit();
        assert.ok(po.y >= 299, `${engine} ${sirka}: stránka se neposunula (${po.y} px)`);
        assert.ok(Math.abs(po.menu - Math.max(po.menuStickyTop, vychozi.menu - (po.y - vychozi.y))) <= 1,
          `${engine} ${sirka}: podmenu vyjelo z ${vychozi.menu} na ${po.menu} px`);
        assert.ok(Math.abs(po.nadpis - vychozi.nadpis) <= 1,
          `${engine} ${sirka}: nadpis Nastavení vyjel z ${vychozi.nadpis} na ${po.nadpis} px`);
        assert.ok(po.posledni < vyska, `${engine} ${sirka}: poslední položka podmenu je mimo okno`);
        if (sirka > 1180) {
          // Skrytí se uplatní až v dalším vykreslení; na vytíženém CI runneru WebKitu ne vždy hned.
          const skryte = await page.waitForFunction(() => getComputedStyle(document.querySelector('.topbar-actions')).visibility === 'hidden', null, { timeout: 1500 }).then(() => true, () => false);
          assert.equal(skryte, true, `${engine} ${sirka}: horní akce při posunu překrývají karty`);
          const pruchozi = await page.evaluate(() => {
            const bar = document.querySelector('.topbar');
            const rect = bar.getBoundingClientRect();
            const content = document.querySelector('.set-main').getBoundingClientRect();
            const zasah = document.elementFromPoint(content.left + 32, rect.top + rect.height / 2);
            return getComputedStyle(bar).backgroundColor === 'rgba(0, 0, 0, 0)' && !bar.contains(zasah);
          });
          assert.ok(pruchozi, `${engine} ${sirka}: prázdný pás zakrývá obsah nebo blokuje kliknutí`);
        }
        if (sirka === 1440 && y === vychozi.max) await page.screenshot({ path: `dist/qa/${engine}-settings-scrolled.png` });
      }
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.topbar-actions')).visibility === 'visible');
      await page.locator('#refresh-app').focus();
      assert.equal(await page.locator('#refresh-app').evaluate((el) => document.activeElement === el), true, `${engine} ${sirka}: obnovené akce nejdou ovládat klávesnicí`);
      await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
      // Po posunu musí zůstat přepnutí skupin dostupné bez návratu nahoru.
      await page.locator('.set-nav [data-jump="set-ucet"]').click();
      assert.equal(await page.locator('.set-nav [data-jump="set-ucet"]').getAttribute('aria-current'), 'true');
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    // Plynulé posouvání (public/js/plynule-posouvani.js). Hlavní kontext běží s „omezit pohyb“,
    // kde se zapnout nesmí; na počítači bez omezení krok kolečka dojede plynule a přesně, hover
    // efekty se během posouvání vypnou a klik hned po posunu projde, zamčená stránka se nehne
    // a cizí posun (přepnutí obrazovky volá scrollTo) má před dojezdem přednost.
    assert.equal(await page.evaluate(() => 'plynule' in document.documentElement.dataset), false, `${engine}: plynulé posouvání se zapnulo i s „omezit pohyb“`);
    {
      // Nižší okno (notebook): zkouška potřebuje přes 1000 px posunu a Nastavení už nejsou uměle
      // dlouhá (webové chaty bez rozšíření jsou jeden řádek).
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 700 }, reducedMotion: 'no-preference', serviceWorkers: 'block' });
      await ctx.route('**/*', (route) => route.request().url().startsWith(server.url) ? route.continue() : route.abort());
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errors.push(`plynulé posouvání: ${e.message}`));
      await p.goto(`${server.url}/#/nastaveni`);
      await p.locator('.settings2').waitFor();
      assert.equal(await p.evaluate(() => 'plynule' in document.documentElement.dataset), true, `${engine}: plynulé posouvání se v aplikaci nezapnulo`);
      // Karty Nastavení se plní až po prvním vykreslení; do té doby je stránka krátká.
      await p.waitForFunction(() => document.documentElement.scrollHeight - innerHeight > 1000, null, { timeout: 5000 })
        .catch(() => { throw new Error(`${engine}: Nastavení jsou na zkoušku posouvání krátká`); });
      // I první vstup musí fungovat z obnovené nenulové polohy, ne pouze odshora.
      await p.evaluate(() => scrollTo({ top: 120, behavior: 'instant' }));
      await p.waitForTimeout(50);
      await p.mouse.move(900, 500);
      const vzorky = p.evaluate(() => new Promise((hotovo) => {
        const v = [];
        let posouva = false;
        const t0 = performance.now();
        // Vzorkuje se, dokud se poloha 300 ms nezmění (nejvýš 3 s): na pomalém stroji CI trvá
        // stejný dojezd déle a pevné okno 1,5 s ho uťalo uprostřed. Cíl i plynulost se ověřují stejně.
        let posledniZmena = t0;
        (function f() {
          const ted = performance.now();
          if (!v.length || scrollY !== v.at(-1)) posledniZmena = ted;
          v.push(scrollY);
          if (document.documentElement.classList.contains('is-scrolling')) posouva = true;
          const ustaleno = ted - t0 > 400 && ted - posledniZmena > 300;
          if (!ustaleno && ted - t0 < 3000) requestAnimationFrame(f); else hotovo({ v, posouva });
        })();
      }));
      await p.mouse.wheel(0, 400);
      const { v, posouva } = await vzorky;
      const konec = v.at(-1);
      const mezi = new Set(v.filter((y) => y > 2 && y < konec - 2).map(Math.round)).size;
      assert.ok(Math.abs(konec - 520) <= 2, `${engine}: kolečko 400 px z polohy 120 v aplikaci dojelo na ${konec}`);
      assert.ok(mezi >= 5, `${engine}: posun kolečkem v aplikaci neběžel plynule (mezipoloh ${mezi})`);
      assert.ok(v.every((y, i) => i === 0 || y >= v[i - 1] - 0.5), `${engine}: dojezd v aplikaci se vracel`);
      assert.ok(posouva, `${engine}: během posouvání chybí html.is-scrolling (hover efekty se nevypnou)`);
      await p.waitForFunction(() => !document.documentElement.classList.contains('is-scrolling'));
      // Klik hned po posunu musí projít. Dřív obsah během posouvání vypínal ukazatel a WebKit, který
      // při kliknutí posune prvek do okna, klik pustil do prázdna (<main> zachytil ukazatel).
      const skladaci = p.locator('.view details.src-fold > summary').first();
      const bylOtevreny = await skladaci.evaluate((el) => el.parentElement.open);
      await skladaci.scrollIntoViewIfNeeded();
      await p.mouse.wheel(0, 60);
      await p.waitForTimeout(40);
      await skladaci.click({ force: true, timeout: 3000 }); // bez čekání na „klikatelnost“ – přesně jako člověk
      assert.equal(await skladaci.evaluate((el) => el.parentElement.open), !bylOtevreny, `${engine}: klik hned po posunu kolečkem nezabral`);
      await p.waitForFunction(() => !document.documentElement.classList.contains('is-scrolling'));

      // Horní akce se ve scrolovaném Nastavení schovají; vyhledávání zůstává
      // dostupné klávesovou zkratkou bez návratu nahoru.
      await p.keyboard.press('ControlOrMeta+k');
      await p.waitForFunction(() => document.body.classList.contains('has-modal'));
      const predZamkem = await p.evaluate(() => scrollY);
      await p.mouse.move(60, 860); // pozadí vyhledávání, ne jeho seznam – ten si kolečko vezme sám
      await p.mouse.wheel(0, 400);
      await p.waitForTimeout(400);
      assert.equal(await p.evaluate(() => scrollY), predZamkem, `${engine}: stránka pod otevřeným vyhledáváním dojížděla`);
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => !document.body.classList.contains('has-modal'));

      // Dojezd běží, když skript drží `scroll-behavior: auto` na <html> (spust → zastav v
      // public/js/plynule-posouvani.js) a okno se od výchozí polohy už pohnulo.
      const dojezdBezi = (od) => p.waitForFunction((y) => document.documentElement.style.scrollBehavior === 'auto' && Math.abs(scrollY - y) > 40, od, { timeout: 3000 })
        .catch(() => { throw new Error(`${engine}: dojezd po kolečku nezačal`); });
      // Cizí posun musí dojezd přerušit. Playwright ve WebKitu vrátí mouse.wheel dřív, než stránka
      // kolečko zpracuje (událost jde přes UI proces), takže po pevných 60 ms dojezd ještě nemusel
      // začít: kolečko pak přišlo až po skoku aplikace a správně rozjelo nový dojezd z 0 (ve WebKitu
      // 1124 px po 600 ms – přesně dojezd z 0 po ~300 ms). Proto skok až ve chvíli, kdy dojezd
      // prokazatelně běží, a pak čekat, až se sám zastaví.
      await p.mouse.move(900, 500);
      const predDojezdem = await p.evaluate(() => scrollY);
      await p.mouse.wheel(0, 1200);
      await dojezdBezi(predDojezdem);
      // Otestovat produkční skok aplikace (skocNa), ne napodobeninu v testu – a až ve chvíli,
      // kdy dojezd prokazatelně běží (WebKit doručí kolečko později, než Playwright vrátí wheel).
      const hnedPoSkoku = await p.evaluate(async () => {
        (await import('/js/plynule-posouvani.js')).skocNa(0);
        return scrollY;
      });
      assert.equal(hnedPoSkoku, 0, `${engine}: programový skok se neprovedl okamžitě`);
      await p.waitForFunction(() => document.documentElement.style.scrollBehavior === '', null, { timeout: 2000 })
        .catch(() => { throw new Error(`${engine}: dojezd se po skoku aplikace nezastavil`); });
      await p.waitForTimeout(300);
      assert.equal(await p.evaluate(() => scrollY), 0, `${engine}: dojezd přepsal posun, který udělala aplikace`);
      const koleckoDojede = async (krok, zprava) => {
        const pred = await p.evaluate(() => scrollY);
        const max = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        const cil = Math.min(max, Math.max(0, pred + krok));
        await p.mouse.move(900, 500);
        await p.mouse.wheel(0, krok);
        await p.waitForFunction((y) => Math.abs(scrollY - y) <= 2, cil, { timeout: 3000 })
          .catch(async () => {
            const zasah = await p.evaluate(() => {
              const casti = [];
              for (let el = document.elementFromPoint(900, 500); el && el !== document.body; el = el.parentElement) {
                const styl = getComputedStyle(el);
                casti.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${styl.overflowY} ${el.scrollHeight - el.clientHeight}px top=${el.scrollTop}`);
              }
              return casti.join(' > ');
            });
            throw new Error(`${engine}: ${zprava}, očekáváno ${cil}, skutečně ${pred} → kolečko se zablokovalo; pod kurzorem: ${zasah}`);
          });
        await p.waitForTimeout(100);
      };
      // Nestačí první kolečko od horního okraje. Starý dojezd po cizím posunu převzal
      // událost, ale před prvním snímkem ji zrušil kvůli zastaralé poloze.
      await koleckoDojede(240, 'kolečko po přerušení dojezdu skokem aplikace');
      await p.evaluate(() => scrollTo({ top: 700, behavior: 'instant' }));
      await koleckoDojede(-200, 'kolečko po posunu posuvníkem nebo odkazem');
      await p.keyboard.press('PageDown');
      await p.waitForTimeout(500);
      await koleckoDojede(-160, 'kolečko po posunu klávesnicí');
      // Změna obrazovky ruší dojezd a vrací okno nahoru; další vstup musí začít tam.
      const predPrepnutim = await p.evaluate(() => scrollY);
      await p.mouse.wheel(0, 320);
      await dojezdBezi(predPrepnutim);
      await p.evaluate(() => { location.hash = '#/prehled'; });
      await p.locator('.pulse-bar').waitFor();
      await p.evaluate(() => { location.hash = '#/nastaveni'; });
      await p.locator('.settings2').waitFor();
      await p.waitForFunction(() => document.documentElement.scrollHeight - innerHeight > 1000);
      await p.waitForTimeout(400);
      await koleckoDojede(240, 'kolečko po přepnutí obrazovky během dojezdu');
      // Krátké opakované kroky trackpadu a změna směru se nesmějí zaseknout.
      await p.evaluate(() => scrollTo({ top: 400, behavior: 'instant' }));
      await p.waitForTimeout(120);
      await p.evaluate(() => { window.agenteeqDesktop = true; });
      const predTrackpadem = await p.evaluate(() => scrollY);
      await p.mouse.wheel(0, 15);
      assert.ok(await p.evaluate((pred) => scrollY >= pred + 10, predTrackpadem), `${engine}: trackpad v desktopu reaguje se zpožděním`);
      for (let i = 0; i < 7; i++) await p.mouse.wheel(0, 15);
      await p.waitForFunction(() => Math.abs(scrollY - 520) <= 2);
      await koleckoDojede(-120, 'změna směru po malých krocích trackpadu');
      await p.waitForFunction(() => !document.documentElement.classList.contains('is-scrolling'));
      // Vnitřní seznam dostane kolečko nativně, hlavní stránka přitom stojí.
      await p.evaluate(() => {
        const box = document.createElement('div');
        box.id = 'qa-scroll-list';
        box.style.cssText = 'position:fixed;right:40px;top:350px;width:240px;height:150px;overflow:auto;z-index:100;background:white';
        box.innerHTML = '<div style="height:1200px">Posuvný seznam</div>';
        document.body.append(box);
      });
      // Kolečko až po dvou snímcích: WebKit nový posuvný box zařadí do svého stromu posouvání až
      // s vykreslením; kolečko poslané hned potom občas propadlo (bez posunu seznamu i stránky).
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const predSeznamem = await p.evaluate(() => scrollY);
      await p.mouse.move(1300, 400);
      await p.mouse.wheel(0, 160);
      await p.waitForFunction(() => document.querySelector('#qa-scroll-list').scrollTop > 0);
      assert.ok(Math.abs((await p.evaluate(() => scrollY)) - predSeznamem) <= 1, `${engine}: kolečko uvnitř seznamu posunulo stránku`);
      await p.evaluate(() => document.querySelector('#qa-scroll-list').remove());
      // Zapnutí omezení pohybu během dojezdu ho zastaví; další krok je okamžitý bez animace.
      await p.mouse.move(900, 500);
      const predOmezenim = await p.evaluate(() => scrollY);
      await p.mouse.wheel(0, 300);
      await dojezdBezi(predOmezenim); // jinak by ve WebKitu kolečko mohlo dorazit až po zapnutí omezení
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await p.waitForFunction(() => !('plynule' in document.documentElement.dataset));
      await p.waitForTimeout(80);
      const poOmezeni = await p.evaluate(() => scrollY);
      await p.waitForTimeout(250);
      assert.equal(await p.evaluate(() => scrollY), poOmezeni, `${engine}: dojezd ignoruje zapnuté omezení pohybu`);
      await p.evaluate(() => scrollTo({ top: 400, behavior: 'instant' }));
      await p.waitForTimeout(120);
      const predNativnim = await p.evaluate(() => scrollY);
      assert.ok(predNativnim >= 390, `${engine}: není odkud ověřit přímý posun nahoru`);
      await p.mouse.move(900, 500);
      await p.mouse.wheel(0, -100);
      await p.waitForFunction((y) => scrollY < y - 20, predNativnim, { timeout: 3000 });
      await ctx.close();
    }
    await zkontrolujPostranniPanel(browser, engine, errors);
    await zkontrolujProcesBezPrepisu(browser, engine, errors);
    await zkontrolujNabidkuPriPosunu(browser, engine, errors);
    await zkontrolujRozhodnuti(browser, engine, errors);
    assert.deepEqual(errors, []);
    results.push({ engine, passed: true, cases: ['onboarding 4 steps', 'save failure and retry', 'completion survives reload', 'picker open-layer and escape', 'live updates preserve picker and throttle chart', 'foreground refresh updates the open UI without reload', 'update check button re-enables after repeated success and failure', 'budget modal close button, overlay and Escape', 'project modal preserves page scroll position', 'notification hover changes in light and dark themes', 'Claude backfill uses last measured date and displays only actual limit percentages', 'empty decision state vertically centered at natural card padding and sidebar badge inset', 'sidebar nav fully visible 620–1200 px (881/1180/1440, cs/en, offline, 6 sources)', 'web sources Perplexity and Grok', '24 local avatars', 'light/dark/system persistence and AA tokens', 'centered settings at 2528 px', 'all routes', 'no native selects', '375/900/1180/1440 layout', 'smooth wheel scrolling', 'detected process truthfulness', 'picker menu stays anchored while the page scrolls', 'agent decision shows exact command everywhere and reaches the hook', 'offline fonts', 'zero JS errors'] });
  } catch (error) {
    await page.screenshot({ path: `dist/qa/${engine}-failure.png` });
    await fs.writeFile(`dist/qa/${engine}-failure.txt`, `${error.stack || error}\n`);
    console.log(JSON.stringify({ engine, errors, welcome: await page.locator('.welcome-dialog').textContent().catch(() => 'closed') }));
    console.error(error.stack || error);
    throw error;
  } finally { await browser.close(); await server.close(); }
}
await fs.writeFile('dist/qa/results.json', JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
