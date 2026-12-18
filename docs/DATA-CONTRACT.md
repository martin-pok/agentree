# Datový kontrakt

Server: `http://127.0.0.1:4620`. Všechny odpovědi JSON (UTF-8). Chyby: `{ "error": "Česká zpráva", "errors"?: { pole: "zpráva" } }`.

## Zabezpečení požadavků

| Typ | Požadavek |
|---|---|
| Všechny | Hlavička `Host` musí být `127.0.0.1` nebo `localhost` (jinak 403) |
| Mutace z dashboardu (POST/PUT/PATCH/DELETE) | `X-Agenteeq: 1`; pokud je `Origin`, musí být lokální původ serveru (jinak 403) |
| Hooky a rozšíření | `X-Agenteeq-Token: <ingestToken>` (jinak 401). Hooky Claude Code ho čtou ze souboru `~/.agenteeq/claude-hooky-hlavicky` (0600, `curl -H @soubor`), v příkazu ani v `settings.json` není |

## REST

| Metoda | Cesta | Popis |
|---|---|---|
| GET | `/api/health` | `{ ok, version, ready, lifecycle?: { pid, ownerPid } }` – lifecycle pouze u desktopového serveru |
| GET | `/api/state` | Úplný snapshot (viz níže) |
| GET | `/api/sessions/:id` | `{ session: SessionSummary, transcript: TranscriptEntry[] }` (max 400). Spárované zařízení mimo hostitele dostane `transcript: []` a `prepisJenNaHostiteli: true` – celý přepis jen na hostiteli |
| GET | `/api/sessions/:id/transcript?after=<seq>` | `{ entries }`; mimo hostitele 403 (stejně `/api/runs/:id/log`). Událost SSE `transcript` se spárovaným zařízením neposílá |
| POST | `/api/sessions/:id/open` | `{ target: "app" \| "terminal" \| "folder" }` → `{ ok, label }`; 404 neznámá session, 422 akce není k dispozici, 502 macOS akci odmítl (zpráva říká proč) |
| GET | `/api/stream` | Server-Sent Events |
| GET | `/api/usage/claude?days=30` | Až 90 dní místní historie vytížení plánu z Claude Desktopu: časové řady a `latestDay: { dateAt, samples, observedAt, isToday, fiveHour, sevenDay }` pro poslední místní kalendářní den se vzorky; `latestDay: null`, pokud období nemá vzorek. Jde o procenta limitů, nikdy o tokeny ani cenu. Bez identifikátoru účtu. |
| POST | `/api/hooks/claude-code` | Vstup Claude Code hooku (token) → `{ ok, id }` |
| POST | `/api/ingest/web` | Data z rozšíření (token instalace + její `Origin`) → `{ ok, id }`; 401 = rozšíření spárovat znovu |
| POST | `/api/extension/handoff` | `{ site }` (token instalace + `Origin`) → `{ prompt: string \| null, prefilled? }`; zadání jen jednou a jen pro danou službu |
| POST | `/api/extension/hello` | `{ version? }` (token instalace + `Origin`) → stav rozšíření |
| POST | `/api/extension/focus-agent` | Spárovaný **lokální** Chrome popup (per-installation token + ověřený `Origin`; žádný LAN/Tailscale ani content script) → `{ id }` pouze pro právě viditelný existující agent z extension přehledu (`rozhodnuti`, `pracuji` nebo `nedavne`) → `{ ok, focused }` a jednosměrná událost do existujícího nativního macOS WKWebView. Nevrací klíč, text ani adresu přepisu; žádný proces se nespouští. `401` při chybě tokenu, `403` mimo hostitele, `404/422` neplatný či skrytý agent, `409` bez macOS desktopu. |
| POST | `/api/extension/open-app` | Jen z lokálního spárovaného Chrome popupu (token instalace + ověřený `Origin`). Požádá již běžící nativní obal o zobrazení existujícího okna Přehledu; v prohlížeči nikdy neotevře technickou adresu serveru a nepředává klíč, obsah ani cestu. `401` při chybě tokenu, `403` mimo hostitele, `409` bez běžícího nativního obalu. |
| POST | `/api/extension/prehled` | Párované Chrome rozšíření (token instalace + `Origin`) → `{ zdravi: { stav, veta, pracuje, cekaNaTebe, selhalo, limit, procesyNevim: boolean }, rozhodnuti: Agent[], pracuji: Agent[], nedavne: { id, title, app, status, at }[] }`. Čísla odpovídají viditelným agentům na hlavní obrazovce: podřízené vlákno s existujícím rodičem se nezapočítává zvlášť, u opakované plánované úlohy se bere poslední běh; archivované záznamy se v živém souhrnu nezobrazují. `procesyNevim` informuje o neúplném výpisu procesů i při současně známé chybě nebo rozhodnutí, bez přenosu procesních metadat. Max. 4 položky v `rozhodnuti` a `pracuji`. `nedavne` = nejvýš 8 nejnovějších viditelných nearchivovaných konverzací napříč nástroji, které nejsou v `rozhodnuti` ani `pracuji` (i rozhodnutí a pracující nad limit čtyř); jen titulek (≤ 120 znaků), nástroj (≤ 40), stav z `deriveStatus` a čas. **Žádné přepisy, cesty ani důvody.** |
| POST | `/api/extension/obchod` | Jen z tohoto Macu → `{ ok, prohlizec, dry? }`; otevře stránku rozšíření v Chrome Web Store v prohlížeči, který rozšíření umí. 409 dokud adresa obchodu v `public/js/obchod.js` není, 422 když se prohlížeč nepodařilo otevřít |
| POST | `/api/extension/pripojit` | Párování bez kódu. Jen z tohoto Macu, hlavička `Origin: chrome-extension://…` a volitelně `X-Agenteeq-Installation-Id` → `{ token, version }`, když ID rozšíření odpovídá Chrome Web Store nebo složce, kterou připravila aplikace; jinak 409 (spárovat jednorázovým kódem) |
| POST | `/api/extension/pair-code` | Vytvoří `{ code, expiresAt }` (16 znaků, platí 10 minut); jen z tohoto Macu (403), vyžaduje lokální mutační ochranu |
| POST | `/api/extension/pair` | Hlavičky `Origin: chrome-extension://…`, `X-Agenteeq-Pair-Code` a volitelně `X-Agenteeq-Installation-Id` (`[A-Za-z0-9-]{8,64}`) → jednorázově `{ token, version }`. Token je nový pro každé spárování, platí jen z tohoto `Origin` a nové spárování téže instalace ten starý zneplatní |
| POST | `/api/spend/ledger` | Kompatibilita se staršími klienty: nový ruční výdaj → 201 `{ entry, spend }`; 422 s `errors`. Aktuální UI ruční zadávání nenabízí. |
| PATCH | `/api/spend/ledger/:id` | `{ endDate: "RRRR-MM-DD" \| null }` – ukončení předplatného |
| DELETE | `/api/spend/ledger/:id` | `{ spend }` |
| GET | `/api/spend/export?mesicu=12` | `text/csv` (UTF-8 s BOM, středníky, desetinná čárka), `Content-Disposition: attachment; filename="agenteeq-utrata-RRRR-MM-DD.csv"`. Obsahuje ověřené API náklady i starší ruční záznamy, vždy se sloupcem Zdroj (Ručně / Admin API). Ruční řádky exportu nejsou součástí aktivního souhrnu Útraty. |
| PUT | `/api/spend/budgets` | `{ total?, currency?, rates?: {USD, EUR}, services?: {služba: částka \| ""} }` → `{ spend }` |
| GET | `/api/alerts` | `{ unread, items }` (max 300, nejnovější první) |
| POST | `/api/alerts/read` | `{ ids: string[] \| "all" }` → `{ unread }` |
| POST | `/api/alerts/test` | Testovací upozornění |
| PUT | `/api/settings` | `{ notifications?: Partial<Notifications>, welcomeCompleted?: boolean, onboardingDismissed?: boolean, appearance?: 'light' \| 'dark' \| 'system', avatar?: number \| null }` → `{ settings }` |
| POST | `/api/integrations/claude-hooks/install` \| `uninstall` \| `check` | `{ claudeHooks: HooksStatus }`; 422 při neplatném settings.json. `install` zapíše soubor s hlavičkami a uloží čas zapnutí, `uninstall` smaže obojí, `check` jen znovu přečte settings.json |
| PUT / DELETE | `/api/secrets/:id` | `openai-admin` \| `anthropic-admin`; PUT `{ value }` → `{ integrations }`. Přihlášení k účtu (`ucet`) tudy nejde – 404 |
| POST | `/api/ucet/prihlaseni` | Jen z tohoto Macu → `{ url, otevreno }` a otevře přihlášení přes Google v prohlížeči; 503 když přihlášení na serveru účtů ještě neběží nebo server neodpovídá, 404 bez nastavených účtů. Viz `docs/ACCOUNTS.md` |
| POST | `/api/ucet/zruseni` \| `odhlaseni` \| `smazani` | Jen z tohoto Macu → `{ ucet: UcetStatus }`. `smazani` smaže účet i data v cloudu, na Macu nic; 401 bez přihlášení |
| POST | `/api/ucet/synchronizace` | Jen z tohoto Macu, `{ zapnuto: boolean }` → `{ ucet }`. Zapnutí hned pošle souhrny, vypnutí je z účtu smaže; 401 bez přihlášení, 422 bez volby |
| POST | `/api/ucet/synchronizovat` | Jen z tohoto Macu → `{ ucet }` jen tehdy, když souhrny opravdu odešly. Jinak chyba `{ error, ucet }`: 409 synchronizace vypnutá, 401 nepřihlášeno, 503 odeslání selhalo (zpráva říká proč) |
| GET | `/api/ucet/foto` | Jen z tohoto Macu → profilová fotka z Googlu (JPEG/PNG/WebP z disku Macu, `Cache-Control: private, immutable`, adresa nese `?v=<foto>`); 404 bez fotky, 403 mimo tento Mac |
| GET | `/api/ucet/nahled` | Jen z tohoto Macu → `{ nahled: { usage_daily, spend_monthly, limits, agent_status, connections } }` – přesně to, co by odešlo |
| GET | `/api/napojeni` | Jen z tohoto Macu → `{ napojeni: Napojeni[] }` (`{ id, druh: 'agent' \| 'web', label, provider, logo, nainstalovano: true \| false \| null, napojeno: true \| false \| null, plan?, ceka, posledni?, oknoDni? }`). Spouští `claude auth status` a `codex login status` |
| POST | `/api/napojeni/:id` \| `/api/napojeni/:id/zrusit` | Jen z tohoto Macu. `claude-code`, `codex`, `web:chatgpt` \| `web:claude` \| `web:gemini` \| `web:perplexity` → `{ ok, ceka?, uz?, plan?, dry? }`; přihlášení Claude Code a Codexu běží na pozadí bez Terminálu (`src/prihlaseni.js`). 422 nepodařilo se zjistit nebo najít program, přihlášení nešlo spustit nebo se neotevřel prohlížeč; 409 bez rozšíření (`rozsireni: true`), 404 neznámé |
| POST | `/api/napojeni/:id/odkaz` | Jen z tohoto Macu, `claude-code` \| `codex`. Otevře záložní odkaz, který běžící přihlášení vypsalo → `{ ok, kod }` (`kod: true` = stránka ukáže kód, který se pošle přes `/kod`); 409 přihlášení neběží nebo odkaz ještě není, 422 prohlížeč se neotevřel, 404 neznámé |
| POST | `/api/napojeni/:id/kod` | Jen z tohoto Macu, `{ kod }` (jeden řádek tisknutelných znaků, 8–512) → `{ ok }`; kód jde běžícímu přihlášení na vstup a nikam se neukládá. 422 neplatný tvar, 409 přihlášení už neběží, 404 neznámé |
| GET | `/ucet/navrat/:pokus` | Návrat z přihlášení (HTML, mimo `/api`). Jen z tohoto Macu, pokus platí 10 minut a jednou. `?code=` vymění kód za přihlášení, `?chyba=` ohlásí zrušení |
| POST | `/api/connectors/rescan` | `{ connectors }` |
| GET | `/api/lan` | `LanStatus`; jinam než na tento Mac bez `pin` a `devices` |

