// The shared look of the six CrediTrack documents, and short helpers to write them with.
const D = require('docx'), fs = require('fs'), path = require('path');
const INK = '0B1B33', MUTED = '47566E', GREEN = '00744A', SOFT = 'EAF8F1', GREY = 'F1F4F9', AMBER = 'FFF4D6', LINE = 'C9D2DE', FONT = 'Calibri';
const WIDE = 9026, LAND = 13958; // the space between the margins, in twentieths of a point
const DATE = '27 December 2026';

// "**bold**", "`code`" and plain text in one string.
const runs = (s, o = {}) => String(s).split(/(\*\*.+?\*\*|`[^`]+`)/).filter(Boolean).map((x) => x.startsWith('**') ? new D.TextRun({ text: x.slice(2, -2), bold: true, ...o }) : x[0] === '`' && x.length > 2 ? new D.TextRun({ text: x.slice(1, -1), font: 'Consolas', size: (o.size ?? 22) - 2, ...(o.color ? { color: o.color } : {}) }) : new D.TextRun({ text: x, ...o }));

function make(n1 = 0) {
  let a = n1, b = 0, c = 0, figs = 0, tabs = 0, lists = 0;
  const p = (s, o = {}) => new D.Paragraph({ children: runs(s, o.run), spacing: { after: 140, line: 276 }, ...o });
  const h = (level, text) => new D.Paragraph({ heading: D.HeadingLevel[`HEADING_${level}`], children: [new D.TextRun(text)] });
  const cap = (s) => new D.Paragraph({ children: runs(s, { size: 19, color: MUTED }), alignment: D.AlignmentType.LEFT, spacing: { before: 60, after: 220 } });
  const none = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const image = (file, w, maxH = 780, alt = '') => {
    const data = fs.readFileSync(path.join(__dirname, file)), W = data.readUInt32BE(16), H = data.readUInt32BE(20), k = Math.min(w / W, maxH / H);
    return new D.ImageRun({ type: 'png', data, transformation: { width: Math.round(W * k), height: Math.round(H * k) }, altText: { name: path.basename(file), title: alt, description: alt } });
  };
  return {
    h1: (t) => { a++; b = c = 0; return h(1, `${a}  ${t}`); },
    h2: (t) => { b++; c = 0; return h(2, `${a}.${b}  ${t}`); },
    h3: (t) => h(3, t),
    appendix: (t) => h(1, t),
    p, cap,
    ul: (items) => items.map((s) => new D.Paragraph({ children: runs(s), numbering: { reference: 'dots', level: 0 }, spacing: { after: 70, line: 269 } })),
    ol: (items) => { lists++; return items.map((s) => new D.Paragraph({ children: runs(s), numbering: { reference: 'steps', level: 0, instance: lists }, spacing: { after: 80, line: 269 } })); },
    // widths are shares; they are scaled to fill the page
    table: (title, shares, head, rows, o = {}) => {
      const total = o.wide ? LAND : WIDE, sum = shares.reduce((x, y) => x + y, 0), w = shares.map((s) => Math.floor((s / sum) * total));
      w[w.length - 1] += total - w.reduce((x, y) => x + y, 0);
      const size = o.size ?? 20, line = { style: D.BorderStyle.SINGLE, size: 4, color: LINE };
      const short = rows.length <= 8, cell = (s, i, hd, last) => new D.TableCell({
        width: { size: w[i], type: D.WidthType.DXA }, verticalAlign: hd ? D.VerticalAlign.CENTER : D.VerticalAlign.TOP, margins: { top: 60, bottom: 60, left: 100, right: 100 },
        shading: { type: D.ShadingType.CLEAR, color: 'auto', fill: hd ? INK : (o.bandFirst && i === 0) ? GREY : 'FFFFFF' },
        children: String(s).split('|').map((x) => new D.Paragraph({ children: runs(x, { size, ...(hd ? { bold: true, color: 'FFFFFF' } : {}) }), spacing: { after: 20, line: 250 }, alignment: o.right?.includes(i) ? D.AlignmentType.RIGHT : D.AlignmentType.LEFT, keepNext: hd || (short && !last) })),
      });
      const t = new D.Table({ width: { size: total, type: D.WidthType.DXA }, columnWidths: w, layout: D.TableLayoutType.FIXED, borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line },
        rows: [...(head ? [new D.TableRow({ tableHeader: true, cantSplit: true, children: head.map((s, i) => cell(s, i, true)) })] : []), ...rows.map((r, n) => new D.TableRow({ cantSplit: true, children: r.map((s, i) => cell(s, i, false, n === rows.length - 1)) }))] });
      const out = [];
      if (title) out.push(new D.Paragraph({ children: runs(`**Table ${++tabs}.** ${title}`, { size: 19, color: MUTED }), keepNext: true, spacing: { before: 160, after: 80 } }));
      out.push(t, new D.Paragraph({ children: [], spacing: { after: 120, line: 200 } }));
      return out;
    },
    fig: (file, title, w = 600, maxH = 760) => [new D.Paragraph({ children: [image(file, w, maxH, title)], alignment: D.AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 40 } }), cap(`**Figure ${++figs}.** ${title}`)],
    // screenshots side by side, each with its own line underneath
    shots: (items, maxH = 430) => {
      const w = Math.floor(WIDE / items.length), px = Math.floor(w / 15) - 16;
      return [new D.Table({ width: { size: w * items.length, type: D.WidthType.DXA }, columnWidths: items.map(() => w), layout: D.TableLayoutType.FIXED, borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
        rows: [new D.TableRow({ cantSplit: true, children: items.map(([file, title]) => new D.TableCell({ width: { size: w, type: D.WidthType.DXA }, borders: { top: none, bottom: none, left: none, right: none }, margins: { left: 60, right: 60, top: 40, bottom: 40 }, children: [
          new D.Paragraph({ children: [image(file, px, maxH, title)], alignment: D.AlignmentType.CENTER, keepNext: true, spacing: { after: 60 } }),
          new D.Paragraph({ children: runs(`**Figure ${++figs}.** ${title}`, { size: 18, color: MUTED }), alignment: D.AlignmentType.CENTER, spacing: { after: 80 } })] })) })] }), new D.Paragraph({ children: [], spacing: { after: 80, line: 200 } })];
    },
    note: (s, tone = 'info') => new D.Paragraph({ children: runs(s), spacing: { before: 120, after: 200, line: 269 }, indent: { left: 120, right: 120 }, shading: { type: D.ShadingType.CLEAR, color: 'auto', fill: tone === 'warn' ? AMBER : SOFT }, border: { left: { style: D.BorderStyle.SINGLE, size: 24, color: tone === 'warn' ? 'C98A00' : GREEN, space: 8 } }, keepLines: true }),
    refs: (items) => items.map((s, i) => new D.Paragraph({ children: runs(`[${i + 1}]\t${s}`, { size: 20 }), tabStops: [{ type: D.TabStopType.LEFT, position: 520 }], indent: { left: 520, hanging: 520 }, spacing: { after: 90, line: 255 } })),
    br: () => new D.Paragraph({ children: [new D.PageBreak()] }),
    landscape: (kids) => ({ __land: kids }),
  };
}

