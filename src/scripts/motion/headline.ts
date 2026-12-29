/**
 * The homepage's headline comes in letter by letter (Hero.astro). The letters are only apart while
 * they move: the headline is one text before and after, for screen readers and search engines, and
 * meanwhile it carries its whole name. Arabic script joins its letters, so there it comes in word by
 * word.
 *
 * It takes over from the CSS entrance (the line wiped in) at the moment that starts, when the fonts
 * are there (theme-init.js). If this script comes later than that, the CSS plays.
 */
import { prefersReducedMotion } from './utils';

/** The text in the pieces that move, with the spaces between words left as they are. */
function pieces(text: string, whole: boolean) {
  const letters = 'Segmenter' in Intl ? new Intl.Segmenter(document.documentElement.lang, { granularity: 'grapheme' }) : undefined;
  return text.split(/(\s+)/).map((word) => {
    if (whole || !word.trim()) return [word];
    return letters ? [...letters.segment(word)].map(({ segment }) => segment) : [...word];
  });
}

/** Puts every piece of a line in a box of its own, exactly where it was (kerning included). */
function takeApart(line: HTMLElement, whole: boolean, first: number) {
  const text = line.firstChild;
  if (!(text instanceof Text)) return { boxes: [], restore: () => undefined };
  const range = document.createRange();
  const boxes: HTMLElement[] = [];
  const lefts: number[] = [];
  const parts: Node[] = [];
  let at = 0;
  for (const word of pieces(text.data, whole)) {
    if (!word[0]?.trim()) {
      parts.push(new Text(word[0]));
      at += word[0]?.length ?? 0;
      continue;
    }
    const holder = document.createElement('span');
    holder.className = 'hero__word';
    for (const piece of word) {
      range.setStart(text, at);
      range.setEnd(text, (at += piece.length));
      const box = document.createElement('span');
      box.className = 'hero__letter';
      box.textContent = piece;
      box.style.setProperty('--at', String(first + boxes.length));
      boxes.push(box);
      lefts.push(range.getBoundingClientRect().left);
      holder.append(box);
    }
    parts.push(holder);
  }
  line.replaceChildren(...parts);
  const now = boxes.map((box) => box.getBoundingClientRect().left);
  boxes.forEach((box, index) => {
    if (index === 0 || box.parentElement !== boxes[index - 1]?.parentElement) return;
    const off = lefts[index] - lefts[index - 1] - (now[index] - now[index - 1]);
    if (Math.abs(off) > 0.01) box.style.marginInlineStart = `${off}px`;
  });
  return { boxes, restore: () => line.replaceChildren(text) };
}

export function initHeadline() {
  const headline = document.querySelector<HTMLElement>('.hero__title');
  const root = document.documentElement;
  if (!headline || prefersReducedMotion() || root.dataset.entrance !== 'waiting') return;

  const observer = new MutationObserver(() => {
    if ('entrance' in root.dataset) return;
    observer.disconnect();
    if ('arrival' in root.dataset) return;

    const lines = [...headline.querySelectorAll<HTMLElement>('.hero__line')];
    headline.setAttribute('aria-label', lines.map((line) => line.textContent).join(' '));
    const all: HTMLElement[] = [];
    const restore = lines.map((line) => {
      const apart = takeApart(line, root.dir === 'rtl', all.length);
      line.setAttribute('aria-hidden', 'true');
      all.push(...apart.boxes);
      return apart.restore;
    });
    headline.dataset.letters = '';

    const last = all.at(-1);
    void Promise.allSettled(last?.getAnimations().map(({ finished }) => finished) ?? []).then(() => {
      restore.forEach((put) => put());
      for (const line of lines) line.removeAttribute('aria-hidden');
      headline.removeAttribute('aria-label');
    });
  });
  observer.observe(root, { attributes: true, attributeFilter: ['data-entrance'] });
}