> **„Jen z tohoto Macu“** znamená obojí zároveň: spojení po smyčce **a** hlavička `Host` rovná `127.0.0.1`/`localhost`, **a** žádné hlavičky od reverzní proxy (`X-Forwarded-*`, `Forwarded`, `Tailscale-User-*`). Samotná adresa protistrany nestačí – `tailscale serve` se na server obrací z `127.0.0.1` za cizí zařízení. Viz `docs/SECURITY.md`.

| POST | `/api/lan/enable` \| `disable` | Přístup z domácí sítě → `{ lan: LanStatus }`; jen z tohoto Macu (403, viz níž), 422 bez privátní adresy, 502 když listener nelze otevřít |
| POST | `/api/tailscale/enable` \| `disable` | Přístup z vlastní sítě Tailscale → `{ lan: LanStatus }`; jen z tohoto Macu (403 – loopback **a** `Host: 127.0.0.1`/`localhost`, bez stop po proxy), 422 když Tailscale neběží nebo Mac ještě nemá adresu v tailnetu, 502 když listener nelze otevřít |
| POST | `/api/lan/pin` | `{ pin: { code, expiresAt } }`; jen z `127.0.0.1` (403), 409 s vypnutými oběma cestami |
| POST | `/api/lan/pair` | `{ pin, label? }` → token do `HttpOnly` cookie; 401 chybný kód, 410 vypršel nebo už jednou použitý (jiná hláška pro každý případ), 429 po pěti pokusech. QR v Nastavení nese `http(s)://<adresa v síti>:<port>/?p=<kód>`, nikdy adresu na smyčce; klient `p` z adresy smaže hned při startu |
| DELETE | `/api/lan/devices/:id` | `{ lan: LanStatus }`; jen z `127.0.0.1` (403), 404 neznámé zařízení |
| POST | `/api/pomocnik` | `{ dotaz }` → `{ zamer: 'hledat' \| 'jak', rozbor: { slova, vzory, aplikace, okno }, veta, vysledky: [{ sessionId, nazev, app, slozka, zacatek, konec, ukazka, pokracovat, shoda }], prohledano, nedokonceno, lokalne: { text, model } \| null, modelMimoPocitac }`; `vzory` = zdroje RegExp pro text bez diakritiky (skupina 1 = shoda) ke zvýraznění v ukázce, `modelMimoPocitac` = formulace odmítnutá, protože `AGENTEEQ_OLLAMA_URL` nevede na loopback; 400 prázdný dotaz. Z telefonu jen konverzace z přehledu, bez `ukazka` a `pokracovat` (`src/pomocnik.js`) |
| GET | `/api/push` | `{ publicKey /* VAPID, base64url */, odbery: [{ id, nazev, zarizeni, vytvoreno, naposledyOk, chyba }] }`; telefon dostane jen své odběry. Adresa odběru ani klíče telefonu se nevrací nikdy |
| POST | `/api/push/subscribe` | `{ subscription /* PushSubscription.toJSON() */ }` → `{ ok, odber }`; jen spárovaný telefon (z Macu 409), 422 adresa mimo známé push služby nebo neplatné klíče |
| POST | `/api/push/unsubscribe` | `{ id }` nebo `{ endpoint }` → jako `GET /api/push`; telefon jen vlastní odběr (404 cizí) |
| POST | `/api/push/test` | Zkušební zpráva → `{ odeslano, chyby, ...GET /api/push }`; z telefonu jen na něj, 409 bez odběru |
| POST | `/api/remote/detect` | `{ tunnels: { at, list: Tunnel[], advice } }`; jen z `127.0.0.1` (403) |
| POST | `/api/nastroje/:id/(pridat\|ignorovat\|rozumim\|odebrat)` | Rozhodnutí o zachyceném nástroji (`src/detekce.js`) → `Detekce`; 404 neznámý nástroj nebo akce. Jen z tohoto počítače (`src/remote-scope.js`), telefon smí jen číst |
| POST | `/api/ui/pritomnost` | `{ videt: boolean }` → `{ ok }`. Okno rozhraní hlásí, že je vidět; detekce pak neposílá oznámení systému. Platí 45 s. Jen z tohoto počítače |
| GET | `/api/projects` | `{ projects: ProjectsPayload }` |
| POST | `/api/projects` | `{ name, description?, color?, folders?: string[] }` → 201 `{ project, projects }`; 422 s `errors`; 402 `upgrade` při limitu verze Zdarma (jen je-li zapnutý) |
| PATCH | `/api/projects/:id` | Částečná změna (`name`, `description`, `color`, `folders`, `notes`, `archived`) → `{ project, projects }`; 404, 422 |
| DELETE | `/api/projects/:id` | `{ projects }` – konverzace zůstanou, jen se uvolní z projektu |
| POST | `/api/projects/assign` | `{ sessionIds: string[] (1–1000), projectId: string \| "" \| null }` → `{ projects }`. `id` = ručně do projektu, `""` = mimo projekty (přebije složku), `null` = zpět na pravidlo složky. ID nemusí ještě existovat (webový chat, budoucí session) |
| GET | `/api/projects/:id/export` | `text/csv` (UTF-8 s BOM, středníky), `Content-Disposition: attachment` |
| GET | `/api/launch` | `LaunchPayload` |
| POST | `/api/launch` | `LaunchRequest` → `{ ok, kind, mode, label, sessionId, run, copyPrompt, dry?, plan? }`; 422 s `field`; 402 `upgrade`; 502 macOS akci odmítl |
| POST | `/api/launch/refresh` | Znovu zjistí nainstalované agenty → `LaunchPayload` |
| GET | `/api/runs` | `{ runs: Run[] }` |
| POST | `/api/runs/:id/stop` | `{ runs }`; 404, 409 už skončil |
| GET | `/api/runs/:id/log` | `{ log }` – posledních 16 kB výstupu |
| POST | `/api/runs/clear` | Skryje dokončené běhy → `{ runs }` |
| POST | `/api/updates/check` | Jen z tohoto Macu. Ověří poslední veřejný nedraftový release oficiálního repozitáře → `{ updates: UpdateState }`. Selhání sítě ani neplatná odpověď se nikdy nevrací jako `current`. |
| POST | `/api/updates/download` | Jen z tohoto Macu. Stáhne pouze balíček odpovídající `UpdateState.asset` do `~/.agenteeq/updates/` atomickým zápisem → `{ ok, update: UpdateState }`; nikdy nespouští ani nerozbaluje kód. |
| POST | `/api/updates/reveal` | Jen z tohoto Macu. Otevře ve Finderu jen dříve ověřený, stažený ZIP z `~/.agenteeq/updates/`; cesta se nepřebírá z požadavku. |
| POST | `/api/sessions/:id/reply` | Jen lokální chat: `{ text }` → `{ ok }`; 404, 409 model odpovídá, 422 |
| POST | `/api/sessions/:id/stop` | Jen lokální chat → `{ ok }`; 409 model neodpovídá |
| GET / PUT / DELETE | `/api/license` | PUT `{ key }` → `{ ok, license: LicenseStatus }`; 422 s důvodem. Celý klíč se nikdy nevrací |
| POST | `/api/integrations/autostart/install` \| `uninstall` | `{ ok, dry?, integrations }` |
| GET | `/api/fs/folders?path=` | `{ path, home, parent, dirs: [{ name, path, git }] }` – jen složky v domovském adresáři, bez skrytých; 400 relativní, 403 mimo domov, 404 |

