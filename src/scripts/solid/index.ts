/**
 * Solid things, drawn with WebGL over two of the homepage's carousels: Hevalo's phones in the hero,
 * of metal and glass, and its legends as cloth-bound books. The CSS is still in charge: every slide
 * keeps its place, its turn and its size there (Hero.astro, HevaloLegends.astro), and this reads
 * them, frame by frame, and draws the same slide with a body and light on it. So the page works
 * the same without it, and what is clicked, swiped and read out is always the HTML.
 *
 * - Only with WebGL 2 on a graphics chip, and never with reduced motion, forced colours or data
 *   saving. If anything goes wrong, the canvas goes and the HTML underneath shows again. A device
 *   that can't keep up draws it less sharply, and if that isn't enough, not at all.
 * - It draws only when something moves (a turn, a swipe, the pointer, the scroll) and is on screen.
 */
import { clamp } from '../utils/math';
import { book, THICKNESS } from './book';
import { jacket } from './jacket';
import type { Mesh } from './mesh';
import { bookFragment, phoneFragment, shadowFragment, shadowVertex, vertex } from './shaders';
import { slab } from './slab';

/** A canvas is as sharp as the screen, up to this many pixels. */
const MOST_PIXELS = 4_200_000;
/** How long a turn can take (`--turn`), and a little more. */
const TURN = 1200;
/** Drawn by the processor instead of a graphics chip, this would only be slow. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
/** Frames further apart than this (ms), this many in a row on average, are too slow. */
const SLOW = 27;
const PATIENCE = 24;

type Kind = 'phone' | 'book';

interface Look {
  fragment: string;
  mesh: (width: number, height: number) => Mesh;
  /** In widths of a slide. */
  depth: number;
  night: boolean;
  shadow?: [x: number, y: number, soft: number];
  /** What goes on it, if that isn't simply the slide's picture, at so many pixels to the CSS pixel. */
  print?: (slide: HTMLElement, picture: ImageBitmap, scale: number) => Promise<HTMLCanvasElement>;
}

const PHONE = 0.105;
const looks: Record<Kind, Look> = {
  phone: {
    fragment: phoneFragment,
    mesh: (width, height) => slab({ width, height, radius: 0.15 * width, depth: PHONE * width, edge: 0.014 * width }),
    depth: PHONE,
    night: false,
    shadow: [0, -0.1, 0.16],
  },
  book: { fragment: bookFragment, mesh: book, depth: THICKNESS, night: true, print: jacket },
};

type Uniforms = (name: string) => WebGLUniformLocation | null;

/** Everything is made ready a piece at a time, so that the page never waits for it. */
const breath = () => new Promise((resolve) => requestAnimationFrame(resolve));

async function program(gl: WebGL2RenderingContext, vertex: string, fragment: string): Promise<[WebGLProgram, Uniforms]> {
  const made = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('no shader');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  // Compiled beside the page where the browser can: asking how it went before it's done would wait.
  const beside = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
  do await breath();
  while (beside && !gl.isContextLost() && !gl.getProgramParameter(made, beside.COMPLETION_STATUS_KHR));
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
    throw new Error(
      gl
        .getAttachedShaders(made)
        ?.map((shader) => gl.getShaderInfoLog(shader))
        .join('\n') || 'not linked',
    );
  }
  const found = new Map<string, WebGLUniformLocation | null>();
  return [
    made,
    (name) => {
      if (!found.has(name)) found.set(name, gl.getUniformLocation(made, name));
      return found.get(name) ?? null;
    },
  ];
}

/** `94% 12px` against the element it is for, in px. */
const lengths = (value: string, sizes: readonly number[]) =>
  value === 'none'
    ? []
    : value.split(' ').map((part, index) => (part.endsWith('%') ? (parseFloat(part) / 100) * (sizes[index] ?? 0) : parseFloat(part)));

/** Where the CSS has a slide now: moved (y down, z towards the eye), turned about its y axis, sized. */
function placed(slide: HTMLElement) {
  const style = getComputedStyle(slide);
  const size = [slide.offsetWidth, slide.offsetHeight, 0] as const;
  const [x = 0, y = 0, z = 0] = lengths(style.translate, size);
  const [originX = 0, originY = 0] = lengths(style.transformOrigin, size);
  const turned = /(-?[\d.e-]+)(deg|rad)/.exec(style.rotate);
  const angle = turned ? Number(turned[1]) * (turned[2] === 'deg' ? Math.PI / 180 : 1) : 0;
  const scale = style.scale === 'none' ? 1 : parseFloat(style.scale);
  const result = {
    x,
    y,
    z,
    originX,
    originY,
    angle,
    scale,
    opacity: Number(style.getPropertyValue('--seen') || 1),
    width: size[0],
    height: size[1],
  };
  if (Object.values(result).some(Number.isNaN)) throw new Error('unreadable place');
  return result;
}

