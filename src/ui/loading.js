import { watchDownloads } from '../core/startup-assets.js';
import { getLanguage, t } from './i18n.js';

const panel = document.getElementById('loading');
const status = document.getElementById('loadStatus');
const bar = document.getElementById('loadBar');
const fill = document.getElementById('loadFill');
const percent = document.getElementById('loadPercent');
const detail = document.getElementById('loadDetail');
const mb = bytes => (bytes / 1_000_000).toFixed(1);
let preparing = false;

export function startLoading() {
  panel.lang = getLanguage();
  status.textContent = t('Reading the game asset list…', '正在读取游戏资源清单…');
  bar.setAttribute('aria-label', t('Game asset download progress', '游戏资源下载进度'));
  watchDownloads(({ total, received, done, count }) => {
    const complete = done === count;
    const progress = complete ? 100 : Math.min(99, Math.floor(received * 100 / total));
    const message = preparing || complete
      ? t('Preparing the island…', '正在准备游戏场景…')
      : t('Downloading game assets…', '正在下载游戏资源…');
    if (status.textContent !== message) status.textContent = message;
    percent.textContent = `${progress}%`;
    fill.style.width = percent.textContent;
    bar.setAttribute('aria-valuenow', progress);
    const files = t(`${done} / ${count} files ready`, `已完成 ${done} / ${count} 个文件`);
    detail.textContent = `${mb(received)} / ${mb(total)} MB · ${files}`;
  });
}

export function prepareScene() {
  preparing = true;
  status.textContent = t('Preparing the island…', '正在准备游戏场景…');
}

export function finishLoading() {
  watchDownloads(null);
  panel.hidden = true;
}

export function failLoading(error) {
  watchDownloads(null);
  console.error(error);
  status.textContent = t('Loading failed. Refresh to try again.', '加载失败，请刷新重试');
  detail.textContent = error.message;
}