`Napojeni.nainstalovano: null` znamená, že se programy zatím nepodařilo zjistit, ne že chybí. U `druh: agent` je `posledni` čas poslední místní aktivity v milisekundách od epochy (0 = žádná ve sledovaném okně); `oknoDni` je počet dní sledovaného okna, případně null, není-li známý.

## SSE události (`/api/stream`)

| Událost | Data |
|---|---|
| `hello` | `{ version, now, ready }` – po každém (znovu)připojení; klient stáhne `/api/state` |
| `session` | `SessionSummary` (jen při skutečné změně) |
| `session:remove` | `{ id }` |
| `transcript` | `{ id, reset: boolean, entries: TranscriptEntry[] }` – nové **nebo aktualizované** položky (upsert podle `seq`) |
| `runtimes` | `Runtime[]` |
| `detekce` | `Detekce` – po novém nálezu nebo rozhodnutí |
| `limits` | `Limit[]` |
| `credits` | `CreditRecord[]` |
| `alert` | `{ alert: Alert, unread }` |
| `alerts` | `{ unread }` |
| `spend` | `SpendPayload` |
| `connectors` | `ConnectorStatus[]` |
| `settings` | `Settings` |
| `updates` | `UpdateState` |
| `integrations` | `Integrations` |
| `projects` | `ProjectsPayload` |
| `runs` | `Run[]` |
| `launch` | `LaunchPayload` |
| `license` | `LicenseStatus` |
| `napojeni` | `{ id, label, udalost: 'napojeno' \| 'vyprselo', plan?, uz? }` – jednorázová zpráva, žádný trvalý stav |
| `ucet` | `UcetStatus` + `udalost?: 'prihlaseno' \| 'chyba' \| 'odhlaseno' \| 'smazano'` |
| `usage` | `{ launches }` |
| `lan` | `LanStatus` – po spárování, odpárování a vypnutí přístupu. **Jen na hostiteli** (nese jednorázový kód a seznam zařízení); spárovanému telefonu se neposílá |

