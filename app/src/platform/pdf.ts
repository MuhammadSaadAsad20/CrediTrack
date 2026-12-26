import { ReportError } from '../logic/report';

/** Phone build: pdf.js needs a browser, so the Borrower is told what still works. */
export async function readPdfText(_uri: string): Promise<string> {
  throw new ReportError('Reading a PDF works only in the browser version of this prototype. Try the sample report, or add your loans yourself.');
}
