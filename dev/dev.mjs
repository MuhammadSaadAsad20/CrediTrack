/**
 * Starts CrediTrack on this laptop:  node dev.mjs        (database, server, admin panel, app)
 *                                    node dev.mjs db     (database only)
 * Data, build output and secrets live in ~/.creditrack, outside OneDrive and outside git.
 */
import EmbeddedPostgres from 'embedded-postgres';
import { spawn, execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..'), home = join(homedir(), '.creditrack'), envFile = join(home, 'dev.env');
mkdirSync(home, { recursive: true });
if (!existsSync(envFile)) {
  const secret = () => randomBytes(24).toString('base64url');
  writeFileSync(envFile, [
    '# Made by dev/dev.mjs for this laptop only. Never commit it.',
    `PG_PASSWORD=${secret()}`, `CREDITRACK_SECRET=${secret()}${secret()}`, 'CREDITRACK_DEMO=true',
    'ADMIN_EMAIL=admin@creditrack.test', `ADMIN_PASSWORD=${secret()}`,
    '# To send real SMS, fill these in and set CREDITRACK_DEMO=false', 'TWILIO_ACCOUNT_SID=', 'TWILIO_AUTH_TOKEN=', 'TWILIO_FROM=', '',
  ].join('\n'));
}
const saved = Object.fromEntries(readFileSync(envFile, 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const env = {
  ...process.env, ...saved, CARGO_TARGET_DIR: join(home, 'target'), PATH: join(homedir(), '.cargo', 'bin') + delimiter + process.env.PATH,
  DATABASE_URL: `postgres://creditrack:${saved.PG_PASSWORD}@localhost:5544/creditrack`,
};

const dir = join(home, 'pgdata');
const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'creditrack', password: saved.PG_PASSWORD, port: 5544, persistent: true, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {}, onError: (e) => e && console.error(String(e)) });
if (!existsSync(join(dir, 'PG_VERSION'))) await pg.initialise();
await pg.start();
const client = pg.getPgClient();
await client.connect();
if (!(await client.query("SELECT 1 FROM pg_database WHERE datname = 'creditrack'")).rowCount) await client.query('CREATE DATABASE creditrack');
await client.end();
console.log('Database ready on port 5544');

const children = [];
let stopping = false;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) try { process.platform === 'win32' ? execSync(`taskkill /pid ${c.pid} /t /f`, { stdio: 'ignore' }) : c.kill(); } catch { /* already gone */ }
  await pg.stop();
  process.exit(code);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

if (process.argv[2] === 'db') await new Promise(() => setInterval(() => {}, 1 << 30));
const run = (name, command, cwd) => {
  const c = spawn(command, { cwd: join(root, cwd), env, shell: true, stdio: ['ignore', 'inherit', 'inherit'] });
  children.push(c);
  c.on('exit', (code) => { if (!stopping) { console.error(`${name} stopped (${code}).`); stop(1); } });
};
run('Server', 'cargo run --quiet', 'server');
run('Admin panel', 'npm run dev', 'admin');
run('App', 'npm run web -- --port 3100', 'app');
console.log(`\nApp           http://localhost:3100\nAdmin panel   http://localhost:5173   (sign-in details: ${envFile})\nServer        http://localhost:8080\nCtrl+C stops everything.\n`);
