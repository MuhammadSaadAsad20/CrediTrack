export type Row = { app: string; company: string; category: string };
export type NewList = { updated: string; lenders: Row[] };

/** One line of CSV, with "quoted, fields" and "" for a quote. */
function cells(line: string): string[] {
  const out = [''];
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (quoted && line[i + 1] === '"') { out[out.length - 1] += '"'; i++; } else quoted = !quoted; } else if (c === ',' && !quoted) out.push(''); else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim());
}

/** Reads a new SECP list: CSV with the columns app, company, category, or the JSON the server starts from. Null when it is neither. */
export function readList(text: string, updated: string): NewList | null {
  const clean = text.replace(/^\uFEFF/, '').trim();
  try {
    const j = JSON.parse(clean);
    if (!Array.isArray(j?.lenders)) return null;
    return { updated: j.updated ?? updated, lenders: j.lenders.map((l: Partial<Row>) => ({ app: String(l.app ?? '').trim(), company: String(l.company ?? '').trim(), category: String(l.category ?? '').trim() })) };
  } catch { /* not JSON, so try CSV */ }
  const [head, ...rows] = clean.split(/\r?\n/).filter((l) => l.trim()).map(cells);
  const at = (name: string) => head?.findIndex((h) => h.toLowerCase() === name) ?? -1;
  if (at('app') < 0 || !rows.length) return null;
  const pick = (r: string[], name: string) => r[at(name)] ?? '';
  return { updated, lenders: rows.map((r) => ({ app: pick(r, 'app'), company: pick(r, 'company'), category: pick(r, 'category') })) };
}
