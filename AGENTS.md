# AGENTS.md – jak vyvíjet Agenteeq

Tento soubor je závazný pro každého, kdo mění kód: člověka, Claude Code, Codex i jiné agenty. Je krátký schválně. Detaily jsou v `docs/`.

## Evidence rozhodnutí a předání mezi agenty

- **Schválené zadání okamžitě promítni do repozitáře.** Když je požadavek implementovatelný, změň kód, testy a příslušnou dokumentaci na pracovní větvi a uveď commit. Když realizaci blokuje přístup, stav zařízení nebo nutné ověření, eviduj konkrétní otevřený úkol v `docs/ROADMAP.md`; neslibuj, že je provedeno.
- **Jeden zdroj pravdy, žádné tiché ztráty kontextu.** Před každým zásahem přečti aktuální HEAD, tento soubor, roadmapu, relevantní architekturu a rozpracované PR. Schválená designová rozhodnutí zapisuj do `docs/DESIGN.md`. Konkrétní incidenty a důvody oprav mají patřit do testů a commitů, ne jen do chatu.
- **Uživatel versus implementace versus vydání.** Uživatelsky viditelnou změnu zaznamenej do `CHANGELOG.md` lidským jazykem. U interních refaktorů uváděj důvod a regresní test v commitu. Nikdy nezaměňuj „v kódu“, „CI zelené“, „otestované na zařízení“ a „zveřejněné“.
- **Zákaz regresí návrhu.** Nevytvářej AI napodobeniny skutečného UI. Pro screenshoty produktu používej skutečné vykreslené rozhraní. Nové oficiální schválené logo nahrazuje předchozí varianty, starý trojzubec ani fialová anténa se nesmí vracet. Vektor i PNG/ICNS/ICO kontroluj před vydáním.
- **Kvalita před marketingem.** Minimalizuj změny, drž zdrojově jednotné komponenty a čistý kód, doplň test podle druhu chyby, spusť relevantní QA a propoj výsledek s commitem/PR. Před zveřejněním dodrž `docs/RELEASE-READINESS.md`.
- **Neukládej osobní nebo citlivé informace do veřejných souborů.** Repo zachovává produktová rozhodnutí, nikoli osobní paměť, přístupové klíče nebo soukromý obsah konverzací.

## 0. Provoz: vydání, distribuce a stav ekosystému (závazné, vlastník 20. 12. 2026)

Vlastník je product owner a **nové změny zkouší sám na svém Macu (Apple Silicon) z kanálu Preview** přímo v aplikaci. Změna, která je jen v `main`, pro něj neexistuje. Incident: od 15. 11. do 20. 12. 2026 nevyšlo žádné vydání, `main` měl dvě nevydané verze (0.47.7, 0.47.8) a vlastník v aplikaci viděl jen staré verze. Stable Latest navíc stál na v0.46.58 z 22. 10. Tohle se nesmí opakovat.

**Na začátku každé session (před plánováním) zjisti skutečný stav, ne z paměti:**
1. `git fetch` a `gh api repos/martin-pok/agentree/pulls?state=open` – včetně draftů jiných agentů (Codex). Zastaralý draft aktualizuj na `main`, otestuj, otevři a dotáhni.
2. Verze v `package.json` proti vydáním: `gh api repos/martin-pok/agentree/releases?per_page=5` a `.../releases/latest`. Když je verze v `main` vyšší než poslední zveřejněné vydání, **vydání je první úkol**.
3. CI na `main` (workflow Testy) a „Udržet aktivní Supabase“. Červený keepalive = projekt Supabase je pozastavený a přihlášení i synchronizace v aplikaci nefungují (incident 7.–15. 12. 2026). Obnov ho (Supabase MCP `restore_project`, projekt `quxfenxxdcafcuptucnn`) a ověř další běh keepalive.
4. Veřejná verze rozšíření v Chrome Web Store (položka `hocghhpigfilngdajmafkdcljdedanch`).

