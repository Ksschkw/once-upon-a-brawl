// Stages a super that has connected: the director takes both fighters, the camera and the place they stand in, and plays
// the fighter's script. View only: the sim holds still for `length` frames and then settles the damage. Where everything
// is at each frame is worked out in reel.ts; this puts it on the stage.
import * as THREE from 'three';
import type { Cinema } from '../sim/game';
import { buildActor, HELPER_HEIGHT, HelperViews, curlUp, gallopPose, loadHelpers } from './helpers';
import type { Fighter } from './fighter';
import { Sky, sky, textureOf } from './paint';
import { askForProps, buildPlace, buildProp } from './props3d';
import { EASE, Reel } from './reel';
import type { Cameo, Cue, Pose, Prop, V3 } from './reel';
import { SCRIPTS } from './scripts';

export interface Effect {
  hit(x: number, y: number, big: boolean, dir: number): void;
  word(text: string, x: number, y: number, colour: string): void;
  card(text: string, colour: string): void;
  title(): void;
  titleOff(): void;
  flash(colour: string, strength: number): void;
  shake(amount: number): void;
  ring(x: number, y: number, colour: string, size: number): void;
  burst(x: number, y: number, colour: string, count: number): void;
  dust(x: number, count: number): void;
  sound(kind: 'swing' | 'hit' | 'block' | 'big' | 'heavy' | 'super'): void;
  speed(opacity: number): void;
}

export interface Stand { view: Fighter; holder: THREE.Group; tumble: THREE.Group }
export interface View { eye: THREE.Vector3; target: THREE.Vector3; roll: number; fov: number }

const between = (a: V3, b: V3 | undefined, t: number): V3 => (b ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] : [...a]);
const range = (s: number | [number, number] | undefined, t: number, or: number) => (s === undefined ? or : typeof s === 'number' ? s : s[0] + (s[1] - s[0]) * t);

/** Nothing blinks in or out: it springs up a little past its size, and shrinks away gathering speed. */
const swell = (u: number, from: number, till: number, end: number) => {
  const enter = from > 0 ? Math.min(1, (u - from + 1) / 7) : 1, pop = enter >= 1 ? 1 : 1 + 2.7 * (enter - 1) ** 3 + 1.7 * (enter - 1) ** 2;
  const leave = till < end ? Math.min(1, Math.max(0, (till - u) / 9)) : 1;
  return pop * (1 - (1 - leave) ** 3);
};

/** A cloud that came with its beat: how far in it is. They gather a few at a time, and thin out again as the next beat starts. */
const gather = (u: number, len: number, at: V3) => {
  const late = Math.abs(Math.sin(at[0] * 12.9 + at[1] * 78.2)) * 18, rise = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
  return rise((u - late) / 34) * (1 - rise((u - len) / WISP));
};
const WISP = 18;                                           // frames a cloud takes to thin out once its beat is over
const still = (p: Prop) => p.k === 'cloud' && p.from === undefined && p.till === undefined;

const WALL = 22, LOW = -6.5, HIGH = 49.5, ROUND = 5;       // the painted wall behind: how far off, its foot, its top, pictures round it
const TALL = new Set<Sky>(['heavens']);
const BARE = new Set<Sky>(['white', 'ink']);               // the moment of impact: nothing but the two of them

