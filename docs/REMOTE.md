# Přístup z telefonu a rozhraní na webu

Agenteeq je nástroj k počítači. Telefon ho otevře jen ve **stejné Wi-Fi**: v Nastavení → Otevřít na
telefonu zapneš přístup z domácí sítě a naskenuješ jednorázový QR kód (`docs/SECURITY.md`). Mimo
domácí síť přístup není. Tailscale a rady k tunelům byly odstraněné ve verzi 0.47.12 (rozhodnutí
vlastníka 22. 12. 2026). Požadavek přes proxy nebo tunel server vždy odmítne.

## Dostupnost hostitele

Zavření okna červeným tlačítkem na macOS ponechá aplikaci a server běžet. Cmd+Q server ukončí. Uspaný nebo vypnutý Mac data neposkytne. Desktop a CLI LaunchAgent nespouštěj současně na stejném portu.

Po startu a každých 30 sekund aplikace obnovuje povolený listener. Odebrání zařízení ukončí jeho aktivní SSE stream. Obnova připojení neznamená probuzení počítače.

## Instalace na plochu telefonu (PWA)

Vyžaduje HTTPS s platným certifikátem. Přístup z domácí sítě jede po `http://`, takže v prohlížeči
telefonu funguje normálně, ale na plochu ho uložit ani zapnout upozornění nejde.

## Rozhraní na webu (statická kopie)

Samotné rozhraní – `public/` – jsou jen statické soubory a dají se nahrát kamkoli (Vercel,
Netlify, vlastní webhosting). **Server tím nevzniká.**

Na našem vlastním webu leží rozhraní na **`/app`**; v kořeni je landing page (`site/`).
Skládá to `scripts/build-site.mjs` do `dist/web` a při té příležitosti přepíše manifest PWA
i `sw.js`, aby instalace na plochu otevřela rozhraní, ne marketingovou stránku. Taková stránka nemá odkud brát data:
`/api/*` na ní vrací 404 a `127.0.0.1` je na telefonu sám telefon, ne Mac.

Proto se při startu jednou zeptáme na `/api/health` (`jeStatickaKopie()` v
`public/js/connect.js`):

- **Odpoví Agenteeq** → načte se aplikace jako vždycky.
- **Odpoví 404 nebo něco jiného** → ukáže se rozcestník s ukázkou a instrukcí naskenovat QR
  v aplikaci na Macu. Ruční zadávání ani kopírování adresy či párovacího kódu se nenabízí.
  Po naskenování se telefon otevře na Macu a dokončí párování automaticky.
- **Spadne samotné spojení** (server neodpovídá) → to je výpadek vlastního Agenteeq, ne cizí
  hosting: zůstává karta „server neběží“ a čekání na návrat.

Síťová adresa je interní součást QR a přenosu; rozhraní ji uživateli nenabízí jako způsob párování.

Statická kopie tedy nic neukládá ani nepřeposílá; skutečné připojení začíná jen QR z Macu.

Druhé dveře jsou **účet Agenteeq** (`/app?ucet`, `docs/ACCOUNTS.md`): po přihlášení přes Google
ukáže souhrny, které do účtu poslal Mac se zapnutou synchronizací – i když je Mac vypnutý.
Jen čísla, žádné konverzace.

### Ukázka pro prohlídku na webu (`/app?ukazka`)

Jediná výjimka z rozcestníku: s parametrem `?ukazka` načte statická kopie místo serveru snímek
smyšlených dat `/ukazka/data.json` (`public/js/ukazka.js`) a rozhraní běží nad ním. Landing page
ji už nevkládá: vložená stránka si na iOS nechávala dotyk a blokovala posouvání webu, a celé
rozhraní i se spodní lištou nepatří do marketingové prohlídky. Web místo toho ukazuje výřezy
(`site/detail/`, viz `docs/SHOWCASE.md`); `/app?ukazka` zůstává k samostatnému otevření.

- **Data** sestaví `scripts/ukazka-data.mjs` při každém `npm run build:site` ze stejné ukázkové
  scény jako snímky (`scripts/demo-fixture.mjs`): odpovědi `/api/state` a
  `/api/usage/claude?days=90`, vzhled `system`. Cesty stroje, na kterém se web sestavuje, se
  nahradí cestami ukázkového profilu; kdyby nějaká nahrazení unikla, sestavení spadne. Časy se
  u návštěvníka posunou na „teď“, kalendářní data (měsíc útraty) zůstávají z doby sestavení.
- **Nic se neukládá a nikam se neposílá.** `request()` v `public/js/api.js` odpovídá jen čtením
  ze snímku; zápis vrátí 403, neznámá cesta 404, stream jen jednou ohlásí „připojeno“. Na síť
  se ukázka neptá.
- **Jen na webu.** Na Macu (`jeStatickaKopie()` je nepravda) se `?ukazka` ignoruje. Když se data
  nenačtou, ukáže se obyčejný rozcestník.
- **Ve vloženém rámu** (`window.parent !== window`) nástup obrazovky stojí, dokud ho rodič
  nepustí zprávou `agenteeq:prehraj`, a hotové vykreslení ohlásí `agenteeq:ukazka-pripravena`
  jen vlastnímu původu. Landing page to dnes nepoužívá.

## Proč Agenteeq nemá vlastní server v cloudu

Agenteeq čte přepisy práce s AI agenty – kód, klientská data, prompty (`docs/SECURITY.md`).
Poslat je na server, který nevlastníš a nekontroluješ, je přesně to riziko, kterému se má
produkt vyhnout. Proto je **local-first**: přepisy zůstávají na Macu, žádná telemetrie,
žádná analytika a účet u Agenteeq je volitelný (dostane jen souhrnná čísla, `docs/ACCOUNTS.md`).

I vlastní telefon dostane jen **souhrny**: stav agentů, názvy, poslední zadání, aktivitu, tokeny,
limity a útratu. Celý přepis konverzace a výstup agentů spuštěných na pozadí zůstávají jen na
hostiteli (od 5. 10. 2026, `src/remote-scope.js`) – ztracený nebo ukradený spárovaný telefon
tak obsah práce nevyzradí.