V cloudové session funguje jen `gh api` (REST). `gh pr`, `gh release` a další porcelain příkazy GitHub tady odmítá.

**Sloučení:** PR, který projde CI, se slučuje hned (pokyn vlastníka). Nic nenechávat viset: ani zelený PR, ani rozpracovaný draft, ani nevydanou verzi.

**Vydání – po každé sloučené změně, kterou uživatel uvidí, ve stejné session:**
1. Zvednout verzi v `package.json` i `extension/manifest.json`, přidat `## X.Y.Z – datum` do `CHANGELOG.md`, záznam do `public/js/whats-new-data.js` (CZ i EN, stejný počet bodů) a zmínku do README, `docs/ROADMAP.md` a `docs/RELEASE-READINESS.md` (hlídá `test/dokumentace.test.mjs`). PR → zelené CI → sloučit.
2. Po zelených Testech na přesném commitu `main` spustit **Actions → „Připravit vydání“** (`prepare-preview-draft.yml`, dispatch na `main`). Ten spustí `release.yml`, který sestaví neveřejný koncept s 8 přílohami (Mac DMG a ZIP, Windows ZIP, ZIP rozšíření, `SHA256SUMS.txt`).
3. Audit skutečných bajtů: `audit-release-draft.yml` (spouští se sám, jinak dispatch s `tag`). Kontrolní součty musí sedět.
4. Zveřejnit přes `publish.yml` (`tag`, `channel`). **Kanál Preview** je pro vlastníka: vybírá nejvyšší zveřejněnou verzi včetně Stable. **Stable** mění `/releases/latest`, ze kterého čte výchozí kanál aplikace i odkaz ke stažení na webu (`confirm_stable: true`). Stable nesmí zastarat: když vlastník do týdne nenahlásí chybu v Preview, povýšit na Stable. Zveřejnění je krok ven a v cloudové session ho vlastník schvaluje, takže si o něj řekni hned, nečekej.
5. Ověřit kódem `src/updates.js` nad skutečnými daty vydání (přes `gh api`, ne neautentizovaný `fetch`, který narazí na limit), že kanál Stable i Preview nabídne novou verzi pro `darwin/arm64` i `win32/x64`.

**Rozšíření pro Chrome má dvě cesty:**
- **Rozbalené z aplikace:** aplikace při každé aktualizaci zkopíruje rozšíření své verze do datové složky (`src/extension-install.js`). Kdo ho má v Chromu načtené, dostane novou verzi s aplikací po „Znovu načíst“ v `chrome://extensions`. Pro vlastníka je to nejrychlejší cesta.
- **Chrome Web Store:** `chrome-web-store.yml` se spouští po zveřejnění a potřebuje repozitářové Actions secrets `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET` a `CWS_REFRESH_TOKEN` (postup v `docs/CHROME-WEB-STORE.md`). Stav 20. 12. 2026: workflow je pořád dostává prázdné, obchod nabízí 0.46.55. Dokud to tak je, ZIP rozšíření z vydání nahrává vlastník ručně v Developer Dashboardu. Úspěch workflow ani existence ZIPu ještě neznamená aktualizovaný obchod: ověř to na veřejné kartě.

Nikdy nezaměňuj „sloučeno“, „sestaveno (koncept)“, „zveřejněno“ a „nainstalováno na zařízení“. Vlastníkovi vždy řekni, které z toho platí.

## 1. Poslání a principy produktu

Agenteeq ukazuje **v reálném čase a na jednom místě** všechny AI agenty, kteří pro uživatele pracují, a upozorní ho ve chvíli, kdy je potřeba jeho rozhodnutí.

