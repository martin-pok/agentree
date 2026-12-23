# Agenteeq na Windows

Tenhle dokument říká, co na Windows **doloženě** funguje, co ne, a co by stálo plnohodnotná
aplikace. Nic tu není odhad. Kde důkaz chybí, je to napsané slovem „neověřeno“.

Zdroj důkazů: `.github/workflows/test.yml` – testy a `npm run smoke:server` běží na
`ubuntu-latest`, `windows-latest` i na macOS (úloha „aplikace pro Mac“) při každém pushi.

## Krátká odpověď

**Jádro Agenteeq na Windows běží a plášť pro Windows existuje.** Není to macOS aplikace,
kterou by šlo na Windows jen přenést – je to server v čistém Node bez jediné závislosti,
a ten je přenositelný ze své podstaty.

Plášť (`desktop/windows/Agenteeq.cpp`) je protějšek toho ve Swiftu: vlastní okno nad
WebView2, ikona v hlavním panelu s odznakem, ikona v oznamovací oblasti a systémová
oznámení. CI ho překládá při každé změně a hotový balíček přikládá k běhu.

**Uživatel 15. 10. 2026 předal rychlou kontrolu od kolegy na skutečném Windows:** aplikaci
spustil a podle jeho dojmu fungovala překvapivě dobře, zároveň našel prostor k doladění.
Není znám přesný build, verze Windows ani kontrolované scénáře. Tento check potvrzuje
první reálné spuštění, ale nenahrazuje cílené UAT okna, konektorů, aktualizace a instalace.

## Co je doložené

| | macOS | Windows |
|---|---|---|
| Testy (`npm test`) | ✅ zelené | ✅ zelené |
| Aplikace nastartuje a obslouží rozhraní (`npm run smoke:server`) | ✅ | ✅ |
| Rozhraní, stav, konektory přes HTTP | ✅ | ✅ |
| Zákaz cesty ven z `public/`, ochrana proti CSRF | ✅ | ✅ |
| Plášť se přeloží a sestaví se balíček | ✅ | ✅ |
| **Okno na skutečném zařízení** | ✅ | 🟡 **rychle spuštěno kolegou**, bez detailního protokolu a vizuálního UAT |

Smoke nesahá do vnitřku aplikace – mluví s ní jen přes HTTP, stejně jako prohlížeč. To, že
projde na `windows-latest`, znamená, že se aplikace na Windows opravdu spustí a rozhraní
opravdu vydá.

## Co funguje, co ne a proč

### Funguje bez jediné změny

Konektory, které čtou z domovské složky, mají na Windows tutéž cestu – `~/.claude` je
`C:\Users\<jméno>\.claude`. Cesty se skládají přes `path.join`, takže se poskládají samy.

| Konektor | Zdroj |
|---|---|
| Claude Code | `~/.claude/projects` |
| Codex | `~/.codex/sessions` |
| Copilot CLI | `~/.copilot/session-state` |
| Gemini CLI, Qwen Code | `~/.gemini/tmp`, `~/.qwen/projects` |
| Webové aplikace | rozšíření pro Chrome → HTTP, na systému nezávislé |
| Náklady z Admin API | HTTPS, na systému nezávislé |

Dál funguje celý zbytek jádra: model stavu, úložiště, statistiky, útrata, projekty, git
worktrees, přístup z telefonu.

**Neověřeno:** že Claude Code a Codex na Windows opravdu ukládají do `%USERPROFILE%\.claude`
a `%USERPROFILE%\.codex`. Cesta se poskládá správně, ale jestli tam ty nástroje skutečně
zapisují, se z Macu ani z CI zjistit nedá. Chce to jeden skutečný stroj.

### Funguje, ale cesta nebyla ověřená na skutečném stroji

Cursor, Copilot ve VS Code a Claude Desktop drží data v systémové složce aplikací. Ta se
liší jen základem, zbytek struktury je všude stejný – proto je v `src/platform.js` jediná
funkce `appSupportDir()`:

| | macOS | Windows |
|---|---|---|
| základ | `~/Library/Application Support` | `%APPDATA%` (`~\AppData\Roaming`) |

Kód je napojený, ale **Windows varianta není ověřená na skutečném stroji** – v
`docs/CONNECTORS.md` proto patří mezi 🧪 Beta, dokud ji někdo nepotvrdí.

### Nefunguje, protože ten mechanismus Windows nemá