function cover(title, sub) {
  const mid = (text, o = {}, sp = {}) => new D.Paragraph({ children: [new D.TextRun({ text, ...o })], spacing: { after: 80, ...sp } });
  const row = (x, y, z) => new D.TableRow({ children: [x, y, z].map((s, i) => new D.TableCell({ width: { size: [4200, 2400, 2426][i], type: D.WidthType.DXA }, margins: { top: 60, bottom: 60, left: 0, right: 80 }, children: [new D.Paragraph({ children: [new D.TextRun({ text: s, size: 23, color: i ? MUTED : INK, bold: x === 'Name' })] })] })) });
  const none = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' }, thin = { style: D.BorderStyle.SINGLE, size: 4, color: LINE };
  return [
    mid('Iqra University', { size: 30, bold: true, color: INK }), mid('Department of Computer Science  ·  BS(CS), Batch 2023', { size: 23, color: MUTED }), mid('Final Year Design Project', { size: 23, color: MUTED }, { after: 1900 }),
    new D.Paragraph({ style: 'Title', children: [new D.TextRun(title)] }),
    mid(sub, { size: 27, color: MUTED }, { after: 700 }),
    mid('CrediTrack: An AI-Powered Intelligent Credit Bureau Monitoring and Risk Assessment System', { size: 25, bold: true, color: GREEN }, { after: 900 }),
    new D.Table({ width: { size: WIDE, type: D.WidthType.DXA }, columnWidths: [4200, 2400, 2426], borders: { top: thin, bottom: thin, left: none, right: none, insideHorizontal: thin, insideVertical: none },
      rows: [row('Name', 'Registration no.', ''), row('Muhammad Saad Asad', '67186', ''), row('Muhammad Mustafa Ali', '67215', ''), row('Muhammad Usman Khan', '67168', ''), row('Taha Faisal', '67175', '')] }),
    mid('Supervisor: Mr. Raheel Sarwar, Senior Lecturer', { size: 23, color: INK }, { before: 400 }),
    mid(`Version 1.0  ·  ${DATE}`, { size: 23, color: MUTED }),
  ];
}