1. **Pravdivost nad efektem.** Nikdy nezobrazuj vymyšlená nebo odhadnutá data jako skutečná. Heuristiku pojmenuj (např. „stav z přepisu“) a zdokumentuj v `docs/CONNECTORS.md`. Neověřený konektor = štítek **Beta**.
2. **Realtime je jádro.** Změna u zdroje se má v UI projevit do 2 s (souborové zdroje) nebo okamžitě (hooky, rozšíření). Každá změna datové cesty musí mít test latence nebo jej zachovat (`test/http.test.mjs`).
3. **Local-first a soukromí.** Server poslouchá jen na `127.0.0.1`. Další adresa (domácí síť, Tailscale) vzniká výhradně po výslovném zapnutí uživatelem v Nastavení a i pak z ní bez spárovaného zařízení nejde přečíst nic – viz `docs/SECURITY.md`. Přepisy obsahují citlivý obsah – nikdy je neposílej mimo počítač, nelogguj jejich obsah, nepřidávej telemetrii bez výslovného rozhodnutí vlastníka produktu. Účet Agenteeq (`docs/ACCOUNTS.md`) je výslovné rozhodnutí vlastníka: do cloudu jen účet a číselné souhrny, nikdy text, názvy konverzací, cesty ani kód.
4. **Do konfigurace jiných nástrojů zasahuj jen na výslovnou akci uživatele**, vždy se zálohou a idempotentně (vzor: `src/hooks-installer.js`).
5. **Spolehlivost.** Chyba jednoho konektoru nesmí shodit server ani ostatní konektory. Watchery se obnovují, plný průchod běží každých 10 s.

## 2. Příkazy

```bash
npm start         # server + dashboard na http://127.0.0.1:4620
npm run dev       # server s restartem při změně src/ a bin/
npm test          # všechny testy (node:test), ~20 s
npm run check     # syntaktická kontrola všech .js/.mjs
npm run smoke     # balíček pro zákazníky: pack → instalace do dočasné složky → start → API
npm run pack      # dist/agenteeq-<verze>.tgz

npm run build:extension   # dist/agenteeq-extension-<verze>.zip (rozšíření pro Chrome)
npm run build:site        # dist/web – landing page v kořeni, rozhraní aplikace na /app
npm run release:mac       # celé vydání: testy → smoke → rozšíření → web → .app (--install vymění i /Applications, předchozí verzi dá do Koše)
```

Proměnné pro vývoj a testy: `PORT`, `AGENTEEQ_HOME` (data aplikace), `AGENTEEQ_SOURCE_HOME` (odkud číst zdroje – v testech vždy dočasná složka), `AGENTEEQ_OPEN=dry` (otevírání a spouštění agentů jen vrátí plán – **povinné v testech a při ručním QA na cizích datech**), `AGENTEEQ_OLLAMA_URL`, `AGENTEEQ_PROCESSES=0`, `AGENTEEQ_NATIVE_NOTIFY=0`, `AGENTEEQ_KEYCHAIN=0`, `AGENTEEQ_CLOUD=0`, `AGENTEEQ_QUIET=1`. Viz `src/config.js`.

## 3. Mapa repozitáře

