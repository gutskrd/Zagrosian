/**
 * What is on a book's cloth, drawn once for each: the spine with the title down it, then the front as
 * the page sets it (HevaloLegends.astro): the picture as a plate in a gold line, the title in gold
 * and, under it, what it means. Everything is read from the page, so it is where the page has it, in
 * the page's own fonts and language.
 *
 * How solid a point is (its alpha) says what it is made of, for the light (shaders.ts): print 1,
 * cloth 0.75, gold 0.5.
 */
import { SPINE_SHARE, THICKNESS } from './book';

const CLOTH = 0.75;
const GOLD = 0.5;

interface Setting {
  font: string;
  spacing: string;
  colour: string;
  direction: CanvasDirection;
  line: number;
}

function setting(element: Element): Setting {
  const style = getComputedStyle(element);
  return {
    font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
    spacing: style.letterSpacing === 'normal' ? '0px' : style.letterSpacing,
    colour: style.color,
    direction: style.direction as CanvasDirection,
    line: parseFloat(style.lineHeight),
  };
}

/** Where an element is on its slide, whatever way the slide is turned. */
function place(element: HTMLElement, slide: HTMLElement) {
  let [x, y] = [0, 0];
  for (let at: HTMLElement | null = element; at && at !== slide; at = at.offsetParent as HTMLElement | null) {
    x += at.offsetLeft;
    y += at.offsetTop;
  }
  return { x, y, width: element.offsetWidth, height: element.offsetHeight };
}

/** The lines a text falls into, as the browser breaks them. */
function lines(draw: CanvasRenderingContext2D, text: string, width: number) {
  const found: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const longer = found.length > 0 ? `${found[found.length - 1]} ${word}` : word;
    if (found.length > 0 && draw.measureText(longer).width <= width + 0.5) found[found.length - 1] = longer;
    else found.push(word);
  }
  return found;
}

export async function jacket(slide: HTMLElement, picture: ImageBitmap, scale: number): Promise<HTMLCanvasElement> {
  const [width, height] = [slide.offsetWidth, slide.offsetHeight];
  const spine = THICKNESS * width;
  const image = slide.querySelector('img');
  const plate = image?.closest<HTMLElement>('[data-plate]');
  const title = slide.querySelector<HTMLElement>('[data-foil]');
  const spineTitle = slide.querySelector<HTMLElement>('[data-spine]');
  const words = [...slide.querySelectorAll<HTMLElement>('[data-foil], [data-print]')];
  if (!image || !plate || !title || !spineTitle) throw new Error('not a book');
  await Promise.all(
    [...words, spineTitle].map((element) => document.fonts.load(setting(element).font, element.textContent || title.textContent || '')),
  );

  const canvas = document.createElement('canvas');
  canvas.width = Math.round((width / (1 - SPINE_SHARE)) * scale);
  canvas.height = Math.round(height * scale);
  const draw = canvas.getContext('2d');
  if (!draw) throw new Error('no canvas');
  draw.scale(scale, scale);

  const gold = getComputedStyle(title).color;
  draw.fillStyle = getComputedStyle(slide).getPropertyValue('--cloth');
  draw.fillRect(0, 0, canvas.width, canvas.height);

  // The picture, as `object-fit: cover` crops it.
  const box = place(plate, slide);
  const [fx = 0.5, fy = 0.5] = getComputedStyle(image)
    .objectPosition.split(' ')
    .map((part) => parseFloat(part) / 100);
  const zoom = Math.max(box.width / picture.width, box.height / picture.height);
  const [w, h] = [box.width / zoom, box.height / zoom];
  draw.drawImage(picture, (picture.width - w) * fx, (picture.height - h) * fy, w, h, spine + box.x, box.y, box.width, box.height);

  /** Everything in gold, painted or (in a second pass) marked as such. */
  const gilded = (paint: string) => {
    draw.fillStyle = paint;
    draw.strokeStyle = paint;
    const rule = parseFloat(getComputedStyle(plate).outlineWidth) || 1;
    const gap = parseFloat(getComputedStyle(plate).outlineOffset) + rule / 2;
    draw.lineWidth = rule;
    draw.strokeRect(spine + box.x - gap, box.y - gap, box.width + 2 * gap, box.height + 2 * gap);

    const down = setting(spineTitle);
    draw.save();
    draw.translate((spine + 0.045 * width) / 2, height / 2);
    draw.rotate(Math.PI / 2);
    draw.font = down.font;
    draw.textAlign = 'center';
    draw.textBaseline = 'middle';
    draw.fillText(title.textContent.trim(), 0, 0);
    draw.restore();
    // A pair of bands at the spine's head and foot.
    for (const y of [0.055, 0.07, 0.93, 0.945]) draw.fillRect(0, y * height, spine + 0.02 * width, rule);

    write(title, paint);
  };

  const write = (element: HTMLElement, paint: string) => {
    const { font, spacing, direction, line } = setting(element);
    const { x, y, width: wide } = place(element, slide);
    draw.font = font;
    if ('letterSpacing' in draw) draw.letterSpacing = spacing;
    draw.direction = direction;
    draw.textAlign = 'center';
    draw.textBaseline = 'alphabetic';
    draw.fillStyle = paint;
    lines(draw, element.textContent, wide).forEach((text, index) => {
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: below } = draw.measureText(text);
      draw.fillText(text, spine + x + wide / 2, y + index * line + (line - up - below) / 2 + up);
    });
    if ('letterSpacing' in draw) draw.letterSpacing = '0px';
  };

  gilded(gold);
  for (const element of words) if (element !== title) write(element, setting(element).colour);

  // What it is made of: all but the plate is cloth, and the gold less solid still.
  draw.globalCompositeOperation = 'destination-out';
  draw.fillStyle = `rgb(0 0 0 / ${1 - CLOTH})`;
  draw.beginPath();
  draw.rect(0, 0, canvas.width, canvas.height);
  draw.rect(spine + box.x, box.y, box.width, box.height);
  draw.fill('evenodd');
  gilded(`rgb(0 0 0 / ${1 - GOLD / CLOTH})`);
  return canvas;
}
