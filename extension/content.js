// Sleduje stránku AI aplikace a posílá změny (generuje / hotovo / nová zpráva) do background workeru.
// Název a viditelné zprávy posílá pouze spárované lokální aplikaci na 127.0.0.1.
(() => {
  // Manifest injection and post-update reinjection may both run on the same tab.
  // Never create duplicate observers, intervals or duplicate telemetry streams.
  if (globalThis.__agenteeqContentActive) return;
  let adapter = window.AgenteeqSites?.detect(location);
  if (!adapter) return;
  globalThis.__agenteeqContentActive = true;

  let lastSig = '';
  let lastSentAt = 0;
  let timer = null;
  let dead = false;

  // Nová konverzace nemá v adrese ID: dokud ho služba nepřidělí, posílá se pod zástupným ID karty
  // („tab-…“, AgenteeqSites). Jakmile adresa ID dostane, server se dozví, které zástupné ID tahle
  // konverzace nahrazuje, a ze dvou záznamů udělá jeden – jinak by po první zprávě v přehledu zůstal
  // „duch“ nové konverzace vedle skutečné.
  let zastupne = '';
  // Služba sama může konverzaci po prvním tahu přejmenovat v adrese (ChatGPT: dočasná adresa nového
  // chatu → /c/<uuid>). Bez propojení by v Agenteeq zůstal záznam s první zprávou a skutečná
  // konverzace by vypadala jako jiná (vlastník 15. 11. 2026: chat „visel“ na „l“). Pamatuje se
  // poslední odeslané ID karty a jeho zprávy uživatele; nové ID ho nahradí, jen když konverzace
  // prokazatelně pokračuje – dosavadní zprávy uživatele jsou začátkem nových.
  let predchozi = null;
  const zpravyUzivatele = (zpravy) => zpravy.filter((m) => m.role === 'user').map((m) => m.text);
  const pokracuje = (stare, zpravy) => {
    const nove = zpravyUzivatele(zpravy);
    return stare.length > 0 && stare.length <= nove.length && stare.every((t, i) => t === nove[i]);
  };
  // Délka poslední zprávy slouží jen tady k poznání, že se odpověď ještě píše. Neodesílá se.
  let posledniDelka = 0;
  // Pro ověření v okně rozšíření: viděli jsme na téhle stránce, že agent pracoval a pak skončil?
  // Jednorázový pohled do stránky to nepozná, přechod ano.
  const videl = { generovani: false, konec: false };
  function visibleMessages(zpravy) {
    // Keep the JSON body below the local API's 1 MB limit even with multibyte text.
    let remaining = 150000;
    const out = [];
    for (const m of zpravy.slice(-60).reverse()) {
      if (!remaining) break;
      const value = m.text.slice(0, Math.min(8000, remaining));
      remaining -= value.length;
      out.unshift({ role: m.role, text: value });
    }
    return out;
  }
  function collect() {
    // ChatGPT and Codex navigate between /c and /codex without reloading the content script.
    adapter = window.AgenteeqSites.detect(location);
    if (!adapter) return null;
    const zpravy = adapter.messages(document);
    posledniDelka = zpravy.length ? zpravy[zpravy.length - 1].text.length : 0;
    const generating = adapter.generating(document);
    if (generating) videl.generovani = true;
    else if (videl.generovani) videl.konec = true;
    return {
      site: adapter.id,
      conversationId: String(adapter.conversationId(location)).slice(0, 200).replace(/[^\w.:-]/g, '-'),
      // Query and fragment may contain user prompts or access tokens. They never leave the tab.
      url: `${location.origin}${location.pathname}`,
      generating,
      counts: { user: zpravy.filter((m) => m.role === 'user').length, assistant: zpravy.filter((m) => m.role === 'assistant').length },
      title: adapter.title(document, location).slice(0, 400),
      messages: visibleMessages(zpravy),
      model: adapter.model(document) || '',
      limit: adapter.limit(document),
    };
  }

  const jeZastupne = (id) => /^tab-/.test(id);

  function tick(force = false) {
    timer = null;
    if (dead) return Promise.resolve({ ok: false });
    let payload;
    try {
      payload = collect();
    } catch {
      return Promise.resolve({ ok: false });
    }
    if (!payload) return Promise.resolve({ ok: true, empty: true });
    // AI Studio may render a saved prompt without message elements recognizable to our
    // fallback reader. Its durable URL still identifies a real conversation to follow.
    const savedStudioPrompt = payload.site === 'google-ai-studio' && !jeZastupne(payload.conversationId);
    if (!payload.counts.user && !payload.counts.assistant && !payload.generating && !payload.title && !savedStudioPrompt) return Promise.resolve({ ok: true, empty: true });
    const sig = JSON.stringify([payload.site, payload.conversationId, payload.generating, payload.title, payload.messages, payload.limit]);
    const now = Date.now();
    // Beze změny se posílá jen udržovací signál: během generování po 10 s (agent stále pracuje),
    // jinak po minutě – aplikace, která se mezitím restartovala, tak otevřenou konverzaci nepřehlédne.
    if (!force && sig === lastSig && now - lastSentAt < (payload.generating ? 10000 : 60000)) return Promise.resolve({ ok: true, unchanged: true });
    lastSig = sig;
    lastSentAt = now;
    if (jeZastupne(payload.conversationId)) zastupne = payload.conversationId;
    else if (zastupne) payload.nahrazuje = zastupne;
    else if (predchozi && predchozi.site === payload.site && predchozi.id !== payload.conversationId && pokracuje(predchozi.uzivatel, payload.messages)) payload.nahrazuje = predchozi.id;
    const odeslaneZastupne = jeZastupne(payload.nahrazuje || '') ? payload.nahrazuje : '';
    const odeslano = { id: payload.conversationId, site: payload.site, uzivatel: zpravyUzivatele(payload.messages) };
    try {
      // Nepovedené odeslání (aplikace zrovna neběží) se zopakuje při dalším průchodu, ne až při změně.
      return Promise.resolve(chrome.runtime.sendMessage({ type: 'agenteeq:update', payload }))
        .then((r) => {
          if (!r?.ok) lastSig = '';
          else {
            // Server sloučení potvrdil – zástupné ID už nic nenahrazuje.
            if (odeslaneZastupne && zastupne === odeslaneZastupne) zastupne = '';
            if (!jeZastupne(odeslano.id)) predchozi = odeslano;
          }
          return r;
        })
        .catch(() => { lastSig = ''; return { ok: false }; });
    } catch {
      dead = true; // rozšíření bylo znovu načteno – tento skript už nemá spojení
      return Promise.resolve({ ok: false });
    }
  }

  const schedule = () => {
    if (!timer) timer = setTimeout(tick, 400);
  };

  // Zadání spuštěné z Agenteeq: vyzvednout, počkat, až se objeví pole zprávy, a vložit ho.
  // Neodesílá se – to potvrdí uživatel. Když služba zadání převzala sama z adresy (?q=) nebo
  // stránka už konverzaci má, nic se nevkládá, aby se text nezdvojil.
  function handoff() {
    let asked;
    try {
      asked = chrome.runtime.sendMessage({ type: 'agenteeq:handoff', site: adapter.id });
    } catch {
      return;
    }
    Promise.resolve(asked).then((r) => {
      const prompt = r && typeof r.prompt === 'string' ? r.prompt : '';
      if (!prompt) return;
      const { insertPrompt, composerText } = window.AgenteeqSites;
      const until = Date.now() + 20000;
      const attempt = () => {
        const el = adapter.composer(document);
        if (el) {
          if (composerText(el).trim() || adapter.messages(document).length) return;
          if (insertPrompt(el, prompt)) return;
        }
        if (Date.now() < until) setTimeout(attempt, 250);
      };
      setTimeout(attempt, r.prefilled ? 2000 : 400);
    }).catch(() => {});
  }

  // Okno rozšíření se ptá, co adaptér na stránce našel (diagnostika), nebo si bere anonymizovaný
  // vzorek stránky. Obojí je bez textu ze stránky – viz AgenteeqSites.diagnose a .vzorek.
  try {
    chrome.runtime.onMessage.addListener((msg, _sender, odpovez) => {
      try {
        if (msg?.type === 'agenteeq:diagnostika') {
          collect();
          odpovez({ ...window.AgenteeqSites.diagnose(adapter, document, location), videl: { ...videl } });
        } else if (msg?.type === 'agenteeq:vzorek') {
          odpovez(window.AgenteeqSites.vzorek(document, location));
        } else if (msg?.type === 'agenteeq:refresh') {
          if (timer) clearTimeout(timer);
          Promise.resolve(tick(true)).then((r) => odpovez(r)).catch(() => odpovez({ ok: false }));
          return true;
        }
      } catch {
        odpovez(null);
      }
    });
  } catch {
    // rozšíření bylo znovu načteno – okno se na tuhle stránku nedoptá, jinak nic nechybí
  }

  // Some providers reuse a DOM node and only toggle Claude's streaming flag
  // or the stop button's identity. Observe those signals without tracking layout/style churn.
  new MutationObserver(schedule).observe(document.documentElement, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ['data-is-streaming', 'data-testid', 'aria-label'],
  });
  handoff();
  setInterval(schedule, 5000);
  window.addEventListener('popstate', schedule);
  schedule();
})();