Každých 15 s komentář `: ping`.

## Jazyk textů a systém počítače

Texty, které server posílá do rozhraní (chybové hlášky `error`/`errors`, stavy zdrojů `detail`,
popisky `label`/`note`/`description`, titulky upozornění, činnost agenta), jsou vždy česky – API ani
data se podle jazyka nemění. Server je označuje `ui('…')` (`src/texty.js`) a klient je v angličtině
přeloží při příjmu podle slovníku `public/js/i18n/en-server.js` (`public/js/texty-serveru.js`, volá
se z `public/js/api.js` pro odpovědi, stream i ukázku). Texty složené z proměnných se poznají podle
vzoru (`„{0} konverzací s aktivitou za {1} dní.“`). Obsah uživatele (zadání, přepis, cesty, názvy)
se nepřekládá. Titulky upozornění ze `src/alerts.js` se překládají podle vzorů odvozených z jeho
šablon. Uložená upozornění zůstávají česky; do oznámení systému (OS) je server pošle v jazyce z
Nastavení přeložená stejným slovníkem (`src/texty.js#prekladac` nad `public/js/texty-serveru.js`).

`state.host.system` je `macos` | `windows` | `linux` (`src/platform.js#SYSTEM`). Stejná hodnota je
v `<html data-system>` už při vydání `index.html`, aby rozhraní od prvního vykreslení psalo „tento
Mac“ a ⌘, nebo „tento počítač“ a Ctrl (`public/js/system.js`).

## Typy

### UpdateState (`state.updates`, událost `updates`)

`{ status, currentVersion, checkedAt, latestVersion, asset, downloaded, error }`.

- `status`: `checking` | `current` | `available` | `downloaded` | `unsupported` | `error` | `disabled`.
- `current` je možné jen po platné odpovědi GitHubu se stejnou nebo nižší verzí; při selhání je vždy `error`.
- `asset` je jen `{ name, url, size, sha256 }` pro přesnou kombinaci verze, systému a architektury. `url` musí být oficiální GitHub release download URL, `sha256` je otisk, který GitHub u přílohy zveřejňuje (`digest: "sha256:…"`). Příloha bez otisku se nenabízí (stav `unsupported`); stažený obsah s jiným otiskem se odmítne a na disk se neuloží.
- `downloaded` je jen lokální metadata vlastního souboru. Účty, telefony ani vzdálený přístup tento blok nezískají.
- `settings.updateMode` je `manual` (výchozí) | `automatic`. Automatický režim stáhne ověřený balíček, ale instalaci nikdy nespustí ani aplikaci sám nenahradí.

### Detekce (`state.detekce`, událost `detekce`)

`{ nove: Nastroj[], moje: Nastroj[], ignorovane: Nastroj[], videne: string[] }`. `Nastroj` =
`{ id, name, provider, druh, popis, vidim, umiCist, overeno, sledovano, bezi, beziOd, poprve, naposledy, stav }`.
`id` je z katalogu `src/connectors/processes.js#RUNTIMES`; `druh` je `aplikace` | `terminal` |
`terminal-aplikace` | `editor` | `prohlizec` | `webova-aplikace` | `lokalni-model`. `beziOd` je čas startu
procesu (ms, 0 = neběží), `stav` je `novy` | `pridany` | `ignorovany` | `znamy`. `videne` = id všech
nástrojů, které tu kdy běžely. V `data.json` (`nastroje`) leží jen `{ poprve, naposledy, stav, pridano? }`
pod id z katalogu – žádné cesty, příkazy ani obsah. `Runtime` nese navíc `druh`, `popis`, `konektory`,
`overeno` z katalogu.

### UcetStatus (`state.ucet`, událost `ucet`)

