import sizes from './startup-sizes.js';

// Sizes and stream chunks both describe decoded file bytes, including on gzip/Brotli hosts.
const root = new URL('../../assets/', import.meta.url);
const phoneAssets = document.documentElement.classList.contains('phone') ? (await import('./phone-assets.js')).default : {};
const files = new Map(Object.entries({ ...sizes, ...phoneAssets }).map(([path, entry]) => [
  new URL(path, root).href, { size: entry.size ?? entry, source: entry.gzip ?? entry.path, gzip: !!entry.gzip,
    startup: Object.hasOwn(sizes, path), received: 0, done: false },
]));
const startupCount = Object.keys(sizes).length;
let onProgress;
let frame;

function notify() {
  if (!onProgress || frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (!onProgress) return;
    let total = 0, received = 0, done = 0;
    for (const file of files.values()) {
      if (!file.startup) continue;
      total += Math.max(file.size, file.received);
      received += file.received;
      if (file.done) done++;
    }
    onProgress({ total, received, done, count: startupCount });
  });
}

export function watchDownloads(callback) {
  onProgress = callback;
  notify();
}

export async function fetchAsset(url) {
  const file = files.get(new URL(url, document.baseURI).href);
  const source = file?.source ? new URL(file.source, root) : url;
  let response = await fetch(source);
  if (!response.ok) throw new Error(`${source} (HTTP ${response.status})`);
  if (file?.startup && onProgress) response = await trackDownload(response, file);
  if (file?.gzip) {
    const decoded = response.body.pipeThrough(new DecompressionStream('gzip'));
    return new Response(decoded, { headers: { 'Content-Type': 'application/octet-stream' } });
  }
  return response;
}

async function trackDownload(response, file) {
  const length = Number(response.headers.get('content-length'));
  if (length > 0 && !response.headers.has('content-encoding')) file.size = length;

  function finish(bytes) {
    file.size = file.received = bytes;
    file.done = true;
    notify();
  }
  if (!response.body || typeof TransformStream === 'undefined') {
    const blob = await response.blob();
    finish(blob.size);
    return new Response(blob, { headers: response.headers });
  }
  let received = 0;
  const stream = response.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      received += chunk.byteLength;
      file.received = received;
      notify();
      controller.enqueue(chunk);
    },
    flush() { finish(received); },
  }));
  return new Response(stream, { headers: response.headers });
}

export async function loadAssetModel(loader, url) {
  const data = await (await fetchAsset(url)).arrayBuffer();
  return loader.parseAsync(data, new URL('.', new URL(url, document.baseURI)).href);
}
