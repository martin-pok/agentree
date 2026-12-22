// Jazyk okna rozšíření. Zdrojem textů je čeština přímo v kódu (stejně jako v aplikaci,
// public/js/i18n.js); tr() ji v angličtině přeloží podle slovníku níž. Jazyk bere z _locales
// přes chrome.i18n – tatáž volba jako u názvu a popisu v manifestu, takže okno i karta
// rozšíření v Chromu mluví vždy stejně. Čeština pro český Chrome, jinak angličtina.
// Úplnost slovníku a shodu proměnných hlídá test/extension-i18n.test.mjs.
(() => {
  const EN = {
    texty: {
      // Horní lišta a stavy spojení
      'Zjišťuji…': 'Checking…',
      // Tečka stavu na ikoně (odznak.js)
      'Agenteeq neodpovídá – stav agentů nezjištěn': 'Agenteeq isn’t responding – agent status unknown',
      'Připojeno': 'Connected',
      'Neběží': 'Not running',
      'Neověřeno': 'Not verified',
      'Nespárováno': 'Not paired',
      'Hledám Agenteeq na tomto počítači.': 'Looking for Agenteeq on this computer.',
      'Sledované služby': 'Tracked services',
      'Ověření stránky': 'Page check',
      'Obnovit aktuální stav': 'Refresh current status',
      // Hlavní pohled
      'Otevřít konverzaci {0}': 'Open conversation {0}',
      'Rozšíření není spárované. Otevři Agenteeq a obnov připojení.': 'The extension is not paired. Open Agenteeq and reconnect.',
      'Tato akce vyžaduje nativní aplikaci Agenteeq pro Mac.': 'This action requires the native Agenteeq app for Mac.',
      'Agenta se nepodařilo otevřít. Ověř, že Agenteeq běží, a obnov seznam.': 'Could not open the agent. Make sure Agenteeq is running, then refresh the list.',
      'Vše': 'All',
      'Otevři chat s AI a objeví se tady i v Agenteeq.': 'Open an AI chat and it shows up here and in Agenteeq.',
      'Poslední hlášení se do Agenteeq nedostalo. Rozšíření to zkusí znovu samo.': 'The last update didn’t reach Agenteeq. The extension will try again on its own.',
      'Je k dispozici verze {0}.': 'Version {0} is available.',
      'Aktualizovat': 'Update',
      'Aktualizuji…': 'Updating…',
      'Instaluji verzi {0}…': 'Installing version {0}…',
      'Verze {0} se nenačetla: Chrome čte rozšíření z jiné složky, než kterou Agenteeq aktualizuje. Přidej ho znovu v aplikaci: Nastavení → Propojení → Rozšíření pro Chrome.': 'Version {0} didn’t load: Chrome reads the extension from a different folder than the one Agenteeq updates. Add it again from the app: Settings → Connections → Chrome extension.',
      'Chrome dovolí další kontrolu až za chvíli. Zkus to prosím za pár minut.': 'Chrome allows the next check in a moment. Please try again in a few minutes.',
      'Chrome Web Store verzi {0} zatím nenabízí. Rozšíření se aktualizuje samo, jakmile ji obchod zveřejní.': 'The Chrome Web Store doesn’t offer version {0} yet. The extension updates itself as soon as it’s published.',
      'Aktualizaci se nepodařilo spustit. Zkus to prosím znovu.': 'The update couldn’t start. Please try again.',
      'tato karta': 'this tab',
      'Přepnout na kartu {0}, {1}': 'Switch to the {0} tab, {1}',
      'odpovídá': 'replying',
      'odpovídá · {0}': 'replying · {0}',
      'narazil na limit': 'hit a limit',
      'zatím bez zpráv': 'no messages yet',
      'čeká na zadání': 'waiting for a prompt',
      'sledování této služby je vypnuté': 'tracking is off for this service',
      'před {0} min': '{0} min ago',
      'před {0} h': '{0} h ago',
      // Služby
      'Codex na webu': 'Codex on the web',
      'Claude Code na webu': 'Claude Code on the web',
      '{0} z {1}': '{0} of {1}',
      'naposledy {0}': 'last seen {0}',
      'Sledovat {0}': 'Track {0}',
      'Vypnutou službu rozšíření vůbec nečte.': 'The extension doesn’t read a service you turn off.',
      // Ověření stránky
      'Sedí počty zpráv s tím, co na stránce vidíš?': 'Do the message counts match what you see on the page?',
      'Sedí': 'They match',
      'Nesedí': 'They don’t',
      'Uložit vzorek stránky': 'Save page sample',
      'Vzorek obsahuje jen stavbu stránky, žádný text.': 'The sample contains only the page structure, no text.',
      'Díky. Ulož vzorek – poslouží jako test, že to tak zůstane.': 'Thanks. Save the sample – it becomes a test that keeps it this way.',
      'Díky. Ulož vzorek – pomůže rozpoznávání opravit.': 'Thanks. Save the sample – it helps fix recognition.',
      'Vzorek se nepodařilo získat. Obnov stránku a zkus to znovu.': 'Couldn’t get the sample. Reload the page and try again.',
      'Uloženo do Stažených souborů ({0} prvků{1}).': 'Saved to Downloads ({0} elements{1}).',
      ', zkráceno': ', truncated',
      'Konverzace má vlastní adresu': 'The conversation has its own address',
      'Nová konverzace, zatím bez vlastní adresy': 'New conversation, no address of its own yet',
      'Pole pro zadání nalezeno': 'Message box found',
      'Pole pro zadání nalezeno jen přibližně': 'Message box found only approximately',
      'Pole pro zadání nenalezeno': 'Message box not found',
      'Zatím žádné zprávy – pošli jednu': 'No messages yet – send one',
      'Tvoje zprávy {0} · odpovědi {1}': 'Your messages {0} · replies {1}',
      ' (přibližně)': ' (approximate)',
      'Začátek i konec odpovědi zachycen': 'Start and end of the reply captured',
      'Agent odpovídá – počkej na konec': 'The agent is replying – wait for the end',
      'Pošli zprávu a počkej na celou odpověď': 'Send a message and wait for the full reply',
      'Stránka hlásí vyčerpaný limit': 'The page reports a reached limit',
      // Spárování
      'Spáruj rozšíření kódem': 'Pair the extension with a code',
      'Spáruj rozšíření znovu': 'Pair the extension again',
      'Předchozí spárování už neplatí.': 'The previous pairing no longer works.',
      'Spárování jednorázovým kódem': 'Pairing with a one-time code',
      'V Agenteeq otevři <b>Nastavení → Propojení → Rozšíření pro Chrome</b>.': 'In Agenteeq, open <b>Settings → Connections → Chrome extension</b>.',
      'Klikni na <b>Vytvořit jednorázový kód</b> a vlož ho sem.': 'Click <b>Create one-time code</b> and paste it here.',
      'Jednorázový kód': 'One-time code',
      'Jednorázový kód z Agenteeq': 'One-time code from Agenteeq',
      'Spárovat': 'Pair',
      'Kód platí 10 minut a použít ho jde jen jednou.': 'The code is valid for 10 minutes and works only once.',
      'Port aplikace Agenteeq': 'Agenteeq app port',
      'Uložit': 'Save',
      'Výchozí je 4620. Jiný port má aplikace spuštěná s proměnnou PORT.': 'The default is 4620. The app uses another port when started with the PORT variable.',
      'Port je číslo od 1024 do 65535.': 'The port is a number from 1024 to 65535.',
      'Bez povolení se rozšíření k jinému portu nepřipojí.': 'Without permission the extension can’t connect to another port.',
      'Uloženo. Hledám Agenteeq na portu {0}…': 'Saved. Looking for Agenteeq on port {0}…',
      'Kód má 16 znaků – zkopíruj ho z Agenteeq celý.': 'The code has 16 characters – copy all of it from Agenteeq.',
      'Spárování se nepovedlo. Vytvoř v Agenteeq nový kód.': 'Pairing didn’t work. Create a new code in Agenteeq.',
      'Spárováno.': 'Paired.',
      // Aplikace neběží
      'Agenteeq na tomto počítači neběží': 'Agenteeq isn’t running on this computer',
      'Spusť aplikaci, rozšíření se k ní připojí samo.': 'Open the app and the extension connects to it on its own.',
      // Aplikace běží, ale ověření rozšíření selhalo
      'Nepodařilo se ověřit spojení s Agenteeq': 'Couldn’t verify the connection to Agenteeq',
      'Aplikace běží, ale rozšíření od ní nedostalo odpověď. Zkusím to znovu za pár sekund.': 'The app is running, but the extension got no answer from it. I’ll try again in a few seconds.',
      'Důvod: {0}.': 'Reason: {0}.',
      'proces rozšíření na pozadí neodpověděl': 'the extension’s background process didn’t respond',
      'aplikace neodpověděla do 3 s': 'the app didn’t answer within 3 s',
      'spojení s aplikací selhalo': 'the connection to the app failed',
      'Stáhnout Agenteeq': 'Get Agenteeq',
      // Agenti na tomto počítači
      'Chaty v prohlížeči': 'Chats in the browser',
      'Agent': 'Agent',
      'Pracuje': 'Working',
      'Selhalo': 'Failed',
      'Narazil na limit': 'Hit a limit',
      'Agenti v cloudu: nezjištěno': 'Agents in the cloud: unknown',
      'Důvod najdeš v Agenteeq na Přehledu. Níž je jen to, co víme jistě.': 'See the Overview in Agenteeq for the reason. Below is only what we know for sure.',
      'Konverzace: nezjištěno': 'Conversations: unknown',
      'Část konverzací se nepodařilo přečíst': 'Some conversations couldn’t be read',
      'Agenty v cloudu teď nevidím': 'I can’t see cloud agents right now',
      'Nepodařilo se zjistit, co na počítači běží': 'Couldn’t find out what is running on this computer',
      'Vše běží v pořádku': 'Everything is running fine',
      'V pořádku, nikdo nepracuje': 'All fine, nobody is working',
      // Reflektor a časová osa (návrh „Jedna hlavní věc“)
      'Nejdůležitější teď': 'Most important now',
      'Předchozí': 'Previous',
      'Další': 'Next',
      'karusel': 'carousel',
      'položka': 'item',
      'Potřebuje tě: {0} z {1}. Šipkami vlevo a vpravo přepneš.': 'Needs you: {0} of {1}. Use the left and right arrow keys to switch.',
      'Nově tě potřebuje: {0}': 'Now needs you: {0}',
      'Potřebuje tě': 'Needs you',
      'Otevřít konverzaci': 'Open conversation',
      'Otevřít aplikaci Agenteeq': 'Open the Agenteeq app',
      'Agenteeq': 'Agenteeq',
      'Nejprve otevři nativní aplikaci Agenteeq na tomto počítači.': 'First open the native Agenteeq app on this computer.',
      'Agenteeq právě neodpovídá. Obnov seznam a zkus to znovu.': 'Agenteeq is not responding. Refresh the list and try again.',
      'Odpovídá': 'Replying',
      'v jiné kartě': 'in another tab',
      'Přepnout na kartu': 'Switch to tab',
      'Všechno je v klidu': 'All quiet',
      'Nikdo teď nepracuje a žádný agent nečeká na tvé rozhodnutí.': 'Nobody is working and no agent is waiting for your decision.',
      'Naposledy: {0}': 'Last: {0}',
      'Agenti na počítači: nezjištěno': 'Agents on this computer: unknown',
      'Agenteeq teď nevidí výpis procesů. Níž je jen to, co víme jistě.': 'Agenteeq can’t see the process list right now. Below is only what we know for sure.',
      'Přehled agentů se nepodařilo načíst': 'Couldn’t load the agent overview',
      'Zkus obnovit. Chaty v prohlížeči sleduje rozšíření dál.': 'Try refreshing. The extension keeps tracking browser chats.',
      'Uvidíš, kdy na tebe agent čeká': 'See when an agent is waiting for you',
      'Claude Code, Codex, Cursor i chaty v prohlížeči v jednom přehledu.': 'Claude Code, Codex, Cursor and browser chats in one overview.',
      'Co se děje': 'What’s happening',
      'Zobrazit': 'Show',
      'Agenti': 'Agents',
      'Chaty': 'Chats',
      'Konverzace': 'Conversations',
      'Teď': 'Now',
      'Dnes': 'Today',
      'Dříve': 'Earlier',
      'teď': 'now',
      '{0} min': '{0} min',
      '{0} h': '{0} h',
      'včera': 'yesterday',
      'potřebuje tě': 'needs you',
      'selhalo': 'failed',
      'pracuje': 'working',
      'nečinný': 'idle',
      'detekovaný proces': 'detected process',
      'Žádný agent tu teď není.': 'No agents here right now.',
      'Žádný chat v prohlížeči.': 'No chats in the browser.',
      'Nic dalšího se teď neděje.': 'Nothing else is happening right now.',
      'Otevři chat s AI a objeví se tady.': 'Open an AI chat and it shows up here.',
      'Rozšíření je sleduje samo, i bez spárování.': 'The extension tracks them on its own, even before pairing.',
      'Ověřit stránku': 'Check page',
      'Nastavení rozšíření': 'Extension settings',
      'Vzhled rozšíření': 'Extension appearance',
      'Systém': 'System',
      'Světlý': 'Light',
      'Tmavý': 'Dark',
      'Zavřít': 'Close',
      'odpověď je hotová': 'reply finished',
    },
    // Tvary podle počtu: klíč jsou tři české tvary, hodnota anglické [jednotné, množné].
    mnozne: {
      'agent právě pracuje|agenti právě pracují|agentů právě pracuje': ['agent working now', 'agents working now'],
      'otevřená konverzace|otevřené konverzace|otevřených konverzací': ['open conversation', 'open conversations'],
      'tvoje zpráva|tvoje zprávy|tvých zpráv': ['your message', 'your messages'],
      'odpověď|odpovědi|odpovědí': ['reply', 'replies'],
      'Selhal {0} agent|Selhali {0} agenti|Selhalo {0} agentů': ['{0} agent failed', '{0} agents failed'],
      'Na limit narazil {0} agent|Na limit narazili {0} agenti|Na limit narazilo {0} agentů': ['{0} agent hit a limit', '{0} agents hit a limit'],
      'Problém má {0} agent|Problém mají {0} agenti|Problém má {0} agentů': ['{0} agent has a problem', '{0} agents have a problem'],
      'Potřebuje tě {0} agent|Potřebují tě {0} agenti|Potřebuje tě {0} agentů': ['{0} agent needs you', '{0} agents need you'],
      'pracuje|pracují|pracuje': ['working', 'working'],
      'Pracuje {0} agent|Pracují {0} agenti|Pracuje {0} agentů': ['{0} agent is working', '{0} agents are working'],
      'U {0} agenta chybí čerstvý stav|U {0} agentů chybí čerstvý stav|U {0} agentů chybí čerstvý stav': ['No fresh status for {0} agent', 'No fresh status for {0} agents'],
    },
  };

  let jazyk = 'cs';
  try {
    if (globalThis.chrome?.i18n?.getMessage?.('jazyk') === 'en') jazyk = 'en';
  } catch { /* mimo rozšíření (testy) zůstává čeština */ }
  const slovnik = jazyk === 'en' ? EN : null;

  function tr(text, ...args) {
    const s = slovnik ? (slovnik.texty[text] ?? text) : text;
    return args.length ? s.replace(/\{(\d+)\}/g, (m, i) => (i < args.length ? String(args[i]) : m)) : s;
  }
  // Čeština má tři tvary (1 / 2–4 / 0 a 5+), angličtina dva.
  function mnozne(n, jedna, dve, pet) {
    const a = Math.abs(n);
    const en = slovnik?.mnozne[`${jedna}|${dve}|${pet}`];
    if (en) return a === 1 ? en[0] : en[1];
    return a === 1 ? jedna : a >= 2 && a <= 4 ? dve : pet;
  }

  // Statické texty v HTML: [data-i18n] nahradí text, [data-i18n-html] obsah (jen ze slovníku,
  // nikdy s daty), [data-i18n-attr="placeholder,aria-label"] atributy. Klíčem je původní čeština.
  function prelozStranku(koren = document) {
    if (!slovnik) return;
    document.documentElement.lang = 'en';
    for (const el of koren.querySelectorAll('[data-i18n]')) el.textContent = tr(el.textContent.trim().replace(/ /g, ' '));
    for (const el of koren.querySelectorAll('[data-i18n-html]')) el.innerHTML = tr(el.innerHTML.trim().replace(/&nbsp;/g, ' ').replace(/ /g, ' '));
    for (const el of koren.querySelectorAll('[data-i18n-attr]')) {
      for (const a of el.dataset.i18nAttr.split(',')) if (el.hasAttribute(a)) el.setAttribute(a, tr(el.getAttribute(a).replace(/ /g, ' ')));
    }
  }

  globalThis.AgenteeqI18n = { jazyk: () => jazyk, tr, mnozne, prelozStranku, LOCALE: jazyk === 'en' ? 'en-GB' : 'cs-CZ', EN };
})();