/** Turned about y by `angle`, and leaning by `lean` (about x) and `sway` (about y); y up, by column. */
function rotation(angle: number, lean: number, sway: number) {
  const [c, s] = [Math.cos(angle + sway), Math.sin(angle + sway)];
  const [cl, sl] = [Math.cos(lean), Math.sin(lean)];
  return new Float32Array([c, 0, -s, s * sl, cl, c * sl, s * cl, -sl, c * cl]);
}

async function loaded(image: HTMLImageElement) {
  image.loading = 'eager';
  await image.decode();
  return createImageBitmap(image);
}

async function start(root: HTMLElement) {
  const kind = root.dataset.solid as Kind;
  const look = looks[kind];
  const track = root.querySelector<HTMLElement>('[data-carousel-track]');
  if (!track) return;
  const slides = [...track.querySelectorAll<HTMLElement>('[data-carousel-slide]')];
  const images = slides.map((slide) => slide.querySelector('img'));
  if (images.some((image) => !image)) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'solid';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true,
  });
  if (!context) return;
  const gl = context;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  if (SOFTWARE.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))) return;

  const pictures = await Promise.all((images as HTMLImageElement[]).map(loaded));
  const [body, bodyUniform] = await program(gl, vertex, look.fragment);
  const [shade, shadeUniform] = await program(gl, shadowVertex, shadowFragment);

  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const textures = pictures.map(() => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return texture;
  });
  const print = async () => {
    for (const [index, picture] of pictures.entries()) {
      await breath();
      const slide = slides[index];
      const on = slide && look.print ? await look.print(slide, picture, Math.min(window.devicePixelRatio, 3)) : picture;
      gl.bindTexture(gl.TEXTURE_2D, textures[index] ?? null);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, on);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
  };
  await print();

  const shape = gl.createVertexArray();
  const none = gl.createVertexArray();
  const vertices = gl.createBuffer();
  const indices = gl.createBuffer();
  gl.bindVertexArray(shape);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  for (const at of [0, 1, 2]) {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 36, at * 12);
  }
  let count = 0;

  /** The canvas and the shape, for the size things have now. */
  let sharpness = 1;
  const measure = () => {
    const first = slides[0];
    const { offsetWidth: width = 0, offsetHeight: height = 0 } = first ?? {};
    if (!first || !width || !canvas.clientWidth) return;
    const ratio = sharpness * Math.min(window.devicePixelRatio, Math.sqrt(MOST_PIXELS / (canvas.clientWidth * canvas.clientHeight)));
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    const made = look.mesh(width, height);
    gl.bindVertexArray(shape);
    gl.bufferData(gl.ARRAY_BUFFER, made.vertices, gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, made.indices, gl.STATIC_DRAW);
    count = made.indices.length;
  };

  // The light, and how things lean, follow the pointer and the scroll a moment behind.
  const aim = { x: 0, y: 0, scroll: 0 };
  const now = { x: 0, y: 0, scroll: 0 };

  const draw = () => {
    const style = getComputedStyle(track);
    const eye = parseFloat(style.perspective);
    const [eyeX = 0, eyeY = 0] = lengths(style.perspectiveOrigin, [track.offsetWidth, track.offsetHeight]);
    /** How far the first slide beside the front is turned. */
    const full = (parseFloat(style.getPropertyValue('--angle')) * Math.PI) / 180;
    if (!eye || !full) throw new Error('no perspective');
    const view = [eyeX - canvas.offsetLeft, eyeY - canvas.offsetTop, canvas.clientWidth, canvas.clientHeight] as const;

    const shown = slides
      .map((slide, index) => {
        const place = placed(slide);
        const { width, height, originX, originY, scale } = place;
        const turn = rotation(place.angle, now.y * 0.07, now.x * 0.09);
        // From the slide's origin, which stays put, to its middle: turned, sized, y up.
        const [dx, dy] = [(width / 2 - originX) * scale, (originY - height / 2) * scale];
        const centre = [
          slide.offsetLeft + originX + place.x - eyeX + Math.cos(place.angle) * dx,
          -(slide.offsetTop + originY + place.y - eyeY) + dy,
          place.z - Math.sin(place.angle) * dx,
        ] as const;
        return { ...place, index, turn, centre, front: 1 - Math.abs(place.angle) / full };
      })
      .filter(({ opacity }) => opacity > 0.004)
      .sort((a, b) => a.centre[2] - b.centre[2]);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const place = (uniform: Uniforms, slide: (typeof shown)[number]) => {
      gl.uniformMatrix3fv(uniform('rotation'), false, slide.turn);
      gl.uniform3fv(uniform('centre'), slide.centre);
      gl.uniform1f(uniform('size'), slide.scale);
      gl.uniform4fv(uniform('view'), view);
      gl.uniform1f(uniform('distance_'), eye);
      gl.uniform3f(uniform('shape'), slide.width, slide.height, look.depth * slide.width);
      gl.uniform1f(uniform('alpha'), slide.opacity);
    };

    if (look.shadow) {
      const [x, y, soft] = look.shadow;
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(none);
      gl.useProgram(shade);
      for (const slide of shown) {
        place(shadeUniform, slide);
        gl.uniform3f(shadeUniform('drop'), x * slide.width, y * slide.width, soft * slide.width);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.bindVertexArray(shape);
    gl.useProgram(body);
    gl.uniform1f(bodyUniform('night'), look.night ? 1 : 0);
    gl.uniform2f(bodyUniform('light'), now.x * 0.5, now.y * 0.35 + now.scroll * 0.5);
    for (const slide of shown) {
      place(bodyUniform, slide);
      gl.uniform1f(bodyUniform('shown'), slide.front);
      gl.bindTexture(gl.TEXTURE_2D, textures[slide.index] ?? null);
      if (slide.opacity < 1) {
        // First only how near it is, so that what fades fades as one, not showing its own far side.
        gl.colorMask(false, false, false, false);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
        gl.colorMask(true, true, true, true);
      }
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    }
  };

  // --- When to draw ---
  let until = 0;
  let queued = false;
  let inView = false;
  const over = new AbortController();
  const { signal } = over;

  const stop = () => {
    over.abort();
    canvas.remove();
    root.removeAttribute('data-solid-on');
  };

  // How far apart the frames of one movement are, on average.
  let last = 0;
  let apart = 0;
  let frames = 0;
  const keepsUp = (time: number) => {
    const since = time - last;
    last = time;
    if (since > 200) {
      frames = 0;
      return true;
    }
    apart = frames === 0 ? since : apart + (since - apart) / Math.min(++frames, PATIENCE);
    frames = Math.max(frames, 1);
    if (frames < PATIENCE || apart < SLOW) return true;
    if (sharpness < 1) return false;
    sharpness = 0.6;
    frames = 0;
    measure();
    return true;
  };

  const frame = (time: number) => {
    queued = false;
    if (signal.aborted) return;
    if (!keepsUp(time)) {
      stop();
      return;
    }
    let far = 0;
    for (const key of ['x', 'y', 'scroll'] as const) {
      now[key] += (aim[key] - now[key]) * 0.09;
      far = Math.max(far, Math.abs(aim[key] - now[key]));
    }
    try {
      draw();
    } catch {
      stop();
      return;
    }
    if (time < until || far > 0.002) wake();
  };

  const wake = (time = 0) => {
    until = Math.max(until, performance.now() + time);
    if (queued || !inView || signal.aborted) return;
    queued = true;
    requestAnimationFrame(frame);
  };

  track.append(canvas);
  measure();

  canvas.addEventListener('webglcontextlost', stop, { signal });
  for (const event of ['transitionrun', 'animationstart'] as const) track.addEventListener(event, () => wake(TURN), { signal });
  track.addEventListener('pointermove', () => wake(), { signal });
  let size = `${slides[0]?.offsetWidth}x${slides[0]?.offsetHeight}`;
  const resized = new ResizeObserver(() => {
    measure();
    wake();
    const now_ = `${slides[0]?.offsetWidth}x${slides[0]?.offsetHeight}`;
    if (!look.print || now_ === size) return;
    size = now_;
    print().then(() => wake(), stop);
  });
  resized.observe(track);
  signal.addEventListener('abort', () => resized.disconnect());

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener(
      'pointermove',
      (event) => {
        aim.x = clamp((event.clientX / window.innerWidth) * 2 - 1, -1, 1);
        aim.y = clamp((event.clientY / window.innerHeight) * 2 - 1, -1, 1);
        wake();
      },
      { passive: true, signal },
    );
  }
  const scrolled = () => {
    const box = track.getBoundingClientRect();
    aim.scroll = clamp((box.top + box.height / 2) / window.innerHeight - 0.5, -1, 1);
    wake();
  };
  window.addEventListener('scroll', scrolled, { passive: true, signal });
  scrolled();
  now.scroll = aim.scroll;

  await new Promise<void>((resolve) => {
    new IntersectionObserver(([entry]) => {
      inView = entry?.isIntersecting ?? false;
      wake();
      if (inView) resolve();
    }).observe(canvas);
  });
  // The first picture is there before the HTML's makes way for it.
  requestAnimationFrame(() => requestAnimationFrame(() => root.toggleAttribute('data-solid-on', !signal.aborted)));
}

export function startSolid(root: HTMLElement) {
  start(root).catch(() => {
    root.querySelector('canvas.solid')?.remove();
    root.removeAttribute('data-solid-on');
  });
}