`{ stav: 'nenastaveno' | 'odhlaseno' | 'overuji' | 'prihlaseno' | 'nedostupne', ceka: boolean, jmeno, email, foto: string, chyba, trvale: boolean, sync: { zapnuto, posledni, chyba, odeslano, zarizeni: boolean, volbaCeka: boolean } }`. Tokeny nikdy. Mimo tento Mac jen `{ stav }`. `nedostupne` = uložené přihlášení se nepodařilo ověřit (síť, přetížený server, zamčená Klíčenka), ne odhlášení; jméno, e-mail a fotka jsou i v tomto stavu (uložené na Macu). `foto` = otisk profilové fotky (16 hex znaků) nebo `''`; obrázek je na `/api/ucet/foto?v=<foto>`. `trvale` = obnovovací token je v Klíčence. `sync.zarizeni` = tento počítač je v účtu založený (bez něj se nic nezapíše); `sync.volbaCeka` = zapnutí z tohoto počítače, které účet ještě nemá.

```ts
type Status = 'needs_input' | 'limited' | 'working' | 'waiting' | 'idle' | 'archived';
type Provider = 'anthropic' | 'openai' | 'google' | 'github' | 'microsoft' | 'cursor' | 'perplexity' | 'xai' | 'alibaba' | 'local' | 'other';

interface SessionSummary {
  id: string;                 // "<connector>:<localId>"
  connector: string;          // claude-code | codex | cursor | copilot-cli | vscode-copilot | gemini-cli | qwen-code | web
  provider: Provider;
  app: string;                // lidský název aplikace, např. "Codex · aplikace"
  source: 'local' | 'web' | 'desktop-cache';
  parentId: string | null;    // pomocné vlákno (automatická kontrola, pomocný agent) → ID rodičovské konverzace; mimo seznamy a počty agentů, tokeny se počítají
  subagent: { kind: 'review' | 'agent' | 'other'; label: string } | null;
  taskName: string;           // plánovaná úloha ze značky <scheduled-task>; spuštění téže úlohy jsou v seznamu agentů jedním řádkem
  title: string;              // název vlákna → první skutečné zadání → „Plánovaná úloha · <název>“ / popis pomocného vlákna → název složky; nejvýš 100 znaků, delší zkrácený na hranici slova s „…“
  fullTitle: string;          // celý název (nejvýš 400 znaků) pro bublinu nad zkráceným textem; '' když title zkrácený není
  cwd: string; project: string; model: string; branch: string;
  status: Status;
  reason: string;             // důvod stavu (co agent dělá / co potřebuje)
  stale: boolean;             // tah nebyl ukončen, ale dlouho se nic neděje (nehlásí „dokončeno“)
  done: boolean;              // agent skutečně doběhl: odpověděl a tah nebyl stale; jen tehdy smí UI říct „hotovo“
  open: { id: 'app' | 'terminal' | 'folder'; label: string }[];  // dostupné akce otevření (podle nainstalovaných aplikací)
  startedAt: number; lastAt: number;   // ms
  turns: number;
  tokens: { input: number; output: number; cacheWrite: number; cacheRead: number };
  hourly: Record<string, number>;      // "2026-09-10T18" (UTC hodina) → tokeny (vstup + výstup)
  hourlyUsage: Record<string, Record<string, [number, number, number, number, number]>>;
                                       // UTC hodina → model → [vstup, výstup, čtení cache, zápis cache 5 min, zápis cache 1 h];
                                       // jen zdroje, které tokeny hlásí přes model.js#addTokens; ořez jako u hourly
                                       // (odhad ceny přes API počítá jen tokeny v období a každý model svou cenou)
  spans: [number, number][];           // úseky aktivity za 24 h (ms)
  progress: { done: number; total: number; current: string } | null;
  activity: string;                    // jen když working
  turnStartedAt: number; turnSteps: number;  // jen když working
  lastPrompt: string;
  pending: { kind: 'permission' | 'question' | 'plan'; text: string; at: number; source: string } | null;
  limit: { reached: boolean; text: string; label?: string; at: number; resetsAt: number | null } | null;  // text = surová hláška nástroje; label = rozpoznaný druh limitu (Claude Code), z něj a z resetsAt skládá deriveStatus důvod „{druh} vyčerpán · obnoví se {čas}“
  resume: string | null;      // příkaz pro Terminál
  url: string | null;         // webová konverzace
  exactUrl?: string;          // vzdálený Claude Code: URL stejné relace ověřená párovaným rozšířením
  hooked: boolean;
  hookHealth: 'linked' | 'before' | 'silent' | 'unknown' | 'pending' | null; // jen aktivní konverzace Claude Code CLI se zapnutým propojením, jinak null; význam v docs/CONNECTORS.md (Zdraví propojení)
  observation?: { at: number; source?: 'desktop-cache' | 'claude-account'; transcriptThrough: number; partial: true; transcriptIssue?: string }; // remote Claude: query observation time, available cached transcript boundary, optional read error; never complete usage
  transcriptSeq: number;
}

interface TranscriptEntry { seq: number; at: number; role: 'user' | 'assistant' | 'tool' | 'result' | 'system' | 'error'; text: string; tool?: string; status?: 'ok' | 'error'; questions?: { question: string; options: string[] }[] }
// questions = otázka agenta (Claude Code AskUserQuestion) i s popisky nabízených možností, max. 4 otázky
// po 8 možnostech, oříznuté. `text` dál nese samotná znění otázek (hledání, starší klienti).

interface Limit { id: string; provider: Provider; app: string; label: string; usedPercent: number | null; windowMinutes: number | null; resetsAt: number | null; reached: boolean; plan: string | null; text: string; at: number; source?: 'statusline' | 'desktop-usage' | 'transcript-quota' | 'plan-history' | string; overage?: 'on' | 'off' | null }
// resetsAt = přesný čas obnovy od zdroje. Živý přehled neukazuje měření starší než 30 minut
// (výjimka: 'transcript-quota' – odmítnutí 429 z přepisu Claude Code platí do svého resetsAt).
// 'plan-history' (historie Claude Desktopu) je živá jen do 30 minut a jen bez čerstvého přesného
// měření téhož okna; resetsAt je vždy null a nedopočítává se. overage = dokupované využití podle
// `quotaLimits` (jen když ho pole výslovně uvádí).

interface CreditRecord { id: string; provider: Provider; app: string; label: string; balance: number; unlimited: boolean; at: number; history: { at: number; balance: number }[] }

interface Alert {
  id: string; key: string; at: number; read: boolean; level: 'action' | 'critical' | 'warning' | 'info';
  kind: 'needs_input' | 'failed' | 'limit' | 'limit_near' | 'limit_reset' | 'budget' | 'done' | 'test' | 'system' | 'digest' | 'novy-nastroj';
  title: string; body: string; sessionId?: string;
  limitId?: string;                  // upozornění na limit účtu (ne konverzace) – souhrn podle něj pozná, jestli pořád platí
  muted?: 'quiet' | 'burst';         // uloženo a počítá se do nepřečtených, ale oznámení ani bublina nepřišly (noční ticho / náraz)
  digested?: true;                   // ztlumené upozornění už prošlo souhrnem
  digest?: 'quiet' | 'burst';        // jen kind 'digest': souhrn po nočním tichu, nebo po nárazu
  count?: number;                    // jen kind 'digest': kolik věcí souhrn nese
  nastroj?: string;                  // jen kind 'novy-nastroj': id z katalogu; oznámení systému posílá detekce souhrnně za dávku
  route?: string;                    // jen kind 'digest': kam vede klik („#/agent/…“, „#/agenti?stav=needs_input“, „#/utrata“, „#/prehled“, „#/upozorneni“)
}
// Pravidla souhrnu (src/alerts.js): do souhrnu patří jen ztlumené upozornění, které pořád platí –
// konverzace je pořád ve stejném stavu, limit pořád vyčerpaný, rozpočet ve stejném měsíci – a není
// přečtené ani starší než 24 h. Každá věc (konverzace, limit, rozpočet) se počítá jednou.

interface LedgerEntry { id: string; service: string; kind: 'subscription' | 'extra' | 'credits' | 'api'; amount: number; currency: 'CZK' | 'USD' | 'EUR'; date: string; recurring: 'monthly' | null; endDate: string | null; note: string; account: string /* volitelný název účtu/licence, jen subscription */; createdAt: number }

interface SpendPayload {
  currency: string; monthKey: string;               // "2026-09" – místní kalendářní měsíc
  month: { key: string; total: number /* pouze Admin API */; auto: number /* shodné s total */; services: Record<string, number>; kinds: Record<string, number> };
  months: typeof month[];                            // posledních 6 měsíců
  recurring: number; forecast: number;
  budgets: { scope: string; label: string; spent: number; budget: number; pct: number }[];
  ledger: LedgerEntry[];               // starší ruční záznamy, pouze historie a CSV
  billing: { connected: boolean; at: number | null; failed: { id: 'openai-admin' | 'anthropic-admin'; detail: string }[] }; // connected = alespoň jeden úspěšně načtený Admin API zdroj; failed = zdroje s klíčem, jejichž náklady se nepodařilo načíst (součet je bez nich neúplný)
  budgetsConfig: { total: number; services: Record<string, number> };
  rates: Record<string, number>;                     // Kč za 1 jednotku měny
  rateInfo: { source: 'cnb' | 'manual' | 'default'; date: string | null /* RRRR-MM-DD lístku ČNB */; live: object | null };
  // Dodavatelské denní částky si drží zlomky centu až do součtu a převodu měny.
  // Automatické položky Admin API sečtené po měsíci a službě (jen měsíce z `months`), seřazené od
  // nejnovějšího. Dny jsou UTC dny dodavatele. Součet `converted` za měsíc = `month.auto`.
  automatic: Array<{ month: string; service: string; kind: 'api'; currency: string; amount: number; converted: number /* v `currency` aplikace */; days: number; from: string; to: string;
    // Od 0.34.0: rozpad téhož měsíce a služby po modelech (Admin API seskupené podle modelu/popisu).
    // Nejdražší první, `model: null` (náklad bez modelu – nástroje, úložiště) vždy poslední; prázdné
    // pole, když rozpad není. Součet `amount` = `amount` řádku (± zaokrouhlení na centy).
    // `tokens` jsou tokeny CELÉ ORGANIZACE z Admin API, ne tokeny z přepisů – nikdy je nesčítej se
    // `sessions[].tokens` ani s částkou. `tokens: null` = spotřebu se nepodařilo zjistit (ne nula).
    // OpenAI `input` zahrnuje cached vstup; Anthropic `input` je nekešovaný a `cached` = čtení + zápis mezipaměti.
    models: Array<{ model: string | null; amount: number; converted: number; tokens: { input: number; output: number; cached: number } | null }>;
  }>;
  subscriptions: Array<{
    service: string; plan: string; label: string; detected: true; accountId: string | null;
    free: boolean; since: string | null; observedAt: number | null; evidence: string;
  }>;
  // Účty zjištěné z přihlášených lokálních nástrojů. id je SHA-256 otisk ID dodavatele
  // zkrácený na 16 hex znaků; e-mail, jméno, původní ID ani token nejsou součástí payloadu.
  // active=false je jen historie posledního pozorování, bez aktuálních čísel.
  providerAccounts: Array<{ id: string | null; provider: 'anthropic' | 'openai'; service: string;
    plan: string | null; planLabel: string | null; active: boolean; state?: 'signed_out' | 'unavailable';
    observedAt: number | null; limits: Array<{ key: string; label: string;
      primary: { usedPercent: number; windowMinutes: number | null; resetsAt: number | null } | null;
      secondary: { usedPercent: number; windowMinutes: number | null; resetsAt: number | null } | null }>;
    credits: number | null }>;
  services: Record<string, { label: string; provider: Provider }>; kinds: Record<string, string>; currencies: string[];
}

// subscriptions[].observedAt = čas posledního ověření zdroje plánu.
// Claude musí nejprve projít aktuálním `claude auth status --json` pro každý nalezený profil;
// účtový soubor se znovu načte při změně a pojistně každé 2 minuty. Starý soubor po odhlášení plán nevytvoří.
// ChatGPT na Útratě pochází z jediné aktuální odpovědi `account/rateLimits/read` oficiálního
// Codex app-serveru: ID účtu, plán, limity a kredity se neskládají ze starých přepisů. Když
// dotaz selže nebo vrátí odpověď bez accountId, aktuální profil ani plán se netvrdí. Claude
// vyžaduje aktuální `claude auth status --json` v každém nalezeném CLAUDE_CONFIG_DIR.
// plan/label nikdy neurčují zaplacenou částku. Ruční
// zápisy z ledgeru nikdy nevytvoří položku v subscriptions ani cenu u rozpoznaného plánu.
// Do aktivních součtů, grafů, prognózy, rozpočtů a týmové synchronizace vstupují pouze
// ověřené API položky. Starší ruční řádky z `ledger` zůstávají odděleně v historii a CSV.
// Když `billing.connected` není true, UI nulu nevydává za ověřené náklady.
// Převod všech měsíců jde aktuálním kurzem
// (`rateInfo`), historické kurzy aplikace nemá. `default` = orientační výchozí kurz.
// integrations.cloud[id] = { state, detail, at, source, tokens: Record<den, …> | null, tokensError: string | null }
// – `tokens: null` znamená „spotřebu se nepodařilo zjistit“ (důvod v `tokensError`), nikdy „nula“.
// Po každé obnově Admin API přijdou události `spend` i `integrations` (od 0.34.0). Statistiky z
// `integrations.cloud[id].tokens` ukazují pod grafem samostatný řádek „Organizace přes API“ (7/14/30
// UTC dnů, jen připojení dodavatelé) – nikdy ho nepřičítají do grafu ani KPI tokenů z přepisů.

interface Notifications {
  needsInput: boolean; limits: boolean; limitReset: boolean; budget: boolean; done: boolean; doneMinSeconds: number; native: boolean; browser: boolean;
  quietHours: boolean;               // noční ticho, výchozí false (i u starého data.json bez tohoto pole)
  quietFrom: string; quietTo: string; // "HH:MM", místní čas počítače, výchozí "22:00" a "07:00"; začátek za koncem = přes půlnoc
}
// PUT /api/settings odmítne (422) čas v jiném tvaru než HH:MM a stejný začátek a konec ticha –
// nešlo by poznat, jestli má jít o prázdný rozsah, nebo o celý den. Kontrola ticha proběhne dřív, než
// se cokoli uloží, takže takový požadavek nezmění ani ostatní pole.

// SessionSummary navíc (0.5.0):
//   projectId: string | null;
//   projectSource: 'manual' | 'folder' | 'none' | null;   // none = záměrně mimo projekty
//   chat?: { available: boolean };                        // jen connector 'local-chat'

interface Project { id: string; name: string; color: string; description: string; notes: string; folders: string[]; archived: boolean; createdAt: number; updatedAt: number }
interface ProjectSnapshot { id: string; projectId: string; title: string; app: string; provider: Provider; connector: string; source: string; model: string; cwd: string; url: string; resume: string; startedAt: number; lastAt: number; turns: number; tokens: { input: number; output: number; cacheWrite: number } }
// U Claude Desktop · vzdálený Code se url ukládá pouze pro ověřenou kartu; exactUrl nese její původ i při opětovném načtení snímku.
interface ProjectsPayload { items: Project[]; assignments: Record<string, string>; snapshots: Record<string, ProjectSnapshot>; colors: string[]; limits: { name: number; description: number; notes: number; folders: number; assign: number } }

interface LaunchTarget { id: string; label: string; logo: string; provider: Provider; group: 'agent' | 'local' | 'web'; modes: LaunchMode[]; projectModes: LaunchMode[]; permissions?: Record<string, string>; sandboxes?: Record<string, string>; models?: string[]; note: string; beta?: boolean; prefill?: boolean }
type LaunchMode = 'terminal' | 'background' | 'app' | 'web' | 'local';
interface LaunchPayload { targets: LaunchTarget[]; modes: Record<LaunchMode, string>; openMode: 'exec' | 'dry' | 'off' }
interface LanStatus {
  enabled: boolean; listening: boolean; error: string; port: number;
  addresses: string[]; // privátní adresy Macu v domácí síti (10/8, 172.16/12, 192.168/16)
  url: string;
  tailscale: {
    enabled: boolean;      // přepínač „Přístup přes Tailscale"
    available: boolean;    // Mac má adresu v tailnetu, takže je co zapnout
    listening: boolean;    // listener na té adrese skutečně běží
    error: string;
    addresses: string[];   // jen IPv4 z rozsahu 100.64.0.0/10
    name: string;          // jméno v MagicDNS, prázdné když ho tailnet nemá
    url: string;           // adresa pro telefon: jméno má přednost před adresou
  };
  pin: { code: string; expiresAt: number } | null; // jen na Macu
  devices: { id: string; label: string; at: number }[]; // jen na Macu
}

interface Tunnel {
  id: 'tailscale' | 'cloudflared' | 'ngrok'; name: string; installed: boolean; running: boolean;
  url: string; remoteUrl: string; kind: 'privatni-sit' | 'verejny-tunel'; security: string; hint: string;
  // jen u tailscale:
  dnsName?: string; ips?: string[]; tailnet?: string;
  serve?: { running: boolean; unknown: boolean; url?: string }; // HTTPS přes „tailscale serve"; unknown = nezjištěno
}

interface LaunchRequest { agent: string; mode: LaunchMode; prompt: string /* max 20 000 */; cwd?: string; projectId?: string; permission?: 'plan' | 'acceptEdits'; sandbox?: 'read-only' | 'workspace-write'; model?: string }
interface Run { id: string; agent: string; label: string; cwd: string; prompt: string /* zkráceno */; sessionId: string | null; projectId: string | null; pid: number | null; status: 'running' | 'stopping' | 'done' | 'failed' | 'stopped'; exitCode: number | null; error: string; startedAt: number; endedAt: number | null }
interface LicenseStatus { valid: boolean; hasKey: boolean; plan: 'free' | 'pro' | 'team'; planLabel: string; reason?: string; expired?: boolean; maskedKey?: string; activatedAt?: number; license?: { id: string; name: string; email: string; plan: string; planLabel: string; seats: number; issuedAt: string; expiresAt: string | null }; paidFeatures: Record<string, string>; plans: Record<string, { label: string; rank: number }> }
```

