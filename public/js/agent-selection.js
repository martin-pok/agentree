// Jeden výběr agentů pro dashboard i souhrn Chrome extension.
// Podřízený agent je v seznamu zastoupen rodičem, pokud rodič existuje.
// Z opakované plánované úlohy je vidět jen poslední běh. Bez tohoto filtru
// rozšíření započítávalo tutéž práci víckrát než nativní aplikace.
export const taskKey = (s) => (s.taskName ? `${s.connector}:${s.taskName}` : '');

// Stavy, které po uživateli něco chtějí, od nejnaléhavějšího. Skrytý podřízený agent, který čeká
// na rozhodnutí, selhal nebo narazil na limit, je vidět na svém rodiči: jinak by ho nezapočítal
// přehled, rozšíření ani odznak v Docku. Rodič, který sám pozornost žádá, svůj stav drží.
const POZORNOST = ['needs_input', 'failed', 'limited'];

export function selectAgents(sessions) {
  const all = [...sessions];
  const byId = new Map(all.map((s) => [s.id, s]));
  const latest = new Map();
  const odDeti = new Map(); // id rodiče → podřízený s nejnaléhavějším stavem
  for (const s of all) {
    const key = taskKey(s);
    if (key && (latest.get(key)?.lastAt ?? -1) < s.lastAt) latest.set(key, s);
    const rank = POZORNOST.indexOf(s.status);
    if (!s.parentId || !byId.has(s.parentId) || rank < 0) continue;
    // Keep malformed cycles isolated. An orphan is visible as a root, like before.
    const seen = new Set([s.id]);
    let root = s;
    let depth = 0;
    while (root.parentId && byId.has(root.parentId) && !seen.has(root.parentId)) {
      root = byId.get(root.parentId);
      seen.add(root.id);
      depth++;
    }
    if (root.parentId && byId.has(root.parentId)) continue;
    const previous = odDeti.get(root.id);
    if (!previous || rank < previous.rank || (rank === previous.rank && depth < previous.depth)) {
      odDeti.set(root.id, { agent: s, rank, depth });
    }
  }
  return all.filter((s) => (!s.parentId || !byId.has(s.parentId))
    && (!taskKey(s) || latest.get(taskKey(s)) === s))
    .map((s) => {
      const dite = odDeti.get(s.id)?.agent;
      if (!dite || POZORNOST.includes(s.status)) return s;
      return { ...s, status: dite.status, reason: dite.reason, stale: Boolean(dite.stale), done: false, activity: '', pozornostOd: dite.id };
    });
}

// Číslo na liště macOS. Počítá se z téhož výběru jako přehled a rozšíření (podřízený agent ani
// starší běh plánované úlohy se nepočítá dvakrát). `nejiste` = agenti, kteří podle posledních
// známých dat pracovali, ale čerstvý stav chybí (`stale`) – typicky vzdálený Claude Code, když
// Claude Desktop seznam relací delší dobu nenačetl. Takové agenty nelze vydávat za „0 pracuje“.
export function pocetProListu(sessions) {
  const vybrani = selectAgents(sessions);
  return {
    pracuje: vybrani.filter((s) => s.status === 'working').length,
    nejiste: vybrani.filter((s) => s.status === 'waiting' && s.stale).length,
  };
}

// Kam vede klik na ikonu v liště, když na uživatele někdo čeká: jediný agent rovnou do svého
// detailu, víc agentů na Přehled, kde jsou všichni nahoře. Prázdné = nikdo nečeká, okno zůstane,
// kde bylo. `cekajici` = agenti z odznaku (potřebuje tebe, limit, selhání).
export const cilPozornosti = (cekajici) => (cekajici.length === 1 ? `#/agent/${encodeURIComponent(cekajici[0].id)}` : cekajici.length ? '#/prehled' : '');

/**
 * Co se teď nepodařilo zjistit – jedno pravidlo pro Přehled, lištu macOS i rozšíření. Dokud něco
 * chybí, nikdo nesmí tvrdit „nikdo nepracuje“. `cloudNevim` a `zdrojNevim` = důvod z konektoru
 * (prázdný řetězec = v pořádku). Zdroj konverzací se počítá, jen když z něj není vidět nic:
 * částečnou chybu vysvětluje Nastavení a známí agenti v přehledu zůstávají. Aplikace ChatGPT si
 * o výpadku rozhoduje sama (`zdrojNevim`): čte jediné okno, takže výpadek je vždy úplný.
 */
const ZDROJE_KONVERZACI = new Set(['claude-code', 'codex', 'cursor', 'gemini-cli', 'qwen-code', 'copilot-cli', 'vscode-copilot']);
export function coNevim(connectors) {
  const seznam = connectors || [];
  const cloud = seznam.find((c) => c.cloudNevim);
  const zdroj = seznam.find((c) => c.zdrojNevim || (ZDROJE_KONVERZACI.has(c.id) && c.state === 'error' && !c.count));
  return {
    procesyNevim: seznam.find((c) => c.id === 'processes')?.state === 'error',
    cloudNevim: cloud ? cloud.cloudChyba || cloud.detail || cloud.name || '' : '',
    zdrojNevim: zdroj ? [zdroj.name, zdroj.detail].filter(Boolean).join(': ') : '',
  };
}
