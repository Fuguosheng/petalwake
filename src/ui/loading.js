import { watchDownloads } from '../core/startup-assets.js';

const panel = document.getElementById('loading');
const status = document.getElementById('loadStatus');
const bar = document.getElementById('loadBar');
const fill = document.getElementById('loadFill');
const percent = document.getElementById('loadPercent');
const detail = document.getElementById('loadDetail');
const mb = bytes => (bytes / 1_000_000).toFixed(1);
let preparing = false;

export function startLoading() {
  watchDownloads(({ total, received, done, count }) => {
    const complete = done === count;
    const progress = complete ? 100 : Math.min(99, Math.floor(received * 100 / total));
    const message = preparing || complete ? '正在准备游戏场景…' : '正在下载游戏资源…';
    if (status.textContent !== message) status.textContent = message;
    percent.textContent = `${progress}%`;
    fill.style.width = percent.textContent;
    bar.setAttribute('aria-valuenow', progress);
    detail.textContent = `${mb(received)} / ${mb(total)} MB · 已完成 ${done} / ${count} 个文件`;
  });
}

export function prepareScene() {
  preparing = true;
  status.textContent = '正在准备游戏场景…';
}

export function finishLoading() {
  watchDownloads(null);
  panel.hidden = true;
}

export function failLoading(error) {
  watchDownloads(null);
  console.error(error);
  status.textContent = '加载失败，请刷新重试';
  detail.textContent = error.message;
}
