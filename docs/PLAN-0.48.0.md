# Plán 0.48.0 – spolehlivý přehled na celý den

**Založeno 22. 12. 2026.** Cíl: vývojář nechá Agenteeq celý den otevřený, věří každému stavu a k agentovi, který ho potřebuje, se dostane jedním klikem. Pořadí je podle dopadu. Hotové části vycházejí průběžně jako Preview řady 0.47; 0.48.0 vyjde, až budou splněná všechna povinná kritéria.

## Povinné

### 1. Žádný běžící agent nechybí a stav je pravda
- [x] Codex Cloud hlásí skutečný důvod, když seznam úloh není dostupný, a dokončenou úlohu jako hotovou (0.47.10).
- [x] Každý konektor má test pro všechny stavy, které jeho data nesou: pracuje, čeká na tebe, hotovo, selhalo, limit, nezjištěno (projito 23. 12. 2026; chyběl jen Cursor, doplněno v `test/cursor-stavy.test.mjs`. Selhání a limit u Cursoru a aplikace ChatGPT data nenesou, proto se netvrdí).
- [x] Zastaralý údaj je vždy označený časem; výpadek zdroje se nikdy neukáže jako „nic neběží“ (0.47.11: Přehled, lišta i rozšíření berou totéž z `coNevim`; 0.47.12: i ChatGPT, Gemini, Qwen, Copilot a složka Cursoru).
- [x] Tatáž konverzace viděná ze dvou zdrojů (místní, cloud, web) je v seznamu jednou.

### 2. Jedním klikem na správné místo
- [x] Přepnutí do aplikace, ve které agent běží; v Terminálu a iTermu do panelu (0.47.10, Beta).
- [ ] Přepnutí na panel potvrzené na skutečném Macu.
- [x] Upozornění a ikona v liště vedou do detailu čekajícího agenta, rozšíření rovnou tam, kam tlačítko v detailu; stejně na Macu i na Windows (0.47.12, překlad ověřuje CI, klik na skutečném zařízení neověřen).
- [x] Windows: přepnutí do okna běžícího agenta, nebo pravdivé vysvětlení, proč to nejde (0.47.12: čekající agent řekne, kde odpovědět, místo aby nabídl jen složku; přepnutí do okna zatím není).

### 3. Víc účtů bez míchání
- [x] Konverzace pokračuje pod svou licencí; přepnutí účtu nepřepíše historii (0.47.10).
- [x] Filtr agentů podle účtu; limity každého účtu zvlášť jsou v Útratě.
- [x] Zátěžový test: 20 běhů, 3 účty, změna přihlášení a výpadek ověření uprostřed (`test/claude-profil.test.mjs`).

### 4. Plynulost
- [x] Živá událost rozebírá jen změněné řádky (0.47.10, #401).
- [ ] 40 agentů a změna každou vteřinu: žádná úloha hlavního vlákna nad 100 ms při 4× zpomaleném procesoru (22. 12. 2026: 227–257 ms v 0.47.10, 165–189 ms v 0.47.11). 23. 12. 2026, tři verze střídavě ve stejných podmínkách: bez překreslování robotů klesl součet dlouhých úloh při změně 25 agentů naráz o 42 % na Agentech a o 55 % na Přehledu, při změně jednoho o 7 % a 29 %. Cíl splněný není (nejdelší úloha 160–230 ms); zbytek je přepočet stylů a rozvržení při přesunu karet. Vyzkoušeno bez měřitelného přínosu: `contain: layout style` na kartách a měření poloh jen při změně pořadí.

### 5. Bezpečnost
- [x] Audit místního serveru, vzdáleného přístupu, tunelů, aktualizací a párování rozšíření (22. 12. 2026, čtením kódu): žádná díra, jeden drobný nález s opravou a testem (párovací kód s diakritikou končil chybou 500 místo 401).

## Mimo 0.48.0
Placená verze a právní podklady (#232, #229), notarizace, publikace v Chrome Web Store (#172). Čekají na rozhodnutí nebo přístupy vlastníka a vývoj aplikace neblokují.

## Vydání
Zelené CI, audit všech osmi příloh, Preview, potom Stable. Co nebylo ověřené na skutečném zařízení, je v `docs/CONNECTORS.md` označené jako Beta.