| Co | Proč | Co by to chtělo |
|---|---|---|
| ~~Nativní oznámení~~ **hotovo** | `osascript` je macOS | Plášť je posílá přes ikonu v oznamovací oblasti; Windows 10 i 11 z nich udělají systémový toast a klik vede na dotčené místo v aplikaci |
| Klíčenka pro API klíče | `/usr/bin/security` je macOS | DPAPI nebo Credential Manager přes malý nativní pomocník. **Obejde se proměnnou prostředí, ta funguje všude** |
| Otevření session v aplikaci | `open -a` a cesty `/Applications/*.app` | Hledání v registru a `%LOCALAPPDATA%\Programs`; „přepni do okna aplikace“ nemá na Windows přímou obdobu. **Otevřít složku v Průzkumníku a konverzaci v prohlížeči už ale jde** – dřív to schovával jeden hrubý vypínač |
| Pokračování v Terminálu | AppleScript nad Terminal.app | Windows Terminal (`wt.exe`), ale příkaz by se musel skládat pro `cmd.exe`, ne pro shell |
| Automatický start po přihlášení | LaunchAgent | Složka Po spuštění nebo Plánovač úloh |
| Hooky Claude Code | příkaz nesmí záviset na vnějším shellu ani nést token | Explicitní `powershell.exe -EncodedCommand`, UTF-8 a `curl.exe`; token v souboru s hlavičkami (`curl.exe -H @soubor`, Windows 10 1803+ má curl 7.55.1+, který to umí), do složky s ním vede `Set-Location -LiteralPath`. Windows CI testuje doručení ze složky s diakritikou, `&` a apostrofem i offline fallback. Skutečné vyvolání v Claude Code je samostatné integrační QA. |
| Spouštění agentů na pozadí | `execFile` bez shellu neumí na Windows spustit `.cmd` | npm na Windows vyrábí pro `claude`/`codex` právě `.cmd` – chce to vlastní cestu |

Žádná z těchhle věcí nepadá. Server je odmítne čistou hláškou a běží dál.

### Detekce běžících aplikací

`ps` a `lsof` na Windows nejsou. `src/platform.js` má proto obojí i pro Windows přes
PowerShell (`Win32_Process`, `Get-NetTCPConnection`) a skládá to do stejného tvaru, takže
oba konektory čte jeden parser.

**Neověřeno:** že katalog aplikací sedí i na Windows. Dnes hledá `Claude.app`, `Cursor.app`,
`Code.app` – na Windows se jmenují `.exe` a jinak. Přepsat katalog je hodina práce, ale
ověřit ho jde jen na stroji, kde ty aplikace opravdu běží.

Do té doby konektory raději hlásí **„nevíme“** než „nic neběží“. Rozdíl je zásadní: druhé
je lež, která vypadá jako údaj.

## Co by stála aplikace pro Windows

Plášť aplikace na macOS je `desktop/Agenteeq.swift` – okno s WebKitem, ikona, odznak a
oznámení. Dělá tři věci: spustí `desktop/server.mjs` přibaleným Node, čte z něj jednořádkový
protokol `AGENTEEQ_DESKTOP {json}` a zobrazí okno.

**Ten protokol je přesně ten šev, na kterém se dá stavět jinde.** `desktop/server.mjs` je
obyčejný Node a nic macOSového v sobě nemá. Rozhoduje i o tom, co do systému vůbec dojde:
upozornění ztlumené nočním tichem nebo nárazem (`src/alerts.js`) jako `notification` neodejde,
souhrn ano – s cílem kliknutí v `route`. Odznak (`badge`) chodí vždy. Plášť tak pravidla
upozornění nemusí znát, platí stejně na Macu i ve Windows.

**Rozhodnuto: vlastní okno nad WebView2** (varianta B v tabulce níž). Postavené je
v `desktop/windows/Agenteeq.cpp`, sestavuje ho `npm run build:windows`.

Dvě zvažované cesty a proč zvítězila B:

| | A) Přibalený Node + Edge v režimu `--app` | B) Vlastní okno nad WebView2 |
|---|---|---|
| Vzhled | okno prohlížeče bez ovládacích prvků | skutečné okno aplikace, vlastní ikona, vlastní místo v hlavním panelu |
| Oznámení | jen v prohlížeči | systémové toasty |
| Sestavení | žádné – stačí Node | potřebuje na CI nástroje pro Windows |
| Kdy je hotovo | dny | týdny |
| Dojem | „spustili mi prohlížeč“ | prémiový |

A je rychlejší, ale prodává se dojem, a okno prohlížeče bez ovládacích prvků poznají lidé
na první pohled. Zároveň by A byla práce, která se pak celá zahodí.

**Co plášť umí:** tmavé záhlaví a zaoblené rohy (DWM), takže okno vypadá jako součást
aplikace; odznak na ikoně v hlavním panelu v barvě rozhodnutí; ikonu v oznamovací oblasti
a systémová oznámení s proklikem na dotčené místo; jedinou instanci; job object, aby se
serverem zmizelo i všechno, co spustil. Navigace ven z aplikace se otevře v prohlížeči,
nikdy uvnitř okna. Načítání i chybová hláška jsou HTML, takže typografie sedí s aplikací.

