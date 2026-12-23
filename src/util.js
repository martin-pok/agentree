import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

export const MIN = 60e3;
export const HOUR = 3600e3;
export const DAY = 86400e3;

export const hourKey = (ts) => new Date(ts).toISOString().slice(0, 13);
// Hodinové přihrádky (`hourly`) mají klíč v UTC („2026-10-31T23“). Kalendářní den a měsíc jsou
// ale vždy místní – „dnes“ a „tento měsíc“ počítá člověk podle hodin na zdi, ne podle Greenwiche.
export const hourKeyTs = (key) => Date.parse(`${key}:00:00Z`);
export function localDay(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const minuteKey = (ts) => Math.floor(ts / MIN);
export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function clip(s, n = 180) {
  return typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n) : '';
}

// Zkrácení textu, který se čte (název konverzace): na hranici slova a s „…“, ať je vidět, že
// pokračuje. clip() řeže natvrdo a hodí se jen na údaje, u kterých na tom nesejde. Výsledek má
// nejvýš `n` znaků i s výpustkou; slovo delší než třetina limitu (adresa, cesta) se usekne.
// Název k zobrazení: jen znaky, které něco říkají. Pryč jde soukromá oblast Unicode (ikony webových
// písem, v Satoshi prázdný čtvereček), braillovy a hvězdičkové znaky, kterými Claude Code a weby
// v titulku animují „pracuje“, náhradní a neviditelné znaky. Vlastník 25. 10. 2026: názvy agentů
// ukazovaly „▯ STUDIO MASTER SKILL“ a „AGTQ - BUGS Running Cloud • Merged • 2 pull requests ▯ 2“.
const NEZOBRAZITELNE = /[​-‏⁠-⁤﻿�-⠀-⣿]|[\u{F0000}-\u{10FFFF}]/gu;
const STAV_NA_ZACATKU = /^[\s✳✶✻✽✢✦✧·•⏺●○◉◐◑◒◓]+/u;
export function cistyNazev(raw) {
  return String(raw ?? '').replace(NEZOBRAZITELNE, '').replace(STAV_NA_ZACATKU, '').replace(/\s+/g, ' ').trim();
}

export function clipSlova(s, n = 100) {
  const t = clip(s, Infinity);
  if (t.length <= n) return t;
  const kus = t.slice(0, n);
  const mezera = kus.lastIndexOf(' ');
  const konec = mezera >= n * (2 / 3) ? kus.slice(0, mezera) : kus.slice(0, n - 1);
  return `${konec.replace(/[\s,;:–—-]+$/, '')}…`;
}

export function clipBlock(s, n = 2000) {
  if (typeof s !== 'string') return '';
  const t = s.replace(/\r/g, '').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
}

export function toTs(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v < 1e12 ? v * 1000 : v;
  if (typeof v === 'string' && v) {
    const n = Date.parse(v);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

// Text z obsahu zprávy: řetězec nebo pole částí ({text} / {type:'text'}).
export function textOf(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((p) => (typeof p === 'string' ? p : typeof p?.text === 'string' ? p.text : ''))
    .filter(Boolean)
    .join('\n');
}

// Systémový kontext vkládaný nástroji do "uživatelských" zpráv – není to zadání od člověka.
export function isInjectedPrompt(text) {
  return /^\s*(<|#|The following is|\[Request interrupted|Caveat:)/.test(text || '');
}

export function run(cmd, args, { timeout = 3000, input, env } = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = execFile(cmd, args, { maxBuffer: 16 * 1024 * 1024, timeout, ...(env ? { env } : {}) }, (err, stdout, stderr) =>
        resolve({ ok: !err, stdout: String(stdout || ''), stderr: String(stderr || ''), code: err?.code ?? 0 }),
      );
    } catch (err) {
      resolve({ ok: false, stdout: '', stderr: String(err.message), code: -1 });
      return;
    }
    if (input != null) child.stdin.end(input);
  });
}

// Inkrementální čtení JSONL: vrací jen nově připsané kompletní řádky.
export class JsonlTail {
  constructor(file) {
    this.file = file;
    this.offset = 0;
  }