```
bin/agenteeq.mjs            vstup CLI: start serveru, install-agent / uninstall-agent
src/app.js                  složení aplikace: konektory → Store → upozornění, časovače, snapshot stavu
src/http.js                 REST API, SSE stream, statické soubory, bezpečnostní kontroly
src/model.js                jednotný model session + CENTRÁLNÍ odvození stavu (deriveStatus)
src/store.js                stav v paměti, události pro SSE a upozornění, limity, kredity
src/alerts.js               pravidla upozornění, deduplikace, nativní notifikace
src/spend.js                výdaje, rozpočty, převody měn, prognóza, upozornění na rozpočet
src/datastore.js            trvalá data ~/.agenteeq/data.json (atomický zápis)
src/hooks-installer.js      instalace Claude Code hooků (záloha, idempotence, odinstalace)
src/secrets.js              API klíče v Klíčence macOS
src/launch-agent.js         automatický start po přihlášení (LaunchAgent)
src/openers.js              „Otevřít v aplikaci / Pokračovat v Terminálu / Otevřít složku“ – bezpečný plán akcí
src/lan.js                  přístup z telefonu: listenery na vlastních adresách (domácí síť, Tailscale), PIN, tokeny
src/tunnel.js               detekce cest ven (Tailscale, Cloudflare Tunnel, ngrok) – jen zjišťuje a radí
src/projects.js             projekty: validace, zařazení (ručně / podle složky / mimo), snímky, CSV
src/launcher.js             rychlé spouštění agentů: detekce, plán (argv, bez shellu pro zadání), validace
src/runs.js                 běhy agentů na pozadí: proces, log, stav, zastavení
src/konec-procesu.js        konverzace, jejíž proces skončil uprostřed tahu, přestane „pracovat“ (z výpisu procesů)
src/ollama.js, local-chat.js  lokální modely v Ollamě jako běžná session s živým přepisem
src/license.js, plans.js    offline licence (Ed25519) a placené funkce; klíč vydavatele NIKDY v repozitáři
src/klic-okna.js            klíč okna pro spuštění z Terminálu (CLI); desktop ho dostává od pláště
src/ucet.js, ucet-stranka.js  účet Agenteeq: přihlášení přes Google (PKCE), tokeny v Klíčence – viz docs/ACCOUNTS.md
supabase/                   cloudová databáze: migrace s RLS a kontrola oprávnění (tests/rls.sql)
scripts/license.mjs         vydávání licencí (viz docs/LICENSING.md)
scripts/smoke-package.mjs   ověření instalačního balíčku
src/watch.js                rekurzivní watcher s obnovou, fronta souborů, výpis souborů
src/connectors/*.js         jeden soubor = jeden zdroj dat (viz docs/CONNECTORS.md)
public/index.html           kostra aplikace
public/styles.css           design systém a všechny komponenty
public/js/app.js            router, SSE, horní lišta, notifikace, paleta ⌘K
public/js/state.js          klientský stav a slučování událostí do jednoho snímku
public/js/views/*.js        obrazovky (mount/update/unmount)
public/js/projects-ui.js    formulář projektu, prohlížeč složek, dialog zařazení
public/js/launcher-ui.js    karta „Spustit agenta“ a běhy na pozadí
public/js/charts.js         SVG grafy bez knihoven
public/js/icons.js          barvy poskytovatelů, loga služeb (glyph/logoKey), ikony UI
public/logos/               oficiální loga služeb (@lobehub/icons-static-svg 1.95.0, MIT)
extension/                  rozšíření Chrome MV3 pro webové AI aplikace (písma jsou kopie public/fonts)
site/                       landing page (marketing) – mimo public/, do balíčku aplikace nepatří
scripts/build-site.mjs      složí dist/web: site/ do kořene, public/ pod /app
scripts/build-extension.mjs balíček rozšíření (vlastní ZIP, bez závislostí)
scripts/release-mac.mjs     vydání jedním příkazem
test/                       testy; helpers.mjs spouští server nad dočasnými fixturami
docs/                       architektura, konektory, datový kontrakt, bezpečnost, testy, produkt, roadmapa, jméno produktu
```

## 4. Závazná technická pravidla

