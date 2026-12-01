import { spawn, spawnSync } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';

const [flag, address, ...extra] = process.argv.slice(2);
const host = flag === undefined ? '127.0.0.1' : address;
const privateIPv4 = /^(?:10\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.)/;
const interfaces = Object.values(networkInterfaces()).flat();
if (flag !== undefined && (flag !== '--lan' || extra.length || !privateIPv4.test(host ?? '')
  || !interfaces.some((entry) => entry?.family === 'IPv4' && entry.address === host))) {
  console.error('Usage: npm run rooms:preview [-- --lan <this computer’s private IPv4 address>]');
  process.exit(1);
}

const npm = process.env.npm_execpath;
if (!npm) throw Error('Start the preview with npm run rooms:preview.');

const build = fileURLToPath(new URL('./build-pages.mjs', import.meta.url));
const result = spawnSync(process.execPath, [build], { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

const config = fileURLToPath(new URL('../server/wrangler.preview.jsonc', import.meta.url));
console.log(`Private rooms preview: http://${host}:6283/?room`);
const child = spawn(process.execPath, [npm, 'exec', '--yes', '--package', 'wrangler@4.168.0', '--',
  'wrangler', 'dev', '--local', '--config', config, '--ip', host], {
  stdio: 'inherit',
  // The preview exposes the game on the selected interface. Keep Wrangler's local tools off it.
  env: { ...process.env, X_LOCAL_EXPLORER: 'false', X_LOCAL_OBSERVABILITY: 'false' },
});
child.on('error', (error) => { console.error(error); process.exitCode = 1; });
child.on('exit', (code) => { process.exitCode = code ?? 1; });