  async read(size, onRecord = null) {
    if (size < this.offset) this.offset = 0;
    if (size === this.offset) return onRecord ? 0 : [];
    const fh = await fs.open(this.file, 'r');
    try {
      const out = [];
      const chunkSize = 1024 * 1024;
      let pos = this.offset;
      let zbytek = Buffer.alloc(0);
      let count = 0;
      const emit = async (line) => {
        if (line.length < 2) return;
        try {
          const record = JSON.parse(line.toString('utf8'));
          count++;
          if (onRecord) await onRecord(record);
          else out.push(record);
        } catch { /* poškozený nebo rozepsaný řádek */ }
      };
      while (pos < size) {
        const len = Math.min(chunkSize, size - pos);
        const buf = Buffer.allocUnsafe(len);
        const { bytesRead } = await fh.read(buf, 0, len, pos);
        if (!bytesRead) break;
        pos += bytesRead;
        const view = zbytek.length ? Buffer.concat([zbytek, buf.subarray(0, bytesRead)]) : buf.subarray(0, bytesRead);
        let start = 0;
        for (;;) {
          const end = view.indexOf(10, start);
          if (end === -1) break;
          await emit(view.subarray(start, end));
          start = end + 1;
        }
        // Nedokončený řádek se znovu přečte při dalším zápisu. Kopie nepodrží celý megabajtový blok.
        zbytek = Buffer.from(view.subarray(start));
      }
      this.offset = pos - zbytek.length;
      return onRecord ? count : out;
    } finally {
      await fh.close();
    }
  }
}

export async function statSafe(p) {
  try { return await fs.stat(p); } catch { return null; }
}

// Existující složka, kterou nejde přečíst (chybí oprávnění). `readdirSafe` chybu spolkne a vrátí
// prázdno; konektor podle tohohle pozná „nevím“ od „nic tam není“. Chybějící složka nečitelná není.
export async function slozkaNejdePrecist(p, readdir = fs.readdir) {
  try { await readdir(p); return false; } catch (err) { return err?.code === 'EACCES' || err?.code === 'EPERM'; }
}

export async function readdirSafe(p) {
  try { return await fs.readdir(p, { withFileTypes: true }); } catch { return []; }
}

export async function readJson(file, fallback) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return fallback; }
}

export async function writeFileAtomic(file, content, mode) {
  // Složky s daty Agenteeq zakládáme rovnou jen pro vlastníka (0700) – u existujících složek
  // mkdir nic nemění, takže tím nikomu nepřepíšeme jeho vlastní nastavení práv.
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(tmp, content, mode ? { mode } : undefined);
  try {
    await renameRetry(tmp, file);
  } catch (err) {
    await fs.unlink(tmp).catch(() => {});
    throw err;
  }
}

// Na Windows přejmenování na soubor, který má právě otevřený jiný proces (antivir, indexování,
// zálohovací nástroj, čtenář dat), skončí EPERM/EACCES/EBUSY. Zámek trvá milisekundy, takže se
// zkouší znovu s rostoucí pauzou – jinak by se zápis tiše ztratil až do další změny dat.
const PRECHODNE = new Set(['EPERM', 'EACCES', 'EBUSY']);
async function renameRetry(from, to, pokusy = 8) {
  for (let i = 0; ; i++) {
    try {
      return await fs.rename(from, to);
    } catch (err) {
      if (i >= pokusy || !PRECHODNE.has(err.code)) throw err;
      await new Promise((r) => setTimeout(r, 20 * 2 ** Math.min(i, 5)));
    }
  }
}

export const writeJsonAtomic = (file, data, mode = 0o600) => writeFileAtomic(file, `${JSON.stringify(data, null, 2)}\n`, mode);

export const randomToken = () => crypto.randomBytes(24).toString('hex');
export const uid = () => crypto.randomUUID();

export function debounce(fn, ms) {
  let timer = null;
  const wrapped = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; fn(...args); }, ms);
  };
  wrapped.cancel = () => { clearTimeout(timer); timer = null; };
  wrapped.pending = () => timer !== null;
  return wrapped;
}

// Minutové značky aktivity → souvislé úseky (mezera do `gap` minut se slévá).
export function spansFromMinutes(minutes, now, windowMs = DAY, gap = 6) {
  const from = minuteKey(now - windowMs);
  const sorted = [...minutes].filter((m) => m >= from).sort((a, b) => a - b);
  const spans = [];
  for (const m of sorted) {
    const last = spans[spans.length - 1];
    if (last && m - last[1] <= gap) last[1] = m;
    else spans.push([m, m]);
  }
  return spans.map(([a, b]) => [a * MIN, (b + 1) * MIN]);
}

export const lastSegment = (p) => String(p || '').split(/[\\/]/).filter(Boolean).pop() || '';

export const shellQuote = (s) => `'${String(s).replace(/'/g, "'\\''")}'`;

export const shortPath = (p, home) => (home && typeof p === 'string' && p.startsWith(home) ? `~${p.slice(home.length)}` : String(p || ''));