- **Bez runtime závislostí.** Jen Node.js standardní knihovna a vanilla JS v prohlížeči. Důvod: instalace jedním příkazem, žádný supply-chain risk u nástroje, který čte citlivé přepisy. Výjimku schvaluje vlastník produktu a zapíše se do `docs/ARCHITECTURE.md`.
- **Aplikace funguje samostatně.** Claude Code, Codex, Cursor, webové chaty, účet, cloud i Admin API jsou volitelné zdroje dat: aplikace je najde, když na počítači jsou, ale nikdy je nepotřebuje ke startu ani k práci. Žádná funkce nesmí vyžadovat konkrétního poskytovatele AI, žádný soubor rozhraní se nestahuje z cizího serveru (písma a ikony jsou přibalené) a balíček pro Mac i Windows nese vlastní Node. Hlídá `test/samostatnost.test.mjs`; sestavený archiv ověřuje `npm run qa:native`.
- **ES moduly všude** (`"type": "module"`). Rozšíření používá klasické skripty (požadavek MV3 content scripts).
- **Stav session se odvozuje jen v `src/model.js#deriveStatus`.** Konektor nastavuje fakta (`running`, `pending`, `limit`, `lastAt`, …), nikdy přímo `status`.
- **Každý dynamický text v HTML jde přes `esc()`** (`public/js/format.js`). Přepisy a titulky jsou nedůvěryhodný vstup. Markdown v přepisu renderuje jen `md()` v `views/session.js` (nejdřív escapuje).
- **Mutace API** vyžadují hlavičku `X-Agenteeq: 1` a lokální `Origin` (ochrana CSRF). Vstupy od hooků a rozšíření vyžadují `X-Agenteeq-Token`. Nové endpointy přidávej do tabulky v `src/http.js` a do `docs/DATA-CONTRACT.md`.
- **Změna tvaru dat** = upravit současně server, `public/js/state.js`, dotčené obrazovky, `docs/DATA-CONTRACT.md` a testy.
- **Web a rozšíření drží design aplikace.** `site/lp.css` a okno rozšíření opisují tokeny z `public/styles.css` a shodu hlídají testy (`test/site.test.mjs`, `test/extension-assets.test.mjs`). Na webu je každá ukázka rozhraní popsaná jako ukázka – nikdy se nevydává za skutečná data.
- **UI texty česky**, věty s malými písmeny (sentence case), aktivní slovesa, tlačítko říká, co se stane. Chybové hlášky říkají, co se stalo a co dělat. Bez anglicismů, kde existuje běžné české slovo. Angličtina: v klientu `tr('…')` + `public/js/i18n/en.js`, text ze serveru `ui('…')` (`src/texty.js`) + `public/js/i18n/en-server.js`; o počítači piš přes pomocníky (`tomtoPocitaci()`, na serveru `POCITAC`), zkratky přes `public/js/system.js` – na Windows není Mac ani ⌘. Hlídá `test/i18n.test.mjs` a `test/system.test.mjs`.
- **Design:** čtyři vzhledy ve dvou párech (Nastavení → Vzhled): výchozí Obloha – Úsvit a Půlnoc, a Koncert – Slonovina a Eben (`public/koncert.css`, pravidla jen v `:where(html[data-look='koncert'])`; mění-li se ve `styles.css` pravidlo s protějškem tam, uprav oba). Obloha: průsvitné sklo s bílou hranou nad tichou atmosférou (Den: mlha #F3F5F8 a inkoust #16203A, v Noci prohozené), tlumené pigmenty (šalvěj = práce, okr = čeká na zadání, růže = potřebuje tebe, ocelová modrá = rozhodnutí v nadpisech). Jediná plocha s barevným nádechem je hlavní pruh s živými agenty. Žádné boční ani horní ozdobné proužky, verzálky s prostrkáním nebo duhové přechody. Logo: `public/brand/`. 8px mřížka, **max. váha písma 500** (žádný bold 700), písmo Satoshi (od 0.41.0, jedna rodina pro nadpisy, text i čísla s tabulkovými číslicemi; soubor v repozitáři být nesmí – licence ITF FFL, stahuje ho `scripts/satoshi.mjs` při sestavení; záložně Onest/Urbanist) / Geist Mono jen pro kód. Maskot: roboti (`public/js/home-studio.js`), pohyb jen podle stavu agenta (`public/refinement.css`). Logo: hlava robota s anténou (`public/brand/`). Paleta a tokeny v `public/styles.css :root`. Loga služeb vkládej jen přes `glyph()` z `public/js/icons.js`. Texty na barvách používají varianty `*-ink` kvůli kontrastu WCAG 2.2 AA. Viditelný fokus, `prefers-reduced-motion`, žádné vodorovné rolování na 360 px. Režimy `light`, `dark`, `system` jsou jeden tokenový systém: žádné lokální inverze, přímé bílé texty na světlé kartě nebo neověřený kontrast. Viz `docs/PRODUCT-AND-ARCHITECTURE.md`.
- **Pořadí agentů v „Právě teď“ je závazné ([docs/DESIGN.md](docs/DESIGN.md)):** 1. pracuje, 2. vyžaduje rozhodnutí (pak selhání a limit), 3. dokončil a čeká na zadání, 4. neaktivní a připravený. Uvnitř skupiny jen stabilní čas (začátek tahu, dokončení), žádné přeskakování karet. Hlídá `test/prave-ted-poradi.test.mjs`.
- **Najetí a zvýraznění jsou fialové, ne žluté ([docs/DESIGN.md](docs/DESIGN.md)):** název, odkaz nebo karta při hoveru a fokusu dostává `--brand`. Žlutá/zlatá (`--brass`, `--brass-ink`) je ze starého designu a smí nést jen stavový význam (limit, čekání). Karty ve sdílené mřížce mají stejnou výšku. Hlídá `test/dovednosti-karty.test.mjs`.
- **Tvary a tlačítka ([docs/DESIGN.md](docs/DESIGN.md)):** všechno, na co se klepe a má jeden řádek (tlačítko, čip, filtr, výběr, pole, položka menu, přepínač, štítek), je **kapsle `--r-full`** ve všech produktech – aplikace, web, rozšíření i podklady obchodu. Ikonové tlačítko je kruh, plochy mají `--r-lg`/`--r-md`/`--r-sm`, dlaždice s logem `--r-logo`. Žádné ostré rohy, žádné zaoblení zapsané číslem mimo tokeny. Výšky ovládacích prvků jen 32 / 40 / 48 px (56 px jen hlavní výzva na webu), popisek tlačítka vždy Satoshi 500 a řez se při výběru nemění. Obrys zaostření nesmí měnit tvar prvku. Dodržení měří `npm run qa:tvary` v CI.

## 5. Přidání nového konektoru (postup)

1. Prozkoumej skutečná data na disku a zapiš **ověřený** formát do `docs/CONNECTORS.md` (bez domněnek; neověřené označ).
2. Vytvoř `src/connectors/<id>.js` s rozhraním: `id, name, provider, kind, verified, source, description, start(), scan(), stop(), idle(), status()` a volitelně `ingest*()`.
3. Parsování drž v čisté exportované funkci (`apply…`), aby šla testovat bez souborového systému.
4. Používej `store.ensure()`, `touch()`, `pushEntry()`, `addTokens()` a `store.commit(s)`. Limity přes `store.setLimit()`, kredity přes `store.setCredits()`.
5. Zaregistruj v `src/app.js` (a v `SESSION_CONNECTORS`, pokud vytváří sessions) a přidej poskytovatele do `public/js/icons.js#PROVIDERS`, pokud je nový.
6. Testy: parser (fixtury v testu), stav přes `deriveStatus`, případně HTTP/SSE.
7. Ruční ověření v prohlížeči na skutečných datech, pak `verified: true`.

## 6. Definice hotového (Definition of Done)

Změna je hotová, až když platí vše:

- [ ] `npm test` a `npm run check` projdou.
- [ ] Nové chování má test (parser, stav, API nebo stream).
- [ ] Ověřeno v prohlížeči: desktop 1440 px a mobil 375 px, konzole bez chyb, klávesnice a fokus funguje.
- [ ] Žádná vymyšlená data; heuristiky a neověřené části popsané v dokumentaci.
- [ ] Aktualizovaná dokumentace (`docs/*`, tabulky podpory) a záznam v `CHANGELOG.md`.
- [ ] Commit s popisem proč, ne jen co.

## 7. Poctivý stav k verzi 0.8.0

Ověřeno na skutečných datech (macOS, Node 24): Claude Code / Claude Desktop Code, Codex (ChatGPT app), procesy AI aplikací, Claude Code hooky (automatický test i instalace do dočasného HOME), realtime stream, útrata a rozpočty.

Beta (formát podle dokumentace nebo odvozený, bez dat na vývojovém Macu): Cursor (formát ověřen, ale bez aktivních agentů), GitHub Copilot CLI, Copilot ve VS Code, Gemini CLI, Qwen Code, rozšíření prohlížeče (selektory neověřené proti živým webům), Admin API náklady.

Nemožné bez podpory dodavatele: čtení konverzací z desktopové aplikace Microsoft Copilot, skutečně účtované částky za spotřebitelská předplatná a extra usage u ChatGPT/Claude/Gemini/Perplexity/Grok/Qwen (podporované rozhraní je neposkytuje; aplikace je proto nedohaduje), schválení akce agenta na dálku z Agenteeq.

Další práce: [docs/ROADMAP.md](docs/ROADMAP.md).

## 8. Core operating contract

`AGENTS.md` je krátký závazný kontrakt; úplný produktový, architektonický a releasový kontext je v [docs/PRODUCT-AND-ARCHITECTURE.md](docs/PRODUCT-AND-ARCHITECTURE.md). Před každou změnou jej otevři. Při konfliktu platí pořadí: bezpečnost a skutečná data → tento soubor → datový kontrakt → aktivní kód a testy → starší dokumentace.

- **Zachovej význam metrik.** Tokeny, API náklady, kredity a limity jsou rozdílné hodnoty. Nikdy je nesčítej ani nepřejmenuj jen kvůli hezčímu dashboardu.
- **Chraň pracovní plynulost.** Živá data nesmějí přepsat otevřený picker, formulář, dialog, scroll pozici ani focus. Nové realtime chování musí mít regresní test.
- **Přidávej konektor po pravdě.** Bez skutečných dat je stav `Beta`/`Neověřeno`; přihlašování vždy zůstává na stránce dodavatele nebo přes oficiální klíč v Klíčence.
- **Drž desktop a web spolu.** Změna vzhledu, lifecycle nebo bridge se ověřuje v Chromiu i WebKitu a v macOS buildu. `light` je výchozí; `dark` a `system` musí projít AA kontrastem a změnou bez restartu.
- **Před releasem dokaž, neodhaduj.** Testy, syntax, screenshoty, bezpečnostní diff, smoke a podpis jsou důkazy. Do GitHub `main` jde změna jen přes green PR.

## 9. Standard celé produktové rodiny

Vizuální přijetí není totéž co zelené testy. Plošný fialový podklad LP byl uživatelem odmítnut; preferuj neutrální základ s jemným mesh světlem, které nepřekrývá obsah. Ovládací prvky mají okamžitou a jednotnou odezvu stisku/hover/fokusu; nečekat na animaci před provedením akce. Žádné nekonečné animování pozadí, těžké blur filtry nebo generické světelné efekty. Nový vzhled ukázat a vizuálně ověřit, neoznačovat automaticky za prémiový jen podle testů.

Web, aplikace i rozšíření jsou jeden produkt a mají stejný standard řemesla: prémiový, srozumitelný UX/UI, jasná hierarchie a seskupení souvisejících informací, WCAG 2.2 AA a skutečně ověřená funkčnost. Nový vzhled musí navazovat na identitu Agenteeq, ne na obecnou šablonu. Pohyb vysvětluje změnu stavu; dekorativní nekonečné animace nepřidávat. Web má být stručný, responzivní a mít správná metadata, canonical a indexační soubory. Každá prodejní výzva musí vést na skutečně dostupný výsledek.

Vzdálený přístup se testuje také po restartu, výpadku sítě, odebrání zařízení a vypnutí jedné z cest. Vysvětluj rozdíl mezi zavřeným oknem, ukončeným serverem a vypnutým či uspaným hostitelem. Přístup při vypnutém hostiteli vyžaduje samostatné rozhodnutí o trvale běžícím serveru; neslibovat ho pouze změnou rozhraní.

Při souběžné práci rozdělit vlastnictví souborů, ponechat hlavnímu agentovi designový směr a integraci a ověřit výsledný společný diff. Průběžně předávat ověřené odkazy a výsledky, nejen závěrečný report.
