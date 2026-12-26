import { ReportError } from '../logic/report';

const MAX_PAGES = 40;
// `new Function` keeps Metro from rewriting the import; the files come from public/pdf.
const load = new Function('url', 'return import(url)') as (url: string) => Promise<any>;

/** Reads a PDF in the browser, one output line per printed line. The file never leaves the device. */
export async function readPdfText(uri: string): Promise<string> {
  const pdfjs = await load('/pdf/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf/pdf.worker.min.mjs';
  const data = await (await fetch(uri)).arrayBuffer();
  let doc: any;
  try {
    doc = await pdfjs.getDocument({ data }).promise;
  } catch (e: any) {
    throw new ReportError(e?.name === 'PasswordException' ? 'This PDF is locked with a password. Save a copy without one and try again.' : 'We could not open this file. Is it a PDF?');
  }
  if (doc.numPages > MAX_PAGES) throw new ReportError('This PDF is too long to be a credit report.');
  const lines: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const { items } = await (await doc.getPage(p)).getTextContent();
    let y: number | null = null, line = '';
    for (const it of items as { str: string; transform: number[] }[]) {
      if (it.str === undefined) continue;
      if (y !== null && Math.abs(it.transform[5] - y) > 3) { lines.push(line); line = ''; }
      y = it.transform[5];
      line += it.str;
    }
    lines.push(line);
  }
  return lines.join('\n');
}
