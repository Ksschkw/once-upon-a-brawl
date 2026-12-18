// Cover finishes: each layer of a cover is drawn in 3D, then pushed through one of these full-screen shaders.
import * as THREE from 'three';

export type Finish = 'comic' | 'duotone' | 'halftone' | 'wash' | 'lino' | 'glass' | 'paint' | 'manga' | 'riso' | 'neon' | 'poster' | 'panel';
const MODES: Finish[] = ['comic', 'duotone', 'halftone', 'wash', 'lino', 'glass', 'paint', 'manga', 'riso', 'neon', 'poster', 'panel'];

export interface Style {
  finish: Finish;
  /** Dark, middle and light colours for the finishes that replace the model's own. */
  ink?: string; mid?: string; light?: string;
  exposure?: number; contrast?: number; saturation?: number;
  /** Multiplied over the colour. */
  tint?: string;
  /** Size of dots, cuts or panes, in pixels of a 1080-line picture. */
  grain?: number;
  /** A drawn border round the whole layer, in the same pixels. */
  border?: number; borderColour?: string;
  opacity?: number;
  /** Out of focus, in the same pixels: for the tiers behind the hero. */
  soft?: number;
  /** Fades the layer out below this height (0 bottom to 1 top), over `fade`. */
  foot?: number; fade?: number;
}

const FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tLayer, tUnder;
uniform vec2 uRes;
uniform float uPx, uExposure, uContrast, uSat, uGrain, uBorder, uOpacity, uFoot, uFade;
uniform int uMode;
uniform vec3 uInk, uMid, uLight, uTint, uBorderColour;

const vec3 LUM = vec3(0.299, 0.587, 0.114);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 17.3)); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }

vec4 raw(vec2 uv) { vec4 c = texture2D(tLayer, uv); return vec4(c.rgb / max(c.a, 1e-3), c.a); }
vec3 grade(vec3 c) {
  c *= uExposure * uTint;
  c = mix(vec3(dot(c, LUM)), c, uSat);
  return clamp((c - 0.5) * uContrast + 0.5, 0.0, 1.0);
}
float lum(vec2 uv) { vec4 c = raw(uv); return mix(1.0, dot(grade(c.rgb), LUM), c.a); }
float edge(vec2 uv, float r) {
  vec2 d = r * uPx / uRes;
  float a = lum(uv + d * vec2(-1, -1)), b = lum(uv + d * vec2(0, -1)), c = lum(uv + d * vec2(1, -1)), e = lum(uv + d * vec2(-1, 0)),
        f = lum(uv + d * vec2(1, 0)), g = lum(uv + d * vec2(-1, 1)), h = lum(uv + d * vec2(0, 1)), i = lum(uv + d * vec2(1, 1));
  return length(vec2(c + 2.0 * f + i - a - 2.0 * e - g, g + 2.0 * h + i - a - 2.0 * b - c)) * 0.25;
}
// Kuwahara: the flattest of four neighbourhoods, which turns shading into brush-sized patches
vec4 daub(vec2 uv, float r) {
  vec4 best = raw(uv); float least = 1e9;
  for (int q = 0; q < 4; q++) {
    vec2 s = vec2(q == 0 || q == 2 ? -1.0 : 1.0, q < 2 ? -1.0 : 1.0);
    vec4 m = vec4(0.0); vec3 v = vec3(0.0); float n = 0.0;
    for (int x = 0; x <= 4; x++) for (int y = 0; y <= 4; y++) {
      vec4 c = raw(uv + s * vec2(float(x), float(y)) * r * 0.25 * uPx / uRes);
      m += vec4(c.rgb * c.a, c.a); v += c.rgb * c.rgb * c.a; n += 1.0;
    }
    vec3 mean = m.rgb / max(m.a, 1e-3), var = abs(v / max(m.a, 1e-3) - mean * mean);
    float spread = var.r + var.g + var.b;
    if (m.a > 1.0 && spread < least) { least = spread; best = vec4(mean, m.a / n); }
  }
  return best;
}
float dots(vec2 p, float size, float angle, float dark) {
  float c = cos(angle), s = sin(angle);
  vec2 q = fract(mat2(c, -s, s, c) * p / size) - 0.5;
  float r = sqrt(clamp(dark, 0.0, 1.0)) * 0.74;
  float w = 0.75 / size;
  return smoothstep(r + w, r - w, length(q));
}
// the model's own shadow dots repeat every 5 drawn pixels on the diagonal: four taps half a step apart cancel them
vec4 undot(vec2 uv) { vec2 d = 1.77 / uRes; return (raw(uv + vec2(d.x, 0.0)) + raw(uv - vec2(d.x, 0.0)) + raw(uv + vec2(0.0, d.y)) + raw(uv - vec2(0.0, d.y))) * 0.25; }
float clean(vec2 uv) { vec4 c = undot(uv); return mix(1.0, dot(c.rgb, LUM), smoothstep(0.2, 0.8, c.a)); }
vec3 ramp(float l) { return l < 0.5 ? mix(uInk, uMid, l * 2.0) : mix(uMid, uLight, l * 2.0 - 1.0); }

