// Turns a fighter's model into a flat illustration: posterised colour, inked edges, screentone and speed lines.
// Used for the HUD portraits, the select and versus screens, super cut-ins and the storybook's pictures.
import * as THREE from 'three';
import { Face, Fighter, FighterAsset, outlineUniforms } from './fighter';

export interface Portrait {
  width: number; height: number;
  crop: 'face' | 'bust' | 'knees' | 'full';
  style?: 'poster' | 'ink' | 'sticker';   // ink = a brown pen drawing for the book; sticker = cut out, to go on a wall
  colour?: string;                    // the poster's background colour
  clip?: string; frame?: number; face?: Face;
  turn?: number;                      // radians the fighter is turned from facing us
  lean?: boolean;                             // centre on the body, not the head
  high?: number;                      // radians the camera looks down from above
  room?: number;                      // more than 1 pulls back, leaving space for a raised weapon
  centre?: number;                    // frame a fixed height above the floor, on the spot they stand, so several drawings line up
}

const CROPS = { face: { at: 0.05, size: 0.5 }, bust: { at: -0.12, size: 1.05 }, knees: { at: -0.36, size: 1.55 }, full: { at: -0.62, size: 2.25 } };

const post = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { map: { value: null }, texel: { value: new THREE.Vector2() }, tint: { value: new THREE.Color() }, ratio: { value: 1 }, sepia: { value: 0 }, sticker: { value: 0 }, levels: { value: 4 }, flatten: { value: 0.8 }, dots: { value: 0.55 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D map; uniform vec2 texel; uniform vec3 tint; uniform float ratio, sepia, sticker, levels, flatten, dots;
    varying vec2 vUv;
    const vec3 INK = vec3(0.09, 0.04, 0.05);
    float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    vec4 art(vec2 uv) {
      vec4 s = texture2D(map, uv);
      return vec4(srgb(s.rgb / max(s.a, 0.001)), s.a);
    }
    float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
    void main() {
      vec4 s = art(vUv);
      float l = lum(s.rgb);
      // inner ink: where the drawing changes sharply
      float gx = 0.0, gy = 0.0, ring = 0.0;
      for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
        float v = lum(art(vUv + vec2(float(i), float(j)) * texel * 1.3).rgb);
        gx += v * float(i) * (j == 0 ? 2.0 : 1.0);
        gy += v * float(j) * (i == 0 ? 2.0 : 1.0);
      }
      for (int k = 0; k < 12; k++) {                          // a thick line round the silhouette
        float a = float(k) * 0.5236;
        ring = max(ring, texture2D(map, vUv + vec2(cos(a), sin(a)) * texel * 4.5).a);
      }
      float edge = smoothstep(0.55, 0.95, length(vec2(gx, gy))) * s.a;
      vec2 px = vUv / texel;
      // flat tones
      float tone = (floor(clamp(l, 0.0, 0.999) * levels) + 0.62) / levels;
      vec3 flat_ = clamp(s.rgb * mix(1.0, tone / max(l, 0.06), flatten), 0.0, 1.0);
      flat_ = clamp(mix(vec3(lum(flat_)), flat_, 1.28), 0.0, 1.0);
      vec2 dot_ = fract(mat2(0.707, -0.707, 0.707, 0.707) * px / 6.0) - 0.5;
      float shade = smoothstep(0.42, 0.2, l);
      flat_ = mix(flat_, INK, shade * step(length(dot_), 0.34) * dots);
      // a hard rim of the background colour down one side
      float rim = s.a * (1.0 - texture2D(map, vUv + vec2(-9.0, 3.0) * texel).a);
      flat_ = mix(flat_, tint * 0.4 + 0.65, step(0.5, rim));
      flat_ = mix(flat_, INK, edge);

      if (sepia > 0.5) {
        float hatch = step(0.55, fract((px.x + px.y) / 5.0));
        float cross_ = step(0.55, fract((px.x - px.y) / 5.0));
        float mark = max(edge, max(step(l, 0.52) * hatch * 0.75, step(l, 0.3) * cross_ * 0.85));
        vec3 wash = mix(vec3(0.95, 0.88, 0.70), flat_, 0.42);
        vec3 col = mix(wash, vec3(0.24, 0.12, 0.07), mark);
        col = mix(col, vec3(0.2, 0.09, 0.06), (1.0 - s.a) * step(0.5, ring));
        gl_FragColor = vec4(col, max(s.a, step(0.5, ring)));
        return;
      }

      if (sticker > 0.5) {
        float cut = 0.0, shade_ = 0.0;
        for (int k = 0; k < 24; k++) {
          float a = float(k) * 0.2618;
          vec2 o = vec2(cos(a), sin(a)) * texel;
          cut = max(cut, texture2D(map, vUv + o * 13.0).a);
          shade_ = max(shade_, texture2D(map, vUv + o * 13.0 + vec2(-16.0, 12.0) * texel).a);
        }
        vec3 edge_ = mix(INK, vec3(0.96, 0.92, 0.82), step(0.5, cut) * (1.0 - step(0.5, ring)));
        vec3 col = mix(mix(tint * 0.55, edge_, step(0.5, max(cut, ring))), flat_, s.a);
        float alpha = max(max(s.a, step(0.5, max(cut, ring))), step(0.5, shade_));
        gl_FragColor = vec4(col, alpha);
        return;
      }

      vec2 p = (vUv - 0.5) * vec2(ratio, 1.0);
      float band = step(fract((p.x * 0.9 + p.y * 0.5) * 2.6), 0.5);
      vec3 bg = tint * mix(0.42, 0.56, band);
      float ang = atan(p.y - 0.1, p.x);
      float ray = step(0.7, hash(floor(ang * 34.0))) * smoothstep(0.22, 0.6, length(p - vec2(0.0, 0.1)));
      bg = mix(bg, min(tint * 1.25 + 0.12, 1.0), ray * 0.75);
      vec2 big = fract(mat2(0.707, -0.707, 0.707, 0.707) * px / 11.0) - 0.5;
      bg = mix(bg, INK, step(length(big), 0.42 * smoothstep(0.55, -0.1, vUv.y)) * 0.6);
      bg = mix(bg, INK, texture2D(map, vUv + vec2(0.04, -0.025)).a * 0.8);        // the figure's shadow on the card
      vec3 col = mix(bg, flat_, s.a);
      col = mix(col, INK, (1.0 - s.a) * step(0.5, ring));
      col += (hash(px.x + px.y * 917.0) - 0.5) * 0.05;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post);
const flat = new THREE.Camera();

export function illustrate(renderer: THREE.WebGLRenderer, asset: FighterAsset, o: Portrait): HTMLCanvasElement {
  const { width, height, crop } = o;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6a5266, 1.7));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.2);
  key.position.set(2.5, 2, 2);
  scene.add(key);
  const view = new Fighter(asset);
  view.root.rotation.y = o.turn ?? 0.4;
  view.pose(o.clip ?? 'idle', o.frame ?? 0);
  view.setFace(o.face ?? {});
  scene.add(view.root);
  scene.updateMatrixWorld(true);
  const head = view.bone('Head')!.getWorldPosition(new THREE.Vector3());
  const { at, size } = CROPS[crop];
  const camera = new THREE.PerspectiveCamera(20, width / height, 0.05, 30);
  const high = o.high ?? 0;
  const distance = (size * (o.room ?? 1)) / 2 / Math.tan(THREE.MathUtils.degToRad(10));
  // a figure leaning on the air is framed about its middle, or its legs leave the picture
  const x = o.centre !== undefined ? 0 : o.lean ? (head.x + view.bone('LeftFoot')!.getWorldPosition(new THREE.Vector3()).x) / 2 : head.x;
  const y = o.centre ?? head.y + at, z = o.centre !== undefined ? 0 : head.z;
  camera.position.set(x + 0.04 * distance, y + distance * (0.02 + Math.sin(high)), z + distance * Math.cos(high));
  camera.lookAt(x, y + 0.03, z);

  const first = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
  const second = new THREE.WebGLRenderTarget(width, height);
  const before = { target: renderer.getRenderTarget(), alpha: renderer.getClearAlpha(), colour: renderer.getClearColor(new THREE.Color()), aspect: outlineUniforms.uAspect.value, width: outlineUniforms.uWidth.value };
  outlineUniforms.uAspect.value = width / height;
  outlineUniforms.uWidth.value = 3.2 / height;
  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(first);
  renderer.clear();
  renderer.render(scene, camera);

  post.uniforms.map.value = first.texture;
  post.uniforms.texel.value.set(1 / width, 1 / height);
  post.uniforms.tint.value.set(o.colour ?? '#c22a35').convertLinearToSRGB();
  post.uniforms.ratio.value = width / height;
  post.uniforms.sepia.value = o.style === 'ink' ? 1 : 0;
  post.uniforms.sticker.value = o.style === 'sticker' ? 1 : 0;
  // a face close up keeps more of its shading: four flat tones read as blotches across cheeks and jaw
  post.uniforms.levels.value = crop === 'face' ? 7 : 4;
  post.uniforms.flatten.value = crop === 'face' ? 0.45 : 0.8;
  post.uniforms.dots.value = crop === 'face' ? 0.22 : 0.55;        // and less screentone muddying it at HUD size
  renderer.setRenderTarget(second);
  renderer.clear();
  renderer.render(quad, flat);
  const pixels = new Uint8Array(width * height * 4);
  renderer.readRenderTargetPixels(second, 0, 0, width, height, pixels);

  renderer.setRenderTarget(before.target);
  renderer.setClearColor(before.colour, before.alpha);
  outlineUniforms.uAspect.value = before.aspect;
  outlineUniforms.uWidth.value = before.width;
  first.dispose();
  second.dispose();

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const image = new ImageData(width, height);
  for (let y = 0; y < height; y++) image.data.set(pixels.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4);
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas;
}