const CHANGE = 30;                                         // frames one place takes to become the next
/** The painting that is leaving, brushed off the screen along the way they are travelling. */
const veilMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.BackSide, toneMapped: false,
  uniforms: { map: { value: null }, repeat: { value: new THREE.Vector2(1, 1) }, offset: { value: new THREE.Vector2() }, way: { value: new THREE.Vector2(1, 0) }, k: { value: 0 } },
  vertexShader: 'varying vec2 vUv; varying vec4 vAt; void main() { vUv = uv; vAt = gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D map; uniform vec2 repeat, offset, way; uniform float k; varying vec2 vUv; varying vec4 vAt;
    void main() {
      vec2 p = vAt.xy / vAt.w * 0.5 + 0.5;
      float across = dot(p, vec2(-way.y, way.x));
      float edge = dot(p - 0.5, way) + 0.5 + 0.05 * sin(across * 23.0) + 0.03 * sin(across * 61.0 + 2.0) + 0.018 * sin(across * 157.0);   // bristles
      float a = smoothstep(k * 1.5 - 0.35, k * 1.5 - 0.05, edge);
      gl_FragColor = vec4(texture2D(map, vUv * repeat + offset).rgb, a);
      #include <colorspace_fragment>
    }`,
});
/** The way from one place to the next: which sky is leaving, and which way they are going. */
interface Change { from: Sky; way: THREE.Vector2 }

/** The bone each of a prop's holds means. */
export const GRIP: Partial<Record<NonNullable<Prop['on']>, string>> = { aHand: 'RightHand', aLeft: 'LeftHand', aHead: 'Head', vHead: 'Head', aKneeR: 'RightLeg', aKneeL: 'LeftLeg' };
const WHIP = 12;                                           // frames a cut string takes to fly up out of the way

/** Puts `o` where its prop is at frame `u` of `len`, counted from `x0` and the way `facing` looks. */
export function placeProp(o: THREE.Object3D, p: Prop, u: number, len: number, hold: V3, x0: number, facing: number) {
  const from = p.from ?? 0, till = p.till ?? len;
  const t = Math.min(1, (u - from) / Math.max(1, till - from)), k = EASE[p.ease ?? 'out'](t), secs = (u - from) / 60;
  let [x, y, z] = between(p.at, p.v ? undefined : p.to, k), settled = 1;
  y += (p.arc ?? 0) * Math.sin(Math.PI * k);
  if (p.v) {
    // thrown: falls, hits the floor once, skids a little and lies there
    const g = p.g ?? 9.8, floor = p.size * 0.18, down = g > 0 ? (p.v[1] + Math.sqrt(Math.max(0, p.v[1] ** 2 + 2 * g * Math.max(0, p.at[1] - floor)))) / g : Infinity;
    const s = Math.min(secs, down), skid = secs > down ? 0.25 * (1 - Math.exp(-(secs - down) * 5)) : 0;
    settled = secs > down ? Math.min(1, down / Math.max(0.01, secs)) : 1;
    x += p.v[0] * (s + skid); z += p.v[2] * (s + skid);
    y = p.at[1] + p.v[1] * s - (g * s * s) / 2;
  }
  const drift = still(p) ? gather(u, len, p.at) : 1;
  const size = range(p.size2 === undefined ? p.size : [p.size, p.size2], k, 1) * (still(p) ? drift : p.solid === true ? 1 : swell(u, p.solid ? Math.min(0, from) : from, till, len));
  o.visible = size > 0.004;
  const r = p.rot ?? [0, 0, 0], turn = p.turn ?? [0, 0, 0], spun = p.v ? t * settled : t;
  x += Math.sign(x - 1) * (1 - drift) * 1.6;                // it blows in from its own side as it gathers
  o.position.set(x0 + facing * (x + hold[0]), y + hold[1], z + hold[2]);
  if (p.k === 'string') o.scale.set(1, size, 1); else o.scale.set(facing * size, size, size);      // a string gets longer, never fatter
  o.rotation.set(r[0] + turn[0] * spun, facing * (r[1] + turn[1] * spun), facing * (r[2] + turn[2] * spun));
  if (p.k === 'clock') {
    o.getObjectByName('minute')?.rotation.set(0, 0, -u * 0.5);
    o.getObjectByName('hour')?.rotation.set(0, 0, -u * 0.042);
  }
}

export class Director {
  private reel: Reel | null = null;
  private x = 0; private facing = 1;
  private beat = -1; private cue = 0;
  private walls = new Map<Sky, THREE.MeshBasicMaterial>();
  private places = new Map<Sky, THREE.Group>();
  private wall: THREE.Mesh;
  private veil: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private change: Change | null = null;
  private shadows: THREE.Mesh[] = [];
  private props = new Map<string, THREE.Group>();
  private cameos = new Map<string, ReturnType<typeof buildActor>>();
  private painted: (string | null)[] = [null, null];
  private view: View = { eye: new THREE.Vector3(), target: new THREE.Vector3(), roll: 0, fov: 30 };
  private saved?: { background: THREE.Scene['background']; fog: THREE.Scene['fog'] };
  readonly group = new THREE.Group();

  constructor(
    private scene: THREE.Scene,
    private models: Awaited<ReturnType<typeof loadHelpers>>,
    private helpers: HelperViews,
    private effect: Effect,
    private facingAngle: number,
    private hips: number,
  ) {
    askForProps();
    void this.hips;
    const key = new THREE.DirectionalLight(0xfff0dc, 2.3), rim = new THREE.DirectionalLight(0xbfd6ff, 1.4);
    key.position.set(1.5, 2.5, 3);
    rim.position.set(-2, 1.5, -2);
    this.wall = new THREE.Mesh(new THREE.CylinderGeometry(WALL, WALL, HIGH - LOW, 48, 1, true));
    this.wall.position.y = (HIGH + LOW) / 2;
    this.wall.renderOrder = -20;
    this.veil = new THREE.Mesh(new THREE.CylinderGeometry(WALL - 0.2, WALL - 0.2, HIGH - LOW, 48, 1, true), veilMaterial());
    this.veil.position.y = this.wall.position.y;
    this.veil.renderOrder = -19;
    this.veil.visible = false;
    const dark = new THREE.MeshBasicMaterial({ color: 0x14070b, transparent: true, opacity: 0.34, depthWrite: false });
    this.shadows = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), dark); m.rotation.x = -Math.PI / 2; return m; });
    this.group.add(new THREE.HemisphereLight(0xffffff, 0x8a6a5c, 1.6), key, rim, this.wall, this.veil, ...this.shadows);       // the stage's own lamps go with it
    this.group.visible = false;
    scene.add(this.group);
  }

  get running() { return !!this.reel; }

  /** The painting behind, wrapped right round them, so it slides past as the camera moves. */
  private backdrop(kind: Sky) {
    let m = this.walls.get(kind);
    if (!m) {
      const map = textureOf(sky(kind));
      map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
      map.repeat.set(-ROUND, TALL.has(kind) ? 1 : (HIGH - LOW) / 16);
      map.offset.x = ROUND;
      this.walls.set(kind, (m = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })));
    }
    return m;
  }
  private place(kind: Sky) {
    let g = this.places.get(kind);
    if (!g) {
      this.places.set(kind, (g = buildPlace(kind)));
      this.group.add(g);
    }
    return g;
  }

  start(c: Cinema, x: number, facing: number, backdrop?: THREE.Object3D) {
    const beats = SCRIPTS[c.char][c.move === 'ultra' ? 'ultra' : 'super'];
    this.reel = new Reel(beats);
    for (const s of new Set(beats.map((b) => b.sky))) { this.backdrop(s); this.place(s).visible = false; }
    this.x = x;
    this.facing = facing;
    this.beat = -1;
    this.cue = 0;
    this.saved = { background: this.scene.background, fog: this.scene.fog };
    this.scene.fog = null;
    this.scene.background = null;
    this.group.visible = true;
    if (backdrop) backdrop.visible = false;
  }

  /** Put the stage back as it was and let go of everyone. */
  end(stands: Stand[], backdrop?: THREE.Object3D) {
    if (!this.saved) return;
    this.scene.background = this.saved.background;
    this.scene.fog = this.saved.fog;
    this.saved = undefined;
    this.group.visible = false;
    if (backdrop) backdrop.visible = true;
    this.effect.flash('#ffffff', 0.45);                     // back to the fight through a blink of light
    this.veil.visible = false;
    this.change = null;
    this.reel = null;
    this.helpers.hideRider();
    for (const p of this.props.values()) p.visible = false;
    for (const a of this.cameos.values()) a.holder.visible = false;
    stands.forEach((s, i) => {
      s.view.root.rotation.y = this.facingAngle;
      s.holder.scale.set(1, 1, 1);
      s.tumble.rotation.set(0, 0, 0);
      s.holder.visible = true;
      if (this.painted[i]) s.view.paint(null);
      this.painted[i] = null;
    });
    this.effect.speed(0);
  }

  private stand(stand: Stand, i: number, pose: Pose, facing: number, shadow: THREE.Mesh) {
    const [x, y, z] = pose.pos, wx = this.x + this.facing * x, { size } = pose;
    stand.holder.visible = !pose.hide;
    stand.view.root.rotation.y = this.facingAngle + pose.yaw;
    stand.tumble.rotation.z = -pose.spin;
    const clip = stand.view.clips[pose.clip] ? pose.clip : 'idle', info = stand.view.clips[clip];
    stand.view.pose(clip, info.loop ? pose.f : Math.min(pose.f, info.frames), 1, 7);
    stand.view.setFace({ ...stand.view.faceAt(), ...pose.face });
    // posed and simulated unmirrored, then flipped, as in the fight
    stand.holder.scale.set(size, size, size);
    stand.holder.position.set(wx * facing, y, z);
    stand.view.physics(1 / 60);
    stand.holder.scale.x = facing * size;
    stand.holder.position.x = wx;
    const paint = pose.paint ?? null;
    if (paint !== this.painted[i]) stand.view.paint((this.painted[i] = paint));
    shadow.visible = !pose.hide && y < 3;
    shadow.position.set(wx, 0.02, z);
    shadow.scale.set(size * Math.max(0.2, 1 - y / 3), size * 0.5 * Math.max(0.2, 1 - y / 3), 1);
  }

  private anchor(p: Prop, stands: Stand[], who: number, shown: { a: Pose; v: Pose }): V3 {
    if (!p.on) return [0, 0, 0];
    const mine = p.on[0] === 'a', body = mine ? shown.a : shown.v;
    if (p.on === 'a' || p.on === 'v') return body.pos;
    const s = stands[mine ? who : 1 - who]!, bone = s.view.bone(GRIP[p.on]!) ?? s.view.bone(`mixamorig${GRIP[p.on]}`);
    if (!bone) return [body.pos[0], body.pos[1] + 1.4, body.pos[2]];
    s.holder.updateWorldMatrix(true, true);
    const at = bone.getWorldPosition(new THREE.Vector3());
    return [(at.x - this.x) * this.facing, at.y, at.z];
  }

  /** His own nose, grown out of his own face. It gets longer much faster than it gets fatter. */
  private nose(p: Prop, u: number, len: number, stand: Stand) {
    const from = p.from ?? 0, till = p.till ?? len;
    if (u < from || u > till) return;
    const size = range([p.size, p.size2 ?? p.size], EASE[p.ease ?? 'out'](Math.min(1, (u - from) / Math.max(1, till - from))), 1);
    stand.view.nose(size, 1 + size * 0.35);
  }

  /** A puppet's string: tied to a joint at one end and to the cross above (`to`, counted from their feet) at the other, so it
   *  stays taut whatever they do. Cut, its loose end whips up and away. */
  private strung(p: Prop, key: string, u: number, len: number, tie: V3, feet: V3) {
    const till = p.till ?? len;
    if (u < (p.from ?? 0) || u > till + WHIP) return;
    const id = `tied:${key}`;
    let o = this.props.get(id);
    if (!o) {
      this.props.set(id, (o = new THREE.Group()));
      o.add(buildProp('string', p.tint));
      this.group.add(o);
    }
    const gone = Math.max(0, (u - till) / WHIP) ** 2, world = (v: V3) => new THREE.Vector3(this.x + this.facing * v[0], v[1], v[2]);
    const top = world([feet[0] + p.to![0], feet[1] + p.to![1], feet[2] + p.to![2]]), end = world(tie).lerp(top, gone);
    if (gone) end.x += Math.sin(gone * 9) * 0.35;
    const along = top.sub(end), long = along.length();
    o.visible = long > 0.01;
    o.position.copy(end);
    o.scale.set(1, long, 1);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.divideScalar(long || 1));
  }

  private prop(p: Prop, key: string, u: number, len: number, hold: V3) {
    const from = p.from ?? 0, till = p.till ?? (still(p) ? len + WISP : len);
    if (u < from || u > till) return;
    const id = `${p.k}:${p.tint ?? ''}:${key}`;
    let o = this.props.get(id);
    if (!o) {
      this.props.set(id, (o = new THREE.Group()));
      o.add(buildProp(p.k, p.tint));
      this.group.add(o);
    }
    placeProp(o, p, u, len, hold, this.x, this.facing);
  }

  private cameo(c: Cameo, u: number, len: number) {
    const from = c.from ?? 0, till = c.till ?? len;
    if (u < from || u > till) return;
    const raw = Math.min(1, (u - from) / Math.max(1, till - from)), falls = c.kind === 'pillow' && c.to && c.to[1] < c.at[1];
    const t = EASE[c.ease ?? (falls ? 'in' : 'lin')](raw);
    const [x, y, z] = between(c.at, c.to, t), wx = this.x + this.facing * x, f = this.facing * (c.face ?? 1);
    if (c.kind === 'hunter') {
      // start: his age carried over; the stride follows the ground he covers (12.7 frames a metre, as in the fight)
      this.helpers.ride(9, wx, f, Math.floor((c.start ?? 0) + u * (c.rate ?? 1)), 200 + wx * f * 12.7);
      return;
    }
    const key = `${c.key ?? c.kind}`;
    let a = this.cameos.get(key);
    if (!a) {
      this.cameos.set(key, (a = buildActor(this.models[c.kind], HELPER_HEIGHT[c.kind], c.kind)));
      if (c.kind === 'pillow' || c.kind === 'apple') a.view.root.rotation.y = 0.25;  // show its face, not its edge
      this.group.add(a.holder);
    }
    const size = range(c.size, t, 1) * swell(u, from, till, len);
    a.holder.visible = size > 0.01;
    a.holder.scale.set(size, size, size);
    a.holder.position.set(wx * f, y + (c.arc ?? 0) * Math.sin(Math.PI * t), z);
    a.spin.rotation.z = range(c.spin, t, 0);
    a.spin.rotation.y = range(c.rot, t, 0);
    if (c.kind === 'mama' || (c.kind === 'papa' && !c.clip)) gallopPose(a, u * 0.42);
    else if (c.kind === 'baby') { curlUp(a); a.view.root.position.y = -a.height * 0.42; }
    else if (c.kind === 'pillow' || c.kind === 'apple') a.view.root.position.y = -a.height / 2;
    else if (c.clip) a.view.pose(c.clip, (u - from) * (c.rate ?? 1) + (c.start ?? 0));
    a.holder.scale.x = f * size;
    a.holder.position.x = wx;
  }

  private play(c: Cue) {
    const e = this.effect, at = (x: number) => this.x + this.facing * x;
    switch (c[1]) {
      case 'hit': e.hit(at(c[2]), c[3], !!c[4], this.facing); break;
      case 'word': e.word(c[2], at(c[3]), c[4], c[5] ?? '#ffd23a'); break;
      case 'card': e.card(c[2], c[3] ?? '#c22a35'); break;
      case 'title': e.title(); break;
      case 'flash': e.flash(c[2], c[3] ?? 0.8); break;
      case 'shake': e.shake(c[2]); break;
      case 'ring': e.ring(at(c[2]), c[3], c[4], c[5] ?? 1.5); break;
      case 'burst': e.burst(at(c[2]), c[3], c[4], c[5] ?? 24); break;
      case 'dust': e.dust(at(c[2]), c[3] ?? 12); break;
      case 'sound': e.sound(c[2]); break;
    }
  }

  /** Whether this beat moves somewhere new, and which way. A deliberate cut and the white of an impact still snap. */
  private changing(reel: Reel, i: number): Change | null {
    const beat = reel.beats[i]!, from = reel.beats[i - 1]?.sky;
    if (!from || from === beat.sky || beat.cut || beat.sky === 'white') return null;
    const start = reel.starts[i]!, was = reel.at(Math.max(0, start - 8)).look, now = reel.at(Math.min(reel.total - 1, start + 26)).look;
    const dx = (now[0] - was[0]) * this.facing, dy = now[1] - was[1];
    return { from, way: Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 0.4 ? new THREE.Vector2(0, Math.sign(dy)) : new THREE.Vector2(dx < -0.05 ? -1 : 1, 0) };
  }
  /** Both places during a change, like a pop-up book turning over: one set folds away as the next stands up, in order along the way they are going. */
  private scenery(beat: { sky: Sky; len: number }, u: number) {
    const c = this.change, k = c ? Math.min(1, u / Math.min(CHANGE, beat.len * 0.6)) : 1, moving = !!c && k < 1;
    for (const [kind, g] of this.places) {
      const coming = kind === beat.sky, going = moving && kind === c!.from;
      g.visible = (coming || going) && !BARE.has(kind);
      if (!g.visible) continue;
      for (const o of g.children) {
        const size = (o.userData.size ??= o.scale.clone()) as THREE.Vector3, floor = o.userData.floor as THREE.Material | undefined;
        if (floor) { floor.opacity = going ? 1 - k * k : moving ? k : 1; o.position.y = going ? -0.04 : -0.01; continue; }
        const order = moving ? (c!.way.x ? o.position.x * this.facing * c!.way.x : o.position.y * c!.way.y - 6) / 26 + 0.5 : 0;
        const t = moving ? Math.min(1, Math.max(0, k * 1.7 - 0.7 * order)) : 1;
        const s = going ? 1 - t ** 3 : t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
        o.scale.copy(size).multiplyScalar(Math.max(0.001, s));
      }
    }
    this.veil.visible = moving;
    if (!moving) return;
    const old = this.backdrop(c!.from).map!, m = this.veil.material.uniforms;
    m.map!.value = old; m.repeat!.value.copy(old.repeat); m.offset!.value.copy(old.offset); m.way!.value.copy(c!.way); m.k!.value = k;
    this.veil.position.x = this.x;
  }

  /** Show the scene as it stands at this frame of the sim's hold. */
  tick(c: Cinema, stands: Stand[]): View {
    const reel = this.reel!;
    // fractional: when the script and the sim's hold differ in length, whole frames would repeat or skip every few
    // frames, a hitch that shows most on anything spinning
    const frame = Math.min(reel.total - 1, (c.frame * reel.total) / c.length), s = reel.at(frame), { beat } = s;
    if (s.i !== this.beat) {
      this.beat = s.i;
      this.wall.material = this.backdrop(beat.sky);
      this.change = this.changing(reel, s.i);
      this.effect.card('', '');
      if (s.i > 0) this.effect.titleOff();
    }
    this.group.position.set(0, 0, 0);
    this.wall.position.x = this.x;
    this.scenery(beat, s.u);
    for (const g of this.places.values()) if (g.visible) { g.position.x = this.x; g.scale.x = this.facing; }
    this.stand(stands[c.who]!, c.who, s.a, this.facing, this.shadows[0]!);
    this.stand(stands[1 - c.who]!, 1 - c.who, s.v, -this.facing, this.shadows[1]!);
    if (beat.sky === 'stars') for (const m of this.shadows) m.visible = false;

    this.helpers.hideRider();
    stands[c.who]!.view.nose(0);
    for (const p of this.props.values()) p.visible = false;
    for (const a of this.cameos.values()) a.holder.visible = false;
    // a prop may outlive the beat it came in on: `till` counts on past the end of it
    reel.beats.forEach((b, i) => {
      const u = frame - reel.starts[i]!;
      if (u < 0) return;
      if (u < b.len || b.props?.some((p) => (p.till ?? 0) > b.len || (p.k === 'string' && p.on && u < b.len + WHIP) || (still(p) && u < b.len + WISP))) b.props?.forEach((p, n) => (p.k === 'nose' ? this.nose(p, u, b.len, stands[c.who]!) : p.k === 'string' && p.on ? this.strung(p, `${i}.${n}`, u, b.len, this.anchor(p, stands, c.who, s), s.a.pos) : this.prop(p, `${i}.${n}`, u, b.len, this.anchor(p, stands, c.who, s))));
    });
    beat.cameos?.forEach((k) => this.cameo(k, s.u, beat.len));
    while (this.cue < reel.cues.length && reel.cues[this.cue]![0] <= frame) this.play(reel.cues[this.cue++]!);
    this.effect.speed(beat.speed ?? 0);

    this.view.eye.set(this.x + this.facing * s.eye[0], s.eye[1], s.eye[2]);
    this.view.target.set(this.x + this.facing * s.look[0], s.look[1], s.look[2]);
    this.view.roll = this.facing * s.roll;
    this.view.fov = s.fov;
    return this.view;
  }
}