void main() {
  vec2 px = vUv * uRes / uPx;                  // pixels of a 1080-line picture
  vec3 under = texture2D(tUnder, vUv).rgb;
  vec4 src = raw(vUv);
  vec3 c = grade(src.rgb);
  float a = src.a, l = dot(c, LUM);

  if (uMode == 1) {
    float s = floor(l * 5.0 + 0.35 + (noise(px * 0.4) - 0.5) * 0.25) / 5.0;
    c = ramp(clamp(mix(s, l, 0.25), 0.0, 1.0));
  } else if (uMode == 2) {
    float d = dots(px, uGrain, 0.6, 1.0 - smoothstep(0.1, 0.8, l));
    float solid = smoothstep(0.23, 0.19, l);
    c = mix(uLight, uInk, max(d, solid));
  } else if (uMode == 3) {
    vec4 b = daub(vUv, 8.0);
    vec3 w = grade(b.rgb);
    float pool = fbm(px * 0.012 + 3.0), grit = noise(px * 0.9);
    w = mix(w, vec3(1.0), 0.16 + 0.34 * smoothstep(0.45, 0.75, pool));
    w *= 0.95 + 0.09 * grit;
    float line = smoothstep(0.08, 0.26, edge(vUv, 1.1)) * (0.72 + 0.4 * noise(px * 0.06));
    float dry = smoothstep(0.3, 0.42, l + 0.25 * noise(px * vec2(0.05, 0.6)));
    w = mix(w, w * vec3(0.5, 0.5, 0.62), (1.0 - dry) * 0.25);
    c = mix(w, uInk, clamp(line, 0.0, 1.0));
    line *= 1.0; c = mix(w, uInk, clamp(line, 0.0, 1.0) * src.a);
  } else if (uMode == 4) {
    float turn = fbm(px * 0.006) * 1.6 - 0.4;
    vec2 dir = vec2(cos(turn), sin(turn));
    float cut = abs(fract((dot(px, dir) + 7.0 * fbm(px * 0.02)) / uGrain) - 0.5) * 2.0;
    float tone = smoothstep(0.06, 0.72, l);
    float on = smoothstep(tone + 0.12, tone - 0.12, 1.0 - cut);
    on = mix(on, 0.0, smoothstep(0.16, 0.1, l)); on = mix(on, 1.0, smoothstep(0.66, 0.74, l));
    float red = smoothstep(0.12, 0.3, src.r - max(src.g, src.b));
    c = mix(uInk, mix(uLight, uMid, red), on);
    c *= 1.0 - 0.1 * smoothstep(0.62, 0.8, noise(px * 1.1));
    c = mix(c, uInk, smoothstep(0.2, 0.4, edge(vUv, 1.6)) * 0.8);
  } else if (uMode == 5) {
    vec2 p = px / uGrain, cell = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0; vec2 at = vec2(0.0);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      vec2 o = vec2(float(x), float(y)), q = o + hash2(cell + o) - f; float d = dot(q, q);
      if (d < d1) { d2 = d1; d1 = d; at = cell + o + hash2(cell + o); } else if (d < d2) d2 = d;
    }
    vec4 s = daub(at * uGrain * uPx / uRes, 7.0);
    vec3 g = grade(s.a > 0.4 ? s.rgb : src.rgb);
    vec3 near = grade(daub(vUv, 5.0).rgb);
    g = mix(g, near, 0.6);
    g *= 0.82 + 0.36 * fbm(px * 0.03) + 0.18 * hash(at);
    float lead = smoothstep(0.1, 0.05, sqrt(d2) - sqrt(d1)) * 0.75;
    lead = max(lead, smoothstep(0.1, 0.24, edge(vUv, 1.8)));
    c = mix(g * 1.12, uInk, lead);
  } else if (uMode == 6) {
    vec4 b = daub(vUv, 6.0); vec3 w = grade(b.rgb);
    w *= 0.93 + 0.14 * fbm(px * vec2(0.03, 0.16));
    c = mix(w, c, 0.35);
  } else if (uMode == 7) {
    float solid = smoothstep(0.3, 0.26, l);
    float d = dots(px, uGrain, 0.785, l < 0.52 ? 0.42 : l < 0.7 ? 0.14 : 0.0);
    c = mix(uLight, uInk, max(solid, d));
    c = mix(c, uInk, smoothstep(0.14, 0.26, edge(vUv, 1.0)));
  } else if (uMode == 8) {
    vec2 off = vec2(3.0, -2.0) * uPx / uRes;
    vec4 o = raw(vUv + off); float lo = dot(grade(o.rgb), LUM);
    float warm = smoothstep(0.02, 0.3, o.r - o.b);
    float A = dots(px, uGrain, 0.3, 1.0 - smoothstep(0.05, 0.62, l));
    float B = dots(px, uGrain, 1.2, (0.25 + 0.75 * warm) * (1.0 - smoothstep(0.35, 1.0, lo))) * o.a;
    float g = 0.86 + 0.14 * step(0.3, noise(px * 1.3));
    c = uLight; c = mix(c, c * uMid, B * g); c = mix(c, uInk, max(A, smoothstep(0.16, 0.3, edge(vUv, 1.2))) * g);
  } else if (uMode == 9) {
    float e = smoothstep(0.05, 0.3, edge(vUv, 1.4));
    c = ramp(pow(l, 1.25)) * (0.9 + 0.1 * sin(px.y * 2.1));
    c += mix(uMid, uLight, l) * e * 0.4;
  }
  else if (uMode == 10) {
    // cut paper: cloth crushed to black, skin and highlights to paper, and one spot colour kept
    float tone = l + (noise(px * 0.7) - 0.5) * 0.05;
    float grey = smoothstep(0.34, 0.37, tone), lit = smoothstep(0.56, 0.6, tone);
    vec3 g = mix(uInk, mix(uInk, uLight, 0.45), grey * mix(1.0, dots(px, uGrain, 0.785, 0.62), 0.55));
    g = mix(g, uLight, lit);
    vec3 hue = src.rgb - dot(src.rgb, vec3(0.3333)), want = uMid - dot(uMid, vec3(0.3333));
    float same = smoothstep(0.86, 0.95, dot(normalize(hue + 1e-5), normalize(want + 1e-5))) * smoothstep(0.12, 0.26, length(hue));
    g = mix(g, uMid * (0.35 + 0.65 * smoothstep(0.2, 0.45, tone)), same * smoothstep(0.12, 0.2, tone));
    c = g;
  } else if (uMode == 11) {
    // a printed comic panel: flat colour in a few steps, spot blacks feathered out in tapering pen strokes, no dots
    vec4 fine = undot(vUv); vec3 w = grade(mix(daub(vUv, 4.0).rgb, fine.rgb, 0.45 * step(0.9, fine.a)));
    float v = max(w.r, max(w.g, w.b)), s = v * 5.0, st = (floor(s) + smoothstep(0.42, 0.58, fract(s)) + 0.15) / 5.0;
    w *= mix(1.0, st / max(v, 0.02), 0.75);
    float tone = 0.0, close = 0.0; for (int i = 0; i < 16; i++) { float t = float(i) * 0.3927, z = clean(vUv + vec2(cos(t), sin(t)) * (i % 2 == 0 ? 5.0 : 13.0) * uPx / uRes); tone += z; if (i % 2 == 0) close += z; }
    tone /= 16.0; close /= 8.0;
    float turn = 0.75 + 0.9 * (fbm(px * 0.004) - 0.5);
    float q = abs(fract((dot(px, vec2(cos(turn), sin(turn))) + 4.0 * noise(px * 0.03)) / uGrain) - 0.5) * 2.0;
    float dark = 1.0 - smoothstep(0.07, 0.25, tone + 0.03 * (noise(px * 0.15) - 0.5));
    float pen = smoothstep(q - 0.12, q + 0.12, dark * 1.25 - 0.14);
    vec2 d = 1.3 * uPx / uRes;
    float gx = clean(vUv + vec2(d.x, 0.0)) - clean(vUv - vec2(d.x, 0.0)), gy = clean(vUv + vec2(0.0, d.y)) - clean(vUv - vec2(0.0, d.y));
    float line = max(smoothstep(0.14, 0.24, length(vec2(gx, gy))), smoothstep(0.045, 0.1, close - clean(vUv)));   // edges, and any painted line darker than what lies round it
    c = mix(w, uInk, max(pen, line));
  }
  a = clamp(a, 0.0, 1.0);
  vec3 col = under;
  if (uBorder > 0.0) {
    float m = 0.0;
    for (int i = 0; i < 24; i++) { float t = float(i) * 0.2618; m = max(m, max(texture2D(tLayer, vUv + vec2(cos(t), sin(t)) * uBorder * uPx / uRes).a, texture2D(tLayer, vUv + vec2(cos(t), sin(t)) * uBorder * 0.5 * uPx / uRes).a)); }
    col = mix(col, uBorderColour, smoothstep(0.3, 0.7, m) * uOpacity);
  }
  float keep = uFade > 0.0 ? smoothstep(uFoot, uFoot + uFade, vUv.y + (fbm(px * 0.01) - 0.5) * uFade) : 1.0;
  gl_FragColor = vec4(mix(col, c, a * uOpacity * keep), 1.0);
}`;

export class Press {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private material: THREE.ShaderMaterial;
  private copy: THREE.ShaderMaterial;
  private quad: THREE.Mesh;
  private sheets: THREE.WebGLRenderTarget[] = [];
  private w = 0; private h = 0; private px = 1;
  constructor(private renderer: THREE.WebGLRenderer) {
    const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const v = (value: unknown) => ({ value });
    this.material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        tLayer: v(null), tUnder: v(null), uRes: v(new THREE.Vector2()), uPx: v(1), uExposure: v(1), uContrast: v(1), uSat: v(1), uGrain: v(8), uBorder: v(0),
        uOpacity: v(1), uFoot: v(0), uFade: v(0), uMode: v(0), uInk: v(new THREE.Vector3()), uMid: v(new THREE.Vector3()), uLight: v(new THREE.Vector3()),
        uTint: v(new THREE.Vector3()), uBorderColour: v(new THREE.Vector3()),
      },
    });
    this.copy = new THREE.ShaderMaterial({ vertexShader, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: v(null) },
      fragmentShader: 'varying vec2 vUv; uniform sampler2D t; void main() { gl_FragColor = texture2D(t, vUv); }' });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** `over`: how many times finer than the 1080-line picture everything is worked. */
  size(w: number, h: number, over: number) {
    this.w = w * over; this.h = h * over; this.px = over;
    this.renderer.setSize(this.w, this.h, false);
    this.sheets.forEach((s) => s.dispose());
    this.sheets = [0, 1].map(() => new THREE.WebGLRenderTarget(this.w, this.h, { depthBuffer: false }));
  }

  private blit(t: THREE.Texture, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = this.copy; this.copy.uniforms.t.value = t;
    this.renderer.setRenderTarget(to); this.renderer.render(this.scene, this.camera);
  }

  begin(canvas: HTMLCanvasElement) {
    const t = new THREE.CanvasTexture(canvas);          // left untagged: these passes work on finished screen colours
    this.blit(t, this.sheets[0]!);
    t.dispose(); canvas.width = 0;
  }

  print(scene: THREE.Scene, camera: THREE.Camera, s: Style) {
    const r = this.renderer;
    r.setRenderTarget(null); r.setClearColor(0, 0); r.clear(); r.render(scene, camera);      // to the canvas, so colours come out as on screen
    let shown = r.domElement;
    if (s.soft) {
      shown = document.createElement('canvas'); shown.width = this.w; shown.height = this.h;
      const g = shown.getContext('2d')!; g.filter = `blur(${s.soft * this.px}px)`; g.drawImage(r.domElement, 0, 0);
    }
    this.lay(shown, s);
  }

  /** A painted canvas put through a finish like any layer. */
  stamp(canvas: HTMLCanvasElement, s: Style) { this.lay(canvas, s); }

  private lay(shown: HTMLCanvasElement, s: Style) {
    const r = this.renderer, shot = new THREE.CanvasTexture(shown);
    shot.premultiplyAlpha = true;
    const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
    const u = this.material.uniforms;
    u.tLayer.value = shot; u.tUnder.value = this.sheets[0]!.texture;
    u.uRes.value.set(this.w, this.h); u.uPx.value = this.px; u.uMode.value = MODES.indexOf(s.finish);
    u.uExposure.value = s.exposure ?? 1; u.uContrast.value = s.contrast ?? 1; u.uSat.value = s.saturation ?? 1; u.uGrain.value = s.grain ?? 8;
    u.uBorder.value = s.border ?? 0; u.uOpacity.value = s.opacity ?? 1; u.uFoot.value = s.foot ?? 0; u.uFade.value = s.fade ?? 0;
    u.uInk.value = hex(s.ink ?? '#140a10'); u.uMid.value = hex(s.mid ?? '#888888'); u.uLight.value = hex(s.light ?? '#ffffff');
    u.uTint.value = hex(s.tint ?? '#ffffff'); u.uBorderColour.value = hex(s.borderColour ?? '#ffffff');
    this.quad.material = this.material;
    r.setRenderTarget(this.sheets[1]!); r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    shot.dispose(); if (shown !== r.domElement) shown.width = 0;
    this.sheets.reverse();
  }

  /** The finished sheet on a canvas of w by h. */
  end(w: number, h: number): HTMLCanvasElement {
    this.blit(this.sheets[0]!.texture, null);
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const g = out.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.renderer.domElement, 0, 0, w, h);
    return out;
  }
}