async function save(file, title, sub, body) {
  const base = { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1200, left: 1440, right: 1440, header: 600, footer: 560 } };
  const foot = () => new D.Footer({ children: [new D.Paragraph({ children: [new D.TextRun({ text: 'CrediTrack  ·  Iqra University  ·  Version 1.0', size: 18, color: MUTED }), new D.PositionalTab({ alignment: D.PositionalTabAlignment.RIGHT, relativeTo: D.PositionalTabRelativeTo.MARGIN, leader: D.PositionalTabLeader.NONE }), new D.TextRun({ children: ['Page ', D.PageNumber.CURRENT], size: 18, color: MUTED })] })] });
  const head = () => new D.Header({ children: [new D.Paragraph({ children: [new D.TextRun({ text: title, size: 18, color: MUTED })], border: { bottom: { style: D.BorderStyle.SINGLE, size: 4, color: LINE, space: 4 } } })] });
  const sections = [{ properties: { page: base }, children: cover(title, sub) }];
  let part = [new D.Paragraph({ children: [new D.TextRun({ text: 'Contents', bold: true, size: 34, color: INK })], spacing: { after: 200 } }), new D.TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }), new D.Paragraph({ children: [new D.PageBreak()] })];
  const push = (land) => { if (part.length) sections.push({ properties: { type: D.SectionType.NEXT_PAGE, page: land ? { ...base, size: { ...base.size, orientation: D.PageOrientation.LANDSCAPE } } : base }, headers: { default: head() }, footers: { default: foot() }, children: part }); part = []; };
  for (const x of body.flat(3)) { if (x.__land) { push(false); part = x.__land.flat(3); push(true); } else part.push(x); }
  push(false);
  const hs = (size, before, after, color) => ({ run: { font: FONT, size, bold: true, color }, paragraph: { spacing: { before, after }, keepNext: true, keepLines: true } });
  const doc = new D.Document({
    creator: 'CrediTrack team', title: `CrediTrack ${title}`, features: { updateFields: true },
    styles: { default: { document: { run: { font: FONT, size: 22, color: INK } }, title: { run: { font: FONT, size: 72, bold: true, color: INK }, paragraph: { spacing: { before: 0, after: 120 }, keepNext: true } }, heading1: hs(34, 440, 160, INK), heading2: hs(27, 300, 110, GREEN), heading3: hs(23, 220, 80, INK) } },
    numbering: { config: [{ reference: 'dots', levels: [{ level: 0, format: D.LevelFormat.BULLET, text: '•', alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 460, hanging: 260 } } } }] }, { reference: 'steps', levels: [{ level: 0, format: D.LevelFormat.DECIMAL, text: '%1.', alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 360 } } } }] }] },
    sections,
  });
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'out', file), await D.Packer.toBuffer(doc));
  console.log('wrote', file);
}
module.exports = { make, save, DATE };