## Vstup rozšíření (`POST /api/ingest/web`)

```json
{
  "site": "chatgpt | codex-web | claude-code-web | claude | gemini | mscopilot | perplexity | grok | qwen | github-copilot",
  "conversationId": "[A-Za-z0-9_.:-]{1,200}",
  "url": "https://…",
  "generating": true,
  "counts": { "user": 3, "assistant": 3 },
  "model": "volitelné",
  "needsInput": "volitelný text",
  "limit": "volitelný text hlášky o limitu",
  "nahrazuje": "volitelné zástupné ID karty tab-[a-z0-9]{1,16}, které tato konverzace nahrazuje"
}
```

`nahrazuje` posílá rozšíření v prvním hlášení konverzace, která právě dostala ID (předtím se hlásila
pod zástupným ID karty). Server záznam `web:<site>:<nahrazuje>` převede na skutečné ID a odebere
(`session:remove`). Jiný tvar nebo totéž ID se ignoruje.

`claude-code-web` (claude.ai/code) s `conversationId` tvaru `session_…`: zná-li tutéž relaci cache Claude
Desktopu (`claude-desktop-code:session_…`), hlášení nevytvoří webovou konverzaci, ale připojí se k ní
(`{ ok, id: "claude-desktop-code:session_…" }`) a případný záznam `web:claude-code-web:session_…`
odebere. Stav pak odvozuje `deriveStatus` z čerstvé karty (do 150 s od posledního hlášení), jinak z cache.

