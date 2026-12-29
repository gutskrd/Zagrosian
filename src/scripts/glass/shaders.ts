/**
 * How the glass looks. Light is worked out in linear colour and written back as sRGB, so a picture
 * seen straight on, with nothing reflected in it, is the picture as it is.
 */

export const slabVertex = /* glsl */ `#version 300 es
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normal;
uniform mat3 rotation;   // the slab's own turning, y up
uniform vec3 centre;     // of the slab, from the point the eye looks at
uniform float size;
uniform vec4 view;       // where that point is on the canvas (x, y) and the canvas's size, in px
uniform float distance_; // from the eye to the page
out vec3 at;
out vec3 facing;
out vec3 world;
void main() {
  at = position;
  facing = normal;
  world = rotation * position * size + centre;
  float w = (distance_ - world.z) / distance_;
  vec2 onCanvas = vec2(world.x + view.x * w, -world.y + view.y * w);
  // Depth, from over half-way to the eye (w = 0.4) to well behind the page (w = 3.4).
  gl_Position = vec4((onCanvas / view.zw * 2.0 - w) * vec2(1.0, -1.0), 1.2667 * w - 0.9067, w);
}`;

/** What the glass reflects: a sky, the ground, and three windows of light. */
const surroundings = /* glsl */ `
uniform vec2 light;  // the light moves with the pointer and the scroll
uniform float night;

float window_(vec3 d, vec3 to, float slant, vec2 half_, float soft) {
  float along = dot(d, to);
  if (along <= 0.0) return 0.0;
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), to));
  vec3 up = cross(to, side);
  vec2 p = vec2(dot(d, side), dot(d, up)) / along;
  p = mat2(cos(slant), sin(slant), -sin(slant), cos(slant)) * p;
  vec2 q = smoothstep(half_ + soft, half_ - soft, abs(p));
  return q.x * q.y;
}

vec3 around(vec3 d, float soft) {
  d.xz = mat2(cos(light.x), sin(light.x), -sin(light.x), cos(light.x)) * d.xz;
  d.yz = mat2(cos(light.y), sin(light.y), -sin(light.y), cos(light.y)) * d.yz;
  float up = smoothstep(-0.25 - soft, 0.25 + soft, d.y);
  vec3 day = mix(vec3(0.09, 0.10, 0.06), mix(vec3(0.80, 0.86, 0.95), vec3(0.30, 0.48, 0.78), max(d.y, 0.0)), up);
  vec3 dark = mix(vec3(0.012, 0.014, 0.018), mix(vec3(0.16, 0.10, 0.08), vec3(0.02, 0.04, 0.08), smoothstep(0.0, 0.6, d.y)), up);
  // Polished glass keeps to the lamps; the sky in it would only be a haze over the picture.
  vec3 c = mix(day, dark, night) * mix(0.22, 1.0, smoothstep(0.0, 0.25, soft));
  c += vec3(1.0, 0.98, 0.94) * window_(d, normalize(vec3(-0.92, 0.22, 0.42)), 0.3, vec2(0.16, 1.3), mix(0.05, 0.22, night) + soft) * mix(2.6, 0.6, night);
  c += vec3(0.94, 0.97, 1.0) * window_(d, normalize(vec3(0.92, 0.22, 0.42)), 0.3, vec2(0.16, 1.3), mix(0.05, 0.22, night) + soft) * mix(2.6, 0.6, night);
  c += vec3(1.0) * window_(d, normalize(vec3(0.0, 0.9, 0.3)), 0.0, vec2(1.6, 0.22), 0.05 + soft) * mix(3.0, 2.6, night);
  return c;
}

float fresnel(float facing) {
  return 0.04 + 0.96 * pow(1.0 - clamp(facing, 0.0, 1.0), 5.0);
}

float box(vec2 p, vec2 half_, float radius) {
  vec2 q = abs(p) - half_ + radius;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - radius;
}

vec3 encode(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
`;

const head = /* glsl */ `#version 300 es
precision highp float;
in vec3 at;
in vec3 facing;
in vec3 world;
uniform mat3 rotation;
uniform float distance_;
uniform vec3 shape;    // width, height, depth
uniform sampler2D picture;
uniform float alpha;
uniform float shown;   // 1 in front, 0 beside it, less beyond
out vec4 colour;
${surroundings}
`;

