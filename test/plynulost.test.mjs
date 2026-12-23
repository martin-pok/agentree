import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

// Plynulost rozhraní (0.33.0). Měřené pojistky (snímky, mutace, kotva, úniky) jsou v
// scripts/qa-desktop.mjs#zkontrolujPlynulost; tady jsou ty, které jdou ohlídat ze zdroje.

const zdroj = (p) => fs.readFile(new URL(`../${p}`, import.meta.url), 'utf8');

test('pohyb má jednu sadu délek a jednu křivku: žádné „transition: all“ ani délka zapsaná číslem', async () => {
  const css = await zdroj('public/styles.css');
  for (const t of ['--motion-press', '--motion-response', '--motion-enter', '--motion-move', '--motion-value']) assert.match(css, new RegExp(`${t}: \\d+ms;`), `chybí token ${t}`);
  assert.doesNotMatch(css, /transition:\s*all\b/, 'transition: all animuje i rozvržení a stíny, které se animovat nemají');
  const prechody = [...css.matchAll(/transition:\s*([^;}]+)/g)].map((m) => m[1].trim()).filter((v) => v !== 'none' && !v.startsWith('none '));
  assert.ok(prechody.length > 40, 'přechody se nenašly');
  for (const v of prechody) {
    for (const cast of v.split(',')) {
      assert.doesNotMatch(cast, /(^|\s)\.?\d+(\.\d+)?m?s\b/, `délka přechodu má být token, ne číslo: „${v}“`);
      assert.match(cast, /var\(--motion-[a-z]+\)/, `přechod bez tokenu délky: „${v}“`);
      assert.match(cast, /var\(--ease(-settle)?\)|cubic-bezier/, `přechod bez společné křivky: „${v}“`);
    }
  }
});

test('nekonečná animace jezdce průběhu jede transformací, ne vlastností left', async () => {
  const css = await zdroj('public/styles.css');
  const slide = css.match(/@keyframes slide \{[^}]*\}[^}]*\}/)?.[0] || '';
  assert.match(slide, /translateX/);
  for (const k of css.matchAll(/@keyframes [\w-]+ \{([\s\S]*?\})\s*\}/g)) {
    assert.doesNotMatch(k[1], /(^|[{;\s])(left|top|right|bottom|width|height|margin[\w-]*)\s*:/, `klíčové snímky animují rozvržení: ${k[0].slice(0, 80)}`);
  }
});

test('pruhy hodnot jsou izolované, aby plynulá změna šířky nepřepočítávala celou stránku', async () => {
  const css = await zdroj('public/styles.css');
  assert.match(css, /\.meter-track, \.hb-track, \.row-progress, \.progress-track, \.budget-track, \.lwin-bar, \.onboard-track \{ contain: strict; \}/);
});