Rozšíření posílá spárované aplikaci na `127.0.0.1` také skutečný `title` a posledních nejvýš
60 viditelných `messages[{ role, text }]` (nejvýš 8 000 znaků na zprávu). Server validuje role a
délky a ukládá zprávy do lokálního přepisu. Do cloudu se název ani přepis neposílá. Pokud stránka
skutečný název nevystaví, karta výslovně řekne, že název zatím není dostupný; nikdy neukazuje
ID konverzace jako název. Přepis webové služby je omezen tím, co prohlížeč právě vykreslil.

## Trvalá data `~/.agenteeq/data.json`

`settings.welcomeCompleted` je samostatný boolean pro šestikrokový úvod (výchozí false). `settings.appearance` je `light` (výchozí), `dark` nebo `system`; ovlivňuje jen vzhled na tomto Macu. `onboardingDismissed` řídí existující checklist napojení. Dokončení úvodu nemění napojení ani souhlas s hooky. `integrations.desktop` označuje nativní obal; desktop nepovolí instalaci soupeřícího CLI LaunchAgentu přes API (422). `integrations.extension` je `{ state: 'missing' | 'ready' | 'active' | 'quiet', pairedAt, seenAt, version, expectedVersion, outdated, repair, path, sites, obchod }`; spárované je jen rozšíření s platným tokenem instalace. `obchod` je adresa rozšíření v Chrome Web Store, dokud tam není, prázdný řetězec. `repair: true` znamená rozšíření spárované před 0.25.0 (se sdíleným tokenem hooků), které je potřeba spárovat znovu.