/** A phone: a metal frame, black glass, and the screen under it (Phone.astro's measures). */
export const phoneFragment = /* glsl */ `${head}
void main() {
  vec3 n = normalize(rotation * normalize(facing));
  vec3 v = normalize(vec3(0.0, 0.0, distance_) - world);
  vec3 r = reflect(-v, n);
  float w = shape.x;
  float px = fwidth(at.x) + fwidth(at.y);
  vec2 half_ = shape.xy * 0.5;

  float glass = box(at.xy, half_ - 0.011 * w, 0.139 * w);
  float screen = box(at.xy, half_ - 0.032 * w, 0.12 * w);
  float island = box(at.xy - vec2(0.0, half_.y - 0.094 * w), vec2(0.135, 0.038) * w, 0.038 * w);

  vec2 uv = at.xy / (shape.xy - 0.064 * w) + 0.5;
  vec3 lit = texture(picture, vec2(uv.x, 1.0 - uv.y), -0.6).rgb;
  vec3 face = mix(lit, vec3(0.0025), smoothstep(-0.5, 0.5, screen / max(px, 1e-4)));
  face = mix(vec3(0.0), face, smoothstep(-0.5, 0.5, island / max(px, 1e-4)));
  float f = fresnel(dot(n, v));
  face = face * (1.0 - f) + around(r, 0.0) * f * 1.15;

  // Brushed metal: it reflects much, softly, in its own colour.
  vec3 metal = around(r, 0.28) * vec3(0.44, 0.46, 0.48) + vec3(0.02);
  float front = step(0.5, facing.z) * (1.0 - smoothstep(-0.5, 0.5, glass / max(px, 1e-4)));
  colour = vec4(encode(mix(metal, face, front)) * alpha, alpha);
}`;

/**
 * A block of glass with a picture on its back. The eye's ray bends as it enters (a little differently
 * for red, green and blue), bounces off the sides from within, and ends on the picture.
 */
export const blockFragment = /* glsl */ `${head}
uniform vec4 crop;  // the part of the picture shown: from (x, y), and its size

vec2 fold(vec2 p, vec2 half_, out float bounces) {
  vec2 q = (p + half_) / (2.0 * half_);
  vec2 cell = floor(q);
  bounces = abs(cell.x) + abs(cell.y);
  vec2 f = q - cell;
  return mix(f, 1.0 - f, mod(abs(cell), 2.0));
}

vec3 through(vec3 from, vec3 ray, vec3 n, float index, vec3 channel) {
  vec3 t = refract(ray, n, 1.0 / index);
  t.z = -max(abs(t.z), 0.12);
  float far_ = (from.z + shape.z) / -t.z;
  float bounces;
  vec2 uv = fold(from.xy + t.xy * far_, shape.xy * 0.5, bounces);
  vec3 c = texture(picture, crop.xy + vec2(uv.x, 1.0 - uv.y) * crop.zw).rgb;
  return c * channel * pow(0.72, bounces) * exp(-far_ / shape.x * vec3(0.5, 0.22, 0.3));
}

void main() {
  vec3 m = normalize(facing);
  vec3 n = normalize(rotation * m);
  vec3 v = normalize(vec3(0.0, 0.0, distance_) - world);
  vec3 ray = transpose(rotation) * -v;

  vec3 c = through(at, ray, m, 1.46, vec3(1.0, 0.0, 0.0))
         + through(at, ray, m, 1.50, vec3(0.0, 1.0, 0.0))
         + through(at, ray, m, 1.55, vec3(0.0, 0.0, 1.0));

  // The shade under the caption, on the picture itself.
  float low = clamp((at.y / shape.y + 0.5) / 0.5, 0.0, 1.0);
  c *= mix(1.0, mix(0.10, 1.0, smoothstep(0.0, 1.0, low)), max(shown, 0.0));

  float f = fresnel(dot(n, v));
  c = c * (1.0 - f) + around(reflect(-v, n), 0.03) * f * 1.4;
  // Light caught in the rounded edge.
  c += around(n, 0.35) * 0.3 * (1.0 - facing.z * facing.z) * step(0.0, facing.z);
  // Further back, deeper in the night.
  c = mix(c, vec3(0.006, 0.010, 0.013), (1.0 - shown) * 0.42);
  colour = vec4(encode(c) * alpha, alpha);
}`;

/** The shadow on the page behind a slab. */
export const shadowVertex = /* glsl */ `#version 300 es
uniform mat3 rotation;
uniform vec3 centre;
uniform float size;
uniform vec4 view;
uniform float distance_;
uniform vec3 shape;
uniform vec3 drop;   // how far it falls (x, y) and how soft it is
out vec2 at;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  at = corner * (shape.xy * 0.5 + drop.z);
  vec3 world = rotation * vec3(at + drop.xy, -shape.z) * size + centre;
  float w = (distance_ - world.z) / distance_;
  vec2 onCanvas = vec2(world.x + view.x * w, -world.y + view.y * w);
  gl_Position = vec4((onCanvas / view.zw * 2.0 - w) * vec2(1.0, -1.0), 0.9 * w, w);
}`;

export const shadowFragment = /* glsl */ `#version 300 es
precision highp float;
in vec2 at;
uniform vec3 shape;
uniform vec3 drop;
uniform float alpha;
out vec4 colour;
void main() {
  vec2 q = abs(at) - shape.xy * 0.5 + drop.z + shape.x * 0.1;
  float away = min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - shape.x * 0.1;
  float s = 1.0 - smoothstep(-drop.z * 0.2, drop.z * 1.9, away);
  colour = vec4(0.0, 0.0, 0.0, s * s * 0.42 * alpha);
}`;
