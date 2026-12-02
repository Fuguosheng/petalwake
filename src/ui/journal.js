// The journal: a treasure counter in the HUD, a card when something is found, and a page (J) that
// lists what has been found with its lore, and what has not as a hint of where to look.
// Builds its own DOM so the page only needs the stylesheet (src/ui/journal.css).
import { getLanguage, t } from './i18n.js';
import { placeHint, placeName, treasureLore, treasureName } from './world-text.js';

const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const css = (c) => `rgb(${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) ** (1 / 2.2) * 255)).join(' ')})`;

export class Journal {
  constructor(places, game) {
    this.places = places;
    this.game = game;
    this.open = false;
    this.cardT = 0;

    // ---- HUD counter, under the seeds
    const tl = document.querySelector('#hud .hud-tl');
    this.counter = el('div', 'treasures', '<span class="treasures-gem"></span><span class="treasures-n"></span><span class="treasures-of"></span><kbd>J</kbd>');
    if (tl) tl.insertBefore(this.counter, tl.querySelector('.flight-help'));
    this.counter.hidden = places.total === 0;

    // ---- the card shown when a treasure is taken
    this.card = el('div', 'treasure-card', '<p class="tc-kicker"></p><h2 class="tc-name"></h2><p class="tc-lore"></p><p class="tc-place"></p>');
    document.body.appendChild(this.card);

    // ---- the journal page
    this.page = el('div', 'journal', '<div class="journal-inner"><header><p class="j-kicker"></p><h2></h2><p class="j-sum"></p></header><div class="j-list"></div><footer><kbd>J</kbd> <span></span></footer></div>');
    this.page.hidden = true;
    document.body.appendChild(this.page);
    if (game.phone) {
      this.closeButton = el('button');
      this.closeButton.type = 'button';
      this.page.querySelector('footer').replaceChildren(this.closeButton);
      this.closeButton.addEventListener('click', () => this.toggle(false));
    } else {
      this.page.addEventListener('click', () => this.toggle(false));
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        if (e.code === 'KeyJ' && (this.open || this.canOpen())) this.toggle();
        else if (e.code === 'Escape' && this.open) this.toggle(false);
      });
    }
    this.localize();
  }

  /** The journal waits for play to begin, and for the title screen to have finished fading out. */
  canOpen() {
    if (this.game.state !== 'play') return false;
    const title = document.getElementById('title');
    return !title || getComputedStyle(title).visibility === 'hidden';
  }

  localize() {
    this.card.querySelector('.tc-kicker').textContent = t('treasure found', '发现宝物');
    this.page.querySelector('.j-kicker').textContent = t("the rider's journal", '飞行手记');
    this.page.querySelector('h2').textContent = t('Treasures of the island', '岛上的宝物');
    (this.closeButton ?? this.page.querySelector('footer span')).textContent = t('close', '关闭');
    this.refresh();
  }

  refresh() {
    const n = this.places.count, total = this.places.total;
    this.counter.querySelector('.treasures-n').textContent = n;
    this.counter.querySelector('.treasures-of').textContent = t(`/ ${total} treasures`, `/ ${total} 件宝物`);
    this.counter.title = t(`Treasures ${n}/${total}`, `已找到 ${n}/${total} 件宝物`);
    if (this.open) this._fill();
  }

  _fill() {
    const list = this.page.querySelector('.j-list');
    const n = this.places.count, total = this.places.total;
    const language = getLanguage();
    this.page.querySelector('.j-sum').textContent = n === total
      ? t(`all ${total} found`, `已找齐全部 ${total} 件宝物`)
      : t(`${n} of ${total} found`, `已找到 ${n} / ${total} 件`);
    list.innerHTML = this.places.list.filter((p) => p.treasure).map((p) => {
      const treasure = p.treasure;
      if (treasure.found) {
        return `<article class="j-entry found" style="--tint:${css(treasure.tint)}"><span class="j-gem"></span><div><h3>${esc(treasureName(treasure, language))}</h3><p class="j-where">${esc(placeName(p, language))}</p><p class="j-lore">${esc(treasureLore(treasure, language))}</p></div></article>`;
      }
      const name = p.visited ? placeName(p, language) : t('Not yet found', '尚未发现');
      const hint = placeHint(p, language) || t('Somewhere on the island.', '在岛上的某处。');
      return `<article class="j-entry"><span class="j-gem"></span><div><h3>${esc(name)}</h3><p class="j-lore">${esc(hint)}</p></div></article>`;
    }).join('');
  }

  /** Open or close the page. The world holds still while it is open. */
  toggle(on = !this.open) {
    if (on === this.open) return;
    this.open = on;
    if (on) {
      this._fill();
      this.page.hidden = false;
      void this.page.offsetWidth;             // lay it out transparent first, so the fade runs
      this.page.classList.add('show');
    } else {
      this.page.classList.remove('show');
      setTimeout(() => { if (!this.open) this.page.hidden = true; }, 400);
      this.game.input?.pressed?.clear();      // keys tapped while reading are not flying orders
    }
    this.game.paused = on;
  }

  /** The rider has come into a place for the first time this flight. */
  arrive(pl) {
    this.game.toast?.(placeName(pl, getLanguage()));
  }

  found(pl) {
    const treasure = pl.treasure, language = getLanguage();
    this.card.querySelector('.tc-name').textContent = treasureName(treasure, language);
    this.card.querySelector('.tc-lore').textContent = treasureLore(treasure, language) || '';
    this.card.querySelector('.tc-place').textContent = placeName(pl, language) || '';
    this.card.style.setProperty('--tint', css(treasure.tint));
    this.card.classList.add('show');
    this.cardT = 8;
    this.refresh();
    this.counter.classList.remove('bump');
    void this.counter.offsetWidth;
    this.counter.classList.add('bump');
    if (this.places.count === this.places.total) {
      setTimeout(() => this.game.toast?.(t('every treasure found — the island has no secrets left', '宝物全部集齐，岛上的秘密尽数揭晓')), 8600);
    }
  }

  update(dt) {
    if (this.cardT > 0 && (this.cardT -= dt) <= 0) this.card.classList.remove('show');
  }
}