`integrations.claudeAuth` je `{ loggedIn: true | false | null, checkedAt: Unix ms }` z posledního `claude auth status --json`. `null` znamená, že se stav nepodařilo ověřit (nikdy neznamená odhlášení). Stav se znovu čte při startu, po napojení a každé 2 minuty; při změně přijde událost `integrations`. Rozhraní ukazuje výslovně odhlášení jen do 5 minut od úspěšného dotazu. `claudeHooks` popisuje nainstalované lokální hooky a stavový řádek, nikoli přihlášení k účtu: `{ installed, partial, current, funguje, inlineToken, events, statusLine, path, error?, since: Unix ms | null, sinceExact: boolean }`. `current` znamená, že příkazy odkazují na soubor s hlavičkami této datové složky a ten nese platný token; `inlineToken: true` = některý příkaz Agenteeq má token přímo v sobě (zápis z verze do 0.46), funguje dál, ale Nastavení nabídne obnovu. `funguje` = události i limity dorazí (aktuální zápis, nebo starý s platným tokenem); podle něj Přehled a limity poznají, že propojení je zapnuté, i když ho Nastavení nabízí obnovit. `since` je čas zapnutí propojení; `sinceExact: false` znamená, že propojení nezapnul Agenteeq (ručně nebo starší verze) a `since` je jen chvíle, kdy ho Agenteeq poprvé viděl. Ani přihlášení samo o sobě nedává čerstvé limity: čísla vyžadují aktuální měření z podporovaného zdroje.

`{ version: 1, ingestToken, extensionPairing?: { code, expiresAt } | null, extension: { pairedAt, seenAt, version }, extensionInstallations: [{ id, origin, tokenHash /* sha256, nikdy token */, pairedAt }] /* max 5 */, claudeHooks: { od, presne } | null /* čas zapnutí propojení s Claude Code */, settings (+ onboardingDismissed), spend: { currency, rates, budgets, ledger }, providerAccounts: [{ id, provider, service, plan, seenAt }] /* max 24; bez osobních údajů a tokenů */, alerts (max 300), alertKeys (deduplikace, TTL 60 dní), credits, projects: { items, assignments, snapshots (max 3000) }, license: { key, activatedAt } | null, usage: { launches } }` – zapisováno atomicky s právy 0600. Snímky konverzací v projektech se při živé práci ukládají s odstupem 15 s.

Pomocník: `settings.pomocnik: { zobrazit, model }` (obojí výchozí true) – plovoucí tlačítko a formulování odpovědí lokálním modelem přes Ollamu.

Upozornění na telefon: `push: { vapid: { publicKey, privateJwk } | null, odbery: [{ id, endpoint, keys: { p256dh, auth }, nazev, zarizeni, vytvoreno, naposledyOk, chyba }] /* max 10 */ }` (`src/push.js`). Klíč VAPID vznikne při prvním dotazu. Odběr bez spárovaného zařízení (`zarizeni` mimo `lanDevices`) se při dalším použití smaže.

Historie Statistik: `~/.agenteeq/historie.json` (`src/historie.js`) – `{ verze: 1, od: 'YYYY-MM-DD', dny: { 'YYYY-MM-DD': { tokeny, poskytovatele, aplikace, modely, slozky, slozkyKonverzace, hodiny, konverzace, zadani, barvy } } }`. Jen součty (vstup + výstup) po místních dnech, nejvýš 400 dní; žádné přepisy, názvy ani ID konverzací. Dny uvnitř okna `windowDays` se přepočítávají z živých konverzací, starší jsou zmrazené. `od` = první den s úplnými daty; dřívější dny se nedopočítávají. Čte ji `GET /api/historie` (dotaz zároveň přepočítá dny v okně).

Další soubory: `~/.agenteeq/prompts/<uuid>.txt` (zadání pro Terminál, 0600, mazání po 24 h), `~/.agenteeq/runs/<id>.log` (výstup běhů na pozadí, 0600).
