import { expect, it } from 'vitest';
import { readList } from './list';

it('reads CSV with quotes, a byte mark and Windows line ends', () => {
  expect(readList('\uFEFFApp,Company,Category\r\nBarwaqt,"Seedcred, (Pvt) ""Ltd""",Nano loans\r\n\r\nJust App,,\r\n', '2026-10-01')).toEqual({ updated: '2026-10-01', lenders: [{ app: 'Barwaqt', company: 'Seedcred, (Pvt) "Ltd"', category: 'Nano loans' }, { app: 'Just App', company: '', category: '' }] });
});
it('reads the JSON list and keeps its own date', () => {
  expect(readList('{"updated":"2026-09-29","lenders":[{"app":"A"}]}', '2026-10-01')).toEqual({ updated: '2026-09-29', lenders: [{ app: 'A', company: '', category: '' }] });
});
it('refuses anything else', () => { for (const s of ['', 'hello', 'name,company\nA,B', '[]', '{"a":1}', 'app,company']) expect(readList(s, 'x'), s).toBeNull(); });
