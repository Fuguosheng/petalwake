const storageKey = 'petalwake.language';
const isSupported = (value) => value === 'zh-CN' || value === 'en';

let selected = null;
try {
  const saved = localStorage.getItem(storageKey);
  if (isSupported(saved)) selected = saved;
} catch { /* language selection still works when storage is unavailable */ }

export const hasLanguageChoice = () => selected !== null;
export const getLanguage = () => selected ?? 'zh-CN';
export const t = (english, chinese) => getLanguage() === 'zh-CN' ? chinese : english;

export function setLanguage(value, { remember = true } = {}) {
  if (!isSupported(value)) return;
  selected = value;
  if (remember) {
    try { localStorage.setItem(storageKey, value); } catch { /* keep the in-memory choice */ }
  }
}

let pageText;

export function localizePage() {
  document.documentElement.lang = getLanguage();
  pageText ??= Array.from(document.querySelectorAll('[data-zh], [data-zh-title]'), (element) => {
    const attribute = element.hasAttribute('data-zh-title') ? 'title' : null;
    const english = attribute ? element.getAttribute(attribute) : element.textContent;
    const chinese = attribute ? element.dataset.zhTitle : element.dataset.zh;
    return { element, attribute, english, chinese };
  });
  for (const { element, attribute, english, chinese } of pageText) {
    if (attribute) element.setAttribute(attribute, t(english, chinese));
    else element.textContent = t(english, chinese);
  }
}
