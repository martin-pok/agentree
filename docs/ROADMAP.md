# Roadmapa Agenteeq

## Stav k 22. 12. 2026

| Co | Stav |
|---|---|
| Stable (Latest) | v0.47.8, 20. 12. 2026 |
| Preview | v0.47.10, 22. 12. 2026 |
| Chystá se | v0.47.11 Preview: plynulejší seznam, poctivější lišta |
| Další cíl | [0.48.0 – plán s kritérii přijetí](PLAN-0.48.0.md) |
| Chrome Web Store | veřejná 0.46.55, odloženo do chvíle, kdy vlastník založí přístupy (#172) |

Priorita je desktopová aplikace (macOS, Windows), potom rozšíření. Web se mění jen kvůli pravdivosti. Níže datované zápisy jsou historie.

## Přístup z telefonu: ODLOŽENO vlastníkem (22. 12. 2026)

**Rozhodnutí vlastníka:** rozšíření účtu Agenteeq zatím nestavět, jen dál vydávat nové verze. Přihlášení zůstává výhradně přes Google. Bez nového pokynu neměnit účet, rozsah dat v cloudu ani Tailscale. Níže je jen podklad.

Otázka vlastníka: potřebujeme Tailscale, když budeme mít Apple Developer ID a můžeme udělat mobilní aplikaci?

- **Mobilní aplikace Tailscale sama nenahradí.** Data jsou na počítači. Telefon mimo domov k nim potřebuje buď privátní síť (Tailscale), nebo server mezi nimi. App Store řeší jen distribuci.
- **Základ náhrady existuje:** účet Agenteeq na webu (`/app?ucet`) ukazuje počty agentů podle stavu z libovolné sítě a bez Tailscale. Chybí název agenta, důvod čekání a upozornění.
- **Doporučení:** nativní aplikaci teď nestavět. Rozšířit účet o šifrovaný stav agentů: klíč vznikne na počítači a telefon ho dostane z QR, server uloží jen nečitelná data. Potom upozornění. Přepisy, kód a cesty dál zůstávají jen na počítači.
- **Než se to spustí:** změnit pravidlo „do cloudu jen čísla“ (`docs/ACCOUNTS.md`), doplnit zásady soukromí a uzavřít právní body #232.
- **Tailscale:** zůstává beze změny, dokud náhrada nefunguje. Skrýt nebo odstranit ho jde jen se souhlasem vlastníka.

## Fronta z auditu 30. 10. 2026 (historie)

Zdroj pravdy: [plný audit appky, rozšíření a webu](PRODUCT-AUDIT-2026-10-30.md). Vydané Preview je **0.46.88** (8. 11. 2026, 8 příloh, SHA-256 ověřeno proti otiskům GitHubu; obsahuje i 0.46.87), předchozí **0.46.86** (publikace 41084284085), Stable Latest **0.46.58**, veřejný Chrome Store stále **0.46.55**. Repozitář je veřejný. Produkční web odpovídá main `95093a1`.

**0.46.87 (součást vydaného 0.46.88):** oprava ztracených Codex vláken za první stovkou a ignorovaného `task_complete.error`, skutečné MV3 QA pro 11 služeb včetně obnovy po restartu. Vydáno 8. 11. v 0.46.88 po zeleném CI přesného commitu a auditu příloh.

Čerstvé CI vydané .86: 41092831090, 8/8 po opakování nativní Mac úlohy kvůli nedostupnosti runneru. Lokálně baseline 1547 pass / 13 skip; finální kandidát .87 má 1553 pass / 13 skip / 0 fail a úspěšný balíčkový smoke. Úspěšný živý modelový běh blokuje neobnovitelné přihlášení QA Codexu; reálná chyba byla využita jako reprodukce nesprávného „hotovo“. `qa:live-codex` pro další běhy používá vyhrazený profil, nikoli osobní credentials.

Pořadí: P0 obě opravy .87 → P0 skutečná publikace Chrome Store #172 → testovací účty/canary → device lab #174/#208 → průběžné UX/a11y/performance #217/#218/#213 → právní/brandové vstupy před placeným launchem #232/#229. #255 obsahuje převážně staré implementované body a nesjednocenou evidenci, ne šestnáct současně potvrzených neopravených chyb. Vše se má ověřovat automaticky v QA; nepřenášet rutinní testy na vlastníka.

### Starší stavové zápisy níže jsou historie

## Ověřený aktuální stav — 28. 10. 2026

**Vydání 0.46.86:** vlastník 28. 10. vrátil repozitář na veřejný a požádal okamžité Preview pro Mac. Schválený úklid 4369 CI artefaktů / 62,51 GiB je dokončený. GitHub kvótu nadále odmítá; dočasné QA výstupy a přenos buildů používají oddělenou Actions cache s přesnými klíči, vydání při chybějícím buildu skončí. Povinné testy a nezávislý audit skutečných instalačních souborů jsou zachované.

**Aktivní kandidát v0.46.86:** pravdivost stavu vzdáleného Claude: historické selhání → nepotvrzený stav, limit není selhání, novější tah/odpověď překoná starou chybu, starší síťový požadavek nepřepíše novější pozorování. Ověřování relací mimo první stránku se střídá a izoluje chyby jednotlivých dotazů. Regresní scénáře zahrnují HTTP/SSE a falešná upozornění. Fyzické ověření konkrétního běhu na Macu zůstává otevřené.

Repozitář je podle GitHub API znovu veřejný. Vydané Preview v0.46.85 existuje s osmi přílohami; kandidát 0.46.86 čeká na dokončení CI a vydání.

## Web — rozpracovaná oprava 28. 10. 2026

- Sdílené materiály a světlo robotů s aplikací, dekorace bez překrytých rekvizit, obnovené skutečné CZ/EN snímky produktu, systémové ikony a ukotvení robota k závěrečnému nadpisu. Větev `fix/site-current-robots`; zveřejnění po funkčních kontrolách webu a kontrole konkrétního deploymentu. Vlastník 28. 10. výslovně požádal neblokovat tuto webovou opravu chybou konfigurace CodeQL po přepnutí repozitáře na private. CodeQL zůstává zapnuté a jeho červená kontrola není vydávána za úspěch; žádné placené služby se neaktivují.
- Oprava webu #385 i stavu Claude #384 jsou integrované v release kandidátovi #387.

## Nasazení webu — 28. 10. 2026

Produkce `https://agentree-fawn.vercel.app/` je z commitu `b2fe0d6`, deployment `dpl_23qiPrEamNErC73VDQP6XBMj8WCf` (READY). Obsahuje aktuální sdílené roboty a materiály, osm obnovených snímků produktu, systémové ikony, obrys přepínače 50 % a ukotvení robota u nadpisu. Ověřeno přímo na produkci CZ/EN × Mac/Windows × 375/1440 px. CI qa:site, qa:extension, qa:contrast a testy všech tří OS prošly; ukládání jejich artefaktů stále odmítá kvóta GitHubu. CodeQL konfigurace soukromého repozitáře je nevyřešená, vlastník výslovně požádal neblokovat jí web.

**PR #385 ještě není sloučený. Před dalším nasazením main přenést tuto opravu, aby ji novější main deployment nepřepsal starým webem. PR s touto evidencí navazuje na #385.**

Schválené čištění CI: smazáno všech přesně 4 369 povolených artefaktů (62,51 GiB). Nezávislý seznam potvrzuje 0 z těchto ID na GitHubu; zbývá 357 zachovaných artefaktů (1,39 GiB). Releases zůstaly zachované. Automatický přepočet kvóty provozuje GitHub.

## Chrome Web Store — nepublikováno, 28. 10. 2026

Veřejná verze stále 0.46.55; nové obrázky a popis nejsou v obchodě. Upload 0.46.85 skončil před Googlem kvůli prázdným třem CWS přístupům. Připravený ověřený ZIP a CZ/EN sada nestačí: balíček vyžaduje oprávněného vydavatele/OAuth; listingové obrázky a popis vyžadují Developer Dashboard. Podrobný stav a důkazy v `docs/CHROME-WEB-STORE.md`, úkol #172 zůstává otevřený.

## Ověřený aktuální stav — 27. 10. 2026

**Aktivní kandidát v0.46.85:** oprava opakovaného načítání projektových obrázků po výpadku. Dvě regresní zkoušky a cílený Chromium scénář 1440/375 px potvrzují obnovu obrázku po HTTP 503. Před vydáním vyžaduje zelené PR, main CI, build a audit příloh.

- Vydaný zdroj aplikace je `b09ced2`, veřejné Preview je [v0.46.84](https://github.com/martin-pok/agentree/releases/tag/v0.46.84); Stable Latest je stále v0.46.58. Starší datované přehledy níže jsou historie.
- Lokální audit stejného kódu 27. 10.: `npm test` 1527 úspěšných, 13 přeskočených, 0 selhání; `npm run check` 445 souborů; `npm run smoke` úspěšná instalace a start 0.46.84. Nenahrazuje vizuální a živé UAT na Macu.
- Požadavky z 25. 10. jsou v publikovaném kódu: inline loga služeb (.75), kotvy a gripy (.76), šířka nabídky a bezpečné otevření Claude (.78), nativní Codex (.79), obnova přepisů Claude (.80), hloubka robotů (.81, zahrnuta v .82), přednačtení projektových médií a fialový hover (.82), přihlášení vzdáleného Claude a diagnostika (.84). Nezaměňovat za fyzické ověření na zařízení.
- P0: ověřit na Macu aktuální Preview: konkrétní Codex běh, správný Claude chat a jeho přepis, loga během SSE a projektové obrázky při prvním otevření. Tento cloudový workspace nemá přístup k nativním aplikacím uživatele.
- P0 distribuce: upload .84 do Chrome Web Store selhal; [běh](https://github.com/martin-pok/agentree/actions/runs/40248557972). Ověřit přístup vydavatele a skutečnou verzi obchodu.
- Další priority: fyzické Mac/Chrome/Windows UAT, podpis/notarizace a právní podmínky před placeným vydáním. PR #380 (aktualizace GitHub Actions) a #382 (nové podklady Chrome Store) jsou sloučené; jejich změny nejsou novým vydáním aplikace.

## Starší záznamy a nezavřená fyzická ověření

**P0 loga služeb na Macu (25. 10. 2026):** Na snímku karet agentů jsou místo znaků služeb prázdné tmavé kruhy. Veřejné Preview `v0.46.75` kreslí přibalené SVG přímo do karty, bez HTTP a obrázkového dekódování; CI WebKit odhalilo, že ani blob/data URL nedávaly spolehlivý výsledek. Před označením chyby za vyřešenou zbývá fyzicky ověřit nainstalovanou novou verzi v nativní aplikaci, rychlé živé aktualizace a chování bez serveru. Screenshot není důkazem konkrétní chyby odpovědi SVG.

**Stav 24. 10. 2026:** připravuje se Preview `v0.46.72` (bubliny po větách); `v0.46.71` je Preview (cloudoví agenti Claude, aktualizace sama, barvy, přepis z pracovní kopie); `v0.46.70` je veřejné Preview (generátor nápadů, vyrovnaný layout); `v0.46.69` je veřejné Preview (chaty z aplikace ChatGPT pro Mac, Beta); `v0.46.68` je veřejné Preview (přepis cloudového běhu, mřížka, nabídky); `v0.46.67` je veřejné Preview (výchozí „V aplikaci“, oblečení zezadu); `v0.46.66` je veřejné Preview (pestřejší flákání, plynulé přesouvání karet); `v0.46.64` (tečka stavu na ikoně rozšíření) je veřejné Preview; `v0.46.63` (roboti v dílně a detekce cloudových běhů Codexu z v0.46.62) je veřejné Preview. Veřejné Preview `v0.46.61` tuto kritickou opravu neobsahuje. [`v0.46.60`](https://github.com/martin-pok/agentree/releases/tag/v0.46.60) je veřejné Preview ze SHA `90229c0` po 8/8 CI, auditu osmi příloh a úspěšném publikačním workflow. Na Macu vlastníka běží 0.46.60; předchozí 0.46.58 a data byla zálohována, projekty, upozornění, párování a nastavení zůstaly zachované. [`v0.46.58`](https://github.com/martin-pok/agentree/releases/tag/v0.46.58) zůstává Stable Latest. Úplné Mac/Chrome/Windows UAT zůstává otevřené; viz [RELEASE-READINESS.md](RELEASE-READINESS.md).

**Codex Cloud (stav 22. 12. 2026):** Codex od 0.175 příkaz `codex cloud` nemá a náhrada `codex agents --cloud` funguje jen v interaktivním terminálu. Strojově čitelný oficiální seznam neexistuje; úlohy jsou vidět přes rozšíření na chatgpt.com/codex. Konektor to hlásí pravdivě a zůstává Beta. Sleduje [plán 0.48.0](PLAN-0.48.0.md).

**P0 dostupnost upgradu staré instalace:** Na tomto Macu je potvrzen přechod z nainstalované 0.46.58 na 0.46.60 a běh aplikace. Přesný uživatelský průchod updaterem během uzamčení Macu nebyl pozorován. Stable kanál nadále nabízí 0.46.58.

**P0 zjištěné plány na Macu vlastníka:** v0.46.60 ověřuje výchozí i alternativní profil Claude Code samostatně a simulovaný test dvou přihlášených účtů prochází. Na skutečném Macu je ještě nutné doložit, že oba Claude účty mají vlastní profil Claude Code s čitelným `oauthAccount.accountUuid` a oba jsou vidět v Útratě.

**P0 párování telefonu:** v0.46.60 odstraňuje viditelnou IP, kopírování adresy a ruční PIN z nastavení, Tailscale i webového rozcestníku; jediná uživatelská cesta je jednorázový QR. Ještě je třeba na skutečném iPhonu/Androidu ověřit sken z domácí Wi-Fi i Tailscale, expirovaný QR, druhý pokus a odpárování.

**Aktuální prioritní plán: [Komplexní produkční audit a checklist 10/10](QUALITY-AUDIT-2026-10-13.md).** Stav ověřen 13. 10. 2026 proti GitHub a Vercelu. Nezastupitelné rozlišení: *hotovo v kódu* / *prošlo CI* / *otestováno na reálném zařízení* / *zveřejněno*. Nesmí se vypisovat staré Drafty jako aktuální P0 práce.

**Historický zablokovaný Draft v0.46.11 (nikoli nejnovější kandidát).** Anotovaný tag `v0.46.11` na `1e72a0057637ad249e70388444346a80526e7083`; přesné [CI 8/8](https://github.com/martin-pok/agentree/actions/runs/38430918556); úspěšný [release build + nezávislý byte audit](https://github.com/martin-pok/agentree/actions/runs/38432569881): soukromý Draft ID `411899483` s 8 přílohami, SHA-256 skutečně stažených bajtů **8/8 vůči GitHub API a 7/7 vůči manifestu** (report ID `11831787377`). [PR #216](https://github.com/martin-pok/agentree/pull/216) opravila ruční publishing REST workflow a byla sloučena v `af3c1fa`, [8/8 main CI](https://github.com/martin-pok/agentree/actions/runs/38440054592). **Dílčí fyzické Mac UAT 13. 10. proběhlo:** instalace z ověřeného DMG, start/restart, stávající účet, upozornění a projekty obstály; přesný rozsah a Gatekeeper `rejected` jsou v [RELEASE-READINESS.md](RELEASE-READINESS.md). Čistý Finder/Gatekeeper onboarding, nové Google OAuth, Chrome/Windows a úplné UAT jsou stále otevřené. PWA/Apple PNG v tomto neměnném Draftu mají staré proporce a fialovou anténu; [oprava #231](https://github.com/martin-pok/agentree/pull/231) vyžaduje nový binární kandidát. `v0.46.11` nezveřejňovat. Veřejné Preview je od 14. 10. `v0.46.12` (viz níže; předtím `v0.46.6`), Stable Latest `v0.46.0`, veřejný Chrome Store `0.31.4`.

## Právě teď — 0.47.11 Preview, potom 0.48.0

**Kandidát v0.47.11 Preview:** živá změna nepřepočítává celý seznam (#401); lišta a rozšíření přiznají nezjištěný stav; stavy Qwen Code.

**v0.47.10 Preview (zveřejněno 22. 12. 2026, build 51073862498 s auditem příloh):** klik do okna, kde agent opravdu běží; druhá licence pokračuje ve svém profilu; přepnutí účtu nemíchá historii; pravdivý stav Codex Cloudu; plynulejší seznam (#444, #401).

**v0.47.9 Preview (zveřejněno 20. 12. 2026, build 50625836524, audit příloh 50651810734):** aktualizace přežijí přejmenování projektu (#437).

**v0.47.8 Stable (Latest) – kanál Stable i 0.47.8 Preview, zveřejněno 20. 12. 2026, audit příloh prošel:** pomocní agenti a jejich stav, úlohy Codexu na pozadí, srozumitelná aktivita, aktualizace Preview najde nejnovější balíček; obsahuje i nevydanou 0.47.7 (plastičtí roboti).

**v0.47.6 Preview (zveřejněno 15. 11. 2026, build 43718588757, 8 příloh se SHA-256 ověřením):** webový chat se změněným ID nezůstane viset; plynulá prohlídka; řazení agentů; okno upozornění.

**v0.47.5 Preview (zveřejněno 15. 11. 2026, build 43692130052, 8 příloh se SHA-256 ověřením):** účet Claude v detailu agenta při víc licencích; agent druhého profilu se nepřipíše cizímu účtu.

**v0.47.4 Preview (zveřejněno 15. 11. 2026, build 43664006422, 8 příloh se SHA-256 ověřením):** přesné upozornění u vzdáleného agenta, který skončil chybou.

**v0.47.3 Preview (zveřejněno 14. 11. 2026, build 43641628185, 8 příloh se SHA-256 ověřením):** prohlídka aplikace nad skutečným rozhraním.

**v0.47.2 Preview (zveřejněno 14. 11. 2026, 8 příloh se SHA-256 ověřením):** Pomocník bez jazykového modelu.

**v0.47.1 Preview (zveřejněno 14. 11. 2026, build 43614827119, 8 příloh se SHA-256 ověřením):** šablony podkladů v jedné nabídce, nízké karty projektu.

**v0.47.0 Preview (zveřejněno 14. 11. 2026, build 43609196227, 8 příloh se SHA-256 ověřením):** k čekajícímu agentovi jedním klikem, úplné Dovednosti, chytřejší Pomocník, layout projektu.

**v0.46.99 Preview (zveřejněno 14. 11. 2026, build 43584885360, 8 příloh se SHA-256 ověřením):** Klíčenka jen se svolením; audit všech systémových oprávnění.

**v0.46.98 Preview (zveřejněno 12. 11. 2026, build 43325382057, 8 příloh se SHA-256 ověřením):** obnova do 1 s; žádné dotazy macOS na Stažené soubory, Dokumenty ani Plochu.

**v0.46.97 Preview (zveřejněno 12. 11. 2026, build 43316255409, 8 příloh se SHA-256 ověřením):** obnova řekne, co našla, a ověří plány; účet bez výzvy k ručnímu načtení fotky z Googlu.

**v0.46.96 Preview (zveřejněno 11. 11. 2026, build 43091352839, 8 příloh se SHA-256 ověřením):** ruční obnova se zřetelným jednobarevným překryvem (indigo, 50 %).

**v0.46.95 Preview (zveřejněno 10. 11. 2026, build 42923923229, 8 příloh se SHA-256 ověřením):** živé vytížení 5 h a týdenního limitu každého účtu Claude ze serveru Anthropicu.

**v0.46.94 Preview (zveřejněno 10. 11. 2026, build 42916006549, 8 příloh se SHA-256 ověřením):** plán každého účtu Claude živě ze serveru Anthropicu; tlačítko „Otevřít konverzaci“ (claude.ai/code/<id>) u vzdálené relace potvrzené účtem Claude.

**v0.46.93 Preview (zveřejněno 10. 11. 2026, build 42716556805, 8 příloh se SHA-256 ověřením):** přístupnost (#217) – pevné popisky se zalomí místo zkrácení (WCAG 1.4.12), qa:axe hlídá zakrytý fokus (2.4.11) a dialogy z klávesnice.

**v0.46.92 Preview (zveřejněno 9. 11. 2026, build 42583356651, 8 příloh se SHA-256 ověřením):** cache Claude Desktopu bez opakovaného čtení hotových tabulek LevelDB, katalog „Co je nového“ až na požádání.

**v0.46.91 Preview (zveřejněno 8. 11. 2026, build 42511446296, 8 příloh se SHA-256 ověřením):** rychlý start (nedávné konverzace hned, starší na pozadí, jeden resync), bridge relace Claude Desktopu bez duplicit; obsahuje i 0.46.90.

**v0.46.90 (součást 0.46.91, samostatně nevydané):** signál volání robota drží na špičce antény (dřív ujížděl při naklonění hlavy).

**v0.46.89 Preview (zveřejněno 8. 11. 2026, build 42479209645, 8 příloh se SHA-256 ověřením):** návrhy složek na mřížce projektů, skloňovaný popisek hodin ve Statistikách.

**v0.46.88 Preview (zveřejněno 8. 11. 2026):** jednotné zavírání oken (křížek, Escape, klik vedle, Zrušit) s dotazem na neuložené změny, logo Codexu odolné proti výměně obsahu stránky.

**v0.46.87 (součást 0.46.88):** opravené stránkování vláken Codexu a terminální SDK chyby; vydáno po čerstvém CI a nezávislém SHA-256 auditu osmi příloh. Veřejné Preview je v0.46.86, Stable Latest v0.46.58; žádný starý Draft není paralelní release úkol.

| Priorita | Výsledek | Dokončení |
|---|---|---|
| ✓ | Vydat obě prokázané opravy detekce | Hotovo v 0.46.88 (8. 11.): přesný commit, CI, build, byte audit, publikace Preview. |
| P0 | Chrome Store #172 | Veřejná .55 je zastaralá. Publikace balíčku i nových obrázků/textů vyžaduje přístup vydavatele; GitHub ZIP není Store update. |
| P0 | Živá provider QA | Vyhrazené testovací profily a skutečné canary. Nové MV3 QA už samostatně ověřuje 11 služeb × 3 stavy a restart; poskytovatelské DOM je syntetické. |
| P1 | Device UAT #174/#208 | Automatizovaný device lab: action-popup → běžící Mac okno, upgrade/rollback a Safari/iPhone. Nepřenášet rutinní ověřování na vlastníka. |
| P1 | UX, přístupnost, výkon a brand | #217/#218/#213; aktuální důkazy a mezery viz [audit](PRODUCT-AUDIT-2026-10-30.md). |

Čerstvé CI vydané .86: 41092831090, 8/8. Původní historické záznamy výše nepopisují současnou frontu. #255 obsahuje 16 původních požadavků; mapování implementací a zbylých kontrol je v auditu.

## Backlog — podle dopadu na uživatele

**P0 release a aktivace:** [#208](https://github.com/martin-pok/agentree/issues/208), [#172](https://github.com/martin-pok/agentree/issues/172), [#174](https://github.com/martin-pok/agentree/issues/174), [#213](https://github.com/martin-pok/agentree/issues/213). Nespouštět další bump release čísla jen proto, že aktuální Draft není zveřejněný. Neměnit neměnné binárky.

**P1 měřitelná kvalita:** [#217](https://github.com/martin-pok/agentree/issues/217) (WCAG 2.2), [#218](https://github.com/martin-pok/agentree/issues/218) (iOS Safari/responsive/typografie/PSI), [#209](https://github.com/martin-pok/agentree/issues/209) (desktop long-task), [#180](https://github.com/martin-pok/agentree/issues/180) (2s první Claude event), regresní testy spuštění, práce při více sessions, spotřeba baterie a neznámé/offline stavy.

**P2 diferenciace a výzkum:** [#219](https://github.com/martin-pok/agentree/issues/219). Orientace na napříč poskytovateli sjednocenou pozornost, původ dat, kontrolu nákladů a návrat do konkrétní session. Nezasahovat bez produktových důkazů do již existující palety příkazů, worktree/diff ani Alert rozhraní.

**Archiv původních Draftů:** `v0.46.7`, `v0.46.8`, `v0.46.9`, `v0.46.10` jsou historicky sestavené, nepřepisovat/nepropagovat. Nynější stav a podpis publikace vždy doložit přes GitHub API a reálný účet, ne odhad z kódu.

**Úplný zdrojový checklist, kritéria a známé hranice důkazů:** [QUALITY-AUDIT-2026-10-13.md](QUALITY-AUDIT-2026-10-13.md).

## Rozhodnutí schválená vlastníkem — sledování implementace

| Požadavek | Stav v kódu | Co chybí do reálného dokončení |
|---|---|---|
| Obsah pod macOS titlebarem a bez kolizí s průvodcem | Oprava na PR #130 | Vizuální QA skutečné nainstalované aplikace |
| Živý počet pracujících agentů v macOS menu baru | Implementováno v pracovní větvi | Ověřit reálné běhy, restart serveru a výpadky na Macu |
| Dovednosti: ikona blesku; „Omezit pohyb“ | Implementováno | Finální vizuální kontrola |
| Jediný oficiální širší filled logomark s kapslovými očima a jednou anténou | Geometrie Dock generátoru aktualizovaná; **není pixelově schválená proti originálu** | Exportovat schválené SVG/PNG/transparent varianty; sjednotit aktivní brand assety a binárky, bez Scouta jako Dock ikony, trojzubce a fialové antény |
| České a anglické aktuální skutečné screenshoty Chrome Store | Exporty v `branding/chrome-web-store/export/` | Zkontrolovat proti finálnímu UI a zveřejnit přes účet vydavatele |
| Google OAuth a profilová fotografie | Stav skutečného přihlášení neověřen | UAT přes Google účet, logout/login a offline |
| SEO prodejní landing page | Metadata a strukturovaná data v kódu | Produkční crawl, canonical/hreflang, indexace, CWV, reálné nasazení |
| Automaticky aktuální GitHub / lokální aplikace / Store | Commity v GitHubu jsou oddělené od distribuce | Release build, QA upgrade nainstalované aplikace, publikace obchodu; neslibovat vzdálenou úpravu Macu bez přístupu |

Tato tabulka zachovává rozhodnutí i při změně agenta. Po každém schváleném požadavku aktualizovat odpovídající řádek, changelog a testy. Uzavřít položku až s odkazem na ověřitelné artefakty.

## Zátěžové a mezizařízení scénáře — akceptační kritéria

**20 současně běžících agentů na jednom Macu (P0):** každá session má vlastní ID, neztrácí se SSE změny, počítadlo v menu baru odpovídá skutečným pracujícím session (nikoliv počtu procesů nebo všech historických chatů). Ověřit start/stop 20 běhů, jejich různá pořadí, rychlé přechody, reconnect SSE, vypršení čerstvosti a výpadek lokálního serveru. Automatická syntetická simulace: `test/twenty-agents-stress.test.mjs`; skutečných 20 externích procesů na Macu **neověřeno**. Cíl od zdroje do UI dle `AGENTS.md` je do 2 sekund pro souborové události, okamžitě pro hooky.

**Mac mini s lokálním modelem (P0/P1):** katalog procesů už zahrnuje Ollamu a LM Studio. Zjištění, že běží hostitel/model, **nedokazuje**, že model vyřizuje konkrétní požadavek. Přidat explicitní read-only status konkrétních generování na základě ověřitelného zdroje (např. vlastní instrumentace běhů či podporované API), pravdivě rozlišit načtený model, běžící proces a aktivní inferenci. Ověřit model unload, několik lokálních běhů současně, chybějící Ollama endpoint a restart serveru. U vzdáleného Mac mini je zapotřebí spárovaný zdroj na tom zařízení; lokální process scan jiného Macu vzdálené procesy **neuvidí**.

**Claude Code spuštěný na telefonu (P0/product decision):** pokud telefon vzdáleně ovládá **stejný Mac**, kde běží Claude Code a Agenteeq, jeho nový proces/hooky se mohou zobrazit v macOS aplikaci ze stávajícího lokálního zdroje. Je-li to Claude Code běžící **na jiném hostiteli/cloud VM**, Agenteeq to bez konektoru k tomuto hostiteli neuvidí. Současná spárovaná mobilní aplikace je z bezpečnostních důvodů read-only: endpointy pro vzdálené spuštění blokuje `src/remote-scope.js`. Neobcházet ochrany. Pro požadované spuštění přímo z telefonu navrhnout výslovně autorizovanou frontu akcí se schválením na hostiteli, omezením dostupných nástrojů a audit trail; až po security review + UAT. Testované blokování zápisu: `test/twenty-agents-stress.test.mjs`.

**Kvalita dat (P0):** při 20 souběžných session testovat duplicitní ID, opožděné timestampy, chybějící proces, přerušení zdroje a hodnoty „neznámé“; žádný odhad se nemá vydávat za naměřený údaj. Reálné UI testy a skutečný mobilní přístup zůstávají otevřené.

## Multi-account Claude / Codex — produktové rozhodnutí

Implementovaná částečná detekce identit účtů a kvót zatím nezajišťuje spolehlivé přiřazení každé session ani oddělená Claude okna pro více licencí. UX a datové/bezpečnostní požadavky v [MULTI-ACCOUNT.md](MULTI-ACCOUNT.md). **P1 návrh, nehotová funkce**, navržené zařazení správy více licencí stejného nástroje do Pro vyžaduje samostatné produktové schválení. Free musí zachovat sledování všech rozpoznaných agentů. Nezapínat paywall před hotovou a otestovanou správou identit, přiřazení a limitů.

## Integrita časových řad, cache a čerstvost dat

- **Kalendářní den ≠ posledních 24 hodin.** „Dnes“, „včera“, posledních N **kalendářních** dní a měsíční statistiky se řídí místní časovou zónou zařízení; 24 h znamená klouzavých 86 400 sekund. Při změně DST je kalendářní den dlouhý 23 nebo 25 hodin. Testy: `test/kalendarni-den.test.mjs`. V UI nesmí být tyto metriky zaměňovány ani při překladu CZ/EN.
- **Cloudový souhrn:** `src/cloud-sync.js#tokenyPoDnech` nyní odmítá neplatné a budoucí hodinové buckety a nečíselné součty. Regresní scénář: `test/cloud-sync.test.mjs`. Pro synchronizaci zachovat pouze kompletní místní dny; zabránit přepsání pravdivé minulosti neúplnou historií.
- **Verzování cache:** `src/verze-souboru.js` používá obsahové značky/Etag a service worker `public/sw.js` je network-first, API odpovědi se neukládají. Před releasem ověřit skutečný upgrade staré→nové instalace, offline fallback, návrat serveru a vzhled všech assetů v Mac WKWebView/Chrome; implementační princip sám o sobě nedokazuje absenci starého UI.
- **Duplicitní agenty a historická data:** závazně testovat vícenásobné kořeny stejného přepisu, symlinky, stejný session UUID z různých nezávislých profilů, obnovu SSE po restartu a konflikt více instancí. Jeden logický běh musí mít jednu identitu a nesmí se započítat dvakrát; při konfliktu identit nevymýšlet sloučené statistiky.
- **Otevřené P1:** pokrytí dynamických cache/session verzí, stale renderů a souběžných migrací, měření p95 latence a vizuální kontrola na reálných zařízeních.

## Web performance / responsive / SEO — release gate

Průběžný [audit optimalizace 0.46.1](WEB-PERFORMANCE-AUDIT-0461.md): opravené přednačítání primárního písma, neblokující cache revalidace, lehčí hero parallax, nativní webový trackpad, safe-area / ultrawide gutters, minimální dotykové cíle a `/app` noindex. Nová QA kontroluje **šest veřejných stránek** v Chromiu/WebKitu na 22 šířkách od **320 do 3840 px**, plus laboratorní LCP/CLS a SEO regresní pravidla.

**Otevřeno P0 před tvrzením „PageSpeed 100“ nebo nasazením:** zelený CI run pro přesný PR HEAD; produkční/preview build; skutečné PSI Lighthouse mobile+desktop pro každou URL; reálné Safari+iPhone QA (včetně landscape safe areas), low-end CPU/network a kontrola barevných i funkčních stavů. Laboratorní localhost report z QA není PageSpeed skóre ani důkaz p75 field metrik. Nepoužívat neověřená procenta v marketingu.

## Aktuální release gate

Jediný aktivní kandidát a jeho zbývající UAT jsou v prioritní tabulce nahoře a v [RELEASE-READINESS.md](RELEASE-READINESS.md). Starší Drafty jsou archivní důkaz, nikoli samostatné P0 úkoly ke zveřejnění.

**Doplňující ochrana nativních ikon (po 0.46.10):** již nejsou verzované generované `desktop/Agenteeq.icns` ani `desktop/windows/Agenteeq.ico`; Mac při buildu používá `desktop/Icon.swift` a Windows `extension/icons/icon-128.png`. Jejich výstupy jsou gitignored a nesmí být opětovně nahrány jako historické master soubory. Ověření skutečného Dock/Explorer vzhledu při zařízení UAT zůstává P0 v [#213](https://github.com/martin-pok/agentree/issues/213).

## Backlog — další vývoj po stabilizaci

**Reliability:** automaticky měřit čerstvost každého zdroje, opakované načtení, bezpečné offline stavy a rychlost klíčových akcí. U každé nové integrace zaznamenat původ dat, datum posledního potvrzení a test selhání.

**AI pomocník:** přesně vymezit důvěryhodný kontext a akce, přidat strukturované read-only diagnostické nástroje; na schvalované zásahy vyžadovat potvrzení uživatele. Lokální model je volitelná vrstva pro formulaci, nikoli náhrada pravdivých dat.

**Extension:** modulární popup, diagnostika podporovaných adaptérů, CI i reálné scénáře Chromu, odstranění zastaralých screenshotů před uploadem nového balíčku.

**UX a značka:** sjednotit desktop/web/extension v jediné systémové sadě log, tokenů, textů a stavů; zdrojové i generované soubory kontrolovat při buildu.

**SaaS:** fakturace, právní dokumentace, přístupy a týmové role až po bezpečném dokončení základního local-first produktu.

## Historické plány a dosavadní rozhodnutí

Následující záznamy pocházejí z etap v0.3–v1.0. Jsou ponechány jako historie rozhodnutí, **ne jako aktuální sprint**.

---
<details>
<summary>Archiv priorit po 0.38.1 (zachováno pro kontext)</summary>

## Teď – po 0.38.1

Pořadí podle toho, co brzdí ostrý provoz. U položek „vlastník“ je potřeba účet nebo rozhodnutí,
které kód za nikoho neudělá.

Od 0.25.0 vyšlo mimo plán: ověření stránky v okně rozšíření (0.26.0), angličtina aplikace a webu
(0.28.0) a vzdálený Claude Code z Claude Desktopu (0.28.1). Verze 0.29.0 přidává párování
rozšíření bez kódu, nové okno rozšíření se seznamem otevřených konverzací a přepnutím do karty,
rozšíření v angličtině, napojení Claude Code a Codexu bez Terminálu a jednotný systém tvarů
a tlačítek ([DESIGN.md](DESIGN.md), kontrola `npm run qa:tvary`). Verze 0.31.0 přidala více licencí
jedné služby a 0.31.1 dokončila anglické exporty, kalendář a návrat z Google přihlášení. Verze 0.32.0
sama zachytí AI nástroje v činnosti (karta „Zachytil jsem agenta“, Moje nástroje) a čte moderní
Gemini CLI a Qwen Code. Rozpoznání 🧪 nástrojů z katalogu čeká na potvrzení na skutečném stroji
([CONNECTORS.md](CONNECTORS.md)). Verze 0.34.0 rozkládá útratu z Admin API po modelech (náklady
i tokeny organizace) a aplikace pro Mac vychází jen pro Apple Silicon (M1 a novější) – build pro
Mac s Intelem skončil na rozhodnutí vlastníka. Verze 0.35–0.36 čtou limity Claude i z aplikace Claude,
ukazují útratu v eurech a hned zachytí nově spuštěné agenty. Verze 0.37.0 přinesla nový vzhled
Den a Noc a instalátor DMG, 0.38.0 čtyři vzhledy (Úsvit, Půlnoc, Slonovina, Eben), důvěryhodnou kartu
Google účtu a revizi Nastavení, 0.38.1 aktualizaci jedním klepnutím (stažení, ověření, výměna
balíčku a restart). Podrobnosti jsou v `CHANGELOG.md`.

| # | Úkol | Kdo | Akceptační kritéria |
|---|---|---|---|
| 1 | Přihlášení přes Google naostro — **konfigurace hotová 1. 10. 2026** | vývoj + vlastník | Google OAuth aplikace je externí a zveřejněná, provider v Supabase aktivní a návraty jsou omezené na produkční web a jednorázový localhost callback. Automatická regrese prošla; poslední uživatelské ověření je přihlášení konkrétním Google účtem na Macu i na webu. Viz [ACCOUNTS.md](ACCOUNTS.md) a protokol v [TESTING.md](TESTING.md). |
| 2 | Zásady ochrany údajů a DPA se Supabase | vlastník | Právně zkontrolované zásady (co odchází: jen souhrny, viz [ACCOUNTS.md](ACCOUNTS.md) a [DATA-CONTRACT.md](DATA-CONTRACT.md)) a DPA podepsané před prvním cizím uživatelem. **Zčásti hotovo:** zásady ochrany soukromí včetně účtu jsou na webu (`/soukromi`, `/en/privacy`, zdroj `site/soukromi/index.html`) a od 0.31.1 na ně vede jazykově správný odkaz i z Nastavení → Účet. Zbývá právní kontrola a DPA |
| 3 | Podpis a notarizace aplikace pro Mac | vlastník | Developer ID a notarizační profil v tajemstvích GitHubu (`AGENTEEQ_SIGN_IDENTITY`, `AGENTEEQ_NOTARY_PROFILE`); popis vydání pak sám vynechá návod na povolení v Nastavení systému. **Odloženo na pokyn vlastníka** (Developer ID zatím není). **Do té doby hotovo (5. 10. 2026):** jeden postup instalace bez Terminálu na webu (stránka `/instalace`, `/en/install`, sekce Stažení), v popisu vydání, v [INSTALL.md](INSTALL.md), README i v Nastavení aplikace – otevřít → macOS zablokuje → Nastavení systému → Soukromí a zabezpečení → Přesto otevřít (podle nápovědy Applu pro macOS 15 a 26); popis vydání už neradí `xattr`. Terminál (`/install.sh`) zůstává jako alternativa pro pokročilé. Workflow Vydání nově sestaví i instalátor DMG s přetažením do Aplikací (`npm run build:dmg`, stálá příloha `Agenteeq-macOS-arm64.dmg`) – od 0.37.0 se sestavuje a prochází `hdiutil verify` na runneru s macOS a od 0.37.1 na něj vede tlačítko ke stažení na webu (`V_POSLEDNIM_VYDANI` v `scripts/build-site.mjs`). Od 0.38.1 se další verze instalují v aplikaci jedním klepnutím; `/install.sh` od 6. 10. 2026 před otevřením ukončí starou běžící kopii a vypíše další kopie na disku. Zbývá: Developer ID a notarizace; CI zatím neumí importovat certifikát (nálezy 10–11 v [SECURITY.md](SECURITY.md)) |
| 4 | Ověřit webové konektory na živých stránkách | vlastník + vývoj | Pro každý z 8 webů: ověření stránky v okně rozšíření (řádek *tato karta* → *Počty nesedí? Ověřit stránku*) projde a vzorek stránky je v `test/fixtures/web/` s testem adaptéru; teprve pak ✅ v [CONNECTORS.md](CONNECTORS.md). Zatím tam žádný vzorek není |
| 5 | Ruční QA účtu a napojení modelů na Macu | vlastník | Od 0.29.0 spustí „Napojit“ přihlášení na pozadí bez Terminálu (`claude auth login --claudeai`, `codex login`) a prohlížeč dodavatele se otevře rovnou. Ověřit na Macu přihlášení, návrat do aplikace, potvrzení s plánem a záložní cestu „Prohlížeč se neotevřel?“ s vložením kódu; zápis do protokolu v `docs/TESTING.md` |
| 6 | Rozšíření v Chrome Web Store | vlastník | ~~Veřejná instalace jedním klikem~~ **hotovo 6. 10. 2026:** položka je zveřejněná (potvrdil vlastník), od 0.37.1 web i aplikace vedou rovnou do obchodu tlačítkem **Přidat do Chromu**. Zbývá: nahrát do obchodu balíček aktuální verze (`agenteeq-extension-<verze>.zip` z přílohy vydání), aby uživatelé z obchodu nedostali starší rozšíření. Viz [CHROME-WEB-STORE.md](CHROME-WEB-STORE.md). |


</details>

## v0.6 – z bety k prvnímu prodeji (navazuje na 0.5.0)

| # | Úkol | Akceptační kritéria |
|---|---|---|
| 1 | Živé ověření spuštění agentů | Claude Code a Codex v Terminálu i na pozadí spuštěny z UI na reálném projektu; session se zařadí do projektu; zápis do protokolu v `docs/TESTING.md` |
| 2 | Rozhodnout placené funkce | `PAID_FEATURES` nastavené podle rozhovorů s 10 uživateli; texty v Nastavení a na webu odpovídají |
| 3 | Platby a vydání klíče | Stripe Checkout → webhook → `scripts/license.mjs issue` → e-mail zákazníkovi do 1 min |
| 4 | EULA a zásady ochrany údajů | Právně zkontrolováno, odkaz v Nastavení → Licence (zásady viz „Teď“ #2) |
| 5 | ~~Projekty: štítky a šablony briefu~~ **hotovo v 0.39.0** | Filtrování podle štítku; nový projekt ze šablony (agentura, vývoj, marketing) |
| 6 | ~~Projekty: náklady v Kč~~ **hotovo v 0.39.0** (odhad v měně aplikace jen pro modely s ověřeným ceníkem, `public/js/cenik-api.js`) | Tokeny projektu přepočtené odhadem ceny API s viditelným označením „odhad“ |

## v0.3 – spolehlivá beta pro každodenní používání

| # | Úkol | Akceptační kritéria |
|---|---|---|
| 1 | **Ověřit rozšíření na všech podporovaných webech** | Na skutečných přihlášených stránkách ověřit rozpoznání služby, skutečný titulek, viditelný přepis, přechod pracuje → hotovo, SPA navigaci a pole pro vložení zadání. Selektory bez takového ověření zůstávají Beta. |
| 2 | Ověřit Cursor, Copilot CLI, VS Code, Gemini CLI na reálných datech | Každý konektor `verified: true` + fixtury z reálných souborů (anonymizované) |
| 4 | Hooky do skutečného `~/.claude/settings.json` | Ruční QA: žádost o povolení → upozornění < 1 s; odinstalace vrátí soubor do původního stavu (zatím ověřeno jen v dočasném HOME) |
| 5 | ~~Upozornění s akcí~~ **hotovo** | Klik na upozornění otevře aplikaci na správné obrazovce (`desktop/Agenteeq.swift`, `userNotificationCenter(_:didReceive:)`) |
| 6 | ~~Ukládání klíčů bez argv~~ **hotovo** | Hodnoty do Klíčenky jdou jen přes stdin (`test/security-hardening.test.mjs`) |
| 7 | ~~Konfigurovatelný port i v rozšíření~~ **hotovo v 0.39.0** | Port se nastaví v okně rozšíření („Agenteeq běží na jiném portu?“); jiný než 4620 si vyžádá volitelné oprávnění `http://127.0.0.1/*`, manifest se nemění. Nastavení aplikace na jiném portu radí, co zadat |
| 8 | ~~Linux a Windows cesty~~ **hotovo v 0.12.0** | Cesty řeší `appSupportDir()` v `src/platform.js`, testy s fixturami běží. Zbývá **ověřit je na skutečném Windows** a označit v `docs/CONNECTORS.md` ✅ místo 🧪 – viz [WINDOWS.md](WINDOWS.md) |
| 9 | ~~Plášť aplikace pro Windows~~ **postavený, neověřený** | Vlastní okno nad WebView2, odznak v hlavním panelu, systémová oznámení – hotovo, CI ho překládá a přikládá k vydání. Zbývá **spustit na skutečném Windows a podívat se na to**, pak podepsat build. Viz [WINDOWS.md](WINDOWS.md) |

## v0.4 – nativní aplikace a historie

| # | Úkol | Akceptační kritéria |
|---|---|---|
| 1 | Nativní aplikace s ikonou stavu | **Zčásti hotovo:** aplikace pro Mac (Swift, `desktop/`) spouští server a počet agentů, kteří čekají na tebe (rozhodnutí, limit, selhání), ukazuje v Docku i u ikony v řádku nabídek (`desktop/Agenteeq.swift#handleDesktopEvent`). Zbývá podpis s notarizací („Teď“ #3, odložené) |
| 2 | ~~Historie > 30 dní~~ **hotovo v 0.39.0** (Statistiky za 90 dní a 12 měsíců z denních souhrnů `src/historie.js`; přepnutí období v rozhraní do 0,2 s; starší dny než začátek ukládání se nedopočítávají) | Statistiky za 12 měsíců do 1 s; migrace bez ztráty dat; bez runtime závislostí |
| 3 | ~~Export útraty (CSV)~~ **hotovo v 0.27.0** | Útrata → Výdaje → *Export CSV*: řádek za platbu v každém měsíci včetně automatických záznamů, kurz a částka v měně aplikace; součty po měsících sedí s obrazovkou (`test/spend-export.test.mjs`) |
| 4 | ~~Pravidla upozornění~~ **hotovo v 0.29.1** | Ztlumení projektu a „jen rozhodnutí“ podle projektu; noční ticho (místní čas počítače, přes půlnoc, výchozí vypnuto) bez oznámení a zvuku, ale se stavem, zvonečkem a odznakem; na konci ticha jeden souhrn jen za to, co pořád platí; víc než 3 upozornění za minutu → zbytek v jednom souhrnu (`src/alerts.js`, testy s pevnými hodinami v `test/nocni-ticho.test.mjs`). Skutečná oznámení v aplikaci pro Mac a ve Windows čekají na ruční ověření |

## v1.0 – SaaS (Pro a Team)

| # | Úkol | Akceptační kritéria |
|---|---|---|
| 1 | ~~Účty a přihlášení~~ **hotovo** | Přihlášení přes Google (PKCE) místo magic linku, Supabase v EU; lokální verze funguje bez účtu. Produkční provider a návraty jsou aktivní od 1. 10. 2026. Viz [ACCOUNTS.md](ACCOUNTS.md). |
| 2 | ~~E2E šifrovaná synchronizace přepisů~~ **nahrazeno v 0.25.0** | Rozhodnutí vlastníka: přepisy počítač neopouštějí vůbec. Synchronizují se jen souhrnná čísla (tokeny po dnech, útrata, limity, počty agentů), dobrovolně a s RLS; přehled na webu je jen čte |
| 3 | ~~Push upozornění na mobil~~ **hotovo v 0.40.0 (Beta)** | Web Push přímo z Macu přes push službu telefonu, šifrovaně (RFC 8291/8292), bez účtu a bez serveru Agenteeq; odběr patří spárovanému telefonu ([REMOTE.md](REMOTE.md), [SECURITY.md](SECURITY.md#upozornění-na-telefon-od-0400)). Zbývá: ověřit doručení < 3 s na skutečném iPhonu (iOS 16.4+, z plochy) a Androidu |
| 4 | Platby (Stripe) | Předplatné Pro/Team, faktury s DPH (CZ/EU), zkušební období |
| 5 | Týmový workspace | Sdílený přehled a rozpočty, role vlastník/člen, bez sdílení obsahu přepisů bez souhlasu |
| 6 | Právní a compliance | Zásady ochrany údajů, DPA, podmínky, kontrola podmínek služeb pro rozšíření. Zásady ochrany soukromí jsou od 0.29.0 na webu, zatím bez právní kontroly („Teď“ #2) |

## Historický seznam známých problémů (nutno znovu ověřit)

Seznam se udržuje proti kódu: co je hotové, odsud mizí (naposledy prověřeno 7. 10. 2026).

- Bez hooků se žádost o povolení pozná jen odhadem (od 0.39.0 podle druhu nástroje a režimu oprávnění, `src/model.js#deriveStatus`): úprava souboru po 20 s „nejspíš čeká na tvé povolení“, Bash a MCP dál jen „možná“ po 90 s. Pole `permissionMode` v přepisu Claude Code zatím není ověřené na skutečných datech (Beta, `docs/CONNECTORS.md`); bez něj platí výchozí režim s ptaním.
- Webové služby vykreslují dlouhé konverzace jen zčásti (virtualizované seznamy), takže počet zpráv z rozšíření může být u dlouhé konverzace nižší než skutečný.
- Codex nezapisuje žádosti o schválení – nelze detekovat „potřebuje rozhodnutí“.
- Fotka Google účtu se u vlastníka nenačetla; příčina zatím nepotvrzená. Od 0.38.0 se stahuje znovu
  po 10 minutách a do záznamu aplikace jde jen kód důvodu (`HTTP n`, `redirect`, `format`, `size`,
  `timeout`, `network`) – podle něj opravit (`src/ucet.js`).
- Výměna balíčku při aktualizaci jedním klepnutím (0.38.1) je ověřená jen testy a stejným postupem
  jako `/install.sh`; první skutečná aktualizace na Macu je zároveň její ruční QA.
- Časová osa ukazuje max. 7 agentů; od 0.18.2 pod ní stojí, kolik jich zbývá, s odkazem na Agenty.
- GitHub Actions: od 0.29.0 běží `actions/checkout@v5`, `actions/setup-node@v5`, `actions/upload-artifact@v6`
  a `actions/download-artifact@v7` na Node 24. Joby pro Windows od 20. 10. 2026 nepoužívají
  `ilammy/msvc-dev-cmd` (bez vydání od dubna 2024, Node 20): prostředí Visual Studia nastaví vlastní
  `scripts/msvc-prostredi.ps1` přes `vswhere` a `VsDevCmd.bat`, bez cizí akce.
- Párování rozšíření bez kódu na Windows: ID rozbaleného rozšíření se tam počítá z cesty v UTF-16
  podle zdrojů Chromia, na skutečném Windows neověřeně (`src/platform.js#idRozbalenehoRozsireni`).
  Když nesedí, zbývá jednorázový kód z Nastavení.
