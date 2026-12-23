// Co je nového – lidsky, česky, z pohledu uživatele. Každé vydání sem MUSÍ přidat záznam
// (hlídá test/whats-new.test.mjs), jinak uživatel neví, co se v aplikaci změnilo.
// `en` nese totéž anglicky (věcně podle CHANGELOG.md, se stejným počtem bodů); v angličtině
// rozhraní se ukazuje místo češtiny (public/js/whats-new.js).
export const RELEASES = [
  {
    version: '0.47.12', date: '2026-12-23', title: 'Jedním klikem k agentovi',
    items: [
      'Klik na ikonu v liště otevře agenta, který na tebe čeká.',
      'Klik na oznámení se neztratí, ani když se okno teprve načítá.',
      'Když nejde zjistit stav ChatGPT, Gemini, Qwen nebo Copilota, Přehled to řekne.',
      'Přehled a Agenti jsou plynulejší, roboti se při změně nekreslí znovu.',
      'Gemini, Qwen a Copilot: agent uprostřed dlouhého příkazu už nevypadá jako hotový.',
      'Cursor: vyřízené schválení a zastavený běh mají správný stav.',
      'Z Nastavení zmizel Tailscale i rady k tunelům. Agenteeq je pro práci u počítače.',
      'Telefon ve stejné Wi-Fi spáruješ QR kódem jako dřív.',
    ],
    en: {
      title: 'One click to your agent',
      items: [
        'Clicking the menu bar or tray icon opens the agent that is waiting for you.',
        'Clicking a notification works even while the window is still loading.',
        'When ChatGPT, Gemini, Qwen or Copilot status can’t be read, Overview says so.',
        'Overview and Agents are smoother; robots no longer redraw on every change.',
        'Gemini, Qwen and Copilot: an agent in the middle of a long command no longer looks finished.',
        'Cursor: handled approvals and stopped runs show the right status.',
        'Tailscale and the tunnel tips are gone from Settings. Agenteeq is made for work at your computer.',
        'You can still pair a phone on the same Wi-Fi with a QR code.',
      ],
    },
  },
  {
    version: '0.47.11', date: '2026-12-22', title: 'Plynulejší seznam, poctivější lišta',
    items: [
      'Seznam s mnoha agenty se při živých změnách zasekává o třetinu kratší dobu.',
      'Když se nepodaří zjistit, co běží, lišta ani rozšíření už netvrdí, že nikdo nepracuje.',
      'Když hledání nic nenajde, rada pod hláškou je vidět celá.',
      'U Qwen Code poznáš přerušenou práci a chybu.',
    ],
    en: {
      title: 'A smoother list, a more honest menu bar',
      items: [
        'With many agents, live changes now stall the list for about a third less time.',
        'When it can’t check what is running, the menu bar and the extension no longer claim that nobody is working.',
        'When search finds nothing, the tip below the message is fully visible.',
        'Interrupted and failed work is now recognised in Qwen Code.',
      ],
    },
  },
  {
    version: '0.47.10', date: '2026-12-22', title: 'Správné okno, správný účet',
    items: [
      'Klik u běžícího agenta tě přepne do okna, kde opravdu běží: Terminal, iTerm, Warp, VS Code a další. V Terminálu a iTermu rovnou do správného panelu.',
      'Máš-li víc licencí, konverzace vždy pokračuje pod tou, ze které je.',
      'Po přihlášení jiného účtu zůstanou starší konverzace u účtu, pod kterým běžely.',
      'U Codex Cloudu vidíš skutečný důvod, když nová verze Codexu seznam úloh nenabízí.',
      'Agenti GitHub Copilotu z aktuálního VS Code jsou zase vidět. Copilot a Gemini CLI už mezi dvěma kroky nehlásí „Hotovo“.',
      'Tatáž konverzace z cloudu, prohlížeče a počítače je v seznamu jednou. Agenty můžeš filtrovat podle účtu.',
      'Seznam agentů je při živých změnách plynulejší.',
    ],
    en: {
      title: 'The right window, the right account',
      items: [
        'Clicking a running agent takes you to the window it actually runs in: Terminal, iTerm, Warp, VS Code and more. In Terminal and iTerm it goes straight to the right tab.',
        'With more than one licence, a conversation always continues under the one it belongs to.',
        'After you sign in with another account, older conversations stay with the account they ran under.',
        'Codex Cloud shows the real reason when a newer Codex version does not offer the task list.',
        'GitHub Copilot agents from current VS Code are visible again. Copilot and Gemini CLI no longer report “Done” between two steps.',
        'The same conversation from the cloud, the browser and your computer appears once. You can filter agents by account.',
        'The agent list is smoother during live changes.',
      ],
    },
  },
  {
    version: '0.47.9', date: '2026-12-20', title: 'Aktualizace připravené na nové jméno',
    items: ['Aktualizace fungují dál i po přejmenování projektu – balíček se ověřuje stejně přísně (jméno, verze, velikost a otisk).'],
    en: { title: 'Updates ready for the new name', items: ['Updates keep working after the project is renamed – each package is still verified just as strictly (name, version, size and fingerprint).'] },
  },
  {
    version: '0.47.8', date: '2026-12-15', title: 'Pomocní agenti a úlohy Codexu',
    items: [
      'U agenta vidíš jeho pomocné agenty a stav každého z nich. Když tě potřebuje vnořený pomocník, ukáže se to na nadřazeném agentovi.',
      'Místní Codex ukazuje své úlohy v terminálu: běží, hotovo, nebo selhalo.',
      'Známé příkazy agenta vysvětlí krátká věta. Escape vysvětlivku zavře.',
    ],
    en: {
      title: 'Helper agents and Codex tasks',
      items: [
        'An agent now shows its helper agents and the status of each one. When a nested helper needs you, it shows on the parent agent.',
        'Local Codex shows its terminal tasks: running, done or failed.',
        'Known agent commands are explained in one short sentence. Escape closes the explanation.',
      ],
    },
  },
  {
    version: '0.47.7', date: '2026-11-15', title: 'Plastičtí roboti',
    items: ['Roboti se otáčejí jako plná tělesa s hloubkou: obličej je součástí hlavy, ruce i uši zůstávají vidět a stínování je plynulé.'],
    en: { title: 'Sculpted robots', items: ['Robots now turn as solid bodies with depth: the face is part of the head, arms and ears stay visible and the shading is smooth.'] },
  },
  {
    version: '0.47.6', date: '2026-11-15', title: 'Chat, který nezůstane viset',
    items: ['Nový chat v ChatGPT se po první odpovědi správně přejmenuje a dál aktualizuje.', 'Prohlídka aplikace je plynulá a nikdy nezakryje, o čem mluví.', 'Agenty si seřadíš – třeba od nejnovější aktivity.'],
    en: { title: 'Chats that don’t get stuck', items: ['A new ChatGPT chat now picks up its new name after the first reply and keeps updating.', 'The app tour moves smoothly and never covers what it is pointing at.', 'Sort your agents – for example by latest activity.'] },
  },
  {
    version: '0.47.5', date: '2026-11-15', title: 'Který účet Claude agent používá',
    items: ['Máš-li víc účtů Claude, detail agenta ukáže, pod kterým plánem a účtem běží. Agent druhého účtu se už nepřipíše tomu prvnímu.'],
    en: { title: 'Which Claude account an agent uses', items: ['With more than one Claude account, the agent detail shows which plan and account it runs on. An agent on your second account is no longer attributed to the first.'] },
  },
  {
    version: '0.47.4', date: '2026-11-15', title: 'Přesné upozornění u vzdáleného agenta',
    items: ['Když vzdálený agent Claude skončí chybou, upozornění to tak i řekne – už ne „spuštění selhalo“.'],
    en: { title: 'Accurate alert for remote agents', items: ['When a remote Claude agent ends with an error, the alert now says so – no more “start failed”.'] },
  },
  {
    version: '0.47.3', date: '2026-11-14', title: 'Prohlídka aplikace',
    items: ['Krátká prohlídka ti ukáže hlavní místa přímo v aplikaci. Znovu ji spustíš v Pomocníkovi nebo v Nastavení → Nápověda.'],
    en: { title: 'App tour', items: ['A short tour shows you the main places right in the app. Run it again from the Assistant or Settings → Help.'] },
  },
  {
    version: '0.47.2', date: '2026-11-14', title: 'Pomocník bez zátěže',
    items: ['Pomocník odpovídá okamžitě a nikdy nespouští jazykový model, takže počítač nezatěžuje.'],
    en: { title: 'A lightweight Assistant', items: ['The Assistant answers instantly and never runs a language model, so it doesn’t load your computer.'] },
  },
  {
    version: '0.47.1', date: '2026-11-14', title: 'Nízké karty projektu',
    items: ['Šablony podkladů jsou v jedné nabídce, takže karty v detailu projektu zůstanou nízké.'],
    en: { title: 'Compact project cards', items: ['Brief templates now sit in one menu, so the cards in the project detail stay compact.'] },
  },
  {
    version: '0.47.0', date: '2026-11-14', title: 'K čekajícímu agentovi jedním klikem',
    items: [
      'Vzdálený agent Claude má v detailu vždy tlačítko „Otevřít konverzaci“ – i když ho Agenteeq zná jen z Claude Desktopu.',
      'Dovednosti ukážou i tvoje vlastní příkazy a subagenty, příkazy Codexu a Gemini a dovednosti uložené v projektech.',
      'Pomocník rozumí víc otázkám – účtu Claude, obnově, exportu, selhaným agentům – a na „kdo na mě čeká“ dá odkazy rovnou na agenty.',
      'Karty v detailu projektu vyplní celou šířku a robot už nemává pořád dokola.',
    ],
    en: {
      title: 'One click to the agent that needs you',
      items: [
        'A remote Claude agent always has an “Open conversation” button in its detail – even when Agenteeq only knows it from Claude Desktop.',
        'Skills now also show your own commands and subagents, Codex and Gemini commands and skills stored in projects.',
        'The Assistant understands more – the Claude account, refresh, export, failed agents – and “who is waiting for me” links straight to the agents.',
        'Cards in the project detail fill the full width and the robot no longer waves non-stop.',
      ],
    },
  },
  {
    version: '0.46.99', date: '2026-11-14', title: 'Oprávnění jen na tvůj pokyn',
    items: [
      'Do Klíčenky macOS Agenteeq sahá až po tvém svolení – po startu se na nic neptá. Povolit i vypnout jde v Nastavení → Soukromí a bezpečnost.',
    ],
    en: {
      title: 'Permissions only when you ask',
      items: [
        'Agenteeq only touches the macOS Keychain after you allow it – nothing is asked at launch. Allow or turn it off in Settings → Privacy and security.',
      ],
    },
  },
  {
    version: '0.46.98', date: '2026-11-12', title: 'Rychlá obnova, žádné dotazy',
    items: [
      'Obnova je hotová za necelou sekundu – dřív trvala skoro tři.',
      'Agenteeq se už sám od sebe neptá na přístup ke Staženým souborům, Dokumentům ani Ploše.',
    ],
    en: {
      title: 'Fast refresh, no prompts',
      items: [
        'Refresh finishes in under a second – it used to take almost three.',
        'Agenteeq no longer asks on its own for access to your Downloads, Documents or Desktop.',
      ],
    },
  },
  {
    version: '0.46.97', date: '2026-11-11', title: 'Obnova řekne, co našla',
    items: [
      'Obnova teď aplikaci opravdu načte znovu, ověří i plány účtů a pak řekne, co se změnilo – rozepsaný text zůstane.',
      'Nastavení účtu už nežádá ruční načtení fotky z Googlu – fotka se načte sama, jinak zůstanou iniciály.',
    ],
    en: {
      title: 'Refresh tells you what it found',
      items: [
        'Refresh now truly reloads the app, re-checks account plans and then tells you what changed – your unsent text stays.',
        'Account settings no longer ask you to load your Google photo by hand – it loads on its own, otherwise your initials stay.',
      ],
    },
  },
  {
    version: '0.46.96', date: '2026-11-11', title: 'Zřetelná obnova',
    items: [
      'Při obnově celou aplikaci překryje barva značky a uprostřed je hlava robota – hned je vidět, že se načítají čerstvá data.',
    ],
    en: {
      title: 'Clearer refresh',
      items: [
        'While refreshing, the brand colour covers the whole app with the robot head in the middle – it is clear right away that fresh data is loading.',
      ],
    },
  },
  {
    version: '0.46.95', date: '2026-11-10', title: 'Živé limity každého účtu Claude',
    items: [
      'Útrata ukáže u každého účtu Claude jeho aktuální 5h a týdenní limit – přímo ze serveru Anthropicu, i když zrovna žádný agent neběží.',
    ],
    en: {
      title: 'Live limits for every Claude account',
      items: [
        'Spend shows each Claude account’s current 5-hour and weekly limit – straight from Anthropic’s server, even when no agent is running.',
      ],
    },
  },
  {
    version: '0.46.94', date: '2026-11-10', title: 'Plány všech účtů Claude',
    items: [
      'Útrata zná plán každého přihlášeného účtu Claude – načte ho živě ze serveru Anthropicu, i když používáš Claude Code jen v aplikaci Claude.',
      'Vzdálený agent Claude má v detailu tlačítko „Otevřít konverzaci“, které otevře přesně tu relaci.',
    ],
    en: {
      title: 'Plans of all Claude accounts',
      items: [
        'Spend now knows the plan of every signed-in Claude account – read live from Anthropic’s server, even if you only use Claude Code inside the Claude app.',
        'A remote Claude agent now has an “Open conversation” button in its details that opens exactly that session.',
      ],
    },
  },
  {
    version: '0.46.93', date: '2026-11-10', title: 'Popisky se zalomí, nic se neutne',
    items: [
      'Při zvětšeném písmu nebo řádkování se popisky zalomí na další řádek – nic se neschová za trojtečku.',
      'Citace ceníku v detailu projektu už nepřetéká z karty.',
    ],
    en: {
      title: 'Labels wrap instead of being cut',
      items: [
        'With larger text or line spacing, labels wrap to the next line – nothing hides behind an ellipsis.',
        'The pricing quote in project details no longer overflows its card.',
      ],
    },
  },
  {
    version: '0.46.92', date: '2026-11-09', title: 'Bez záseků s Claude Desktopem',
    items: [
      'Když běží Claude Desktop, Agenteeq už nečte celou jeho cache při každé změně – žádná zbytečná zátěž.',
      'Aplikace při startu nestahuje přehled novinek, načte ho až když je potřeba.',
    ],
    en: {
      title: 'No stutter with Claude Desktop',
      items: [
        'While Claude Desktop runs, Agenteeq no longer re-reads its whole cache on every change – no needless load.',
        'The app no longer downloads the release notes at start; it loads them only when needed.',
      ],
    },
  },
  {
    version: '0.46.91', date: '2026-11-08', title: 'Rychlý start a žádné dvojité karty',
    items: [
      'Aplikace se otevře výrazně rychleji – starší konverzace se dočtou na pozadí.',
      'Konverzace ze záložky Code v Claude Desktopu už nejsou vidět dvakrát.',
    ],
    en: {
      title: 'Fast start and no duplicate cards',
      items: [
        'The app opens much faster – older conversations load in the background.',
        'Conversations from the Code tab in Claude Desktop no longer appear twice.',
      ],
    },
  },
  {
    version: '0.46.90', date: '2026-11-08', title: 'Signál robota drží na anténě',
    items: [
      'Záře a vlnky, kterými robot volá „Potřebuje tebe“, už neujíždějí od špičky antény, když se robot nakloní.',
      'Robot s čepicí o volání nepřijde: schová se jen anténa, signál zůstane.',
    ],
    en: {
      title: 'The signal stays on the antenna',
      items: [
        'The glow and rings a robot uses to call "Needs you" no longer drift away from the antenna tip when the robot tilts.',
        'A robot wearing a hat keeps its call: only the antenna is hidden, the signal stays.',
      ],
    },
  },
  {
    version: '0.46.89', date: '2026-11-08', title: 'Doladění Projektů a Statistik',
    items: [
      'Návrhy složek v Projektech se vejdou celé, na stejné mřížce jako projekty.',
      'Ve Statistikách se popisek hodin skloňuje podle čísla.',
    ],
    en: {
      title: 'Projects and Statistics polish',
      items: [
        'Folder suggestions in Projects fit in full, on the same grid as projects.',
        'The hours caption in Statistics now agrees with the number.',
      ],
    },
  },
  {
    version: '0.46.88', date: '2026-11-08', title: 'Neuložené změny se neztratí',
    items: [
      'Okna se zavírají stejně – křížkem, Zrušit, Escapem i klepnutím vedle. S neuloženými změnami se nejdřív zeptají.',
      'Robot s telefonem ho drží viditelnou rukou.',
    ],
    en: {
      title: 'Unsaved changes are never lost',
      items: [
        'Dialogs close the same way – the ×, Cancel, Escape or a click outside. With unsaved changes they ask first.',
        'A robot on its phone now holds it with a visible hand.',
      ],
    },
  },
  {
    version: '0.46.87', date: '2026-10-30', title: 'Codex bez ztracených vláken a falešného dokončení',
    items: [
      'Seznam vláken Codexu načítá i další stránky. Konverzace za první stovkou už nepropadnou.',
      'Chyba zapsaná novým Codex SDK na konci tahu se nezamění za dokončenou práci. Nový tah předchozí chybu zruší a vyčerpaný limit zůstává samostatný stav.',
      'Automatická kontrola skutečného rozšíření ověřuje 11 webových služeb, přenos zpráv, změny stavu a obnovu po restartu aplikace.',
    ],
    en: { title: 'Codex threads stay visible and failed turns are not reported as done', items: [
      'The Codex thread index follows subsequent pages, so conversations beyond the first hundred are not omitted.',
      'An error recorded by the new Codex SDK at the end of a turn is not mistaken for completed work. A new turn clears the previous failure, and exhausted quota remains a separate state.',
      'An automated check uses the actual extension to verify 11 web services, message transport, state changes and recovery after an app restart.',
    ] },
  },
  {
    version: '0.46.86', date: '2026-10-28', title: 'Historická chyba není aktuální selhání',
    items: [
      'Stará chyba bez nového potvrzení se zobrazí jako neověřený stav. Novější odpověď nebo nový tah ji překoná.',
      'Vyčerpaný limit se nezamění za selhání; jeho vypršení samo o sobě neznamená hotovou práci.',
      'Detail znovu ověří stav agenta. Opožděný starší seznam nepřepíše novější výsledek a původ stavu je správně označený.',
    ],
    en: { title: 'A historical error is not a current failure', items: [
      'An old error without fresh confirmation is shown as unverified. A newer response or turn supersedes it.',
      'An exhausted quota is not a failure; its expiry alone does not mean the work is done.',
      'Opening the detail checks the agent status again. A delayed older list cannot replace a newer result, and the status source is labelled correctly.',
    ] },
  },
  {
    version: '0.46.85',
    date: '2026-10-27',
    title: 'Obrázky projektů po výpadku',
    items: ['Když načtení loga nebo obálky selže, aplikace ho omezeně zopakuje a obnoví i obrázek už otevřené karty.', 'Stav přihlášení Claude se doručí v pořadí změn; opožděný starší odečet nepřepíše nový.'],
    en: {
      title: 'Project images recover after an outage',
      items: ['When a logo or cover fails to load, the app retries a limited number of times and restores the image on an already open card.', 'Claude sign-in updates arrive in order; a delayed old reading cannot replace a newer one.'],
    },
  },
  {
    version: '0.46.84',
    date: '2026-10-25',
    title: 'Vzdálení agenti, čisté názvy, Dovednosti',
    items: [
      'Když aplikace nemůže číst stav agentů v cloudu z účtu Claude, řekne proč a co s tím – a přihlášení hledá na více místech.',
      'Názvy agentů z Claude bez prázdných čtverečků a bez stavu z bočního panelu.',
      'Nedávné složky na jeden řádek: jméno a konec cesty, bez dočasných složek Claude.',
      'Karty dovedností mají stejnou výšku a název při najetí zfialoví v barvě značky.',
    ],
    en: {
      title: 'Remote agents, clean names, Skills',
      items: [
        'When the app cannot read cloud agents from your Claude account, it says why and what to do – and it looks for the sign-in in more places.',
        'Claude agent names without empty boxes or sidebar status text.',
        'Recent folders on one line: name and the end of the path, without Claude scratch folders.',
        'Skill cards share one height and a skill’s name turns brand violet on hover.',
      ],
    },
  },
  {
    version: '0.46.83',
    date: '2026-10-25',
    title: 'Jména na Přehledu',
    items: [
      'Každý agent v „Právě teď“ má jméno, stejně jako na stránce Agenti.',
      'Klik na logo na Přehledu plynule vyroluje stránku nahoru.',
    ],
    en: {
      title: 'Names in the Overview',
      items: [
        'Every agent in “Right now” has a name, just like on the Agents page.',
        'Clicking the logo in the Overview smoothly scrolls back to the top.',
      ],
    },
  },
  {
    version: '0.46.82',
    date: '2026-10-25',
    title: 'Klidné nabídky a pořadí agentů',
    items: [
      'Nabídka projektu ve spouštěči drží u kapsle i při rolování.',
      'Právě teď: nahoře pracující, pak rozhodnutí, hotoví a nakonec neaktivní – bez přeskakování.',
      'Obrázky projektů hned při otevření, jemná fialová záře při najetí a čistší zvýraznění po hledání.',
      'Karty agentů ukazují jméno robota a robot je o něco větší.',
    ],
    en: {
      title: 'Steady menus and agent order',
      items: [
        'The project menu in the launcher stays attached while you scroll.',
        'Right now: working agents first, then decisions, finished and finally idle – no shuffling.',
        'Project images show immediately, a soft violet glow on hover and a cleaner search highlight.',
        'Agent cards show the robot’s name and the robot is a little larger.',
      ],
    },
  },
  {
    version: '0.46.81',
    date: '2026-10-25',
    title: 'Roboti s větší hloubkou',
    items: ['Jemnější světlo, stín na boku a zapuštěný displej dávají robotům objem i v malých kartách.'],
    en: {
      title: 'Robots with more depth',
      items: ['Softer light, side shading and a recessed display give robots volume even in small cards.'],
    },
  },
  {
    version: '0.46.80',
    date: '2026-10-25',
    title: 'Přepis vzdáleného Claude agenta',
    items: ['Vzdálený Claude chat hledá zprávy pod správným ID i v novějším formátu cache. Když účet přepis nevrátí, detail ukáže důvod a při dalším otevření to zkusí znovu.'],
    en: {
      title: 'Remote Claude agent transcript',
      items: ['Remote Claude chats look up messages using the original ID and newer cache format. If the account returns no transcript, the detail explains why and retries when reopened.'],
    },
  },
  {
    version: '0.46.79',
    date: '2026-10-25',
    title: 'Vlákna nativní aplikace Codex',
    items: ['Nativní Codex se najde podle seznamu vláken aplikace i bez místního přepisu. Když přepis vznikne, doplní zprávy a přesný stav běhu.'],
    en: {
      title: 'Native Codex app threads',
      items: ['Native Codex threads appear from the app thread list even without a local transcript. When a transcript becomes available, it adds messages and the exact run status.'],
    },
  },
  {
    version: '0.46.78',
    date: '2026-10-25',
    title: 'Správný chat vzdáleného agenta',
    items: ['Claude už neotevře poslední cizí chat. Přesné otevření nabídne u ověřené webové relace; u samotné cache jasně označí chybějící přepis.'],
    en: {
      title: 'The right remote agent chat',
      items: ['Claude no longer opens the last unrelated chat. Exact opening is offered for a verified web session; cache-only sessions clearly explain missing transcripts.'],
    },
  },
  {
    version: '0.46.77',
    date: '2026-10-25',
    title: 'Nabídka projektu na celou šířku',
    items: ['Nabídka projektu v zadání má šířku celé viditelné kapsle a šipka zůstává na jejím pravém kraji.'],
    en: {
      title: 'Full-width project picker',
      items: ['The project menu in the task composer matches the full visible control, with its chevron at the right edge.'],
    },
  },
  {
    version: '0.46.76',
    date: '2026-10-25',
    title: 'Projekty a hledání vyladěné',
    items: [
      'Výsledek hledání tě posune přímo k sekci a jemný fialový obrys ukáže přesné místo.',
      'Úchyty karet v detailu vypadají jako na Přehledu a fungují i z klávesnice.',
      'Vlastní obrázky projektů se načítají přednostně a karty mají jemnou fialovou záři.',
      'Čekající roboti mají v malých kartách viditelné ruce i při odpočinku.',
    ],
    en: {
      title: 'Projects and search refined',
      items: [
        'Search takes you straight to the section and a subtle purple outline marks the exact spot.',
        'Card handles in detail views match the Overview and work with the keyboard.',
        'Custom project images load eagerly and cards gain a subtle purple glow.',
        'Idle robots keep their arms visible even in compact cards.',
      ],
    },
  },
  {
    version: '0.46.75',
    date: '2026-10-25',
    title: 'Loga služeb hned',
    items: ['Loga služeb se zobrazí hned po otevření aplikace a zůstávají viditelná při živé aktualizaci karet.'],
    en: {
      title: 'Service logos right away',
      items: ['Service logos appear as soon as the app opens and stay visible while cards update live.'],
    },
  },
  {
    version: '0.46.72',
    date: '2026-10-24',
    title: 'Bubliny po větách',
    items: [
      'Když agenty v cloudu nevidím (třeba vypršelé přihlášení Claude Code), Přehled to řekne i s důvodem – žádné falešné „nikdo nepracuje“.',
      'Bubliny robotů se zalamují po celých větách a sedí přesně na text.',
    ],
    en: {
      title: 'Bubbles by sentence',
      items: [
        'When cloud agents can’t be read (for example an expired Claude Code sign-in), the Overview says so with the reason – no false “nobody is working”.',
        'Robot speech bubbles break between whole sentences and fit the text exactly.',
      ],
    },
  },
  {
    version: '0.46.71',
    date: '2026-10-24',
    title: 'Cloudoví agenti a aktualizace',
    items: [
      'Běžící cloudový agent Claude Code je zase vidět v Přehledu.',
      'Nová verze se ukáže nahoře sama – kontrola každých 15 minut a při návratu do aplikace.',
    ],
    en: {
      title: 'Cloud agents and updates',
      items: [
        'A running cloud Claude Code agent shows up in the Overview again.',
        'A new version appears at the top on its own – checked every 15 minutes and when you return to the app.',
      ],
    },
  },
  {
    version: '0.46.70',
    date: '2026-10-24',
    title: 'Generátor nápadů',
    items: [
      'Prázdné pole zadání každých 7 s ukáže jiný nápad na projekt, nástroj nebo usnadnění.',
      'Detail projektu v přehledné mřížce, karty bez schodu a stejně vysoké widgety.',
      'V Nastavení na telefonu jde záložkami posouvat tažením posuvníku.',
    ],
    en: {
      title: 'Idea generator',
      items: [
        'The empty prompt shows a new idea for a project, tool or shortcut every 7 s.',
        'Project detail in a clean grid, cards without a step and equal-height widgets.',
        'In Settings on a phone you can scroll the tabs by dragging a slider.',
      ],
    },
  },
  {
    version: '0.46.69',
    date: '2026-10-24',
    title: 'Chaty z aplikace ChatGPT',
    items: [
      'Agenteeq vidí chaty z aplikace ChatGPT pro Mac: název a to, jestli právě odpovídá (Beta). Napojíš v Nastavení → Propojení.',
    ],
    en: {
      title: 'ChatGPT app chats',
      items: [
        'Agenteeq sees chats from the ChatGPT app for Mac: the name and whether it’s replying right now (Beta). Connect in Settings → Connections.',
      ],
    },
  },
  {
    version: '0.46.68',
    date: '2026-10-24',
    title: 'Přepis cloudového běhu a mřížka',
    items: [
      'Přepis cloudového agenta Claude se konečně načte z účtu – i tokeny a zadání.',
      'Karty v Právě teď jsou stejně vysoké a srovnané.',
      'Rozbalovací nabídky: vybraná položka je tiše podbarvená, projekty mají svou barevnou tečku.',
    ],
    en: {
      title: 'Cloud transcript and grid',
      items: [
        'A cloud Claude agent’s transcript now actually loads from your account – with tokens and prompts.',
        'Cards in Right now are the same height and aligned.',
        'Dropdown menus: the selected item is subtly highlighted and projects show their colour dot.',
      ],
    },
  },
  {
    version: '0.46.67',
    date: '2026-10-24',
    title: 'Výchozí „V aplikaci“',
    items: [
      'Přepis cloudového agenta Claude naběhne hned po otevření detailu a drží se čerstvý.',
      'Rozšíření má vlastní motiv: Systém, Světlý nebo Tmavý.',
      'Nový úkol se vždy spouští „V aplikaci“; Na pozadí nebo V Terminálu zvolíš jen pro jedno spuštění.',
      'Hotový agent tě 15 s volá anténou a mává, teprve pak se začne flákat.',
      'Hlavní tlačítka při najetí zfialoví a počty v menu jsou ve fialovém kolečku.',
      'Konverzace z Claude Desktopu se otevírá v aplikaci Claude, ne v prohlížeči; oblečení zezadu nemá přední detaily.',
    ],
    en: {
      title: 'Default “In app”',
      items: [
        'A cloud Claude agent’s transcript loads as soon as you open its detail and stays fresh.',
        'The extension has its own theme: System, Light or Dark.',
        'New tasks always start “In app”; choose In background or In Terminal for a single run only.',
        'A finished agent calls you with its antenna and waves for 15 s before it starts goofing around.',
        'Main buttons turn purple on hover, and menu counts sit in a purple circle.',
        'Claude Desktop conversations open in the Claude app, not the browser; outfits seen from behind have no front details.',
      ],
    },
  },
  {
    version: '0.46.66', date: '2026-10-24', title: 'Pravdivá detekce agentů',
    items: ['Google AI Studio se sleduje také při tvorbě aplikací.', 'Starý stav vzdáleného agenta se ukáže jako neověřený.'],
    en: { title: 'Accurate agent detection', items: ['Google AI Studio is tracked in app building mode too.', 'Stale remote agent states are shown as unverified.'] },
  },
  {
    version: '0.46.65',
    date: '2026-10-24',
    title: 'Cloudoví agenti živě, pestřejší flákání',
    items: [
      'Cloudoví agenti Claude Code (i z aplikace Claude) mají živý stav přímo z účtu, už žádné „?“ v liště.',
      'Ne všichni čekající roboti si hrají: část jen v klidu stojí, ostatní mají každý svou zábavu.',
      'Nové zábavy: hrnek kafe, kniha, bublina ze žvýkačky, mobil a protahování – k míčku, joju a hvízdání.',
      'Karty v detailu agenta a projektu se přesouvají stejně jako na Přehledu a tah je plynulejší.',
    ],
    en: {
      title: 'Live cloud agents, more ways to idle',
      items: [
        'Claude Code cloud agents (including those from the Claude app) get live status straight from your account – no more “?” in the menu bar.',
        'Not every waiting robot plays: some just stand calmly, the rest each have their own pastime.',
        'New pastimes: a cup of coffee, a book, bubble gum, a phone and a stretch – alongside the ball, yo-yo and whistling.',
        'Cards in agent and project details move just like on Overview, and dragging is smoother.',
      ],
    },
  },
  {
    version: '0.46.64',
    date: '2026-10-24',
    title: 'Tečka stavu na ikoně rozšíření',
    items: [
      'Ikona rozšíření v prohlížeči ukazuje tečkou, jak na tom agenti jsou: růžová, když tě potřebují, červená po selhání, zlatá na limitu, zelená při práci.',
      'Když Agenteeq stav nezjistí, tečka je šedá; když nic neběží, tečka zmizí.',
      'Popisek ikony říká stav větou, například „Potřebují tě 2 agenti“.',
    ],
    en: {
      title: 'Status dot on the extension icon',
      items: [
        'The browser extension icon shows how your agents are doing with a dot: pink when they need you, red after a failure, gold at a limit, green while working.',
        'If Agenteeq cannot tell, the dot is grey; when nothing is running, the dot disappears.',
        'The icon tooltip states the status in words, for example “2 agents need you”.',
      ],
    },
  },
  {
    version: '0.46.63',
    date: '2026-10-23',
    title: 'Roboti v dílně',
    items: [
      'Když agent pracuje, robot se otočí zády a u stolku kuje kladivem, nebo řeže pilkou.',
      'Obrobek na stolku se prodlužuje podle toho, jak dlouho úkol skutečně běží.',
      'Po dokončení se robot otočí k tobě a poskočí, když tě potřebuje, otočí se a zamává.',
      'Roboti mají objem a otáčejí se jako skutečná tělesa. Kdo čeká na zadání, fláká se s míčkem, jojem nebo si hvízdá; kdo tě potřebuje, volá tě svítící anténou se signálem.',
    ],
    en: {
      title: 'Robots at the workbench',
      items: [
        'While an agent works, its robot turns its back and hammers or saws at a small workbench.',
        'The piece on the bench grows with how long the task has actually been running.',
        'When done, the robot turns to face you and hops; when it needs you, it turns and waves.',
        'Robots have volume and turn like real objects. Idle ones goof around with a ball, a yo-yo or a tune; the ones that need you call with a glowing, signalling antenna.',
      ],
    },
  },
  {
    version: '0.46.62',
    date: '2026-10-23',
    title: 'Cloudové běhy Codexu',
    items: [
      'Cloudové úlohy z nativní aplikace Codex se zobrazí mezi agenty, i když na Macu nemají místní přepis.',
      'Když není dostupný seznam cloudových úloh nebo přihlášení, Agenteeq ukáže chybu zdroje.',
    ],
    en: {
      title: 'Codex cloud runs',
      items: [
        'Cloud tasks from the Codex desktop app appear among agents even without a local transcript on your Mac.',
        'If the cloud task list or sign-in is unavailable, Agenteeq shows a source error.',
      ],
    },
  },
  {
    version: '0.46.61',
    date: '2026-10-23',
    title: 'Živí roboti a nikdy naslepo',
    items: [
      'Roboti dýchají, rozhlížejí se a podle stavu agenta pracují, mávají na tebe, radují se nebo dřímají. Po najetí myší tě pozdraví.',
      'Karta ve „Vyžaduje pozornost“ ukazuje celý příkaz, složku a přesné pravidlo pro „Povolit a příště se neptat“.',
      'V detailu agenta přibylo pravidlo a odpočet do návratu do terminálu.',
      'Odpočet běží u každé kopie žádosti, ne jen v kartě v rohu.',
    ],
    en: {
      title: 'Living robots, never approve blind',
      items: [
        'Robots breathe, look around and, depending on the agent, work, wave at you, cheer or doze. Hover over one and it greets you.',
        'The “Needs attention” card shows the full command, the folder and the exact rule for “Allow and don’t ask again”.',
        'The agent detail now shows the rule and the countdown until the terminal takes over.',
        'The countdown runs on every copy of a request, not only in the corner card.',
      ],
    },
  },
  {
    version: '0.46.60',
    date: '2026-10-22',
    title: 'Skutečné názvy a přepisy webových chatů',
    items: [
      'ChatGPT, Codex a Claude Code v prohlížeči ukazují skutečný název konverzace, pokud ho stránka zpřístupní; interní kód se jako název nezobrazuje.',
      'Viditelné zprávy z webové konverzace se zobrazují v detailu agenta jen na tomto počítači.',
      'Přepnutí ChatGPT na Codex ve stejné kartě i poškozené názvy z indexu Codexu se zpracují správně.',
      'Google AI Studio je po volbě Sledovat vidět mezi běžícími nástroji. Spárované rozšíření přidá jeho konkrétní prompt jako konverzaci a zpřístupní viditelné zprávy.',
    ],
    en: {
      title: 'Real browser chat titles and transcripts',
      items: [
        'ChatGPT, Codex and Claude Code show the real conversation title when the page exposes it; an internal ID is never shown as a title.',
        'Visible browser chat messages appear in the agent detail only on this computer.',
        'Switching from ChatGPT to Codex in one tab and corrupt Codex index titles are handled correctly.',
        'After you choose Track, Google AI Studio appears among running tools. The paired extension adds its specific prompt as a conversation and shows visible messages.',
      ],
    },
  },
  {
    version: '0.46.59',
    date: '2026-10-22',
    title: 'Angličtina i po aktualizaci',
    items: [
      'Mac při spuštění a aktualizaci používá uložený jazyk i v úvodní obrazovce, nabídce a systémových dialozích.',
      'Kontrola aktualizací popisuje přesně stav zvoleného kanálu.',
      'Po vzniku složky nového agenta se jeho první konverzace na Node 24 správně načte.',
    ],
    en: {
      title: 'English stays after updating',
      items: [
        'The Mac app uses your saved language during startup and updates, including the loading screen, menu and system dialogs.',
        'Update checks accurately describe the selected channel.',
        'On Node 24, the first conversation is detected when a new agent folder appears.',
      ],
    },
  },
  {
    version: '0.46.58',
    date: '2026-10-21',
    title: 'Aktualizace a upozornění spolehlivěji',
    items: [
      'Po ruční kontrole aktualizací jde tlačítko hned znovu použít, i když se výsledek nezměnil nebo kontrola selhala.',
      'Při delším výpadku spojení se upozornění ukáže po čtyřech sekundách od začátku výpadku.',
      'Upozornění se označí za přečtená až po potvrzení serverem.',
    ],
    en: {
      title: 'More reliable updates and alerts',
      items: [
        'Check now becomes available again after each check, even when the result is unchanged or the request fails.',
        'The offline message appears four seconds after a connection outage begins.',
        'Alerts are marked as read only after the server confirms the change.',
      ],
    },
  },
  {
    version: '0.46.57',
    date: '2026-10-21',
    title: 'Přehled a statistiky doladěné',
    items: [
      'Mapa práce agentů ve Statistikách má nyní fialovou škálu sladěnou se značkou.',
      'Na kartě agenta má hlavní místo název konverzace.',
      'Konverzace vybereš hromadně s přesným počtem položek.',
      'Rozšíření otevře Přehled přímo v aplikaci a dovednosti se hledají v dalších složkách.',
    ],
    en: {
      title: 'Overview and statistics refined',
      items: [
        'The agent activity map in Statistics now uses the brand purple scale.',
        'The conversation title takes the main place on each agent card.',
        'Select conversations in bulk with an exact item count.',
        'The extension opens the app overview directly, and skills are found in more folders.',
      ],
    },
  },
  {
    version: '0.46.56',
    date: '2026-10-21',
    title: 'Agenti na první pohled',
    items: [
      'Na kartě agenta teď snadno najdeš hlavní název konverzace.',
      'Hromadně vybereš a zařadíš přesný počet konverzací.',
      'Z rozšíření otevřeš přímo Přehled v aplikaci.',
      'Aplikace automaticky hledá dovednosti v dalších složkách.',
    ],
    en: {
      title: 'Agents at a glance',
      items: [
        'The agent card now gives the conversation title the main focus.',
        'Select and assign conversations in bulk with an exact item count.',
        'Open the app overview directly from the extension.',
        'The app now discovers skills in additional folders automatically.',
      ],
    },
  },
  {
    version: '0.46.55',
    date: '2026-10-21',
    title: 'Rozhodování dotažené',
    items: [
      'Povolit a příště se neptat – stejné pravidlo, jaké nabízí Claude Code v terminálu.',
      'Povolit a Zamítnout jsou i v „Vyžaduje pozornost“ a v detailu agenta.',
      'Když se rozhodne v terminálu, karta v Agenteeq hned zmizí.',
    ],
    en: {
      title: 'Decisions, polished',
      items: [
        'Allow and don’t ask again – the same rule Claude Code offers in the terminal.',
        'Allow and Deny are also in “Needs attention” and in the agent detail.',
        'When you decide in the terminal, the card in Agenteeq disappears right away.',
      ],
    },
  },
  {
    version: '0.46.54',
    date: '2026-10-21',
    title: 'Rozhodni přímo v Agenteeq',
    items: [
      'Když Claude Code žádá o povolení, schválíš nebo zamítneš ho přímo v aplikaci.',
      'Uvidíš celý příkaz a složku, ve které agent pracuje.',
      'Když nerozhodneš do 45 s, zeptá se agent v terminálu jako dřív.',
    ],
    en: {
      title: 'Decide right in Agenteeq',
      items: [
        'When Claude Code asks for permission, approve or deny it right in the app.',
        'You see the full command and the folder the agent works in.',
        'If you don’t decide within 45 s, the agent asks in the terminal as before.',
      ],
    },
  },
  {
    version: '0.46.53',
    date: '2026-10-21',
    title: 'Našli jsme na tvém Macu',
    items: [
      'Agenteeq ukáže AI nástroje, které na počítači našel, a každý napojíš pár kliknutími.',
      'Před každým napojením uvidíš, co Agenteeq uvidí a co ne. Bez tvého potvrzení se nic nenapojí.',
      'Okno kdykoli znovu otevřeš v Nastavení → Propojení.',
      'Rozšíření pro Chrome aktualizuješ jedním klepnutím přímo v jeho okně.',
    ],
    en: {
      title: 'Found on your Mac',
      items: [
        'Agenteeq shows the AI tools it found on your computer, and you connect each one in a few clicks.',
        'Before every connection you see what Agenteeq will and won’t see. Nothing connects without your confirmation.',
        'Reopen the window any time in Settings → Connections.',
        'Update the Chrome extension with one click right in its window.',
      ],
    },
  },
  {
    version: '0.46.52',
    date: '2026-10-20',
    title: 'Webové chaty jdou napojit',
    items: [
      'Tlačítko Napojit u ChatGPT, Claude.ai, Gemini a dalších webových chatů funguje.',
      'Bez rozšíření pro Chrome aplikace rovnou ukáže, kde ho přidat.',
    ],
    en: {
      title: 'Web chats connect again',
      items: [
        'The Connect button for ChatGPT, Claude.ai, Gemini and other web chats works.',
        'Without the Chrome extension, the app shows where to add it.',
      ],
    },
  },
  {
    version: '0.46.51',
    date: '2026-10-20',
    title: 'Víc vidět agentů',
    items: [
      'Běžící Aider, Goose, OpenCode, Amp, Cursor Agent a další agenti v terminálu jsou v přehledu vidět.',
      'Agent z Agenteeq se nespustí v domovské složce, takže macOS se neptá na Fotky ani Zprávy.',
      'Okno upozornění má přehledné dlaždice a tlačítko dole je vždy vidět.',
      'Horní lišta se při posunu dolů schová a při posunu nahoru vyjede s jemným přechodem do obsahu.',
      'Varování nejsou v hnědých boxech a Nastavení při otevření neprobliká.',
      'Tlačítka se při najetí neposouvají nahoru, jen změní barvu.',
      'Ikona Nový rozhovor v Pomocníkovi se po klepnutí protočí.',
      'Čtečka obrazovky čte přepis agenta jako seznam zpráv.',
    ],
    en: {
      title: 'More agents in view',
      items: [
        'Running Aider, Goose, OpenCode, Amp, Cursor Agent and other terminal agents now show up in the overview.',
        'An agent started from Agenteeq won\'t run in your home folder, so macOS doesn\'t ask about Photos or Messages.',
        'The alerts window has clear tiles and the button at the bottom is always visible.',
        'The top bar hides as you scroll down and slides back in, with a soft fade into the content, as you scroll up.',
        'Warnings are no longer in brown boxes and Settings no longer flicker on open.',
        'Buttons no longer jump up on hover, they only change colour.',
        'The New conversation icon in the Assistant spins when you tap it.',
        'Screen readers read the agent transcript as a list of messages.',
      ],
    },
  },
  {
    version: '0.46.50',
    date: '2026-10-20',
    title: 'Zadání nahoře a méně prázdných míst',
    items: [
      'Na telefonu je pole pro zadání agenta hned pod pozdravem, průvodce až pod ním.',
      'Statistiky schovají karty, které v období nemají data.',
      'Projekt bez obrázku nemá na kartě prázdný pruh.',
      'V detailu agenta a projektu je jen jedno tlačítko zpět.',
      'Načítání ukazuje malou hlavu robota místo obecného kroužku.',
    ],
    en: {
      title: 'Task first and fewer empty spots',
      items: [
        'On phones, the agent task field sits right below the greeting, with the guide below it.',
        'Statistics hide cards that have no data for the period.',
        'A project without an image no longer has an empty strip on its card.',
        'Agent and project details have a single back button.',
        'Loading shows a small robot head instead of a generic spinner.',
      ],
    },
  },
  {
    version: '0.46.49',
    date: '2026-10-20',
    title: 'Spolehlivější server',
    items: [
      'Server spuštěný z Terminálu se po neočekávané chybě řádně ukončí a LaunchAgent ho spustí znovu.',
      'Při takovém pádu nezůstanou běžet agenti, které spustil, ani klíč okna na disku.',
    ],
    en: {
      title: 'A more reliable server',
      items: [
        'The server started from Terminal shuts down cleanly after an unexpected error and the LaunchAgent restarts it.',
        'Such a crash no longer leaves the agents it started running or the window key on disk.',
      ],
    },
  },
  {
    version: '0.46.48',
    date: '2026-10-20',
    title: 'Úchyty jen na požádání',
    items: [
      'Na telefonu se widgety přesouvají v režimu „Upravit rozložení“, jinak úchyty nesvítí.',
      'Okna limitů mají jen „Zbývá málo“ od 80 %, žádné hovorové rady.',
      'Legenda grafu a „Co je nového?“ mají větší plochu na klepnutí.',
      'Když se pořadí karet neuloží, vrátí se předchozí.',
    ],
    en: {
      title: 'Handles only when you ask',
      items: [
        'On phones, widgets move in “Edit layout” mode; otherwise the handles stay hidden.',
        'Limit windows only say “Running low” from 80 %, no chatty advice.',
        'The chart legend and “What’s new?” have a larger tap area.',
        'If the card order fails to save, the previous order comes back.',
      ],
    },
  },
  {
    version: '0.46.47',
    date: '2026-10-20',
    title: 'Dialog projektu bez rolování a sjednocené barvy',
    items: [
      'Nový projekt se vejde do okna. Výběr složky je samostatný krok a obrázek s logem jsou sbalené.',
      'Vybraná volba má všude stejný tón a klidové stavy už nejsou v hnědé varovné barvě.',
      'Starší ruční záznamy v Útratě nemají tlačítko „Ukončit“, protože se nezapočítávají.',
      'Co je nového ukazuje jen poslední verzi a pár drobností v textech a rozvržení je opravených.',
    ],
    en: {
      title: 'A project dialog without scrolling and consistent colours',
      items: [
        'New project fits the window. Choosing a folder is its own step and the image and logo are collapsed.',
        'The selected option has the same tone everywhere and calm states are no longer in the brown warning colour.',
        'Older manual records in Spend no longer have an “End” button, since they aren’t counted.',
        'What’s new shows only the latest version, and a few small text and layout issues are fixed.',
      ],
    },
  },
  {
    version: '0.46.46',
    date: '2026-10-20',
    title: 'Pravdivé limity a stručný detail agenta',
    items: [
      'Nástroj, ze kterého máš konverzace nebo dnešní tokeny, se v přehledu limitů už nehlásí jako nepřítomný.',
      'Nástroje, které na počítači nejsou, jsou v jednom řádku a selhané čtení se hlásí jako selhání.',
      'Detail agenta ukazuje štítky „Stav odhadem“ a „Neúplný přepis“ s vysvětlením pod „i“ místo dlouhých poznámek.',
      'Dialogy mají jednu větu a poznámky v Nastavení už nevypadají jako tlačítka.',
    ],
    en: {
      title: 'Honest limits and a concise agent detail',
      items: [
        'A tool you have conversations or tokens from today is no longer shown as missing in the limits overview.',
        'Tools that aren’t on the computer share one row, and a failed read is reported as a failure.',
        'Agent detail shows “Estimated status” and “Partial transcript” tags with the explanation behind an “i” instead of long notes.',
        'Dialogs have one sentence, and notes in Settings no longer look like buttons.',
      ],
    },
  },
  {
    version: '0.46.45',
    date: '2026-10-20',
    title: 'Klidnější Nastavení',
    items: [
      'Vysvětlující odstavce v Nastavení jsou schované pod „i“ u nadpisů a přepínačů, takže je stránka kratší a přehlednější.',
      'Stav a varování, třeba adresa v domácí síti nebo upozornění před smazáním účtu, zůstávají vidět.',
      'Bublina „i“ na telefonu nevyjede z obrazovky a ikona se drží posledního slova.',
    ],
    en: {
      title: 'A calmer Settings page',
      items: [
        'Explanatory paragraphs in Settings now sit behind an “i” next to headings and switches, so the page is shorter and easier to scan.',
        'Status and warnings, such as the home network address or the notice before deleting your account, stay visible.',
        'The “i” tooltip stays on screen on phones and the icon sticks to the last word.',
      ],
    },
  },
  {
    version: '0.46.44',
    date: '2026-10-20',
    title: 'Vysvětlení pod „i“, ne v odstavcích',
    items: [
      'Měsíční rozpočty začínají rovnou formulářem, kurzy a rozpočty služeb jsou sbalené a dialog se vejde i na telefon.',
      'Orientační kurz na Útratě už není béžový varovný pruh.',
      'Pod časovou osou je odkaz „+N dalších agentů“ místo dvou vět.',
      'Vysvětlující věty v Útratě, Statistikách a na Agentech jsou schované pod „i“.',
    ],
    en: {
      title: 'Explanations behind the “i”, not in paragraphs',
      items: [
        'Monthly budgets start straight with the form, exchange rates and per-service budgets are collapsed, and the dialog fits on a phone.',
        'The indicative exchange rate in Spend is no longer a beige warning bar.',
        'Below the timeline there is a “+N more agents” link instead of two sentences.',
        'Explanatory sentences in Spend, Statistics and Agents now sit behind an “i”.',
      ],
    },
  },
  {
    version: '0.46.43',
    date: '2026-10-20',
    title: 'Kompaktní nahrávání a „i“ i na telefonu',
    items: [
      'Obrázek karty a logo klienta se nahrávají z jednoho kompaktního řádku, podrobnosti jsou pod „i“.',
      'Bublina „i“ jde na telefonu otevřít klepnutím a nevyjede mimo dialog.',
      'Kam dnes šly tokeny má zase viditelné barevné pruhy.',
      'Detekované procesy na Agentech neukazují nulu, když se procesy nesledují nebo je nešlo zjistit.',
    ],
    en: {
      title: 'Compact uploads and an “i” that works on phones',
      items: [
        'The card image and client logo upload from one compact row, with details behind the “i”.',
        'The “i” tooltip opens with a tap on phones and stays inside the dialog.',
        'Where tokens went today shows visible coloured bars again.',
        'Detected processes in Agents no longer shows zero when processes aren’t tracked or couldn’t be checked.',
      ],
    },
  },
  {
    version: '0.46.42',
    date: '2026-10-19',
    title: 'Cloud jako cloud a hledání, které najde',
    items: [
      'Cloudové relace Claude Code se ukazují jako Cloud, ne jako agenti na tomto počítači.',
      'Pozdrav na Přehledu říká „Dnes: N konverzace“, takže už nevypadá v rozporu s prázdným Právě teď.',
      'Hledání najde agenta i podle projektu, větve nebo posledního zadání a výsledky mají víc vzduchu.',
      'Obnova dat je klidná a nenápadná a loga služeb v detailu projektu jsou větší.',
    ],
    en: {
      title: 'Cloud shown as cloud, and search that finds things',
      items: [
        'Claude Code cloud sessions now show as Cloud instead of agents on this computer.',
        'The Overview greeting says “Today: N conversations”, so it no longer seems to contradict an empty Right now.',
        'Search finds agents by project, branch or last prompt, and results have more breathing room.',
        'Refreshing data is calm and subtle, and service logos in project details are larger.',
      ],
    },
  },
  {
    version: '0.46.41',
    date: '2026-10-19',
    title: 'Čistší detaily a roboti, kteří mluví k věci',
    items: [
      'Logo projektu už nemá podivný rámeček v rozích.',
      'U spouštění agenta zmizel matoucí štítek „Na webu“.',
      'Roboti v bublinách říkají srozumitelně, co se děje a co máš udělat.',
      'Vybrané řádky v Agentech mají jemný fialový tón místo hnědé a úchyt widgetu na Přehledu má kolem sebe vzduch.',
    ],
    en: {
      title: 'Cleaner details and robots that get to the point',
      items: [
        'Project logos no longer have an odd frame in the corners.',
        'The confusing “On the web” label next to the agent picker is gone.',
        'Robot speech bubbles now say clearly what is happening and what you should do.',
        'Selected rows in Agents use a soft violet tint instead of brown, and the widget handle on Overview has room to breathe.',
      ],
    },
  },
  {
    version: '0.46.40',
    date: '2026-10-19',
    title: 'Jasné ovládání a robot bez uletěné ruky',
    items: [
      'Průběh dne a spotřeba se rozbaluje výraznou kapslí s nápisem Zobrazit nebo Skrýt, takže je hned jasné, že na ni jde klepnout.',
      'Robot u pozdravu mává, poskakuje a otáčí se plynule a ruka mu při mávnutí už neuletí.',
      'Klepnutím na své jméno v profilu se dostaneš do nastavení účtu.',
      'Vysvětlení u rozpočtů je schované za decentním „i“ a ukáže se po najetí.',
    ],
    en: {
      title: 'Clearer controls and a robot that keeps its arm',
      items: [
        'Activity and usage now expands from a clear full-width pill labelled Show or Hide, so it is obvious you can click it.',
        'The robot next to the greeting waves, hops and spins smoothly, and its arm no longer flies off while waving.',
        'Click your name in the profile to open account settings.',
        'The note in Budgets now sits behind a subtle “i” and appears on hover.',
      ],
    },
  },
  {
    version: '0.46.39',
    date: '2026-10-19',
    title: 'Widgety, které si poskládáš',
    items: [
      'V Průběhu dne a spotřebě přesuneš widget tažením za nadpis a šířku změníš tažením za jeho pravý okraj. Sousedé se přizpůsobí a v řádku nezůstane díra. Rozvržení si Agenteeq zapamatuje.',
      'Vyžaduje pozornost ukazuje jako hlavní otázku agenta nebo důvod selhání, akce jsou dole a karta nemá prázdná místa.',
      'Úvodní panel Přehledu má živější přechod s hloubkou a pohyb, který nebere výkon.',
      'Prázdný archiv projektů po najetí vysvětlí bublina místo přeškrtnutého kolečka a tlačítka řazení na Dovednostech jsou větší.',
    ],
    en: {
      title: 'Widgets you arrange yourself',
      items: [
        'In Activity and usage, drag a widget by its title to move it and drag its right edge to resize it. Neighbours adjust, rows never leave a gap, and Agenteeq remembers the layout.',
        'Needs attention puts the agent’s question or the failure reason first, keeps the actions at the bottom and leaves no empty space.',
        'The Overview banner has a livelier gradient with depth and motion that doesn’t cost performance.',
        'An empty project archive now explains itself in a tooltip instead of a blocked cursor, and the sort buttons in Skills are larger.',
      ],
    },
  },
  {
    version: '0.46.38',
    date: '2026-10-19',
    title: 'Jemnější stav agentů',
    items: [
      'Dlaždice Stav agentů na Přehledu mají místo syté plochy jemný barevný přechod a po najetí kurzorem se lehce zvednou.',
      'Poznámky v Nastavení, Statistikách a Útratě už nejsou v hnědém boxu – nápověda je klidná a jen skutečné varování má teplý tón.',
      'U přístupu mimo domov ukazuje nezjištěný stav štítek přímo u tlačítka.',
    ],
    en: {
      title: 'A calmer agent status',
      items: [
        'The Agent status tiles on Overview use a soft colour gradient instead of a solid fill and lift slightly on hover.',
        'Notes in Settings, Statistics and Spend no longer sit in a brown box – hints stay calm and only real warnings get a warm tone.',
        'Remote access now shows an “unknown” label right next to the button when it has not been checked.',
      ],
    },
  },
  {
    version: '0.46.37',
    date: '2026-10-19',
    title: 'Projekty čitelné i v tmavém režimu',
    items: [
      'Projekt s černou barvou je v tmavém režimu vidět – tečka i aktivita se kreslí světle.',
      'Tokeny podle služby v detailu projektu mají každou službu ve vlastní barvě, stejně jako Statistiky.',
      'Na nejužším telefonu se čas u konverzace v projektu zkracuje výpustkou místo useknutí uprostřed slova.',
    ],
    en: {
      title: 'Projects readable in dark mode too',
      items: [
        'A project with the black colour is now visible in dark mode – its dot and activity are drawn light.',
        'Tokens by service in the project detail give each service its own colour, just like Statistics.',
        'On the narrowest phones the time next to a project conversation is shortened with an ellipsis instead of being cut mid-word.',
      ],
    },
  },
  {
    version: '0.46.36',
    date: '2026-10-19',
    title: 'Grafy čitelné i v tmavém režimu',
    items: [
      'U agentů Codex a Cursor jsou v tmavém režimu vidět sloupce aktivity i výstup ve složení tokenů – grafy mají stejné barvy jako Statistiky.',
      'Časová osa na Přehledu a grafy útraty podle služby drží v tmavém režimu kontrast.',
    ],
    en: {
      title: 'Charts readable in dark mode too',
      items: [
        'For Codex and Cursor agents, the activity bars and the output share are now visible in dark mode – charts use the same colours as Statistics.',
        'The timeline on Overview and the spend-by-service charts keep their contrast in dark mode.',
      ],
    },
  },
  {
    version: '0.46.35',
    date: '2026-10-19',
    title: 'Čistší karty agentů',
    items: [
      'Karta agenta s neznámým modelem už za názvem aplikace neukazuje osamocenou pomlčku.',
      'Hlavička přepisu se na telefonu zalamuje po celcích, takže „Zobrazit nástroje“ zůstane pohromadě.',
    ],
    en: {
      title: 'Cleaner agent cards',
      items: [
        'An agent card with an unknown model no longer shows a stray dash after the app name.',
        'On a phone the transcript header wraps as whole items, so “Show tools” stays together.',
      ],
    },
  },
  {
    version: '0.46.34',
    date: '2026-10-19',
    title: 'Pomocník bez AI, dokud ji nezapneš',
    items: [
      'Pomocník ve výchozím stavu odpovídá z návodů k Agenteeq a ze stavu tvých agentů – otázky nikam neodcházejí. Odpovědi přes AI zapneš v Nastavení → Pomocník.',
    ],
    en: {
      title: 'The assistant skips AI until you turn it on',
      items: [
        'By default the assistant answers from the Agenteeq guides and your agents’ status – questions stay on this computer. Turn on AI answers in Settings → Assistant.',
      ],
    },
  },
  {
    version: '0.46.33',
    date: '2026-10-19',
    title: 'Pomocník zná stav konkrétního nástroje',
    items: [
      'Na „Proč Codex nepracuje?“ Pomocník ukáže agenty toho nástroje, kteří narazili na limit, selhali nebo čekají na tebe – i s časem obnovy limitu.',
    ],
    en: {
      title: 'The assistant knows each tool’s status',
      items: [
        'Ask “Why is Codex not working?” and the assistant lists that tool’s agents that hit a limit, failed or are waiting for you – including when the limit resets.',
      ],
    },
  },
  {
    version: '0.46.32',
    date: '2026-10-19',
    title: 'Smazání se nepotvrdí omylem',
    items: [
      'Dialogy, které něco nevratně mažou (účet, projekt, výdaj, klíč), mají po otevření vybrané „Zrušit“. Enter je tak jen zavře.',
    ],
    en: {
      title: 'No accidental deletes',
      items: [
        'Dialogs that delete something for good (account, project, cost, key) now open with “Cancel” selected, so Enter just closes them.',
      ],
    },
  },
  {
    version: '0.46.31',
    date: '2026-10-19',
    title: 'Útrata: tabulka nákladů srovnaná',
    items: [
      'Koš u záznamu nákladu má stejnou velikost jako ostatní tlačítka a nedotýká se „Ukončit“.',
      'Logo a název služby sedí v řádku na stejné ose jako ostatní údaje.',
    ],
    en: {
      title: 'Spend: cost table aligned',
      items: [
        'The delete button on a cost record matches the other buttons and no longer touches “End”.',
        'The service logo and name sit on the same line as the other values.',
      ],
    },
  },
  {
    version: '0.46.30',
    date: '2026-10-19',
    title: 'Telefon bez useknutých textů',
    items: [
      'Webové chaty bez rozšíření jsou v Nastavení jeden řádek místo deseti stejných.',
      'Přepínač režimu spuštění na Přehledu se na telefonu vejde celý.',
      'Detail agenta má krátký nadpis „Agent“, který se na telefonu neusekne.',
    ],
    en: {
      title: 'No cut-off text on phones',
      items: [
        'Web chats without the extension are one row in Settings instead of ten identical ones.',
        'The launch mode switch on Overview fits on phones.',
        'Agent details have a short “Agent” title that is not cut off on phones.',
      ],
    },
  },
  {
    version: '0.46.29',
    date: '2026-10-19',
    title: 'Pomocník uhne při čtení',
    items: [
      'Na telefonu tlačítko Pomocníka při posouvání dolů uhne a nezakrývá karty.',
      'Ve filtru projektů je místo useknuté věty krátké „Založit projekt“.',
      'Kredity dvou účtů Codexu se už nemíchají do jedné řady.',
    ],
    en: {
      title: 'The assistant steps aside while you read',
      items: [
        'On phones the assistant button slides away while you scroll down, so it no longer covers cards.',
        'The project filter shows a short “Create project” instead of a cut-off sentence.',
        'Credits of two Codex accounts are no longer mixed into one series.',
      ],
    },
  },
  {
    version: '0.46.28',
    date: '2026-10-19',
    title: 'Pravdivá data i při výpadku',
    items: [
      'Konverzace, kterou ukončila chyba API, se ukáže jako „selhalo“, ne „hotovo“.',
      'Když náklady z Admin API nejde načíst, Útrata to řekne a synchronizace je nesmaže.',
      'Jeden vyčerpaný limit pošle jedno upozornění.',
      'Dialog projektu se na počítači vejde bez posouvání a texty v Nastavení jsou kratší.',
    ],
    en: {
      title: 'Truthful data even during outages',
      items: [
        'A conversation ended by an API error shows as “failed”, not “done”.',
        'When Admin API costs can’t be loaded, Spend says so and sync doesn’t delete them.',
        'One exhausted limit sends one notification.',
        'The project dialog fits on desktop without scrolling and Settings texts are shorter.',
      ],
    },
  },
  {
    version: '0.46.27',
    date: '2026-10-18',
    title: 'Roboti na zemi a obnova přes celou aplikaci',
    items: [
      'Všichni roboti stojí nohama na zemi, i Mochi a Rover.',
      'Nová ikona prázdných stavů v barvách značky.',
      'Obnova dat je vidět přes celou aplikaci – jemný fialový závoj s logem.',
      'Pomocník radí, kde upravit vzhled agenta; Odhlásit a Smazat účet jsou na konci sekce Účet a licence.',
    ],
    en: {
      title: 'Robots on the ground and app-wide refresh',
      items: [
        'Every robot stands on the ground, Mochi and Rover included.',
        'A new empty-state icon in brand colours.',
        'Refreshing data shows across the whole app – a subtle violet veil with the logo.',
        'The assistant tells you where to change an agent’s look; Sign out and Delete account sit at the end of Account and license.',
      ],
    },
  },
  {
    version: '0.46.26',
    date: '2026-10-18',
    title: 'Klidné rozložení a dnešní den v pozdravu',
    items: [
      'Otevřené hledání nebo upozornění už stránkou nehne ani nic nepřeskládá.',
      'Tenký, decentní posuvník a tlačítka s odsazením, které sedí k jejich výšce.',
      'Roboti mají paže od těla bez mezery, oči uprostřed a stojí nohama na zemi.',
      'Pozdrav vpravo ukazuje dnešní den a dnešní aktivitu – konverzace a tokeny.',
    ],
    en: {
      title: 'Steady layout and today in the greeting',
      items: [
        'Opening search or notifications no longer shifts or rearranges the page.',
        'A thin, quiet scrollbar and buttons whose side padding fits their height.',
        'Robots’ arms now grow from the body, eyes sit centred and feet stand on the ground.',
        'The greeting now shows today’s date and today’s activity – conversations and tokens.',
      ],
    },
  },
  {
    version: '0.46.25',
    date: '2026-10-18',
    title: 'Přehled podle Figmy',
    items: [
      'Každé tlačítko na počítači má aspoň 44 px – i v kartách a seznamech.',
      'Pozdrav s pomalu se přelévajícím fialovým přechodem a počtem agentů, kteří pracují a stojí.',
      'Dlaždice Stav agentů se obarví, jen když v nich něco je.',
      'Větší nadpisy sekcí a čitelnější text v kartách.',
    ],
    en: {
      title: 'Overview as designed in Figma',
      items: [
        'Every button on desktop is at least 44 px tall – in cards and lists too.',
        'The greeting has a slowly flowing violet gradient with counts of agents working and stalled.',
        'Agent status tiles take on colour only when they have something in them.',
        'Larger section headings and more readable card text.',
      ],
    },
  },
  {
    version: '0.46.24',
    date: '2026-10-18',
    title: 'Šatník na míru a agenti v cloudu',
    items: [
      'Šatník má 14 nových kousků – od baretu a vikingské helmy po převleky rytíře, žabáka a včelky.',
      'Čepice sedí na temeni a brýle přesně na očích u všech postav a barev.',
      'Agenti pracující v cloudu (claude.ai/code) mají ikonu mraku, místní agenti notebook.',
      'Relaci Claude Code otevřenou v Chromu na claude.ai/code uvidíš živě přes rozšíření (Beta).',
    ],
    en: {
      title: 'Tailored wardrobe and cloud agents',
      items: [
        'The wardrobe has 14 new pieces – from a beret and a viking helmet to knight, frog and bee costumes.',
        'Hats sit on top of the head and glasses exactly on the eyes for every character and colour.',
        'Agents working in the cloud (claude.ai/code) show a cloud icon, local agents a laptop.',
        'A Claude Code session open in Chrome on claude.ai/code now shows up live through the extension (Beta).',
      ],
    },
  },
  {
    version: '0.46.23',
    date: '2026-10-18',
    title: 'Čísla a stavy, kterým se dá věřit',
    items: [
      'Agent po schválení povolení už nehlásí, že tě potřebuje, a pomocní agenti se správně promítnou do hlavní konverzace i do počtů.',
      'Přerušený tah nevypadá jako práce ani jako hotovo a staré selhání po novém tahu zmizí.',
      'Tokeny a odhad ceny za 30 dní počítají jen to období a každý model jeho vlastní cenou.',
      'Limity: Codex nehlásí vyčerpané okno 5 h kvůli týdnu, dvě licence Claude jsou zvlášť a staré měření po obnově se neukáže.',
      'Jedno okno limitu = jedno upozornění, ne tři.',
    ],
    en: {
      title: 'Numbers and states you can trust',
      items: [
        'After you approve a permission the agent no longer says it needs you, and subagents show up correctly on their main conversation and in the counts.',
        'An interrupted turn no longer looks like work or done, and an old failure disappears after a new turn.',
        '30-day tokens and the cost estimate count only that period and price each model at its own rate.',
        'Limits: Codex no longer marks the 5 h window as used up because of the weekly one, two Claude licences are separate, and old readings are not shown after a reset.',
        'One limit window means one alert, not three.',
      ],
    },
  },
  {
    version: '0.46.22',
    date: '2026-10-18',
    title: 'Pozornost k užitku a skutečná loga',
    items: [
      'Když nic neblokuje, Vyžaduje pozornost ukáže agenty, kteří dokončili práci a čekají na další krok, a limity, kterým dochází.',
      'Bez čekajících úkolů karta řekne, co hlídá: žádosti o povolení, selhání a nejvytíženější limit.',
      'Replit, Lovable, v0, DeepSeek, Google AI Studio, NotebookLM, Trae a Amp mají svoje skutečné logo.',
      'Když Claude Desktop dlouho neuložil stav agentů v cloudu, Stav agentů to řekne místo „nikdo nepracuje“.',
      'Okno rozšíření pro Chrome se vždy otevře v plné šířce, ne jako úzký pruh.',
      'Robot v pozdravu je zase Scout, roboti mají oči otevřené a jen občas mrknou a zaškrtnutí u hotové úlohy je vidět i v tmavém režimu.',
    ],
    en: {
      title: 'Useful attention card and real logos',
      items: [
        'When nothing is blocked, Needs attention shows agents that finished and wait for your next step, and limits running low.',
        'With nothing to do, the card says what it watches: permission requests, failures and the busiest limit.',
        'Replit, Lovable, v0, DeepSeek, Google AI Studio, NotebookLM, Trae and Amp show their real logo.',
        'When Claude Desktop has not saved the state of cloud agents for a while, Agent status says so instead of "nobody is working".',
        'The Chrome extension window always opens at full width, never as a thin strip.',
        'The greeting robot is Scout again, robots keep their eyes open and blink now and then, and the check mark on a finished task is visible in dark mode.',
      ],
    },
  },
  {
    version: '0.46.21',
    date: '2026-10-18',
    title: 'Postavy a šatník přesně na míru',
    items: [
      'Oči jsou u všech postav uprostřed obličeje a čepice, brýle i oblečení sedí na každé z nich.',
      'Orbit, Pixel, Nova, Bolt a Mochi dostali vlastní tvář: planetku s prstencem, pixelový úsměv, hvězdu na hrudi, mohutnou hlavu a Mochi je nově buchtička s očima ^^.',
      'Oblečení a doplňky mají jemné hrany jako robot sám, bez výrazných obrysů.',
      'Vzhled agenta změníš klepnutím na jeho robota v detailu.',
      'Upozornění mají ikonu v rovnováze s okrajem i u delšího textu.',
    ],
    en: {
      title: 'Characters and wardrobe that fit',
      items: [
        'Eyes sit in the middle of every face, and hats, glasses and clothes fit every character.',
        'Orbit, Pixel, Nova, Bolt and Mochi have their own look: a ringed planet, a pixel smile, a star on the chest, a sturdy head, and Mochi is now a bun with ^^ eyes.',
        'Clothes and accessories have soft edges like the robot itself, without heavy outlines.',
        'Change an agent\'s look by clicking its robot in the agent detail.',
        'Alerts keep the icon balanced with the edge even for longer text.',
      ],
    },
  },
  {
    version: '0.46.20',
    date: '2026-10-18',
    title: 'Pomocník v novém kabátě a různí roboti',
    items: [
      'Okno pomocníka je ve fialovém přechodu značky, stejně jako jeho tlačítko – s hlavou robota v hlavičce, odpověďmi na kartách a tvými zprávami v přechodu.',
      'Návrhy otázek jsou výrazné kapsle a pole pro dotaz se při psaní zvýrazní.',
      'Profilové obrázky jsou opravdu různí roboti: kulatí, širocí, s obrazovkou nebo kopulí, s vizorem, jedním okem, hvězdičkami i srdíčkem.',
      'U robota v seznamu agentů je dobře vidět, jestli běží na tomto počítači, nebo na webu.',
    ],
    en: {
      title: 'A new look for the assistant and distinct robots',
      items: [
        'The assistant window uses the brand purple gradient like its button – with the robot head in the header, answers on cards and your messages in the gradient.',
        'Suggested questions are clear capsules and the question field lights up while you type.',
        'Profile pictures are truly different robots: round, wide, with a screen or a dome, with a visor, one eye, stars or a heart.',
        'Each robot in the agent list clearly shows whether it runs on this computer or on the web.',
      ],
    },
  },
  {
    version: '0.46.19',
    date: '2026-10-18',
    title: 'Útrata v užším okně a rychlejší první agent',
    items: [
      'Agent, kterého spustíš hned po otevření Agenteeq, se na Macu ukáže v přehledu do 2 sekund.',
      'Útrata: v užším okně se náklady ukážou jako přehledné karty, nic se neschovává mimo obrazovku.',
      'Na telefonu je u dlouhé cesty ke zkopírování vidět, že pokračuje – posuneš ji prstem.',
      'Celou aplikaci jde ovládat klávesnicí s viditelným zvýrazněním a funguje i při přiblížení na 400 %. Hlídá to automatická kontrola přístupnosti.',
    ],
    en: {
      title: 'Spend in narrow windows and a faster first agent',
      items: [
        'An agent you start right after opening Agenteeq shows up in the overview within 2 seconds on a Mac.',
        'Spend: in a narrow window costs appear as clear cards, nothing hides off screen.',
        'On a phone, a long path to copy now shows that it continues – swipe to scroll it.',
        'The whole app works with the keyboard with a visible focus ring and at 400 % zoom. An automatic accessibility check keeps it that way.',
      ],
    },
  },
  {
    version: '0.46.18',
    date: '2026-10-18',
    title: 'AI pomocník, devět postav, 16 barev a tlačítko zpět',
    items: [
      'Pomocník vpravo dole odpovídá jako AI: vlastními slovy, jen o Agenteeq, a nabídne tlačítko přímo na správné místo. Použije Ollamu na tvém počítači, nebo Claude Code na tvoje předplatné. Vypneš ho v Nastavení.',
      'Tlačítka a ovládání mají na počítači jednotnou výšku 44 px.',
      'Devět postav s vlastní stavbou těla: kulatý Orbit, hranatý Pixel, štíhlá Nova, robustní Bolt, baculatý Mochi, vysoký Echo s vizorem, Rover na pásech a Sprout s lístkem. Oblečení a převleky sedí na každou z nich.',
      'Šestnáct barev místo čtyř.',
      'Vedle nadpisu stránky je tlačítko zpět: vrátí tě na předchozí obrazovku, když se překlikneš.',
      'Převlek na celé tělo se teď kombinuje s čepicí i doplňkem na obličej, třeba pirát se slunečními brýlemi a kovbojským kloboukem.',
      'Všechny položky šatníku jsou překreslené do dotažené podoby, čitelné i v tmavém režimu. Přibyly kovbojský klobouk, vrtulková a mikulášská čepice, 3D a srdíčkové brýle, páska přes oko a vesta.',
      'Okno Vzhled agenta se zavře kliknutím mimo něj.',
    ],
    en: {
      title: 'AI assistant, nine characters, 16 colours and a back button',
      items: [
        'The assistant at the bottom right now answers as AI: in its own words, only about Agenteeq, with a button straight to the right place. It uses Ollama on your computer or Claude Code on your subscription. Turn it off in Settings.',
        'Buttons and controls on the desktop share one height of 44 px.',
        'Nine characters with their own build: round Orbit, boxy Pixel, slim Nova, sturdy Bolt, chubby Mochi, tall Echo with a visor, Rover on tracks and Sprout with a leaf. Clothes and costumes fit every one of them.',
        'Sixteen colours instead of four.',
        'A back button next to the page title takes you to the previous screen when you click the wrong thing.',
        'A full-body costume now combines with a hat and a face accessory, for example a pirate with sunglasses and a cowboy hat.',
        'Every wardrobe item has been redrawn to a finished look and reads well in dark mode. New: cowboy hat, propeller and Santa caps, 3D and heart glasses, eye patch and vest.',
        'The agent look window closes when you click outside it.',
      ],
    },
  },
  {
    version: '0.46.17',
    date: '2026-10-17',
    title: 'Aktualizace funguje i z Downloads a z DMG',
    items: [
      'Když Agenteeq spustíš rovnou z Downloads nebo z DMG, aktualizace už nekončí hláškou „nejde zapisovat“: nová verze se nainstaluje do složky Aplikace a Agenteeq se z ní znovu otevře.',
      'Kdyby se nová verze nedala otevřít, vrátí se ta původní. Poprvé z 0.46.16 na 0.46.17 ještě poběží starý aktualizátor, takže Agenteeq jednou přetáhni do složky Aplikace.',
    ],
    en: {
      title: 'Updating works from Downloads and from the disk image',
      items: [
        'When you open Agenteeq straight from Downloads or the disk image, updating no longer fails with “cannot write to the folder”: the new version is installed into the Applications folder and Agenteeq reopens from there.',
        'If the new version cannot be opened, the previous one is restored. The first update from 0.46.16 to 0.46.17 still uses the old updater, so drag Agenteeq into Applications once.',
      ],
    },
  },
  {
    version: '0.46.16',
    date: '2026-10-17',
    title: 'Nový vzhled agenta, klidná upozornění a pravdivější stavy',
    items: [
      'Vzhled agenta má nový dialog s živým náhledem a šatníkem: 8 čepic, 5 doplňků na obličej, 6 kusů oblečení a 8 převleků na celé tělo. Čepici, brýle a oblečení můžeš kombinovat.',
      'Při otevřeném seznamu upozornění stojí stránka pod ním a seznam už neskáče nahoru, když se na pozadí změní data.',
      'Lišta na Macu ukazuje „?“, když Agenteeq nezná čerstvý stav agentů, místo falešné nuly.',
      'Telefon se páruje naskenováním QR kódu v Nastavení, adresu už nikdo nemusí opisovat. Funguje i přes samotný Tailscale.',
      'Čistá instalace ukazuje na každé obrazovce jeden prázdný stav s jednou akcí místo nul a prázdných grafů.',
      'Texty v aplikaci a rozšíření jsou kratší a přesněji vysvětlují, co Agenteeq skutečně zjistí a co vyžaduje připojení.',
      'Pomocník v aplikaci odpovídá na běžné otázky česky i anglicky a ukazuje přímo na odpovídající místo v rozhraní.',
    ],
    en: {
      title: 'New agent look, steady alerts and more truthful states',
      items: [
        'Agent appearance has a new editor with a live preview and a wardrobe: 8 hats, 5 face accessories, 6 outfits and 8 full-body costumes. Hats, glasses and outfits can be combined.',
        'While the alert list is open the page underneath stays still, and the list no longer jumps back to the top when data changes in the background.',
        'The Mac menu bar shows “?” when Agenteeq does not know the current agent state, instead of a false zero.',
        'You pair a phone by scanning a QR code in Settings, so nobody has to retype an address. It also works with Tailscale alone.',
        'A fresh install shows one empty state with a single action on every screen instead of zeros and empty charts.',
        'App and extension text is shorter and more precise about what Agenteeq detects and what needs a connection.',
        'The in-app guide answers common questions in Czech and English and takes you to the relevant place in the interface.',
      ],
    },
  },
  {
    version: '0.46.15',
    date: '2026-10-16',
    title: 'Spolehlivější aktualizace, nový Chrome přehled a aktuální rozhraní',
    items: [
      'Aktualizace aplikace pro Mac má přehledný postup, skutečný průběh stahování a obnovu původní verze při chybě. I se zaseknutou službou jde aplikaci bezpečně ukončit.',
      'Vyčerpaný limit Codexu se hlásí jako problém, ne jako čekání na zadání. Upozornění při rolování nepohybují zbytkem aplikace a odhlášení vyžaduje potvrzení.',
      'Každému agentovi upravíš vzhled přímo v jeho detailu včetně doplňků. Hledání v Dovednostech, editor projektu a ruční obnovení jsou přehlednější.',
      'Chrome rozšíření ukazuje jednu prioritní kartu a časovou osu agentů i chatů. Ovládání funguje klávesnicí a při ztrátě spojení rozlišuje nezjištěný stav od nečinnosti.',
      'Web při instalaci rozliší Mac a Windows, nabídne odpovídající kroky v češtině i angličtině a ruční přepnutí. Kolečko ve WebKitu dojíždí přesně i při pomalejším vykreslování.',
      'Synchronizační ikona má vyváženou velikost, vzhled webu a rozšíření je sjednocený a popis novinek odpovídá skutečnému obsahu této verze.',
    ],
    en: {
      title: 'Safer updates, a new Chrome overview, and a current interface',
      items: [
        'Mac app updates now show clear steps and real download progress, with a rollback if the new app fails to launch. Quitting remains bounded even when the backend is stuck.',
        'Confirmed exhausted Codex limits appear as problems, not as waiting for a prompt. Scrolling notifications stays inside the popup and signing out asks for confirmation.',
        'Customize each agent in its own detail, including accessories. Skills search, the project editor, and manual refresh are cleaner and easier to navigate.',
        'The Chrome extension now shows one priority card and a timeline of agents and chats. Keyboard controls work, and a lost connection is never mistaken for no activity.',
        'The install site distinguishes Mac and Windows, offering accurate Czech and English instructions plus a manual switch. WebKit wheel scrolling reaches its target even on slower frames.',
        'The sync cloud icon is optically balanced, the website and extension share a consistent look, and the release notes now match what this version contains.',
      ],
    },
  },
  {
    version: '0.46.14',
    date: '2026-10-16',
    title: 'Opravené aktualizace Macu a vzhled agentů',
    items: [
      'Aktualizace na Macu teď zastaví službu s časovým limitem a restartuje aplikaci. I když se služba zasekne, ukončení má nezávislou pojistku a původní verze se při chybě spuštění nové obnoví.',
      'Stahování aktualizace ukazuje skutečně přenesené megabajty a jde nechat běžet na pozadí. Instalace přehledně ukazuje dokončené kroky, bez vymyšlených procent nebo zbývajícího času.',
      'Vzhled konkrétního agenta upravíš v jeho detailu: barva, podoba robota, jméno a volitelné doplňky. Výběr už neobsahuje dlouhou systémovou nabídku ostatních agentů.',
      'Ruční obnovení přehledu má nenápadný stavový indikátor místo velké animované scény a respektuje nastavení omezeného pohybu.',
      'Okno Chrome rozšíření má novou prioritní kartu „Jedna hlavní věc“, časovou osu agentů a chatů, ovládání klávesnicí a pravdivé stavy i při odpojení.',
      'Instalační web česky i anglicky rozlišuje Mac a Windows, nabídne správné kroky pro daný systém a umožní ruční přepnutí.',
      'V nastavení je opticky větší mrak synchronizace a webové posouvání plynule dojíždí i při zpomaleném WebKitu.',
    ],
    en: {
      title: 'Reliable Mac updates and personalized agents',
      items: [
        'On Mac, updating now shuts down the service with a fixed timeout before restarting. Even a stuck service cannot block quitting indefinitely, and a failed relaunch restores the previous app.',
        'Update downloads show actual megabytes transferred and can continue in the background. Installation shows completed steps without inventing percentages or time estimates.',
        'Customize each agent in its own detail: name, robot, color and optional accessories. There is no longer a long system dropdown listing every agent.',
        'Manual refresh uses a subtle nonblocking status indicator instead of a large animated scene, and respects reduced-motion settings.',
        'The Chrome extension now has a priority-first card, an agents-and-chats timeline, keyboard navigation and accurate disconnected states.',
        'The Czech and English install pages distinguish Mac and Windows, show matching instructions and let you switch platforms manually.',
        'The account sync cloud icon is optically balanced, and web wheel scrolling reaches its target even in throttled WebKit.',
      ],
    },
  },
  {
    version: '0.46.13',
    date: '2026-10-14',
    title: 'Bezpečnější aktualizace a pravdivé stavy agentů',
    items: [
      'Na Macu aktualizace ukazuje jednotlivé fáze. Při selhání instalace se vrátí ovládání a ukončení aplikace zůstane dostupné; pokud se nová verze nespustí, instalátor obnoví předchozí.',
      'Codex s potvrzeným vyčerpaným limitem už nepůsobí, jako by čekal na nové zadání. Selhání a limity najdeš přímo v Přehledu v části Vyžaduje pozornost.',
      'Upozornění při rolování neposouvají stránku pod sebou. Odhlášení od Google účtu má potvrzení a neodstraňuje data uložená na tomto počítači.',
      'Hledání v Dovednostech začíná vlevo; editor projektu lépe využívá místo a drží Uložit a Zrušit na obrazovce. Úpravy obrázku projektu zůstávají dostupné.',
      'Agenti jsou plynulejší i se stovkou konverzací, anglické popisky a české počty jsou opravené a rozšíření neoznačuje nejisté spojení za vypnutou aplikaci.',
    ],
    en: {
      title: 'Safer updates and accurate agent status',
      items: [
        'On Mac, updates show distinct installation phases. If installation fails, the interface recovers and Quit remains available; a failed new-app launch restores the previous version.',
        'Codex with a confirmed exhausted plan limit no longer pretends to be waiting for a new prompt. Failures and limits appear directly in the Overview under Needs attention.',
        'Scrolling notifications no longer scrolls the page underneath. Google account sign-out asks for confirmation and leaves data saved on this computer intact.',
        'Skills search now starts on the left; the project editor uses space more effectively and keeps Save and Cancel accessible. Image editing remains available.',
        'Agents stay smoother with a hundred conversations, English wording and Czech plural forms improve, and the extension no longer mistakes uncertain connections for a stopped app.',
      ],
    },
  },
  {
    version: '0.46.12',
    date: '2026-10-14',
    title: 'Přesnější vzdálení agenti, limity a opravené ikony',
    items: [
      'Claude Code spuštěný vzdáleně se v Přehledu rozpozná podle skutečného stavu běhu a čekání. Starý údaj o běžící relaci už není vydáván za dokončený.',
      'Napojené modely a zdroje agentů teď přesněji rozlišují, zda je program přítomný, přihlášený a zda se na počítači našly konverzace.',
      'Vyčerpané limity a jejich obnovení se zobrazují česky a ve správné časové zóně; při známém vyčerpaném limitu se nenabízí nefunkční odpověď.',
      'Ikony Apple a PWA už ve zdrojích odpovídají současnému robotovi. Skutečné instalační balíčky musí touto kontrolou projít před zveřejněním.',
    ],
    en: {
      title: 'More accurate remote agents, limits and corrected icons',
      items: [
        'Remote Claude Code sessions now report actual working and waiting states. Stale activity no longer appears as a completed run.',
        'Connected models and agent sources distinguish detected installations, sign-in status and locally discovered conversations more clearly.',
        'Used-up limits and reset times appear in the correct time zone, with a clear message when replying is temporarily unavailable.',
        'Apple and PWA icon sources now match the current robot. Release binaries still require verification before publication.',
      ],
    },
  },
  {
    version: '0.46.11',
    date: '2026-10-13',
    title: 'Jednotné logo a aktuální instalační balíčky',
    items: [
      'Ikona robota má na Macu, Windows, webu a v rozšíření stejné proporce. Staré verze ikon se už nepřibalují k aplikaci.',
      'Web nabízí aktuální skutečně publikovanou Preview verzi pro Mac včetně odkazu na její změny, aniž by zobrazoval neveřejné rozpracované verze.',
      'Na všech stránkách webu včetně chybové stránky je oficiální ikona Agenteeq. Ověření distribučního ZIPu nyní automaticky hlídá staré logo.',
    ],
    en: {
      title: 'Consistent branding and up-to-date installers',
      items: [
        'The robot icon now uses the same proportions across Mac, Windows, the website and the extension. Legacy icon files are no longer bundled.',
        'The website offers the latest actually published Mac Preview alongside its matching release notes, without advertising unpublished drafts.',
        'All site pages, including error pages, use the official Agenteeq icon. The packaged Windows ZIP is now checked for old branding.',
      ],
    },
  },
  {
    version: '0.46.10',
    date: '2026-10-13',
    title: 'Bezpečnější instalace aktualizací',
    items: [
      'Pokud se Mac aplikace při aktualizaci nestihne ukončit, instalační pomocník ji za běhu nepřepíše. Původní aplikace zůstane zachovaná.',
      'Ověření instalačního ZIPu lépe odhalí podstrčený soubor nebo symbolický odkaz, i kdyby obsah měl stejný kontrolní otisk.',
    ],
    en: {
      title: 'Safer update installation',
      items: [
        'If the Mac app fails to quit during an update, the installer helper will not replace it while running. The original app stays intact.',
        'Downloaded ZIP verification detects substituted files and symbolic links more reliably, even if their bytes have the same checksum.',
      ],
    },
  },
  {
    version: '0.46.9',
    date: '2026-10-13',
    title: 'Jistější aktualizace a rychlejší první agent',
    items: [
      'Přepnutí Stable/Preview okamžitě zruší zbytečné stahování včetně rozpracovaného instalátoru.',
      'Před instalací aplikace znovu ověří celý SHA-256 otisk a velikost ZIPu, aby odmítla změněný nebo chybějící soubor.',
      'Neplatná extrémně dlouhá čísla verzí z GitHubu již neovlivní výběr aktualizace.',
      'První konverzace Claude Code se zachytí i po ztracené události při novém založení projects/.',
      'Ikony v rozšíření a exportech pro Chrome Web Store jsou shodné s ověřenými PNG.',
    ],
    en: {
      title: 'Safer updates and faster first agent detection',
      items: [
        'Switching Stable and Preview cancels obsolete downloads immediately, including partially streamed archives.',
        'Before installation, the Mac app rechecks the entire downloaded ZIP against its SHA-256 and size, and refuses missing or altered files.',
        'Unrepresentable GitHub version numbers can no longer interfere with update selection.',
        'The first Claude Code conversation is detected even if a filesystem notification was missed after projects/ was created.',
        'Store review assets and the packaged extension now share the same verified icon PNG files.',
      ],
    },
  },
  {
    version: '0.46.8',
    date: '2026-10-12',
    title: 'Rychleji zpátky k agentům a spolehlivější aktualizace',
    items: [
      'Z Chrome rozšíření lze přepnout přímo do existujícího agenta v nativní aplikaci bez otevření nepřístupné karty prohlížeče.',
      'U více webových chatů přibyly přehledné filtry Vše, Odpovídají a Limity. Stav spojení se po výpadku obnovuje bez falešných počtů.',
      'Přehled a rozšíření používají shodné počítání agentů; po opětovném spojení se už nevrací staré události.',
      'Aktualizační balíčky se stahují průběžně, atomicky a s ověřením SHA-256; souběžná stejná stažení nespotřebovávají síť opakovaně.',
      'Google profilová fotografie může použít bezpečně ověřené náhradní metadata. Skutečné přihlášení i návrat do terminálu ještě vyžadují UAT na Macu.',
      'Před instalací dostupné aktualizace si můžeš v Nastavení otevřít přesné poznámky zveřejněného vydání. Nevydané verze se netváří jako nainstalované.'
    ],
    en: {
      title: 'Faster agent focus and more reliable updates',
      items: [
        'Open an existing local agent directly in the native app from Chrome without an unauthorized browser tab.',
        'Filter multiple web chats by All, Replying and Limits. Connection status recovers after an outage without showing stale counts.',
        'Desktop and extension share the same agent totals; reconnecting cannot replay obsolete events.',
        'Update archives download as verified streams with atomic completion and SHA-256; identical simultaneous downloads share one transfer.',
        'Google profile photos can use a validated fallback metadata field. Live sign-in and terminal navigation still need real-Mac acceptance testing.',
        'Read the exact published release notes from Settings before installing an update. Unpublished versions are not presented as installed.'
      ],
    },
  },
  {
    version: '0.46.7',
    date: '2026-10-12',
    title: 'Bezpečnější Google profilová fotografie',
    items: [
      'Profilová fotka se načítá pouze z ověřených serverů Googlu, i když odkaz přesměrovává.',
      'Příliš velký obrázek se zastaví už během stahování; když se fotku nepodaří načíst, aplikace dál funguje s iniciálami.',
    ],
    en: {
      title: 'Safer Google profile photos',
      items: [
        'Profile photos load only from verified Google servers, including when the URL redirects.',
        'Oversized images are stopped during download. If the photo is unavailable, your account continues to work with initials.',
      ],
    },
  },
  {
    version: '0.46.6',
    date: '2026-10-12',
    title: 'Vidíš, kdy agent potřebuje rozhodnutí',
    items: [
      'Když Claude Code možná čeká na povolení, upozornění se ukáže v Přehledu, Agentech i detailu, místo aby agent vypadal jen jako pracující.',
      'Konverzace spuštěné z terminálu nabízejí pokračování ve správném terminálu; u běžící konverzace se nevytváří druhé spuštění.',
      'V přepisu uvidíš otázky agenta i nabízené možnosti. Pomocník odpoví na „Co na mě čeká?“ podle právě načteného stavu.',
    ],
    en: {
      title: 'See when your agent needs a decision',
      items: [
        'Potential approval waits appear consistently in Overview, Agents and session details instead of looking like ordinary activity.',
        'Terminal-originated sessions direct you back to Terminal without restarting a session that is already running.',
        'Agent questions and suggested answers are visible in transcripts. Ask the helper what needs your attention using live app state.',
      ],
    },
  },
  {
    version: '0.46.5',
    date: '2026-10-12',
    title: 'Volitelné aktualizace Preview',
    items: [
      'V Nastavení si zvolíš Stabilní nebo Preview kanál. Testovací verze zůstanou dobrovolné.',
      'Aktualizace kontrolují skutečný GitHub release i SHA-256 staženého balíčku, ne pouze název verze.',
      'Při přepnutí kanálu se staré nabídky zneplatní; instalaci vždy potvrdíš.',
    ],
    en: {
      title: 'Opt-in Preview updates',
      items: [
        'Choose Stable or Preview in Settings. Experimental releases are always opt-in.',
        'Updates verify the published GitHub release and SHA-256 checksum, not just a version number.',
        'Changing channels clears outdated offers; you still confirm installation.',
      ],
    },
  },
  {
    version: '0.46.4',
    date: '2026-10-12',
    title: 'Jednotné nativní ikony a ověřené balíčky',
    items: [
      'Mac používá jednu skutečnou ikonu v Docku a instalátoru bez starých duplicitních souborů.',
      'Windows aplikace má stejný proporční tvar ikony jako Mac a Chrome.',
      'Instalační balíčky mají SHA-256 kontrolní součty pro ověření stažených souborů.',
    ],
    en: {
      title: 'Consistent native icons and verified downloads',
      items: [
        'The Mac app ships one real Dock and installer icon, without obsolete duplicate assets.',
        'The Windows application icon preserves the same shape and proportions as Mac and Chrome.',
        'Downloadable builds include SHA-256 checksums to verify file integrity.',
      ],
    },
  },
  {
    version: '0.46.3',
    date: '2026-10-11',
    title: 'Stejné proporce loga na Macu i v Chromu',
    items: [
      'Ikona v Docku a malé logo používají stejnou robotickou hlavu, oči a anténu, bez deformace při zmenšování.',
      'Sjednocené jsou ikony v menu baru, Chrome extension, na webu i v Chrome Web Store.',
    ],
    en: {
      title: 'One consistent icon across Mac and Chrome',
      items: [
        'Dock and small icons now share the same robot head, eyes and antenna, scaled without changing proportions.',
        'Menu bar, Chrome extension, website and Chrome Web Store icons use one consistent design.',
      ],
    },
  },
  {
    version: '0.46.2',
    date: '2026-10-11',
    title: 'Jistější připojení a skutečný stav dat',
    items: [
      'Claude Code a Codex: připojení se potvrdí až po ověření přihlášení a novém načtení dostupných údajů o účtu.',
      'V Nastavení nyní najdeš všech devět podporovaných webových služeb. Uvidíš, kdy rozšíření skutečně poslalo data.',
      'Opravené návraty z prohlížeče a zabezpečené adresy služeb. Google přihlášení už nezaměňuje úspěch s dokončenou synchronizací.',
    ],
    en: {
      title: 'More reliable connections and honest data status',
      items: [
        'Claude Code and Codex connections are confirmed only after login verification and a fresh account-data check.',
        'Settings now lists all nine supported web services and shows when the extension actually observed their data.',
        'Safer service URLs and browser return flows. Google sign-in no longer implies cloud sync has already completed.',
      ],
    },
  },
  {
    version: '0.46.1',
    date: '2026-10-10',
    title: 'Jednotný vzhled a spolehlivější instalace',
    items: [
      'Značka Agenteeq má sjednocenou bílou anténu na webu, v aplikaci a rozšíření pro Chrome.',
      'Opravené podklady pro Chrome Web Store a testování instalace na Macu i Windows.',
    ],
    en: {
      title: 'Consistent branding and more reliable installation',
      items: [
        'The Agenteeq robot now has the same white antenna across the website, app and Chrome extension.',
        'Fixed Chrome Web Store assets and installation checks for Mac and Windows.',
      ],
    },
  },
  {
    version: '0.46.0',
    date: '2026-10-09',
    title: 'Robotí profilové obrázky',
    items: [
      'Profilové obrázky v Nastavení jsou teď roboti Agenteeq – 29 povah v barvách značky.',
      'Web má nový úvod: celý Přehled aplikace v prostoru a kolem něj roboti.',
    ],
    en: {
      title: 'Robot profile pictures',
      items: [
        'Profile pictures in Settings are now Agenteeq robots – 29 characters in the brand colours.',
        'The website has a new intro: the whole Overview in 3D space with robots around it.',
      ],
    },
  },
  {
    version: '0.45.1',
    date: '2026-10-08',
    title: 'Robot i v prázdných stavech',
    items: [
      'Prázdné stránky místo starých barevných tvarů ukazují odpočívajícího robota Agenteeq ve značkové fialové.',
    ],
    en: {
      title: 'The robot in empty states too',
      items: [
        'Empty pages now show a resting Agenteeq robot in the brand violet instead of the old coloured shapes.',
      ],
    },
  },
  {
    version: '0.45.0',
    date: '2026-10-08',
    title: 'Odpověz agentovi přímo z aplikace',
    items: [
      'V detailu konverzace Claude Code můžeš agentovi odpovědět – pokračuje na pozadí a ty nemusíš otevírat Terminál ani aplikaci Claude.',
      'Zvolíš, jestli agent smí jen plánovat, nebo i upravovat soubory. Když odpověď nejde, aplikace řekne proč.',
      'Rozšíření pro Chrome má vzhled aplikace a ukazuje i agenty na počítači: kdo čeká na tebe a kdo pracuje.',
    ],
    en: {
      title: 'Reply to an agent right from the app',
      items: [
        'In a Claude Code conversation you can reply to the agent – it continues in the background, no Terminal or Claude app needed.',
        'Choose whether the agent may only plan or also edit files. When replying isn’t possible, the app says why.',
        'The Chrome extension looks like the app and shows agents on your computer too: who is waiting for you and who is working.',
      ],
    },
  },
  {
    version: '0.44.0',
    date: '2026-10-08',
    title: 'Stav agentů na první pohled',
    items: [
      'Vedle rozhodnutí je nový box Stav agentů: jedna věta, jestli je vše v pořádku, počty a případné problémy s odkazem.',
      'Karty v „Právě teď“ mají štítek stavu – Běží, Čeká na tebe, Selhalo, Limit, Hotovo.',
      'Vybraný filtr je vidět (kapsle v barvě značky) a vyhledávání ⌘K najde i dovednosti.',
      'Jednotné zaoblení rohů v celé aplikaci, toast jako kapsle a Slonovina bez tmavého panelu.',
    ],
    en: {
      title: 'Agent status at a glance',
      items: [
        'Next to decisions there is a new Agent status box: one sentence on whether all is well, counts and any problems with a link.',
        'Cards under “Right now” have a status label – Running, Waiting for you, Failed, Limit, Done.',
        'The selected filter is visible (a brand-coloured pill) and ⌘K search finds skills too.',
        'Consistent corner rounding across the app, a pill-shaped toast and Ivory without the dark panel.',
      ],
    },
  },
  {
    version: '0.43.0',
    date: '2026-10-08',
    title: 'Roboti mluví',
    items: [
      'Najeď na robota agenta a řekne ti ve světlé bublině, co právě dělá. Bublina si sama najde místo, kde nic nezakryje.',
      'Když na tebe agent začne čekat nebo doběhne, jeho robot se jednou sám ozve.',
      'Klepni na robota u pozdravu – zamává, poskočí nebo nakloní hlavu. A občas zacituje kultovní film.',
      'Přehled drží stejnou šířku obsahu jako ostatní stránky – pozdrav i pole pro zadání sedí s nadpisem.',
    ],
    en: {
      title: 'The robots talk',
      items: [
        'Hover over an agent’s robot and it tells you in a light bubble what it is doing. The bubble finds a spot where it covers nothing.',
        'When an agent starts waiting for you or finishes, its robot speaks up once on its own.',
        'Click the robot next to the greeting – it waves, hops or tilts its head. And now and then it quotes a cult film.',
        'The Overview keeps the same content width as every other page – the greeting and task field line up with the page title.',
      ],
    },
  },
  {
    version: '0.42.0',
    date: '2026-10-08',
    title: 'Pomocník a pohodlnější zadávání práce',
    items: [
      'Nový pomocník vpravo dole: najde dřívější konverzaci („před 3 měsíci jsme řešili…“) se kterýmkoli agentem na tomto počítači, nebo poradí, kde co zapnout. Hledá jen lokálně.',
      'Agenta vybereš přímo v poli pro zadání – nabídka s hledáním a ovládáním z klávesnice. Režim, projekt a složka jsou hned pod textem.',
      'Robot na Přehledu ukazuje, jestli na tebe někdo čeká. Jinde už nezabírá místo: malý robot vpravo dole nabídne radu, když ji chceš.',
      'Levý panel má zaoblené rohy. V horní liště Macu je nově hlava robota a při spuštění tě přivítá robot s fialovým odleskem.',
    ],
    en: {
      title: 'Assistant and easier task entry',
      items: [
        'A new assistant in the bottom-right corner: finds an earlier conversation (“about 3 months ago we worked on…”) with any agent on this computer, or shows where to turn things on. It searches only locally.',
        'Pick the agent right inside the task field – a searchable menu you can use with the keyboard. Mode, project and folder sit just below the text.',
        'The robot on the Overview shows whether anyone is waiting for you. Elsewhere it no longer takes up space: a small robot in the corner offers a tip when you want one.',
        'The left panel has rounded corners. The Mac menu bar now shows the robot head, and the app opens with the robot and a violet shimmer.',
      ],
    },
  },
  {
    version: '0.41.0',
    date: '2026-10-08',
    title: 'Nový vzhled s roboty',
    items: [
      'Přehled začíná zadáním práce a ukazuje, co čeká na tebe. Každý agent má svého robota, kterému můžeš dát jméno, podobu a barvu.',
      'Roboti ukazují stav: pracující píše, ten, který tě potřebuje, zvedne ruku a zamává. Pohyb jde ztišit a respektuje nastavení systému.',
      'Nové logo a písmo Satoshi v aplikaci, na webu i v rozšíření.',
    ],
    en: {
      title: 'A new look with robots',
      items: [
        'The Overview starts with describing the work and shows what is waiting for you. Every agent has its own robot you can name, shape and colour.',
        'Robots show status: a working one types, one that needs you raises a hand and waves. Motion can be calmed and respects your system setting.',
        'A new logo and the Satoshi typeface in the app, on the web and in the extension.',
      ],
    },
  },
  {
    version: '0.40.0',
    date: '2026-10-08',
    title: 'Upozornění na telefon',
    items: [
      'Spárovaný telefon může dostávat stejná upozornění jako Mac, i se zavřenou aplikací: zapneš je v telefonu v Nastavení → Upozornění. Posílá je přímo tvůj Mac, šifrovaně, bez účtu a bez serveru Agenteeq. Potřebuje HTTPS (tailscale serve nebo tunel) a v iPhonu aplikaci uloženou na plochu.',
    ],
    en: {
      title: 'Notifications on your phone',
      items: [
        'A paired phone can now get the same alerts as your Mac, even with the app closed: turn them on from the phone under Settings → Alerts. Your Mac sends them directly, encrypted, with no account and no Agenteeq server. It needs HTTPS (tailscale serve or a tunnel), and on iPhone the app saved to the Home Screen.',
      ],
    },
  },
  {
    version: '0.39.0',
    date: '2026-10-07',
    title: 'Statistiky za rok, štítky a odhad ceny projektů',
    items: [
      'Statistiky ukážou i posledních 90 dní a 12 měsíců. Agenteeq si od teď každý den ukládá souhrn tokenů, aplikací, modelů a složek, takže starší čísla už po 30 dnech nezmizí. Dny před začátkem ukládání v grafu chybí a aplikace to řekne.',
      'Projekty mají štítky s filtrem nad seznamem a nový projekt založíš ze šablony Agentura a klient, Vývoj nebo Marketing s předvyplněnými podklady.',
      'Detail projektu odhadne, kolik by jeho tokeny stály přes API Anthropicu. Je to jen odhad s datem ověření ceníku – předplatné se platí paušálem a modely bez ověřené ceny se nedopočítávají.',
      'Rozšíření pro Chrome najde Agenteeq i na jiném portu než 4620 – nastavíš ho v okně rozšíření.',
      'Claude Code bez hooků: úprava souboru, která dlouho čeká, se teď ukáže jako rozhodnutí s textem „Nejspíš čeká na tvé povolení“. Čtení souborů už falešné „možná čeká“ nedostane.',
    ],
    en: {
      title: 'A year of statistics, tags and project cost estimates',
      items: [
        'Statistics now cover the last 90 days and 12 months. Agenteeq saves a daily summary of tokens, apps, models and folders, so older numbers no longer disappear after 30 days. Days before saving started are missing from the chart, and the app says so.',
        'Projects have tags with a filter above the list, and you can start a new project from the Agency and client, Development or Marketing template with a prefilled brief.',
        'Project details estimate what their tokens would cost through the Anthropic API. It is only an estimate with the price list’s verification date – subscriptions are a flat fee, and models without a verified price aren’t guessed.',
        'The Chrome extension can find Agenteeq on a port other than 4620 – set it in the extension window.',
        'Claude Code without hooks: a file edit that waits a long time now shows as a decision with “Most likely waiting for your permission”. Reading files no longer gets a false “may be waiting”.',
      ],
    },
  },
  {
    version: '0.38.2',
    date: '2026-10-07',
    title: 'Hledání do hloubky, Claude a jistější ovládání',
    items: [
      'Hledání (⌘K) najde i sekce uvnitř stránek a jednotlivá nastavení: napiš „limity“ a skočíš rovnou na limity ve Statistikách nebo na upozornění na limit. Rozumí tvarům slov i překlepům, šedě našeptává a Tab doplní; bez dotazu nabídne naposledy otevřené.',
      'Ve Statistikách uvidíš poslední skutečně naměřené vytížení limitů Claude Desktopu i s datem odečtu. Tokeny ani cenu z něj neodvozujeme.',
      'Zavření modalu projektu už neposune stránku a upozornění mají viditelný hover i klávesnicový fokus.',
    ],
    en: {
      title: 'Deeper search, Claude and steadier interactions',
      items: [
        'Search (⌘K) now finds sections inside pages and individual settings: type “limits” and jump straight to the limits in Statistics or to the limit notification. It handles word forms and typos, suggests the rest in grey and Tab completes it; with no query it offers what you opened recently.',
        'Statistics show the latest actual Claude Desktop limit readings with their date. They are not converted into tokens or cost.',
        'Closing a project modal no longer moves the page, and notifications have visible hover and keyboard focus states.',
      ],
    },
  },
  {
    version: '0.38.1',
    date: '2026-10-06',
    title: 'Aktualizace jedním klepnutím',
    items: [
      'Novou verzi nainstaluješ jedním klepnutím na Aktualizovat: Agenteeq ji stáhne, ověří, nainstaluje a sám se restartuje.',
      'Když aplikaci nahradíš novou verzí ručně, při dalším otevření se do ní sama restartuje místo staré kopie běžící na pozadí.',
    ],
    en: {
      title: 'One-click updates',
      items: [
        'Install a new version with one click on Update: Agenteeq downloads it, verifies it, installs it and restarts itself.',
        'If you replace the app with a new version by hand, it restarts into it the next time you open it instead of the old copy running in the background.',
      ],
    },
  },
  {
    version: '0.38.0',
    date: '2026-10-06',
    title: 'Čtyři vzhledy',
    items: [
      'Vyber si ze čtyř vzhledů v Nastavení → Vzhled a jazyk: Úsvit a Půlnoc, nebo Slonovina a Eben s tmavou scénou nahoře. Přepínač Střídat podle systému střídá světlý a tmavý vzhled vybraného páru.',
      'Karta účtu ukazuje fotku, jméno a ověřený e-mail z Googlu a kdy ses naposledy přihlásil. Fotka, která se nenačte hned, se načte znovu sama.',
      'Nastavení má kartu Nápověda a zkratky a karta Soukromí přesně říká, co a kdy odchází z tohoto Macu.',
    ],
    en: {
      title: 'Four looks',
      items: [
        'Choose from four looks in Settings → Appearance and language: Dawn and Midnight, or Ivory and Ebony with a dark stage at the top. Switch with the system alternates the light and dark look of the chosen pair.',
        'The account card shows your Google photo, name and verified email, and when you last signed in. A photo that doesn’t load right away loads again on its own.',
        'Settings has a Help and shortcuts card, and the Privacy card says exactly what leaves this Mac and when.',
      ],
    },
  },
  {
    version: '0.37.1',
    date: '2026-10-06',
    title: 'Čitelnost nového vzhledu',
    items: [
      'Rozšíření pro Chrome se přidá jedním kliknutím z Chrome Web Store a s aplikací se spáruje samo.',
      'Šedý doplňkový text je čitelný i tam, kde leží přímo na barevném pozadí vzhledu Den.',
      'Karta Útraty bez připojeného API má na telefonu ikonu, text a tlačítko srovnané pod sebou.',
    ],
    en: {
      title: 'Readability of the new look',
      items: [
        'The Chrome extension installs with one click from the Chrome Web Store and pairs with the app on its own.',
        'Secondary grey text stays readable where it sits directly on the coloured Day background.',
        'On a phone, the Spend card without a connected API lines up its icon, text and button.',
      ],
    },
  },
  {
    version: '0.37.0',
    date: '2026-10-05',
    title: 'Každý agent hned a jednou',
    items: [
      'Nový vzhled Den a Noc: Den je světlé sklo nad tichou oblohou, Noc jeho zrcadlo v půlnoční modré. Barvy mají stálý význam – šalvěj pracuje, okr čeká, růže potřebuje tebe.',
      'Každý spuštěný agent se ukáže jednou a bez obnovení stránky: Codex a Gemini z npm už nejsou dvakrát, nová konverzace v prohlížeči nenechá druhý záznam a Cursor je vidět do vteřiny. Nově se rozpoznává aplikace Codex.',
      'Když se nepodaří zjistit, co běží, Přehled to řekne a ukáže poslední známý stav místo prázdna.',
      'Synchronizace s účtem přidá Mac do účtu dřív, než se zapne, a když něco selže, karta účtu řekne proč. Přehled na webu ukazuje, jak čerstvá data jsou, a obnovuje se sám.',
      'Agenteeq jde nainstalovat bez Terminálu: stránka Instalace s tlačítky pro Mac i Windows a jedním postupem pro první otevření.',
      'Místo vysvětlivek tlačítka, která věc rovnou udělají, a plynulá animace obnovy dat.',
    ],
    en: {
      title: 'Every agent, once and right away',
      items: [
        'A new Day and Night look: Day is light glass over a quiet sky, Night is its mirror in midnight blue. Colours keep one meaning – sage is working, ochre is waiting, rose needs you.',
        'Every running agent shows up once and without reloading: Codex and Gemini from npm no longer appear twice, a new browser conversation leaves no second entry and Cursor appears within a second. The Codex app is now recognised.',
        'When Agenteeq can’t find out what’s running, Overview says so and keeps the last known state instead of showing nothing.',
        'Account sync adds your Mac to the account before it turns on, and the account card says why if something fails. The web overview shows how fresh the data is and refreshes on its own.',
        'Agenteeq installs without Terminal: an Install page with Mac and Windows buttons and one set of steps for the first launch.',
        'Buttons that do the job instead of explanations, and a smooth refresh animation.',
      ],
    },
  },
  {
    version: '0.36.4',
    date: '2026-10-05',
    title: 'Oddělené účty Codexu a Claude',
    items: [
      'Útrata načítá účet, plán, limity a kredity Codexu společně z aktuální odpovědi Codexu. Starý přepis už nemůže vytvořit falešný aktuální plán.',
      'Při přepnutí licence zůstane předchozí účet jen jako rozpoznaný. Jeho limity a kredity se nikdy nevydávají za živá data. Claude Code ověřuje každý nalezený izolovaný profil zvlášť.',
    ],
    en: {
      title: 'Separate Codex and Claude accounts',
      items: [
        'Spend reads the current Codex account, plan, limits and credits together from Codex. An older transcript can no longer create a false current plan.',
        'When you switch licences, the previous account remains only as recognised. Its limits and credits are never shown as live data. Claude Code verifies every discovered isolated profile separately.',
      ],
    },
  },
  {
    version: '0.36.3',
    date: '2026-10-04',
    title: 'Claude v Přehledu limitů',
    items: [
      'Claude je v Přehledu vidět i bez čerstvého měření. Pokud Claude Code potvrdí odhlášení, karta vede k přihlášení; jinak počká na skutečná data. Procenta ani obnovu si nedomýšlí.',
      'Nastavení teď rozlišuje zapnuté hooky Claude Code od přihlášeného účtu. Změna přihlášení se propíše bez opětovného načtení aplikace.',
    ],
    en: {
      title: 'Claude in the limits overview',
      items: [
        'Claude remains visible in Overview without a fresh measurement. If Claude Code confirms you are signed out, the card leads to sign-in; otherwise it waits for real data. It never guesses percentages or reset times.',
        'Settings now distinguishes enabled Claude Code hooks from a signed-in account. Sign-in changes appear without reloading the app.',
      ],
    },
  },
  {
    version: '0.36.2',
    date: '2026-10-04',
    title: 'Srovnané filtry na Agentech',
    items: [
      'Filtry na Agentech drží jednu mřížku: stav nahoře, pod ním karta s řádky Zdroj, Služba a Projekt. Čipy začínají na jedné svislé ose, každý řádek má stejnou výšku a hledání s tlačítkem Vybrat stojí vpravo na společném okraji.',
      'Aplikace pro Windows ukazuje při spuštění stejnou načítací animaci jako Mac.',
    ],
    en: {
      title: 'Tidy filters on Agents',
      items: [
        'The filters on Agents follow one grid: status on top, then a card with Source, Service and Project rows. Chips start on one vertical line, every row has the same height, and search and Select sit on a shared right edge.',
        'The Windows app shows the same loading animation as the Mac at startup.',
      ],
    },
  },
  {
    version: '0.36.1',
    date: '2026-10-04',
    title: 'Nová načítací obrazovka v aplikaci pro Mac a klidné karty projektů',
    items: [
      'Aplikace pro Mac ukazuje od prvního okamžiku animovanou značku Agenteeq místo prostého nápisu a drží ji, dokud se nenačtou data. Pak se plynule rozplyne do Přehledu.',
      'Karty projektů mají stálou velikost: když se do nich načítají čísla, graf nebo loga služeb, nic neposkočí.',
    ],
    en: {
      title: 'The new loading screen in the Mac app and steady project cards',
      items: [
        'The Mac app shows the animated Agenteeq mark from the very first moment instead of a plain caption, keeps it until your data is loaded and then fades smoothly into Overview.',
        'Project cards keep a steady size: nothing jumps while numbers, the chart or service logos load into them.',
      ],
    },
  },
  {
    version: '0.36.0',
    date: '2026-10-04',
    title: 'Eura, okamžitá detekce agentů a přehledný účet',
    items: [
      'Částky jsou ve výchozím stavu v eurech. Dřívější koruny se jednou převedou kurzem i s rozpočty; ručně zvolenou měnu aplikace nemění.',
      'Spuštěný AI nástroj je v Přehledu do 2 sekund a běžící nástroje jsou vidět vždy všechny. Nově zachycené nástroje ukáže karta nahoře v Přehledu místo plovoucího okna.',
      'Zjištěný plán Claude nebo ChatGPT má přesnou úroveň a cenu z veřejného ceníku s odkazem a datem ověření.',
      'Účet Agenteeq má přehlednou kartu s fotkou z Googlu. Přihlášení zapne synchronizaci souhrnů a výpadek sítě ani serveru už neodhlásí.',
      'Oficiální loga Warpu, Windsurfu, Kira, Zedu, Goose, OpenCode a Antigravity, klidnější načítací obrazovka a upozornění zarovnaná do jedné osy.',
    ],
    en: {
      title: 'Euros, instant agent detection and a clearer account',
      items: [
        'Amounts are in euros by default. Earlier koruna amounts are converted once at the exchange rate, budgets included; a currency you picked yourself stays as it is.',
        'A launched AI tool shows up in Overview within 2 seconds and all running tools are always visible. Newly found tools appear in a card at the top of Overview instead of a floating window.',
        'A detected Claude or ChatGPT plan shows its exact tier and the price from the public price list, with a link and the date it was checked.',
        'The Agenteeq account has a clear card with your Google photo. Signing in turns on summary sync, and a network or server outage no longer signs you out.',
        'Official Warp, Windsurf, Kiro, Zed, Goose, OpenCode and Antigravity logos, a calmer loading screen and alerts aligned on one axis.',
      ],
    },
  },
  {
    version: '0.35.0',
    date: '2026-10-04',
    title: 'Limity Claude i z aplikace Claude',
    items: [
      'Když Claude narazí na limit, Okna limitů ukážou vyčerpané okno s přesným odpočtem do obnovy – i u Claude Code v aplikaci Claude, kde stavový řádek neběží.',
      'Čerstvé měření z Claude Desktopu (nejvýš 30 minut staré) je vidět jako živé okno 5 h a týdne s poznámkou, že čas obnovy neznáme.',
      'Když o limitu Claude nic čerstvého nevíme, přehled všech nástrojů řekne proč a kde měření získat.',
    ],
    en: {
      title: 'Claude limits from the Claude app too',
      items: [
        'When Claude hits a limit, Limit windows show the exhausted window with an exact countdown to reset – also for Claude Code in the Claude app, where the status line doesn’t run.',
        'A fresh Claude Desktop measurement (at most 30 minutes old) appears as a live 5-hour and weekly window, noting that the reset time is unknown.',
        'When there’s no fresh Claude limit data, the all-tools overview says why and where to get a measurement.',
      ],
    },
  },
  {
    version: '0.34.3',
    date: '2026-10-04',
    title: 'Sjednocené ovládací prvky',
    items: [
      'Přepínač zdroje na Agentech má stejnou výšku jako čipy vedle něj; stejně i další tlačítka, která stojí v jednom řádku.',
    ],
    en: {
      title: 'Consistent controls',
      items: [
        'The source switch in Agents now matches the height of the chips next to it, as do other buttons that share a row.',
      ],
    },
  },
  {
    version: '0.34.2',
    date: '2026-10-04',
    title: 'Plány bez ručního zapisování',
    items: [
      'Plány se ukazují jen tehdy, když je Agenteeq zjistí z připojeného Claude Code nebo Codexu. Ruční přidávání licencí a cen zmizelo.',
      'Útrata a rozpočty používají jen ověřené náklady z Admin API. Když zdroj chybí, aplikace neukazuje falešnou nulu; starší záznamy zůstávají v oddělené historii a exportu.',
    ],
    en: {
      title: 'Plans without manual tracking',
      items: [
        'Plans appear only when Agenteeq detects them from connected Claude Code or Codex. Manual license and price entry is gone.',
        'Spending and budgets use only verified Admin API costs. Without a source, the app does not show a false zero; older records remain in a separate history and export.',
      ],
    },
  },
  {
    version: '0.34.1',
    date: '2026-10-04',
    title: 'Přepínače reagují hned',
    items: [
      'Ve Statistikách se po přepnutí období čísla změní okamžitě, i když klikáš rychle po sobě.',
    ],
    en: {
      title: 'Controls respond instantly',
      items: [
        'In Statistics, numbers change the moment you switch the period, even when you click quickly.',
      ],
    },
  },
  {
    version: '0.34.0',
    date: '2026-10-04',
    title: 'Útrata za API po modelech',
    items: [
      'V Útratě rozbalíš měsíc automatické útraty z Admin API a uvidíš, kolik stál který model a kolik tokenů na něm organizace spotřebovala.',
      'Statistiky ukazují pod grafem zvlášť tokeny organizace z Admin API, odděleně od tokenů z tvých konverzací.',
      'Aplikace pro Mac je jen pro Apple Silicon (M1 a novější).',
    ],
    en: {
      title: 'API spend by model',
      items: [
        'In Spend, expand a month of automatic Admin API spend to see what each model cost and how many tokens your organization used on it.',
        'Statistics shows your organization’s Admin API tokens separately below the chart, apart from the tokens from your conversations.',
        'The Mac app is for Apple Silicon only (M1 or later).',
      ],
    },
  },
  {
    version: '0.33.1',
    date: '2026-10-03',
    title: 'Nadpisy na telefonu celé',
    items: [
      'Nadpis obrazovky se na telefonu už nezkracuje na „Stat…“. Stav spojení se v liště ukáže jen tehdy, když se něco děje.',
    ],
    en: {
      title: 'Full screen titles on phones',
      items: [
        'Screen titles no longer get cut to “Stat…” on phones. The connection status only shows in the bar when something is going on.',
      ],
    },
  },
  {
    version: '0.33.0',
    date: '2026-10-03',
    title: 'Plynulé živé seznamy',
    items: [
      'Když agent začne pracovat, seznam se už nepřekresluje celý: změní se jen to, co se opravdu změnilo, a aplikace přitom nezaškobrtne.',
      'Řádek, který právě čteš, zůstane na místě, i když se seznam nad ním přeskládá.',
      'Agent, který se posune nahoru, do nového místa plynule dojede.',
      'Agenti se otevírají rychleji a opakované návštěvy Projektů už nezatěžují paměť.',
      'Všechny pohyby v aplikaci mají jednotné tempo a změna vzhledu proběhne naráz.',
    ],
    en: {
      title: 'Smooth live lists',
      items: [
        'When an agent starts working, the list is no longer redrawn from scratch: only what actually changed is updated, without stutter.',
        'The row you are reading stays in place even when the list above it reorders.',
        'An agent that moves up glides smoothly into its new place.',
        'Agents opens faster and repeated visits to Projects no longer build up memory.',
        'All motion in the app shares one tempo, and switching appearance happens in a single step.',
      ],
    },
  },
  {
    version: '0.32.2',
    date: '2026-10-03',
    title: 'Plynulejší web a přesnější tokeny',
    items: [
      'Obsah na webu nastupuje až ve chvíli, kdy se k němu dostaneš. Pohyb zůstává střídmý a respektuje omezení animací.',
      'Načítání aplikace má novou animovanou scénu Agenteeq.',
      'Codex počítá přírůstky tokenů z jednotlivých požadavků, takže reset čítače nevytvoří falešný skok.',
    ],
    en: {
      title: 'Smoother site and more accurate token counts',
      items: [
        'Site content enters when you reach it. Motion stays restrained and respects reduced-motion settings.',
        'App loading now features an animated Agenteeq scene.',
        'Codex counts token increments from individual requests, so counter resets cannot create false spikes.',
      ],
    },
  },
  {
    version: '0.32.1',
    date: '2026-10-03',
    title: 'Čísla v Přehledu hned ve správné velikosti',
    items: [
      'Počty v pásu Přehledu (potřebuje tebe, selhalo, čeká na zadání) už při otevření nenaskočí drobné, ale vyjedou rovnou ve své velikosti.',
    ],
    en: {
      title: 'Overview numbers at full size from the start',
      items: [
        'The counts in the Overview band (needs you, failed, waiting for input) no longer appear tiny when the screen opens; they roll in at their real size.',
      ],
    },
  },
  {
    version: '0.32.0',
    date: '2026-10-03',
    title: 'Agenteeq sám pozná, co na počítači běží',
    items: [
      'Když poprvé spustíš AI nástroj, o kterém Agenteeq zatím neví, ukáže se karta: co to je, kde pracuje, od kdy běží a co z něj Agenteeq uvidí. Přidáš ho jedním klikem, nebo zvolíš „Nesledovat“ a už se neozve.',
      'Moje nástroje najdeš v Nastavení → Propojení. U každého vidíš, jestli právě běží, a předplatné zapíšeš rovnou do Útraty.',
      'Přehled ukazuje jen nástroje, které opravdu používáš, ne dlouhý seznam „neběží“.',
      'Gemini CLI a Qwen Code se objeví i v nejnovějších verzích, včetně tokenů.',
    ],
    en: {
      title: 'Agenteeq spots what’s running on your computer',
      items: [
        'The first time you run an AI tool Agenteeq doesn’t know yet, a card appears: what it is, where it works, how long it’s been running and what Agenteeq can see. Add it in one click, or choose “Don’t track” and it won’t come up again.',
        'You’ll find My tools in Settings → Connections. For each one you see whether it’s running right now, and you can log its subscription straight in Spend.',
        'Overview shows only the tools you actually use, not a long list of “not running”.',
        'Gemini CLI and Qwen Code now show up in their latest versions too, tokens included.',
      ],
    },
  },
  {
    version: '0.31.4',
    date: '2026-10-02',
    title: 'Spolehlivé čtení dlouhých relací',
    items: ['Dlouhá relace Codexu se načítá postupně, takže se nezastaví na limitu paměti a její tokeny zůstanou v dnešním součtu.', 'Stejně odolně probíhá i kontrola kreditů a interní audit dat.'],
    en: {
      title: 'Reliable long-session reading',
      items: ['Long Codex sessions now load incrementally, so they cannot hit a memory limit or disappear from today’s token total.', 'Credit history and the internal data audit use the same resilient reading path.'],
    },
  },
  {
    version: '0.31.3',
    date: '2026-10-02',
    title: 'Přesné tokeny po kompakci',
    items: ['Denní součet Codexu teď odolá i resetu samostatného cache čítače. Do spotřeby se nepřidá znovu už započítaný kontext.', 'Audit dat používá stejný výpočet jako živý konektor a ověřuje součet proti surovým přepisům.'],
    en: {
      title: 'Accurate tokens after compaction',
      items: ['Codex daily totals now stay accurate when only the cache counter resets. Already counted context is never added again.', 'The data audit uses the same calculation as the live connector and reconciles the total with raw transcripts.'],
    },
  },
  {
    version: '0.31.2',
    date: '2026-10-02',
    title: 'Plány se ověřují samy',
    items: ['Agenteeq aktualizuje plán Claude Code hned po změně přihlášeného účtu a ověří, že je účet stále připojený. Starý soubor po odhlášení už za aktivní plán nevydává.', 'Plán ChatGPT se propíše okamžitě z nových limitních dat Codexu. Pozorování starší než 24 hodin zmizí a skutečná cena se nikdy nedopočítává z veřejného ceníku.', 'Ruční evidence zůstává jen pro další licence, jejichž skutečnou platbu poskytovatel přes podporované rozhraní nesdílí.'],
    en: {
      title: 'Plans verify themselves',
      items: ['Agenteeq updates the Claude Code plan as soon as the signed-in account changes and verifies that the account is still connected. A stale file after sign-out is no longer shown as an active plan.', 'The ChatGPT plan updates immediately from new Codex limit data. Observations older than 24 hours disappear, and the actual price is never inferred from a public price list.', 'Manual records remain only for additional licenses whose actual payment the provider does not expose through a supported interface.'],
    },
  },
  {
    version: '0.31.1',
    date: '2026-10-02',
    title: 'Anglické výstupy bez českých zbytků',
    items: ['V anglickém rozhraní mají CSV exporty útraty a projektů anglické hlavičky i stavy a kalendář používá anglický zápis data.', 'Návrat z přihlášení přes Google je kompletně anglicky. V účtu je přímý odkaz na zásady ochrany soukromí ve správném jazyce.'],
    en: {
      title: 'English outputs without Czech leftovers',
      items: ['In the English interface, Spend and Projects CSV exports use English headers and statuses, and the calendar uses an English date format.', 'The Google sign-in return page is fully English. The account card links directly to the privacy policy in the correct language.'],
    },
  },
  {
    version: '0.31.0',
    date: '2026-10-02',
    title: 'Více licencí na jednom místě',
    items: ['Útrata seskupí více licencí Claude, ChatGPT i dalších služeb. Každou pojmenuješ podle účtu, týmu nebo klienta a vidíš její skutečnou měsíční platbu.', 'Další licenci přidáš přímo z karty služby a každou ukončíš samostatně. Rozpoznaný plán zůstává oddělený od ručně evidovaných plateb.'],
    en: {
      title: 'Multiple licenses in one place',
      items: ['Spend groups multiple Claude, ChatGPT, and other service licenses. Name each one by account, team, or client and see its actual monthly payment.', 'Add another license directly from the service card and end each one separately. The detected plan remains separate from manually recorded payments.'],
    },
  },
  {
    version: '0.30.1',
    date: '2026-10-01',
    title: 'Plány a tokeny bez domněnek',
    items: ['Rozpoznaný plán Claude nebo ChatGPT už nedostane cenu z veřejného ceníku. Do Útraty vstoupí jen ověřený billing nebo skutečná platba, kterou zapíšeš.', 'Souhrn v postranním panelu teď jasně označuje tokeny z lokálních přepisů, aby je nešlo zaměnit za peníze.'],
    en: {
      title: 'Plans and tokens without assumptions',
      items: ['A detected Claude or ChatGPT plan no longer gets a price from a public price list. Only verified billing or an actual payment you enter appears in Spend.', 'The sidebar summary now clearly labels tokens from local transcripts so they cannot be mistaken for money.'],
    },
  },
  {
    version: '0.30.0',
    date: '2026-10-01',
    title: 'Aktualizace připravené bez hledání',
    items: ['Když vyjde nová verze pro tento Mac, uvidíš ji hned v horní liště a jedním kliknutím ji stáhneš.', 'V Nastavení si zvolíš ruční nebo automatické stahování. Automatika připraví ověřený balíček, instalaci si vždy potvrdíš ve Finderu.', 'Při výpadku nebo neplatných datech se aplikace netváří, že je aktuální – stav ukáže až po ověření veřejného releasu.'],
    en: {
      title: 'Updates ready without searching',
      items: ['When a new version for this Mac is released, it appears in the top bar and downloads with one click.', 'In Settings, choose manual or automatic downloads. Automatic mode prepares a verified package; you always confirm installation in Finder.', 'If the network or release data fails, the app never pretends to be current – it only shows a status after verifying the public release.'],
    },
  },
  {
    version: '0.29.9',
    date: '2026-09-30',
    title: 'Čerstvý stav bez přeskoku stránky',
    items: ['Po návratu k oknu nebo síti se nové údaje promítnou přímo do otevřené stránky. Obnova už nemaže rozepsanou práci ani pozici posunu.', 'Anthropic Admin API nyní načítá kompletní denní report. Při chybě se staré náklady a tokeny skryjí, dokud nepřijdou nová ověřená data.'],
    en: {
      title: 'Fresh state without a page jump',
      items: ['Returning to the window or network updates the open page in place. Refresh no longer clears in-progress work or the scroll position.', 'Anthropic Admin API now reads the complete daily report. On an error, old costs and tokens stay hidden until newly verified data arrives.'],
    },
  },
  {
    version: '0.29.8',
    date: '2026-09-30',
    title: 'Procesy bez domněnek',
    items: ['Proces bez přepisu má vlastní jasný stav. Už se nevydává za konverzaci, která čeká na zadání.', 'V detailu uvidíš PID, čas spuštění a pracovní složku. Až se objeví přepis, položka se nahradí ověřenou konverzací.'],
    en: {
      title: 'Processes without assumptions',
      items: ['A process without a transcript has its own clear state. It is no longer presented as a conversation waiting for a task.', 'The detail shows the PID, start time, and working folder. When a transcript appears, it is replaced by the verified conversation.'],
    },
  },
  {
    version: '0.29.7',
    date: '2026-09-30',
    title: 'Čistší posouvání Nastavení',
    items: ['Nadpis a nabídka zůstávají na místě. Horní tlačítka při posouvání na širokém okně nepřekrývají karty a po návratu nahoru se znovu objeví.', 'Popisky a štítky mají čitelnou velikost nejméně 12 px.'],
    en: {
      title: 'Cleaner scrolling in Settings',
      items: ['The heading and navigation stay in place. On wide windows, top controls no longer cover cards while scrolling and reappear when you return to the top.', 'Labels and badges use a readable 12 px minimum.'],
    },
  },
  {
    version: '0.29.6',
    date: '2026-09-30',
    title: 'Plynulejší posun a stálá loga',
    items: [
      'Malé kroky trackpadu v aplikaci se provedou spolehlivěji i po přepnutí obrazovky nebo směru posouvání.',
      'Loga služeb při živé aktualizaci karet zůstávají na místě; změněná značka se načte správně.',
    ],
    en: {
      title: 'Smoother scrolling and stable logos',
      items: [
        'Small trackpad steps in the app respond more reliably after switching screens or changing scroll direction.',
        'Service logos stay visible while cards update live; a changed logo still loads correctly.',
      ],
    },
  },
  {
    version: '0.29.5',
    date: '2026-09-30',
    title: 'Codex z ChatGPT pro Mac je rozpoznaný',
    items: [
      'Agenteeq najde Codex přibalený v ChatGPT pro Mac i při spuštění z Finderu. Stav přihlášení se ověří přímo v Codexu; dostupné jsou také režimy na pozadí a v Terminálu.',
    ],
    en: {
      title: 'Codex in ChatGPT for Mac is recognized',
      items: [
        'Agenteeq finds the Codex CLI bundled with ChatGPT for Mac even when launched from Finder. Sign-in is checked with Codex itself, and background and Terminal modes are available.',
      ],
    },
  },
  {
    version: '0.29.4',
    date: '2026-09-29',
    title: 'Rozhodnutí jen tehdy, když se agent ptá',
    items: [
      'Prázdná sekce rozhodnutí ukazuje skutečný stav: žádný agent teď nečeká na tvou odpověď. Selhání a vyčerpané limity zůstávají ve svých vlastních přehledech.',
    ],
    en: {
      title: 'Decisions only when an agent asks',
      items: [
        'The empty decisions section now shows the actual status: no agent is waiting for your answer. Failures and exhausted limits stay in their own views.',
      ],
    },
  },
  {
    version: '0.29.3',
    date: '2026-09-28',
    title: 'Přehled ukazuje jen ověřený stav',
    items: [
      'Nadpis i podnabídka Nastavení zůstávají při posouvání na místě.',
      'Selhaný agent má vlastní filtr. V „Potřebuje tvé rozhodnutí“ uvidíš jen agenta, který se skutečně ptá.',
      'U limitů se nezobrazuje staré měření ani dopočítaný čas obnovy. Tokeny jsou jasně označené jako záznam z místních přepisů.',
    ],
    en: {
      title: 'The overview shows verified status',
      items: [
        'The Settings heading and submenu remain in place while you scroll.',
        'Failed agents have their own filter. “Needs your decision” shows only agents that actually asked you a question.',
        'Old limit readings and calculated reset times are no longer displayed. Tokens are clearly identified as readings from local transcripts.',
      ],
    },
  },
  {
    version: '0.29.2',
    date: '2026-09-28',
    title: 'Menu Nastavení zůstává na místě',
    items: [
      'Podnabídka na levé straně Nastavení zůstává při posouvání dlouhé skupiny ve stejné výšce. Už nevyjede až k hornímu okraji okna.',
    ],
    en: {
      title: 'The Settings menu stays in place',
      items: [
        'The Settings submenu on the left remains at the same height while you scroll through a long group. It no longer slides up to the top edge of the window.',
      ],
    },
  },
  {
    version: '0.29.1',
    date: '2026-09-28',
    title: 'Posouvání funguje i po změně obrazovky',
    items: [
      'Kolečko a trackpad se znovu plynule rozjedou po posunu klávesnicí, posuvníkem i po přepnutí obrazovky. Předchozí dojezd už další krok nezablokuje.',
      'Noční ticho nepřeruší práci oznámením. Po jeho skončení se ozve jen za upozornění, která stále platí; více událostí za minutu shrne do jedné zprávy.',
    ],
    en: {
      title: 'Scrolling works after switching screens too',
      items: [
        'The mouse wheel and trackpad start scrolling smoothly again after scrolling with the keyboard or the scrollbar, and after switching screens. The previous glide no longer blocks the next step.',
        'Quiet hours don’t interrupt you with notifications. When they end, you only hear about alerts that still apply; several events within a minute are summed up in one message.',
      ],
    },
  },
  {
    version: '0.29.0',
    date: '2026-09-27',
    title: 'Nové okno rozšíření a jednotná tlačítka',
    extension: true,
    items: [
      'Rozšíření pro Chrome má nové okno: nahoře vidíš, kolik agentů právě pracuje, pod tím všechny otevřené konverzace s AI a co v nich agent dělá („odpovídá“, „narazil na limit“, „dokončil před 3 min“). Kliknutím na řádek se přepneš do té karty. V Chromu v jiném jazyce než češtině mluví rozšíření anglicky.',
      'Rozšíření se s Agenteeq spáruje samo hned po instalaci, žádný kód už neopisuješ.',
      'Tlačítka, pole a volby mají v aplikaci, na webu i v rozšíření jeden oblý tvar a jen tři výšky. Vybraná volba už neztuční, takže text při výběru neposkočí.',
      'Napojení Claude Code a Codexu neotevírá Terminál: přihlašovací stránka se otevře rovnou v prohlížeči a Agenteeq napojení sám potvrdí. Když se prohlížeč neotevře, pomůže záložní odkaz.',
      'U každého okna limitů je vidět, kdy se obnoví – přesný čas s odpočtem, nebo výslovně, že ho zdroj neuvádí. Obnova týdenního limitu Claude se už chybně neukazuje na dnešek nebo zítřek.',
    ],
    en: {
      title: 'A new extension window and unified buttons',
      items: [
        'The Chrome extension has a new window: at the top you see how many agents are working right now, below it all open AI conversations and what the agent is doing in each (“replying”, “hit a limit”, “finished 3 min ago”). Click a row to switch to that tab. In Chrome set to a language other than Czech, the extension speaks English.',
        'The extension pairs with Agenteeq on its own right after installation – no more copying a code.',
        'Buttons, fields and options have one rounded shape and just three heights in the app, on the website and in the extension. A selected option no longer turns bold, so the text doesn’t jump when you select it.',
        'Connecting Claude Code and Codex no longer opens Terminal: the sign-in page opens straight in your browser and Agenteeq confirms the connection itself. If the browser doesn’t open, a fallback link helps.',
        'Every limit window shows when it resets – the exact time with a countdown, or an explicit note that the source doesn’t say. The Claude weekly limit reset no longer wrongly shows today or tomorrow.',
      ],
    },
  },
  {
    version: '0.28.1',
    date: '2026-09-26',
    title: 'Vzdálený Claude se objeví v přehledu',
    items: [
      'Claude Code spuštěný vzdáleně z Claude Desktopu se nově načte automaticky z místní cache, včetně už existujících relací. Dříve ho přehled úplně vynechal.',
      'Vidíš poslední hlášený stav a dostupnou část přepisu. Pokud Claude neuložil celou historii a tokeny, aplikace to výslovně řekne. Interní formát tohoto zdroje zůstává v betě.',
    ],
    en: {
      title: 'Remote Claude shows up in the overview',
      items: [
        'Claude Code started remotely from Claude Desktop now loads automatically from the local cache, including sessions that already exist. Previously the overview left it out entirely.',
        'You see the last reported status and the available part of the transcript. If Claude didn’t store the whole history and tokens, the app says so explicitly. The internal format of this source remains in beta.',
      ],
    },
  },
  {
    version: '0.28.0',
    date: '2026-09-26',
    title: 'Napojení agentů a Nastavení drží krok',
    items: [
      'Claude Code se najde i tam, kam ho instalátor přidal mimo cestu Finderu. U agenta je vidět poslední místní aktivita; neznámá instalace se už nevydává za chybějící.',
      'Menu Nastavení přepíná skupiny bez posouvání nadpisu a levého panelu. Kolečko myši má plynulý dojezd a karty při posouvání neposkakují pod kurzorem.',
      'V Nastavení → Vzhled a jazyk si vybereš češtinu nebo English. Jazyk se uloží a rozhraní se načte rovnou v něm.',
      'Web má české i anglické ukázky aplikace a všechny hlavní sekce mají stejné boční okraje. Prohlídka funguje i bez připojení k Macu.',
    ],
    en: {
      title: 'Agent connections and Settings keep up',
      items: [
        'Claude Code is found even where the installer put it outside Finder’s path. The agent shows its last local activity; an unknown installation no longer passes itself off as missing.',
        'The Settings menu switches groups without moving the heading or the left panel. The mouse wheel glides smoothly and cards don’t jump under the cursor while scrolling.',
        'In Settings → Appearance and language you can choose Czech or English. The language is saved and the interface loads straight in it.',
        'The website has Czech and English app previews, and all main sections have the same side margins. The tour works even without a connection to your Mac.',
      ],
    },
  },
  {
    version: '0.27.0',
    date: '2026-09-25',
    title: 'Útratu si stáhneš do tabulky',
    items: [
      'V Útratě u Výdajů je nové tlačítko „Export CSV“. Stáhne posledních 12 měsíců – každé předplatné v každém měsíci, kdy běželo, takže součty sedí s tím, co vidíš v aplikaci.',
      'U každé platby je původní částka, kurz i přepočet do měny, kterou máš v aplikaci, aby šel převod zkontrolovat. Soubor otevřeš rovnou v Excelu nebo Numbers.',
    ],
    en: {
      title: 'Download your spending as a spreadsheet',
      items: [
        'Under Expenses in Spend there’s a new “Export CSV” button. It downloads the last 12 months – every subscription in every month it ran, so the totals match what you see in the app.',
        'Each payment includes the original amount, the rate and the conversion to the currency you use in the app, so the conversion can be checked. The file opens straight in Excel or Numbers.',
      ],
    },
  },
  {
    version: '0.26.0',
    date: '2026-09-25',
    title: 'Rozšíření ukáže, jestli službu čte správně',
    extension: true,
    items: [
      'V okně rozšíření na stránce ChatGPT, Gemini, Claude.ai a dalších klikni na „Ověřit tuto stránku“. Uvidíš, co rozšíření na stránce našlo: konverzaci, pole pro zadání, počty zpráv a jestli zachytilo, že agent pracoval a skončil.',
      'Když něco nesedí, klikni na „Nesedí“ a ulož vzorek stránky. Je to jen stavba stránky bez textu zpráv, názvů a odkazů – podle něj se rozšíření opraví.',
    ],
    en: {
      title: 'The extension shows whether it reads a service correctly',
      items: [
        'In the extension window on ChatGPT, Gemini, Claude.ai and other sites, click “Check the page”. You’ll see what the extension found on the page: the conversation, the prompt field, message counts and whether it caught the agent working and finishing.',
        'If something’s off, click “They don’t” and save a page sample. It’s only the page structure, without message text, titles or links – the extension gets fixed based on it.',
      ],
    },
  },
  {
    version: '0.25.0',
    date: '2026-09-24',
    title: 'Účet Agenteeq a modely napojené jedním klikem',
    extension: true,
    items: [
      'Rozšíření pro Chrome je potřeba jednou spárovat znovu: v Nastavení vytvoř jednorázový kód a vlož ho do rozšíření. Dosavadní spojení přestalo platit.',
      'Při spárování dostane každý prohlížeč vlastní přístupový klíč, který platí jen pro něj. Dřív rozšíření sdílelo klíč s propojením Claude Code, takže kdo ho získal, mohl podvrhnout i upozornění z Claude Code.',
      'Nové spárování starý klíč téhož prohlížeče zneplatní a ostatní prohlížeče nechá připojené. Na disku se ukládá jen otisk klíče, ne klíč samotný.',
      'Modely napojíš jedním klikem v Nastavení → Propojení → Napojené modely. Přihlásíš se přímo u Anthropicu nebo OpenAI a Agenteeq sám pozná, až je hotovo.',
      'Rozšíření pro Chrome už z webových chatů nebere text ani názvy konverzací – jen jestli agent pracuje, nebo čeká.',
      'Souhrny ze všech svých Maců uvidíš i na webu: agentree-fawn.vercel.app/app?ucet. Stačí se přihlásit stejným účtem Google.',
      'Po přihlášení si můžeš zapnout synchronizaci souhrnů: tokeny, útrata, limity a počty agentů. Co přesně odchází, uvidíš v kartě účtu. Vypnutím se souhrny z účtu smažou.',
      'Nově se můžeš přihlásit přes Google v Nastavení → Účet a licence. Z Googlu si Agenteeq vezme jen jméno a e-mail; konverzace a kód zůstávají na tvém Macu. Bez účtu funguje všechno jako dřív.',
      'Přehled, Projekty a Útrata se při otevření plynule rozsvítí: karty vyjedou, měřidlo rozpočtu se dokreslí a čísla vyjedou na své místo. Jen jednou po otevření, ne při každé změně. Když máš v systému omezený pohyb, ukáže se všechno rovnou.',
    ],
    en: {
      title: 'Agenteeq account and one-click model connections',
      items: [
        'The Chrome extension needs to be paired again once: create a one-time code in Settings and paste it into the extension. The previous connection has stopped working.',
        'When pairing, each browser gets its own access key that works only for it. Previously the extension shared a key with the Claude Code connection, so anyone who got hold of it could also fake Claude Code alerts.',
        'A new pairing invalidates the old key of the same browser and leaves other browsers connected. Only a fingerprint of the key is stored on disk, not the key itself.',
        'Connect models with one click in Settings → Connections → Connected models. You sign in directly with Anthropic or OpenAI and Agenteeq notices on its own when it’s done.',
        'The Chrome extension no longer takes text or conversation titles from web chats – only whether the agent is working or waiting.',
        'You can see summaries from all your Macs on the web too: agentree-fawn.vercel.app/app?ucet. Just sign in with the same Google account.',
        'After signing in you can turn on syncing of summaries: tokens, spend, limits and agent counts. The account card shows exactly what is sent. Turning it off deletes the summaries from the account.',
        'You can now sign in with Google in Settings → Account and license. Agenteeq takes only your name and email from Google; conversations and code stay on your Mac. Without an account everything works as before.',
        'Overview, Projects and Spend light up smoothly when opened: cards slide in, the budget gauge draws itself and numbers roll into place. Only once after opening, not on every change. If reduced motion is on in your system, everything appears straight away.',
      ],
    },
  },
  {
    version: '0.24.0',
    date: '2026-09-22',
    title: 'Čísla v Agenteeq odpovídají zdrojům',
    items: [
      'Tokeny Claude Code už nejsou nadsazené. Když relaci rozdělíš (fork), nový soubor si nese celou historii té původní a Agenteeq ji počítal podruhé – za měsíc to dělalo o 59 % víc, než kolik se spotřebovalo.',
      'Kredity Codexu ukazují skutečný zůstatek. Když došly, Codex hlásil nulu, ale Agenteeq dál ukazoval poslední kladné číslo. Teď je vidět nula i kdy byla zjištěná.',
      'Vyčerpaný limit jednoho modelu už nezmizí jen proto, že v téže relaci odpověděl jiný model. Limit ví, který model narazil.',
      'U limitů i kreditů je vidět, jak starý je údaj. Co je staré, je zvýrazněné, aby se to nečetlo jako stav teď.',
      'Místo „dokoupeno“ stojí „doplněno“: z dat Codexu nejde poznat, jestli se kredity koupily, nebo vrátily. A počítá se jen uvnitř jedné konverzace, takže zmizela doplnění, která ve skutečnosti nebyla.',
    ],
    en: {
      title: 'Agenteeq numbers match their sources',
      items: [
        'Claude Code tokens are no longer inflated. When you fork a session, the new file carries the entire history of the original, and Agenteeq counted it twice – over a month that came to 59 % more than was actually used.',
        'Codex credits show the real balance. When they ran out, Codex reported zero, but Agenteeq kept showing the last positive number. Now you see zero and when it was detected.',
        'A used-up limit of one model no longer disappears just because another model replied in the same session. The limit knows which model hit it.',
        'Limits and credits show how old the data is. Stale data is highlighted so it isn’t read as the current state.',
        'Instead of “bought” it now says “topped up”: Codex data can’t tell whether credits were bought or refunded. And it only counts within one conversation, so top-ups that never actually happened are gone.',
      ],
    },
  },
  {
    version: '0.23.1',
    date: '2026-09-22',
    title: 'Grafy v čase říkají pravdu o tom, co je pod kurzorem',
    items: [
      'Kurzor v grafech kreditů a limitů už neuskakuje o dny. Body se ukládají jen v okamžicích změny, takže se dřív hledal „nejbližší bod“ — i když ležel týden jinam. Teď se čte poslední odečet před kurzorem a svislice sleduje kurzor přesně.',
      'Bublina rozlišuje, jestli jsi na skutečném měření („Hodnota“), nebo jestli hodnota jen drží z dřívějška („Poslední známá“ a pod tím, kdy se naměřila).',
      'U zůstatku kreditů je vidět, kdy byl zjištěný. Když je starší než dva dny, zvýrazní se — abys ho nečetl jako stav teď.',
    ],
    en: {
      title: 'Time charts tell the truth about what’s under the cursor',
      items: [
        'The cursor in credit and limit charts no longer jumps by days. Points are stored only when something changes, so the “nearest point” used to be picked — even if it was a week away. Now the last reading before the cursor is used and the vertical line follows the cursor exactly.',
        'The tooltip shows whether you’re on an actual measurement (“Value”) or whether the value is only carried over from earlier (“Last known”, with when it was measured below).',
        'The credit balance shows when it was detected. If it’s older than two days, it’s highlighted — so you don’t read it as the current state.',
      ],
    },
  },
  {
    version: '0.23.0',
    date: '2026-09-22',
    title: 'Telefon připojíš QR kódem',
    items: [
      'V Nastavení → Otevřít na telefonu je vedle jednorázového kódu i QR. Namíříš na něj foťák a telefon se otevře rovnou spárovaný. Nic neopisuješ — ani adresu, ani číslo.',
      'Kód se z adresy hned smaže, takže nezůstane v historii prohlížeče. Šestimístné číslo je pořád pod QR, když čtečku použít nechceš.',
      'Web Agenteeq má tlačítko Stáhnout a poctivý postup pro první spuštění. Snímky na něm ukazují skutečnou aplikaci, ne nakreslenou atrapu.',
    ],
    en: {
      title: 'Connect your phone with a QR code',
      items: [
        'In Settings → Open on phone there’s a QR code next to the one-time code. Point your camera at it and the phone opens already paired. You don’t copy anything — neither the address nor the number.',
        'The code is removed from the address straight away, so it doesn’t stay in the browser history. The six-digit number is still below the QR code if you’d rather not use a scanner.',
        'The Agenteeq website has a Download button and an honest first-launch guide. Its screenshots show the real app, not a drawn mock-up.',
      ],
    },
  },
  {
    version: '0.22.0',
    date: '2026-09-21',
    title: 'Poslední aktivita doplní řádky podle místa',
    items: [
      'Když rozbalíš „Všechny nástroje a služby“, pravý sloupec se prodlouží. Poslední aktivita teď doplní tolik řádků, kolik se pod ni vejde, takže dole nezůstane prázdno. Po sbalení se zase zkrátí.',
      'Banner průvodce má místo barevného přechodu kreslenou žárovku. Je nakreslená čárou v barvě textu, takže drží ve světlém i tmavém režimu.',
    ],
    en: {
      title: 'Recent activity fills rows to fit the space',
      items: [
        'When you expand “All tools and services”, the right column gets longer. Recent activity now fills in as many rows as fit below it, so no empty space is left at the bottom. When collapsed, it shortens again.',
        'The guide banner has a drawn light bulb instead of a colour gradient. It’s drawn with a line in the text colour, so it works in both light and dark mode.',
      ],
    },
  },
  {
    version: '0.21.1',
    date: '2026-09-21',
    title: 'Průvodce se přizpůsobí tvaru obrazovky',
    items: [
      'Na vysokém okně se průvodce natahoval přes celou obrazovku do úzkého sloupce a vizuál plaval uprostřed prázdna. Teď je to vodorovná karta 920 × 600: obrázek vlevo, text vpravo. Na nízkém okně se stáhne na výšku obrazovky, na telefonu jde obrázek nahoru a text pod něj.',
    ],
    en: {
      title: 'The guide adapts to the shape of the screen',
      items: [
        'On a tall window the guide stretched over the whole screen into a narrow column, with the visual floating in empty space. Now it’s a horizontal 920 × 600 card: image on the left, text on the right. On a short window it shrinks to the screen height; on a phone the image goes on top and the text below it.',
      ],
    },
  },
  {
    version: '0.21.0',
    date: '2026-09-21',
    title: 'Průvodce je vidět a mluví o dnešních funkcích',
    items: [
      'V Nastavení je místo nenápadného tlačítka banner s barevným pruhem a popisem, co průvodce ukáže.',
      'Průvodce má novou obrazovku o limitech a penězích: okna limitů všech nástrojů, předplatná přepočítaná do korun kurzem ČNB a kalendářní „Dnes“.',
      'Doplněné texty u projektů (logo klienta, vlastní pořadí karet tažením) a u soukromí (klíč okna aplikace, telefon jen pro čtení).',
    ],
    en: {
      title: 'The guide is visible and covers today’s features',
      items: [
        'Instead of an inconspicuous button, Settings has a banner with a coloured stripe and a description of what the guide shows.',
        'The guide has a new screen about limits and money: limit windows of all tools, subscriptions converted to Czech crowns at the Czech National Bank rate, and a calendar “Today”.',
        'Added texts about projects (client logo, custom card order by dragging) and privacy (app window key, read-only phone).',
      ],
    },
  },
  {
    version: '0.20.1',
    date: '2026-09-21',
    title: 'Rolování ve vyhledávání zůstane ve vyhledávání',
    items: [
      'Když jsi ve vyhledávání (⌘K) dojel seznamem na konec, začala se posouvat stránka vzadu. Kolečko teď patří tomu, co je navrchu: seznam si posouvání nechá u sebe a stránka pod překryvem stojí, dokud vyhledávání nezavřeš.',
      'Totéž platí pro upozornění, dialogy, výběr složky i spodní nabídku na telefonu.',
    ],
    en: {
      title: 'Scrolling in search stays in search',
      items: [
        'When you reached the end of the list in search (⌘K), the page behind it started scrolling. The wheel now belongs to whatever is on top: the list keeps the scrolling to itself and the page under the overlay stays put until you close search.',
        'The same goes for alerts, dialogs, folder picking and the bottom menu on the phone.',
      ],
    },
  },
  {
    version: '0.20.0',
    date: '2026-09-21',
    title: 'Dnes je kalendářní den, karty už neproblikávají',
    items: [
      'Období „Dnes“ počítá od půlnoci. Dosud bylo nejkratší období „24 hodin“, do kterého ráno patřila i noční práce z předchozího dne – proto čísla nesedila s tím, co za dnešek počítáš ty. Obě období jsou teď vedle sebe a přibylo „14 dní“.',
      'Obrázky na kartách projektů zůstanou na místě. Dřív každé překreslení (přetažení karty, příchod živých dat) vyrobilo nový obrázek a pod ním na okamžik prosvitl podkladový přechod.',
      'Vybraná služba ve „Spustit agenta“ měla obrys dvakrát, což na tmavém pozadí vypadalo jako stín. Zůstal jeden.',
      'Stav vpravo nahoře se jmenuje „Připojeno“.',
    ],
    en: {
      title: 'Today is a calendar day, and cards no longer flicker',
      items: [
        'The “Today” period counts from midnight. Until now the shortest period was “24 hours”, which in the morning also included night work from the previous day – that’s why the numbers didn’t match what you count as today. Both periods are now side by side, and “14 days” was added.',
        'Images on project cards stay in place. Previously every redraw (dragging a card, live data arriving) created a new image and the background gradient briefly showed through underneath.',
        'The selected service in “Start agent” had a double outline, which looked like a shadow on a dark background. One remains.',
        'The status in the top right is called “Connected”.',
      ],
    },
  },
  {
    version: '0.19.1',
    date: '2026-09-21',
    title: 'Nabídka vypadá stejně na šířku i na výšku',
    items: [
      'Na monitoru na výšku měla nabídka vlastní vzhled: jiné podbarvení, jiný hover a místo mosazného pruhu tečka. Teď se chová úplně stejně jako na šířku, jen se položky rozestoupí a jsou vyšší, aby se lépe trefovaly.',
      'Dlouhý název se v nabídce zkrátí tečkami místo toho, aby roztlačil panel. Odsazení vlevo a vpravo je díky tomu stejné na každé šířce okna.',
    ],
    en: {
      title: 'The menu looks the same in landscape and portrait',
      items: [
        'On a portrait monitor the menu had its own look: different shading, a different hover and a dot instead of the brass bar. Now it behaves exactly as in landscape; the items are just spaced out and taller so they’re easier to hit.',
        'A long name in the menu is shortened with an ellipsis instead of pushing the panel wider. Thanks to that, the left and right padding is the same at every window width.',
      ],
    },
  },
  {
    version: '0.19.0',
    date: '2026-09-21',
    title: 'Vždy čerstvá data a rychlejší načtení',
    items: [
      'Dovednosti, historie vytížení plánu a extra usage se načítaly jednou za běh aplikace. Kdo přidal SKILL.md nebo odpracoval další hodinu, viděl stará čísla. Teď se čtou při každém otevření stránky – a dosavadní obsah zůstane, dokud nedorazí nový, takže nic nebliká.',
      'Soubory aplikace nesou značku verze počítanou z obsahu. Prohlížeč se serveru zeptá, jestli se něco změnilo, a na nezměněný soubor dostane odpověď v pár bajtech místo celého stažení. Jakmile vydám novou verzi, značka se změní a stáhne se hned.',
      'Živá data zůstávají bez cache: změna je v okně do 25 ms.',
    ],
    en: {
      title: 'Always fresh data and faster loading',
      items: [
        'Skills, plan usage history and extra usage were loaded once per app run. Anyone who added a SKILL.md or worked another hour saw old numbers. Now they’re read every time the page opens – and the existing content stays until the new one arrives, so nothing flickers.',
        'App files carry a version tag computed from their content. The browser asks the server whether anything has changed and, for an unchanged file, gets an answer in a few bytes instead of a full download. As soon as a new version is released, the tag changes and the file downloads straight away.',
        'Live data stays uncached: a change appears in the window within 25 ms.',
      ],
    },
  },
  {
    version: '0.18.4',
    date: '2026-09-21',
    title: 'Přehled jde znovu otevřít v prohlížeči',
    items: [
      'Od zavedení klíče okna vracela adresa 127.0.0.1:4620 v prohlížeči jen „Agenteeq běží“. V Nastavení → Profil a vzhled je teď tlačítko Zkopírovat odkaz: vloží se do Safari nebo Chromu a přehled se otevře. Odkaz platí jen na tomhle Macu a jen do restartu aplikace.',
    ],
    en: {
      title: 'The overview can be opened in a browser again',
      items: [
        'Since the window key was introduced, the address 127.0.0.1:4620 only returned “Agenteeq is running” in a browser. Settings → Profile and appearance now has a Copy link button: paste it into Safari or Chrome and the overview opens. The link works only on this Mac and only until the app restarts.',
      ],
    },
  },
  {
    version: '0.18.3',
    date: '2026-09-21',
    title: 'Jasná hláška, když se podklady neuloží',
    items: [
      'Podklady projektu hlásily „Neuloženo…“, když se čeká na doťukání, a „Neuloženo“, když se zápis nepovedl – rozdíl tří teček. Selhání je teď červené, říká „Neuložilo se! Zkopíruj si text.“ a hlášku dole doplní, proč.',
      'Pro červený toast existoval trojí název tónu. Zůstal jeden, takže se hlášky nemohou rozejít.',
    ],
    en: {
      title: 'A clear message when notes aren’t saved',
      items: [
        'Project notes showed “Not saved…” while waiting for you to finish typing and “Not saved” when saving failed – a difference of three dots. A failure is now red, says “Not saved! Copy your text.” and the message at the bottom explains why.',
        'The red toast had three different tone names. One remains, so the messages can’t drift apart.',
      ],
    },
  },
  {
    version: '0.18.2',
    date: '2026-09-21',
    title: 'Limity hlásí všude totéž a časová osa nic nezamlčí',
    items: [
      'Obnovené okno limitu hlásilo na Přehledu „0 %“, ve Statistikách „Obnoven“ a v rozbaleném seznamu „obnoveno“ – tři různá tvrzení o jednom čísle. Teď všude stojí „Obnoveno“ a vyčerpané okno „Vyčerpáno“.',
      'Časová osa „Dnešní směna“ ukazuje sedm nejdůležitějších agentů. Když jich je víc, stojí pod ní, kolik jich zbývá, s odkazem na seznam Agenti. Dřív se tiše zahodili.',
    ],
    en: {
      title: 'Limits say the same everywhere and the timeline hides nothing',
      items: [
        'A reset limit window showed “0 %” in Overview, “Renewed” in Statistics and “reset” in the expanded list – three different claims about one number. Now it says “Reset” everywhere, and a used-up window says “Used up”.',
        'The “Today’s shift” timeline shows the seven most important agents. If there are more, it says below how many are left, with a link to the Agents list. Previously they were silently dropped.',
      ],
    },
  },
  {
    version: '0.18.1',
    date: '2026-09-21',
    title: 'Bezpečnější práce s cizími repozitáři',
    items: [
      'Git, který Agenteeq spouští v tvých projektech, už nespustí příkaz ze souboru nastavení cizího repozitáře (třeba staženého z internetu). Dřív mohla naklonovaná složka při zobrazení stavu spustit vlastní skript.',
    ],
    en: {
      title: 'Safer work with third-party repositories',
      items: [
        'The Git that Agenteeq runs in your projects no longer runs a command from the settings file of a third-party repository (for example one downloaded from the internet). Previously a cloned folder could run its own script when its status was displayed.',
      ],
    },
  },
  {
    version: '0.18.0',
    date: '2026-09-21',
    title: 'Bezpečnější přístup: telefon jen čte, okno aplikace má klíč',
    items: [
      'Spárovaný telefon teď slouží ke čtení stavu. Nesmí spouštět agenty, měnit nastavení a klíče, instalovat propojení ani procházet disk Macu. Zůstává mu sledování agentů, přepisů, limitů i útraty a označování upozornění za přečtená. Tyhle akce si uděláš na Macu.',
      'Okno aplikace používá klíč, který se vytvoří při každém spuštění. Jiný program nebo jiný uživatel na tomtéž Macu se na místní adrese Agenteeq bez klíče k ničemu nedostane. Propojení s Claude Code a rozšíření pro Chrome fungují jako dřív.',
    ],
    en: {
      title: 'Safer access: the phone only reads, the app window has a key',
      items: [
        'A paired phone is now for reading status. It can’t start agents, change settings and keys, install connections or browse the Mac’s disk. It can still follow agents, transcripts, limits and spend, and mark alerts as read. Do those actions on the Mac.',
        'The app window uses a key that is created at every launch. Another program or another user on the same Mac gets nothing from the local Agenteeq address without the key. The Claude Code connection and the Chrome extension work as before.',
      ],
    },
  },
  {
    version: '0.17.3',
    date: '2026-09-21',
    title: 'Kratší seznam Dovedností a oprava okna rozšíření',
    items: [
      'Dovednosti se načítají po 36 kartách a tlačítkem Zobrazit dalších. Stránka se 147 dovednostmi byla na telefonu vysoká přes 37 000 px, teď asi 9 700 px.',
      'Okno rozšíření pro Chrome se zastaralou verzí přesáhlo 600 px, které Chrome ukáže. Seznam služeb je kratší a všechno se vejde.',
    ],
    en: {
      title: 'A shorter Skills list and an extension window fix',
      items: [
        'Skills load 36 cards at a time, with a Show more button. The page with 147 skills was over 37,000 px tall on a phone; now it’s about 9,700 px.',
        'The Chrome extension window with an outdated version exceeded the 600 px Chrome shows. The list of services is shorter and everything fits.',
      ],
    },
  },
  {
    version: '0.17.2',
    date: '2026-09-20',
    title: 'Menu jako velké dlaždice na monitoru na výšku',
    items: [
      'Když je okno vysoké a otočené na výšku, položky menu v levém panelu se změní na velké dlaždice přes celou šířku panelu. Jsou stejně vysoké, mají stejné mezery a začínají kousek pod profilem, podle návrhu z Figmy. Celá dlaždice je klikatelná a aktivní má tmavé (v tmavém režimu světlé) vyplnění.',
      'Rozměry se řídí výškou okna, takže tvar drží na 1920 i 2560 px.',
    ],
    en: {
      title: 'The menu as large tiles on a portrait monitor',
      items: [
        'When the window is tall and rotated to portrait, the menu items in the left panel turn into large tiles across the full width of the panel. They’re equally tall, equally spaced and start just below the profile, as in the Figma design. The whole tile is clickable and the active one has a dark (in dark mode, light) fill.',
        'The dimensions follow the window height, so the shape holds at 1920 and 2560 px.',
      ],
    },
  },
  {
    version: '0.17.1',
    date: '2026-09-20',
    title: 'Kontrastní tlačítka v tmavém režimu',
    items: [
      'V tmavém režimu jsou hlavní tlačítka (Spustit agenta, Uložit, Vytvořit projekt…), vybrané přepínače, zapnuté přepínače a zatržítka světlá s tmavým písmem. Kontrast je přes 16 : 1, dřív šlo o tmavou plochu na tmavém pozadí.',
    ],
    en: {
      title: 'High-contrast buttons in dark mode',
      items: [
        'In dark mode the main buttons (Start agent, Save, Create project…), selected toggles, switched-on switches and checkboxes are light with dark text. The contrast is over 16 : 1; previously it was a dark surface on a dark background.',
      ],
    },
  },
  {
    version: '0.17.0',
    date: '2026-09-20',
    title: 'Vlastní pořadí karet v detailech a opravené tlačítko Změnit',
    items: [
      'Karty v pravém panelu detailu agenta a detailu projektu si přesuneš tažením za úchyt nahoře uprostřed karty. Zvednutá karta se drží pod myší a ostatní se plynule uhýbají. Pořadí se ukládá do Agenteeq a zůstane i po zavření aplikace.',
      'V Nastavení, v části Vzhled, jde uspořádání karet vrátit tlačítkem Obnovit výchozí.',
      'Tlačítko „Změnit“ u projektu v detailu agenta mělo nulové vnitřní odsazení a text se dotýkal okraje. Opraveno.',
    ],
    en: {
      title: 'Custom card order in details and a fixed Change button',
      items: [
        'Move the cards in the right panel of the agent and project detail by dragging the handle at the top centre of a card. The lifted card stays under the mouse and the others move smoothly out of the way. The order is saved in Agenteeq and stays after you close the app.',
        'In Settings, under Appearance, you can reset the card layout with the Restore default button.',
        'The “Change” button for the project in the agent detail had zero inner padding and the text touched the edge. Fixed.',
      ],
    },
  },
  {
    version: '0.16.0',
    date: '2026-09-20',
    title: 'Řazení projektů tažením, víc barev a čitelnější odznaky',
    items: [
      'Karty projektů si seřadíš tažením: chytíš kartu, zvedne se a ostatní se plynule uhýbají. Na telefonu se táhne za úchyt v rohu karty, z klávesnice Alt a šipkami. Pořadí se ukládá; Esc tah zruší.',
      'Barev projektů je šestnáct a kalná žlutá je nahrazená čistě slunečnicovou. Starší projekty se žlutou se převedou samy.',
      'Logo klienta vyplní celý rámeček tak, jak sis ho vybral(a) ve výřezu, bez bílých pruhů. Logo nahrané dřív s okraji stačí nahrát znovu s volbou Vyplnit.',
      'Zelené odznaky (počet agentů) a vybraná volba vzhledu mají bílé písmo na tmavší zelené, takže se čtou i v malé velikosti.',
    ],
    en: {
      title: 'Sort projects by dragging, more colours and more readable badges',
      items: [
        'Sort project cards by dragging: grab a card, it lifts and the others move smoothly out of the way. On a phone you drag by the handle in the card’s corner, from the keyboard with Alt and the arrow keys. The order is saved; Esc cancels the drag.',
        'There are sixteen project colours, and the muddy yellow is replaced by a clean sunflower. Older projects with yellow convert on their own.',
        'The client logo fills the whole frame the way you chose it in the crop, without white bars. For a logo uploaded earlier with margins, just upload it again with the Fill option.',
        'Green badges (agent count) and the selected appearance option have white text on a darker green, so they’re readable even at a small size.',
      ],
    },
  },
  {
    version: '0.15.2',
    date: '2026-09-20',
    title: 'Vyvážené sloupce bez prázdných ploch',
    items: [
      'Přehled i Statistiky si srovnávají sloupce karet podle skutečné výšky obsahu. Útrata a Poslední aktivita (v Přehledu) a čtveřice žebříčků (ve Statistikách) se přesunou tam, kde je právě míň místa, takže pod kratším sloupcem nezůstává prázdná plocha.',
      'Přesun se dělá jen při znatelném rozdílu, ať karty neskáčou. Na telefonu jde všechno pod sebe ve stejném pořadí jako dřív.',
      'Karty na stránce Útrata mají mezi sebou stejné mezery.',
    ],
    en: {
      title: 'Balanced columns without empty areas',
      items: [
        'Overview and Statistics balance their card columns by the actual height of the content. Spend and Recent activity (in Overview) and the four leaderboards (in Statistics) move to wherever there’s currently less content, so no empty space is left under the shorter column.',
        'Cards only move when the difference is noticeable, so they don’t jump. On a phone everything stacks in the same order as before.',
        'Cards on the Spend page have equal gaps between them.',
      ],
    },
  },
  {
    version: '0.15.1',
    date: '2026-09-20',
    title: 'Přehlednější Dovednosti, výraznější přepínače a živější horní pás',
    items: [
      'Dovednosti mají jasné pořadí: hledání a řazení nahoře, pod nimi popsané filtry Zdroj a Původ. Vybraná položka je tmavá a tučnější, takže je vidět, co je zapnuté.',
      'Jediná karta rozpočtu se roztáhne přes celou šířku, na telefonu také.',
      'Opraveno tlačítko „Všichni agenti“ v horním pásu Přehledu, které mělo bílé pozadí a nečitelný světlý text.',
      'Horní pás Přehledu má výraznější a světlejší barevný přechod.',
    ],
    en: {
      title: 'Clearer Skills, bolder toggles and a livelier top band',
      items: [
        'Skills have a clear order: search and sorting at the top, the labelled Source and Origin filters below. The selected item is dark and bolder, so you can see what’s switched on.',
        'A single budget card stretches across the full width, on a phone too.',
        'Fixed the “All agents” button in the Overview top band, which had a white background and unreadable light text.',
        'The Overview top band has a bolder and lighter colour gradient.',
      ],
    },
  },
  {
    version: '0.15.0',
    date: '2026-09-20',
    title: 'Čitelnější ovládání, výřez obrázků a vlastní kalendář',
    items: [
      'Odkazy jako „Detail“, „Zdroje dat“ nebo „Zobrazit vše“ vypadají jako tlačítka: mají obrys, šipku a při najetí myší se vyplní. Rozbalovací přehled limitů je taky tlačítko.',
      'Obrázek projektu se ukládá s výřezem, který si sám nastavíš: obrázek posouváš tahem a přibližuješ posuvníkem, hned vidíš, co se uloží, a aplikace řekne doporučené rozměry i to, kdy by byl obrázek rozmazaný. Ukládá se ve vysokém rozlišení, takže je na kartě ostrý.',
      'Datum se vybírá v kalendáři ve stylu aplikace místo systémového okna.',
      'Poslední zadání v detailu agenta jde rozbalit celé a ukazuje celý text, ne jen prvních pár slov.',
      'U průměru tokenů je napsáno, z jakého období vychází (předchozích 7 dní).',
    ],
    en: {
      title: 'More readable controls, image cropping and a custom calendar',
      items: [
        'Links like “Details”, “Data sources” or “Show all” look like buttons: they have an outline and an arrow, and fill in on hover. The expandable limits overview is a button too.',
        'The project image is saved with a crop you set yourself: drag to move the image and use the slider to zoom, see straight away what will be saved, and the app tells you the recommended size and when the image would be blurry. It’s saved in high resolution, so it’s sharp on the card.',
        'Dates are picked in a calendar in the app’s style instead of the system window.',
        'The last prompt in the agent detail can be expanded in full and shows the entire text, not just the first few words.',
        'The token average says which period it’s based on (the previous 7 days).',
      ],
    },
  },
  {
    version: '0.14.0',
    date: '2026-09-20',
    title: 'Předplatné v Útratě, aktuální kurz a čitelnější tokeny',
    items: [
      'Útrata teď počítá i předplatné. Agenteeq pozná plán Claude z přihlášeného Claude Code a plán ChatGPT z limitů Codexu. U každého uvidíš, z čeho to zjistil, cenu z ceníku a částku v korunách.',
      'Kurz koruny se stahuje z ČNB a u částek stojí, k jakému dni platí. Ručně zadaný kurz zůstane, jak jsi ho nastavil(a). Když se z dat nedá poznat cena (ChatGPT Pro má dvě), vybereš ji sám a do té doby se nepočítá.',
      'Složení tokenů má vlastní měřítko pro spotřebu a pro cache, takže je vidět poměr vstupu a výstupu i rozdíl mezi zápisem a čtením cache.',
      'Nabídka v levém panelu se drží u sebe i na vysokém monitoru a odznak upozornění ukazuje nejvýš 10+.',
      'Opraven tmavý useknutý stín pod tlačítky ve výběru agenta při zaostření klávesnicí.',
    ],
    en: {
      title: 'Subscriptions in Spend, the current exchange rate and more readable tokens',
      items: [
        'Spend now counts subscriptions too. Agenteeq recognises the Claude plan from the signed-in Claude Code and the ChatGPT plan from Codex limits. For each you see how it was detected, the list price and the amount in Czech crowns.',
        'The crown exchange rate is downloaded from the Czech National Bank, and amounts show which day it applies to. A manually entered rate stays as you set it. When the price can’t be told from the data (ChatGPT Pro has two), you pick it yourself and until then it isn’t counted.',
        'The token breakdown has its own scale for usage and for cache, so you can see the ratio of input to output and the difference between cache writes and reads.',
        'The menu in the left panel stays together even on a tall monitor, and the alert badge shows at most 10+.',
        'Fixed a dark, clipped shadow under the buttons in the agent picker when focused with the keyboard.',
      ],
    },
  },
  {
    version: '0.13.0',
    date: '2026-09-20',
    title: 'Přehled všech limitů, obrázky projektů a klidnější upozornění',
    items: [
      'Upozornění se ukazují po jednom a poznáš je na první pohled: zelená s fajfkou znamená, že se akce povedla, červená s vykřičníkem, že ne. Čtyři stejné černé pruhy pod sebou jsou pryč.',
      'Okna limitů mají rozbalovací přehled všech nástrojů. U každého vidíš změřené limity a stáří měření, a u těch, které limit z místních dat neprozradí, je to napsané přímo – nic se nedomýšlí.',
      'Projekty mají obrázky. Nahraj obrázek karty nebo logo klienta (velké fotky se zmenší samy) a najdeš projekt rychleji. Bez obrázku dostane karta elegantní přechod; barva projektu zůstala jako jemný pruh.',
      'Mapa „Kdy agenti pracují“ se při najetí plynule zvětší a ukáže den, hodinu, počet tokenů, v kolika dnech se tam pracovalo a který nástroj měl největší podíl.',
      'Z levého panelu zmizelo „Živá data“, stav spojení už je nahoře vpravo.',
    ],
    en: {
      title: 'An overview of all limits, project images and calmer notifications',
      items: [
        'Notifications show one at a time and you can tell them apart at a glance: green with a tick means the action worked, red with an exclamation mark means it didn’t. The four identical black bars stacked on top of each other are gone.',
        'Limit windows have an expandable overview of all tools. For each you see the measured limits and how old the measurement is, and for tools whose limit local data doesn’t reveal, it says so directly – nothing is guessed.',
        'Projects have images. Upload a card image or a client logo (large photos are scaled down automatically) and you’ll find the project faster. Without an image the card gets an elegant gradient; the project colour stays as a subtle stripe.',
        'The “When agents work” map smoothly enlarges on hover and shows the day, the hour, the number of tokens, on how many days there was work at that time and which tool had the largest share.',
        '“Live data” has gone from the left panel; the connection status is now in the top right.',
      ],
    },
  },
  {
    version: '0.12.1',
    date: '2026-09-20',
    title: 'Poctivější stavy, přehlednější Nastavení, bezpečnější spouštění',
    items: [
      'Aplikace už netvrdí „nainstalováno“ jen proto, že na disku zůstala složka. Gemini CLI, Qwen Code, Copilot a Cursor se hlásí jako nalezené, jen když je nástroj opravdu na Macu; jinak stojí, že po něm zbyla jen stopa.',
      'Pod číslem „tokenů dnes“ v postranním panelu je vidět, které nástroje ho způsobily, a popisek říká, že jde o vstup a výstup bez cache, ne o cenu ani limit.',
      'Nastavení je o čtvrtinu kratší. Zdroje agentů jsou jeden přehledný seznam, webové služby jedna řada čipů a nenalezené nástroje jsou sbalené. Propojení s Claude Code a instalace pro další lidi se ukážou jen tomu, komu dávají smysl.',
      'Bezpečnost podle nezávislého auditu: konverzace s podvrženým označením už nespustí příkaz s cizím přepínačem, „Otevřít složku“ neotevře balíček jako program, zálohy nastavení Claude Code jsou jen pro tebe a kód pro spárování rozšíření vydá jen Mac.',
    ],
    en: {
      title: 'More honest states, clearer Settings, safer launching',
      items: [
        'The app no longer claims “installed” just because a folder was left on disk. Gemini CLI, Qwen Code, Copilot and Cursor report as found only when the tool is really on the Mac; otherwise it says only a trace of it is left.',
        'Under the “tokens today” number in the side panel you can see which tools caused it, and the label says it’s input and output without cache, not a price or a limit.',
        'Settings are a quarter shorter. Agent sources are one clear list, web services one row of chips, and tools that weren’t found are collapsed. The Claude Code connection and installation for other people only appear for those who can use them.',
        'Security per an independent audit: a conversation with a forged label can no longer run a command with someone else’s flag, “Open folder” won’t open a package as a program, Claude Code settings backups are readable only by you, and only the Mac issues the extension pairing code.',
      ],
    },
  },
  {
    version: '0.12.0',
    date: '2026-09-15',
    title: 'Agenti na telefonu odkudkoli, přes tvou vlastní síť',
    items: [
      'Nová karta v Nastavení: Přístup přes Tailscale. Jedním přepínačem začne Agenteeq naslouchat i na adrese, kterou tomuhle Macu přidělil tvůj tailnet – a ty vidíš agenty z telefonu i mimo domov.',
      'Žádná veřejná adresa přitom nevzniká. Párování telefonu kódem a token platí dál a domácí síť zůstává samostatný přepínač, takže vypnutí jednoho nezavře druhý.',
      'Aplikace ukáže i to, jestli máš přes „tailscale serve“ zapnuté HTTPS. Bez něj si telefon aplikaci neuloží na plochu; spouštět ho za tebe Agenteeq nebude.',
      'Okno rozšíření pro Chrome má teď stejná písma a barvy jako aplikace, včetně nočního režimu.',
      'Agenteeq má vlastní web s popisem a stahováním. Rozhraní na něm zůstává na adrese /app.',
    ],
    en: {
      title: 'Agents on your phone from anywhere, through your own network',
      items: [
        'A new card in Settings: Access via Tailscale. With one switch Agenteeq also starts listening on the address your tailnet assigned to this Mac – and you see your agents on your phone even away from home.',
        'No public address is created. Pairing the phone with a code and the token still apply, and the home network stays a separate switch, so turning one off doesn’t close the other.',
        'The app also shows whether you have HTTPS turned on via “tailscale serve”. Without it the phone won’t save the app to the home screen; Agenteeq won’t start it for you.',
        'The Chrome extension window now has the same fonts and colours as the app, including night mode.',
        'Agenteeq has its own website with a description and downloads. The interface stays on it at the /app address.',
      ],
    },
  },
  {
    version: '0.11.1',
    date: '2026-09-14',
    title: 'Připraveno na dlouhý provoz',
    items: [
      'Když se soubor s daty poškodí, aplikace naběhne dál: data obnoví z poslední zálohy a řekne ti, co se stalo. Poškozený soubor nechá uložený vedle.',
      'Když se změny nedaří uložit na disk (plný disk, práva ke složce), uvidíš to hned v horní části okna – nic se neztratí potichu.',
      'Po náhodném pádu se lokální služba obnoví sama i po týdnech běhu, ne jen třikrát za celou dobu.',
      'Smazaná konverzace z přehledu zmizí hned, projekty připojené odkazem jsou vidět a agent se špatně nastavenými hodinami nesvítí „pracuje“ navždy.',
      'Na Macu bez Claude Code se nenabízí propojení, které nejde použít, a na telefonu jsou menší odkazy lépe trefitelné.',
    ],
    en: {
      title: 'Ready for long-running use',
      items: [
        'When the data file gets damaged, the app still starts: it restores the data from the last backup and tells you what happened. It keeps the damaged file saved alongside.',
        'When changes can’t be saved to disk (full disk, folder permissions), you see it straight away at the top of the window – nothing gets lost silently.',
        'After an unexpected crash the local service recovers on its own even after weeks of running, not just three times in total.',
        'A deleted conversation disappears from the overview straight away, projects attached via a link are visible, and an agent with a wrongly set clock no longer shows “working” forever.',
        'On a Mac without Claude Code, a connection that can’t be used isn’t offered, and smaller links on the phone are easier to tap.',
      ],
    },
  },
  {
    version: '0.11.0',
    date: '2026-09-13',
    title: 'Rozšíření pro Chrome, které víš, že máš',
    extension: true,
    items: [
      'Průvodce i první kroky na Přehledu vysvětlují rozšíření pro Chrome: co dělá a jak ho za minutu nainstalovat.',
      'Rozšíření má nové okno: hned vidíš, jestli je spárované, kdy naposledy poslalo data a které služby sleduje.',
      'Aplikace si pamatuje, že je rozšíření spárované. Po restartu už neukazuje „nenainstalováno“.',
      'Když v Chromu běží starší verze rozšíření, aplikace i rozšíření řeknou, jak ji obnovit.',
      'Po každé aktualizaci se tady ukáže, co se změnilo. Kdykoli se sem vrátíš přes verzi v postranním panelu.',
    ],
    en: {
      title: 'A Chrome extension you know you have',
      items: [
        'The guide and the first steps in Overview explain the Chrome extension: what it does and how to install it in a minute.',
        'The extension has a new window: you see straight away whether it’s paired, when it last sent data and which services it follows.',
        'The app remembers that the extension is paired. After a restart it no longer shows “not installed”.',
        'When an older version of the extension is running in Chrome, both the app and the extension tell you how to update it.',
        'After every update, what changed shows up here. You can come back here any time via the version in the side panel.',
      ],
    },
  },
  {
    version: '0.10.2',
    date: '2026-09-13',
    title: 'Zadání vždy ve schránce, do Gemini se vloží samo',
    items: [
      'Po spuštění aplikace nebo webu je zadání spolehlivě ve schránce. Dřív se kopírování v okně aplikace a na telefonu tiše nepovedlo.',
      'Čeština ve schránce zůstává celá – žádné „n�zev“ místo „název“.',
      'Gemini a Qwen neumí převzít zadání z adresy. S rozšířením se zadání vloží do jejich okna samo, odešleš ho Enterem.',
      'Přehled má pevné sloupce: bloky už neskáčou podle šířky okna a nevznikají prázdné mezery.',
    ],
    en: {
      title: 'The prompt is always on the clipboard, and pastes into Gemini on its own',
      items: [
        'After launching an app or a website, the prompt is reliably on the clipboard. Previously copying silently failed in the app window and on the phone.',
        'Czech on the clipboard stays intact – no more “n�zev” instead of “název”.',
        'Gemini and Qwen can’t take a prompt from the address. With the extension the prompt is pasted into their window on its own; you send it with Enter.',
        'Overview has fixed columns: blocks no longer jump with the window width and no empty gaps appear.',
      ],
    },
  },
  {
    version: '0.10.1',
    date: '2026-09-13',
    title: 'Poctivě o tom, co aplikace nevidí',
    items: [
      'Když ti chybí rozšíření pro Chrome, Přehled i Agenti řeknou, že konverzace z prohlížeče nevidí a jak to napravit.',
    ],
    en: {
      title: 'Honest about what the app can’t see',
      items: [
        'When you’re missing the Chrome extension, Overview and Agents say they can’t see browser conversations and how to fix it.',
      ],
    },
  },
  {
    version: '0.10.0',
    date: '2026-09-13',
    title: 'Útrata ožila, dovednosti mají původ',
    items: [
      'Dovednosti se dají filtrovat podle původu: od Anthropicu, od OpenAI, z pluginu nebo tvoje vlastní.',
      'Nový widget „Kam dnes šly tokeny“ ukáže, který nástroj dnes spotřeboval nejvíc.',
      'Útrata ukazuje kredity a data hned nahoře místo prázdných bloků.',
      'Okno aplikace jde znovu chytit za horní okraj a přesunout.',
    ],
    en: {
      title: 'Spend comes alive, skills have an origin',
      items: [
        'Skills can be filtered by origin: from Anthropic, from OpenAI, from a plugin or your own.',
        'A new “Where today’s tokens went” widget shows which tool used the most today.',
        'Spend shows credits and data right at the top instead of empty blocks.',
        'The app window can be grabbed by its top edge and moved again.',
      ],
    },
  },
  {
    version: '0.9.9',
    date: '2026-09-13',
    title: 'Čísla ověřená proti zdrojům',
    items: [
      'Tokeny v grafech jsou přepočítané třikrát nezávisle a sedí s přepisy Claude Code a Codexu.',
      'Tmavé záhlaví okna místo bílého systémového pruhu, ploché karty bez stínů, čitelný přepis.',
      'Plynulé rolování na displejích 120 a 240 Hz.',
    ],
    en: {
      title: 'Numbers verified against the sources',
      items: [
        'Tokens in the charts have been recalculated three times independently and match the Claude Code and Codex transcripts.',
        'A dark window title bar instead of the white system bar, flat cards without shadows and a readable transcript.',
        'Smooth scrolling on 120 and 240 Hz displays.',
      ],
    },
  },
];

const parts = (v) => String(v).split('.').map((n) => Number(n) || 0);
export function compareVersions(a, b) {
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

// Vydání, která uživatel ještě neviděl. Kdo nikdy nic neviděl (první aktualizace s touto
// funkcí), dostane jen aktuální vydání – ne celou historii najednou.
export function unseenReleases(lastSeen, current) {
  const upTo = RELEASES.filter((r) => compareVersions(r.version, current) <= 0);
  if (!lastSeen) return upTo.slice(0, 1);
  return upTo.filter((r) => compareVersions(r.version, lastSeen) > 0);
}