test('živé seznamy se slučují, ne přepisují, a řádky mají klíč', async () => {
  const ui = await zdroj('public/js/ui.js');
  assert.match(ui, /export function sloucit\(el, html/);
  assert.match(ui, /if \(slouceni && el\.firstChild\)/);
  const agenti = await zdroj('public/js/views/agents.js');
  assert.match(agenti, /fill\(el, name, html, \{ sloucit: true/);
  assert.equal((agenti.match(/data-key="\$\{esc\(s\.id\)\}"/g) || []).length, 2, 'oba druhy řádku Agentů mají klíč');
  assert.doesNotMatch(agenti.slice(agenti.indexOf('function update()')), /[^.]fill\(el, '/, 'oblasti Agentů jdou přes slučování');
  const prehled = await zdroj('public/js/views/overview.js');
  for (const r of ['hero', 'decisions', 'meter', 'today-apps', 'limits', 'activity', 'timeline', 'spend', 'runtimes']) assert.match(prehled, new RegExp(`zivy\\(el, '${r}'`), `oblast Přehledu ${r} se slučuje`);
  assert.match(ui, /<li data-key="\$\{esc\(s\.id\)\}"><a class="act-item"/);
  assert.match(ui, /class="decision\$\{limited \? ' is-limit' : ''\}" data-key=/);
});

test('slučování nepřepíše rozepsané pole, otevřený <details> ani běžící animované číslo', async () => {
  const ui = await zdroj('public/js/ui.js');
  const telo = ui.slice(ui.indexOf('function sloucitUzel'), ui.indexOf('// Překreslení oblasti nesmí vzít fokus'));
  assert.match(telo, /const zaostreno = a === document\.activeElement/);
  assert.match(telo, /else if \(!zaostreno\) a\.value =/);
  assert.match(telo, /detaily && at\.name === 'open'/);
  assert.match(telo, /a\.hasAttribute\('data-tween'\) && a\._tweenTo !== undefined\) return/);
  assert.match(telo, /a\.hasAttribute\('data-region'\)\) a\._html = undefined/);
});

test('přesun řádku je jen transform a opacity a respektuje omezený pohyb i posouvání', async () => {
  const ui = await zdroj('public/js/ui.js');
  const presun = ui.slice(ui.indexOf('const chcePresun'), ui.indexOf('function sloucitDeti'));
  assert.match(presun, /prefers-reduced-motion: reduce/);
  assert.match(presun, /is-scrolling/);
  const animace = [...presun.matchAll(/\.animate\(\[([^\]]+)\]/g)].map((m) => m[1]);
  assert.ok(animace.length >= 2);
  for (const a of animace) assert.doesNotMatch(a.replace(/transform|opacity/g, ''), /[a-z]+:/i, `dojezd animuje něco jiného než transform/opacity: ${a}`);
  // Kotva: WebKit overflow-anchor nedodrží, proto vlastní korekce, která nepřeruší dojezd kolečka.
  assert.match(ui, /function ukotvi\(el, pred\)/);
  assert.match(ui, /posunSObsahem\(posuny\[i\]\)/);
  const plynule = await zdroj('public/js/plynule-posouvani.js');
  assert.match(plynule, /export function posunSObsahem\(dy\)/);
  assert.match(plynule, /poloha \+= dy;/);
  // Konec dojezdu má nejmenší rychlost: jinak WebKit stál na celém pixelu a stránka se o 1–2 px
  // pohnula až dlouho po zdánlivém zastavení.
  assert.match(plynule, /const MIN_RYCHLOST = 0\.12;/);
  assert.match(plynule, /Math\.max\(Math\.abs\(zbyva\) \* \(1 - Math\.exp\(-dt \/ DOJEZD_MS\)\), MIN_RYCHLOST \* dt\)/);
  // Kotva i kolem celého živého překreslení obrazovky: počty ve filtrech nad seznamem mění výšku.
  // Nativní kotva je vypnutá: WebKit ji u zlomkových výšek řádků zaokrouhloval střídavě a okno
  // donekonečna kmitalo o 1 px. Kotvu drží jen ui.js#kotva.
  assert.match(await zdroj('public/styles.css'), /html \{[^}]*overflow-anchor: none;[^}]*\}/);
  const app = await zdroj('public/js/app.js');
  assert.match(app, /const drzKotvu = kotva\(viewEl\);\s*\n\s*try \{\s*\n\s*current\?\.update\(topics\);[\s\S]*?drzKotvu\(\);/);
});

test('změna motivu je jeden okamžitý krok bez View Transitions (WebKit je skládal rozbitě)', async () => {
  const a = await zdroj('public/js/appearance.js');
  assert.match(a, /root\.classList\.add\('meni-motiv'\)/);
  assert.match(a, /setTimeout\(hotovo, POJISTKA_MS\)/, 'třída se sundá i ve skrytém okně');
  assert.doesNotMatch(a.replace(/\/\/.*$/gm, ''), /startViewTransition/);
  const css = await zdroj('public/styles.css');
  assert.match(css, /html\.meni-motiv \*, html\.meni-motiv \*::before, html\.meni-motiv \*::after \{ transition: none !important; \}/);
});

test('přetahování karet po sobě uklidí posluchač na window (únik celé mřížky)', async () => {
  const r = await zdroj('public/js/reorder.js');
  assert.match(r, /window\.addEventListener\('keydown', [\s\S]*?signal: konec\.signal \}\)/);
  assert.match(r, /zrus: \(\) => \{ konec\.abort\(\); konecTahu\.abort\(\); \}/, 'zrus() uklidí i posluchače konce tahu');
  assert.match(r, /window\.addEventListener\('pointerup', [\s\S]*?signal: konecTahu\.signal \}\)/, 'konec tahu se slyší i mimo mřížku');
  assert.match(await zdroj('public/js/views/projects.js'), /unmount: \(\) => \{ v\.reorder\?\.zrus\(\);/);
  assert.match(await zdroj('public/js/views/project.js'), /v\.reorder\?\.zrus\(\);/);
  assert.match(await zdroj('public/js/views/session.js'), /v\.sideDrag\?\.zrus\(\);/);
});

test('formátovače času a částek jsou sdílené a dávají stejný text jako dřív', async () => {
  const f = await import('../public/js/format.js');
  const ts = Date.UTC(2026, 9, 3, 14, 5);
  const { LOCALE } = await import('../public/js/i18n.js');
  assert.equal(f.timeHM(ts), new Date(ts).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' }));
  assert.equal(f.dateTime(ts), new Date(ts).toLocaleString(LOCALE, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }));
  assert.equal(f.dateLong(ts), new Date(ts).toLocaleDateString(LOCALE, { day: 'numeric', month: 'numeric', year: 'numeric' }));
  assert.equal(f.timeHM(Number.NaN), 'Invalid Date', 'neplatné datum nespadne');
  assert.equal(f.dateTime(0), '–');
  assert.equal(f.fmtNum(1234567.4), (1234567).toLocaleString(LOCALE));
  assert.equal(f.fmtMoney(20, 'USD'), new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(20));
  assert.equal(f.fmtMoney(5, 'XXXX-neplatna'), `5 XXXX-neplatna`, 'neplatná měna se vypíše textem');
  const zdrojF = await zdroj('public/js/format.js');
  assert.doesNotMatch(zdrojF, /new Intl\.(NumberFormat|DateTimeFormat)\(LOCALE/, 'formátovač se nevytváří při každém volání');
});

test('animované číslo přepisuje data textového uzlu a odznaky zapisují jen změnu', async () => {
  const ui = await zdroj('public/js/ui.js');
  assert.match(ui, /function nastavText\(el, t\)/);
  assert.doesNotMatch(ui.slice(ui.indexOf('export function tweenAll'), ui.indexOf('/* ---------- Nástup obrazovky')), /el\.textContent = fmt/);
  const app = await zdroj('public/js/app.js');
  assert.match(app, /if \(b\.textContent !== text\) b\.textContent = text;/);
});

test('Agenti vykreslí nejdřív první obrazovku řádků a zbytek po dávkách po nástupu', async () => {
  const a = await zdroj('public/js/views/agents.js');
  assert.match(a, /const PRVNI_DAVKA = 32;/);
  assert.match(a, /list\.slice\(0, v\.limit\)/);
  assert.match(a, /setTimeout\(krok, DOPLNIT_PO_NASTUPU_MS\)/);
  assert.match(a, /addEventListener\('scroll', krok, \{ once: true, passive: true, signal: konec\.signal \}\)/);
  assert.match(a, /setTimeout\(krok, 150\)/, 'pojistka pro skryté okno, kde rAF neběží');
});

test('nástup obrazovky začíná v prvním snímku a dotyková obrazovka nenechá viset zvednutí', async () => {
  const css = await zdroj('public/styles.css');
  assert.match(css, /\.view\.is-entering \[data-enter\] \{ animation: rise 480ms var\(--ease-settle\) both; animation-delay: calc\(max\(var\(--i, 0\) - 1, 0\) \* 40ms\); \}/);
  assert.match(css, /@media \(hover: none\) \{\s*\.skill:hover, \.appearance-option:hover, \.avatar-pick:hover, \.pcard:hover/);
});

// #209: s 140 agenty měla každá dávka doplněných karet dlouhou úlohu 30–70 ms. Příčiny změřené
// v trase Chromia: `.table:has(.agent-robot-tile)` přepočítal styly všech karet při každém vložení
// řádku, dávka znovu rozebírala a porovnávala všechny dřívější řádky a pohyb robotů měřil
// getBoundingClientRect u každého robota na stránce (i u karet mimo okno).
test('Agenti: karty bez :has(), mimo okno se nevykreslují, dávka jen připojuje a roboti se neměří všichni', async () => {
  const css = (await zdroj('public/workbench.css')) + (await zdroj('public/refinement.css'));
  assert.doesNotMatch(css, /:has\(\.agent-robot-tile\)/, 'styl karty nesmí záviset na :has() nad celou tabulkou');
  assert.match(css, /\.table\.table--roboti > \.row \{[^}]*content-visibility: auto;[^}]*contain-intrinsic-size: auto \d+px;/);
  const agents = await zdroj('public/js/views/agents.js');
  assert.match(agents, /classList\.toggle\('table--roboti'/);
  assert.match(agents, /pripojit: name === 'table' && v\.doplnuje/);
  const ui = await zdroj('public/js/ui.js');
  assert.match(ui, /if \(pripojit && el\._html && el\.firstChild && html\.startsWith\(el\._html\)\) \{\s*el\.insertAdjacentHTML\('beforeend', html\.slice\(el\._html\.length\)\);/);
  const pohyb = await zdroj('public/js/mascot-motion.js');
  assert.match(pohyb, /new IntersectionObserver\(/);
  assert.match(pohyb, /const visible = \(\) => io \? \[\.\.\.vOkne\]/, 'viditelné roboty určuje IntersectionObserver, ne měření každého robota');
});

// #401: `.view:has(> .pulse-bar)` udělal z obalu celé obrazovky prvek „ovlivněný :has()“ – každá živá
// událost pak přepočítala styly všech jejích prvků (u 60 agentů 2 422 prvků, 25–40 ms, 11× za 5 událostí).
// Obaly, pod kterými se živě překresluje, smí nést :has() jen přes třídu nastavenou v JS.
test('obal obrazovky ani stránky nenese :has() – mřížka s pásem jde přes třídu view--pulz', async () => {
  const soubory = ['public/styles.css', 'public/workbench.css', 'public/refinement.css', 'public/desktop.css', 'public/koncert.css'];
  for (const p of soubory) {
    const css = (await zdroj(p)).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(css, /(^|[\s,}>])(\.view|#view|\.main|\.app|\.layout)(\.[\w-]+|\[[^\]]*\])*:has\(/m, `${p}: :has() na obalu obrazovky přepočítá při každé živé události celou stránku`);
  }
  const app = await zdroj('public/js/app.js');
  assert.match(app, /classList\.toggle\('view--pulz', !!viewEl\.querySelector\(':scope > \.pulse-bar'\)\)/, 'třída view--pulz musí kopírovat podmínku původního :has()');
  assert.match(await zdroj('public/workbench.css'), /\.view\.view--pulz \{ display: grid;/);
});

// #401: u 50 agentů stálo porovnání všech karet uzel po uzlu ~50 ms hlavního vlákna na každou živou
// událost (dlouhá úloha pokaždé, 100–120 ms). Karta s klíčem, jejíž HTML se od minulého sloučení
// nezměnilo, se teď přeskočí celá; změněná i nově vložená si zapamatuje, z čeho vznikla.
test('slučování přeskočí nezměněnou kartu s klíčem a pamatuje si, z jakého HTML vznikla', async () => {
  const ui = await zdroj('public/js/ui.js');
  const deti = ui.slice(ui.indexOf('function sloucitDeti'), ui.indexOf('function sloucitUzel'));
  assert.match(deti, /const html = k != null \? n\.outerHTML : null;/);
  assert.match(deti, /if \(html == null \|\| shoda\._sloucenoZ !== html\) sloucitUzel\(shoda, n\);/, 'nezměněná karta se neprochází');
  assert.match(deti, /if \(html != null\) shoda\._sloucenoZ = html;/, 'sloučená karta si zapamatuje nové HTML');
  assert.match(deti, /a\.insertBefore\(n, kurzor\);\s*if \(html != null\) n\._sloucenoZ = html;/, 'nová karta si zapamatuje své HTML');
});

test('nezměněný řádek seznamu agentů se při živé události nerozebírá z HTML', async () => {
  const ui = await zdroj('public/js/ui.js');
  assert.match(ui, /if \(n\?\._zdroj === html\) return `<i data-key="\$\{esc\(k\)\}" \$\{BEZE_ZMENY\}><\/i>`;/);
  assert.match(ui, /kresba && n\?\._kresba === kresba \? html\.replace\(kresba, \(\) => /, 'nezměněný robot změněného řádku se nerozebírá');
  const agenti = await zdroj('public/js/views/agents.js');
  assert.match(agenti, /\{ pred: hlava, seznam \}/, 'Agenti předávají řádky zvlášť');
});

test('robota, jméno a model v pásu na Přehledu sloučení nezahodí', async () => {
  const ui = await zdroj('public/js/ui.js');
  assert.match(ui, /if \(a\._vlastni\) return;/);
  assert.match(ui, /while \(kurzor\?\._navic\) kurzor = kurzor\.nextSibling;/);
  assert.match(ui, /if \(!kurzor\._navic\) a\.removeChild\(kurzor\);/);
  const studio = await zdroj('public/js/home-studio.js');
  assert.match(studio, /logo\._vlastni = true;/);
  assert.match(studio, /model\._navic = true;/);
  assert.match(studio, /jmeno\._navic = true;/);
});

// Pravidlo `li + li` nebo `rect + rect` má před znakem sourozence jen název značky. Prohlížeč ho proto
// musí při každém přesunu prvku ověřit na všech sourozencích i v jejich obsahu: jediné takové pravidlo
// přepočítalo celý seznam agentů při každé živé události (22. 12. 2026: 990 prvků místo 65, #401).
test('CSS: před + a ~ stojí třída, id nebo atribut, ne jen název značky', async () => {
  const nalezene = (css) => {
    const out = [];
    const cisty = css.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of cisty.matchAll(/([^{};]+)\{/g)) {
      if (m[1].trim().startsWith('@')) continue;
      const vyber = m[1].replace(/:nth-[a-z-]+\([^)]*\)/g, '');
      for (const x of vyber.matchAll(/([^\s,>+~(]+)\s*[+~](?!=)\s*/g)) if (!/[.#[]/.test(x[1]) && !/[\])]$/.test(x[1])) out.push(m[1].trim());
    }
    return out;
  };
  assert.deepEqual(nalezene('.a li + li { } .b input:checked + span { } .c + .c { } input[type="radio"]:checked ~ i { } .d:nth-child(2n + 1) { }'), ['.a li + li', '.b input:checked + span'], 'kontrola sama pozná vadné pravidlo');
  const slozka = new URL('../public/', import.meta.url);
  for (const f of (await fs.readdir(slozka)).filter((x) => x.endsWith('.css'))) {
    assert.deepEqual(nalezene(await fs.readFile(new URL(f, slozka), 'utf8')), [], f);
  }
});
