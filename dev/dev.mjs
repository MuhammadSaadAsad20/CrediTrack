/**
 * Starts CrediTrack on this laptop:  node dev.mjs        (database, server, admin panel, app; reloads as you edit)
 *                                    node dev.mjs demo   (built versions on a clean demo database, for presenting)
 *                                    node dev.mjs db     (database only)
 * Data, build output and secrets live in ~/.creditrack, outside OneDrive and outside git.
 */
import EmbeddedPostgres from 'embedded-postgres';
import { spawn, execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, readdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { homedir, networkInterfaces } from 'node:os';
import { delimiter, extname, join, normalize, resolve } from 'node:path';

const demo = process.argv[2] === 'demo', name = demo ? 'creditrack_demo' : 'creditrack';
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
  DATABASE_URL: `postgres://creditrack:${saved.PG_PASSWORD}@localhost:5544/${name}`,
  // Queries are checked against server/.sqlx, so the server also builds before its tables exist.
  SQLX_OFFLINE: 'true',
};

const serverExe = join(home, 'target', 'release', `creditrack-server${process.platform === 'win32' ? '.exe' : ''}`), pidFile = join(home, 'demo-server.pid');
// If the last demo was killed (a crash, a flat battery), its server may still hold port 8080. Only that one is stopped.
if (demo && process.platform === 'win32' && existsSync(pidFile)) {
  const pid = +readFileSync(pidFile, 'utf8');
  if (pid && execSync(`tasklist /nh /fi "PID eq ${pid}" /fi "IMAGENAME eq creditrack-server.exe"`, { encoding: 'utf8' }).includes('creditrack-server')) {
    execSync(`taskkill /pid ${pid} /f`, { stdio: 'ignore' });
    await new Promise((r) => setTimeout(r, 500));
  }
}

const inUse = (port) => new Promise((yes) => { const s = connect(port, '127.0.0.1', () => { s.destroy(); yes(true); }); s.on('error', () => yes(false)); });
for (const port of process.argv[2] === 'db' ? [5544] : [5544, 8080, 5173, 3100]) if (await inUse(port)) {
  console.error(`Port ${port} is already in use. CrediTrack is probably running in another window: close that one first.`);
  process.exit(1);
}

const dir = join(home, 'pgdata');
const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'creditrack', password: saved.PG_PASSWORD, port: 5544, persistent: true, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {}, onError: (e) => e && console.error(String(e)) });
if (!existsSync(join(dir, 'PG_VERSION'))) await pg.initialise();
await pg.start();
const client = pg.getPgClient();
await client.connect();
// Every demo starts clean. The everyday database is a different one and is never touched here.
if (demo) await client.query('DROP DATABASE IF EXISTS creditrack_demo WITH (FORCE)');
if (!(await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name])).rowCount) await client.query(`CREATE DATABASE ${name}`);
await client.end();
console.log('Database ready on port 5544');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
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
// Windows sends this when the window is closed.
process.on('SIGHUP', () => stop());

if (process.argv[2] === 'db') await new Promise(() => setInterval(() => {}, 1 << 30));
const run = (name, command, cwd, more = {}, shell = true) => {
  const c = spawn(command, { cwd: join(root, cwd), env: { ...env, ...more }, shell, stdio: ['ignore', 'inherit', 'inherit'] });
  children.push(c);
  c.on('exit', (code) => { if (!stopping) { console.error(`${name} stopped (${code}).`); stop(1); } });
  return c;
};
if (demo) await present();
else {
  run('Server', 'cargo run --quiet', 'server');
  run('Admin panel', 'npm run dev', 'admin');
  run('App', 'npm run web -- --port 3100', 'app');
  console.log(`\nApp           http://localhost:3100\nAdmin panel   http://localhost:5173   (sign-in details: ${envFile})\nServer        http://localhost:8080\nCtrl+C stops everything.\n`);
}

/** Builds what changed, serves the built files, and opens the browser. Needs no internet once built. */
async function present() {
  const out = join(home, 'demo'), newest = (p) => (statSync(p).isDirectory() ? Math.max(0, ...readdirSync(p).map((f) => newest(join(p, f)))) : statSync(p).mtimeMs);
  const build = (what, command, cwd, made, from) => {
    if (existsSync(made) && statSync(made).mtimeMs > Math.max(...from.map((f) => newest(join(root, cwd, f))))) return;
    console.log(`Building the ${what}. The first time takes a few minutes.`);
    execSync(command, { cwd: join(root, cwd), env, stdio: ['ignore', 'ignore', 'inherit'] });
  };
  try {
    build('server', 'cargo build --release --quiet', 'server', serverExe, ['src', 'migrations', 'model', 'data', '.sqlx', 'Cargo.toml', 'Cargo.lock']);
    build('app', `npx --no-install expo export --platform web --output-dir "${join(out, 'app')}"`, 'app', join(out, 'app', 'index.html'), ['src', 'assets', 'app.json', 'package.json']);
    build('admin panel', `npx --no-install vite build --emptyOutDir --outDir "${join(out, 'admin')}"`, 'admin', join(out, 'admin', 'index.html'), ['src', 'index.html', 'package.json']);
  } catch { console.error('The build failed. The reason is above.'); return stop(1); }

  const lan = Object.entries(networkInterfaces()).filter(([n]) => !/vEthernet|VMware|VirtualBox|WSL/i.test(n)).flatMap(([, a]) => a).filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => `http://${a.address}:3100`);
  const server = run('Server', serverExe, 'server', { CREDITRACK_DEMO: 'true', CREDITRACK_ORIGINS: ['http://localhost:3100', 'http://localhost:5173', ...lan].join() }, false);
  writeFileSync(pidFile, String(server.pid));
  await serve(join(out, 'app'), 3100, '0.0.0.0');
  await serve(join(out, 'admin'), 5173, '127.0.0.1');
  while (!stopping && !(await fetch('http://localhost:8080/health').then((r) => r.ok, () => false))) await new Promise((r) => setTimeout(r, 300));
  if (stopping) return;
  console.log(`\nReady, with a clean demo database.\n\nApp           http://localhost:3100\nAdmin panel   http://localhost:5173   (sign-in details: ${envFile})${lan.length ? `\nOn a phone    ${lan.join('  or  ')}   (same Wi-Fi or hotspot as this laptop)` : ''}\n\nKeep this window open. Close it to stop everything.\n`);
  if (process.platform === 'win32' && !process.env.NO_BROWSER) for (const port of [5173, 3100]) execSync(`start "" http://localhost:${port}`, { shell: 'cmd.exe' });
}

/** A folder of built files. Any address that is not a file gets index.html, because the pages are made in the browser. */
function serve(folder, port, host) {
  const server = createServer(async (req, res) => {
    let path = '/';
    try { path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { /* a broken address gets index.html */ }
    const file = join(folder, path), real = file.startsWith(folder) && extname(file) && existsSync(file) && statSync(file).isFile() ? file : join(folder, 'index.html');
    res.writeHead(200, { 'Content-Type': TYPES[extname(real)] ?? 'application/octet-stream', 'Cache-Control': real.endsWith('.html') ? 'no-store' : 'max-age=3600' }).end(await readFile(real));
  });
  return new Promise((ok) => server.listen(port, host, ok));
}