**Co plášť zatím neumí:** stahování souborů dialogem, výběr souboru z aplikace a nabídku
v hlavním panelu. Nic z toho dnešní rozhraní nepotřebuje.

**Žádná knihovna navíc** – jen Win32, COM a WebView2, a zavaděč je slinkovaný staticky,
takže vedle `.exe` neleží žádná DLL. Běhové prostředí WebView2 je součástí Windows 11
a na Windows 10 ho přináší Edge; když přesto chybí, okno to řekne česky a nespadne.

Jedna věc k tomu patří a bude se rozhodovat: spousta vývojářů na Windows pouští AI nástroje
uvnitř **WSL2**. Tam `~/.claude` neleží v profilu Windows, ale pod `\\wsl$\<distribuce>\home\…`.
Agenteeq to dnes neumí. Je to práce navíc – a zároveň možná ta nejzajímavější, protože
konkurence to skoro jistě neřeší.

## Jak to rozdělit ke stažení

Dvě různé otázky, dvě různé odpovědi.

**macOS: jen Apple Silicon (M1 a novější).** Rozhodnutí vlastníka produktu od 0.34.0: vydání
obsahuje jediný balíček `macOS-arm64`, Mac s procesorem Intel nepodporujeme (Apple jeho podporu
ukončuje). Uživatel nic nevybírá, takže se nemá jak splést; instalační skript na Intelu skončí
srozumitelnou zprávou a aktualizace se tam hlásí jako nepodporovaná.

**Windows: podle verze systému – taky nerozdělovat.** Jeden build x64 pokrývá Windows 10
i 11 a na ARM verzi Windows běží v emulaci. Nabídnout víc souborů znamená, že si někdo
vybere špatný, a první zkušenost s produktem je chybová hláška.

**Na webu tedy dvě tlačítka, ne šest:** „Stáhnout pro Mac“ a „Stáhnout pro Windows“. Který
build je ten správný, je starost naše, ne uživatelova.

## Tlačítko „Stáhnout pro Windows“ na webu – jako beta

Rozhodnutí vlastníka produktu (5. 10. 2026): aplikace se má dát poslat dál a vyzkoušet i na
Windows, takže tlačítko **Stáhnout pro Windows** je na webu (úvodní stránka, stránka Instalace
`site/instalace`, `site/en/install`) i v README. Podle pravidla v `CLAUDE.md` („Nevymýšlej data.
Neověřené = Beta.“) je všude označené jako **beta** s větou, že verzi zatím nikdo nevyzkoušel na
skutečném počítači, a stránka Instalace vyjmenuje, co na Windows nefunguje.

Odkaz vede na stálou přílohu `Agenteeq-Windows-x64.zip` (workflow Vydání ji přikládá od příštího
vydání a publish.yml ji před zveřejněním vyžaduje). Dokud ji poslední zveřejněné vydání nemá,
vede tlačítko na stránku posledního vydání (`/releases/latest`) a postup na webu uvádí jméno
souboru, který si tam stáhnout. Přepnutí řídí seznam `V_POSLEDNIM_VYDANI` v `scripts/build-site.mjs`.

Postup na webu: rozbalit ZIP (Extrahovat vše), spustit `Agenteeq.exe`, ve varování SmartScreen
zvolit Další informace → Přesto spustit. Varování SmartScreen u nepodepsaného souboru popisuje
[dokumentace Microsoftu](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation);
české popisky tlačítek jsou podle české lokalizace Windows, na skutečném stroji neověřené.

## Co ještě chybí, než půjde Windows nabízet bez štítku beta

1. **Dokončit UAT na skutečném Windows.** Rychlé spuštění kolegou 15. 10. dopadlo podle
   jeho dojmu dobře, ale neobsahuje přesný build, screenshoty, zkoušku klávesnice, ověření
   aktualizace ani chybných stavů. Balíček je u každého běhu CI (artefakt „Agenteeq-Windows“).
2. Ověřit, kam na Windows ukládají Claude Code, Codex, Cursor, VS Code a Claude Desktop,
   a zapsat to do `docs/CONNECTORS.md`.
3. Přepsat katalog běžících aplikací na windowsové názvy.
4. ~~Rozhodnout plášť a postavit ho.~~ **Hotovo** – vlastní okno nad WebView2.
5. Podepsat build. Bez podpisu ukáže SmartScreen varování a část lidí instalaci vzdá.
   Skript `build:windows` podpis umí, chybí jen certifikát (`AGENTEEQ_WINDOWS_CERT`).

Kroky 1–3 jde udělat hned, jakmile bude po ruce Windows. Krok 5 je otázka certifikátu, ne
kódu.
