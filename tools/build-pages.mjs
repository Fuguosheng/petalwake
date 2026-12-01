import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { writeStartupManifest } from './startup-manifest.mjs';

const roomApi = process.env.PETALWAKE_ROOMS_API?.trim();
let roomOrigin;
if (roomApi) {
  let url;
  try { url = new URL(roomApi); } catch { /* invalid origin */ }
  if (url?.protocol !== 'https:' || url.href !== `${url.origin}/`) {
    throw new Error('PETALWAKE_ROOMS_API must be an HTTPS origin, such as https://rooms.example.com.');
  }
  roomOrigin = url.origin.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
}

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const output = join(root, 'dist');
const stagingRoot = join(root, '.deploy');
mkdirSync(stagingRoot, { recursive: true });
if (realpathSync(stagingRoot) !== stagingRoot || (existsSync(output) && realpathSync(output) !== output)) {
  throw new Error('Build directories must be inside the project.');
}
const stage = mkdtempSync(join(stagingRoot, 'pages-'));
const limit = 25 * 1024 * 1024;
const packed = new Map();
const compress = new Set(['terrain/height.u16', 'town/larkhaven.bin']);

function copyEntry(relative) {
  const source = join(root, relative);
  const destination = join(stage, relative);
  const stat = statSync(source);
  if (stat.isDirectory()) {
    mkdirSync(destination);
    for (const child of readdirSync(source)) copyEntry(relative + '/' + child);
    return;
  }
  const asset = relative.startsWith('assets/') ? relative.slice('assets/'.length) : null;
  if (compress.has(asset)) {
    // Use an opaque binary file so static hosts serve gzip bytes as the payload,
    // independently of any HTTP-level Content-Encoding applied by the CDN.
    const bytes = gzipSync(readFileSync(source));
    if (bytes.length > limit) throw new Error(relative + ' exceeds 25 MiB even after packing.');
    writeFileSync(destination + '.gz.bin', bytes);
    packed.set(asset, asset + '.gz.bin');
    console.log(relative + ' -> ' + (bytes.length / 1024 ** 2).toFixed(2) + ' MiB');
  } else {
    if (stat.size > limit) throw new Error(relative + ' exceeds the Pages file size limit.');
    copyFileSync(source, destination);
  }
}

try {
  for (const entry of ['index.html', 'LICENSE', 'src', 'assets', 'vendor']) copyEntry(entry);
  if (roomOrigin) {
    const index = join(stage, 'index.html');
    const html = readFileSync(index, 'utf8');
    const placeholder = '<meta name="petalwake-rooms-api" content="">';
    if (!html.includes(placeholder)) throw new Error('The room API meta tag is missing from index.html.');
    writeFileSync(index, html.replace(placeholder, () => `<meta name="petalwake-rooms-api" content="${roomOrigin}">`));
  }
  writeStartupManifest(pathToFileURL(stage + sep), packed);
  // Replace the previous build only after the new assets and manifest are complete.
  rmSync(output, { recursive: true, force: true });
  renameSync(stage, output);
  console.log('Cloudflare Pages build ready in dist/');
} finally {
  rmSync(stage, { recursive: true, force: true });
}
