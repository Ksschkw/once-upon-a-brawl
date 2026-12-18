// Stages a super that has connected: the director takes both fighters, the camera and the sky, and plays
// the fighter's script. View only: the sim holds still for `length` frames and then settles the damage.
import * as THREE from 'three';
import type { Cinema } from '../sim/game';
import { buildActor, HELPER_HEIGHT, HelperViews, curlUp, gallopPose, loadHelpers } from './helpers';
import type { Face } from './faces';
import type { Fighter } from './fighter';
import { CutKind, cut, Sky, sky, textureOf } from './paint';
import { SCRIPTS } from './scripts';

export type V3 = [number, number, number];
export type Span = number | [number, number];

/** One fighter through one shot. x is metres toward the victim from where the attacker stood. */
export interface Actor {
  at: V3; to?: V3;
  clip: string; f?: Span;
  spin?: Span;                 // turns about the hips, radians; + tips toward the foe
  yaw?: Span;                  // turns about the upright; - faces the camera more
  size?: Span;
  arc?: number;                // extra height in the middle of the move
  paint?: string;              // a flat silhouette
  face?: Face;
  hide?: boolean;
  from?: number;               // the shot frame its own moving starts on; it holds its first pose until then
  ease?: 'in' | 'out' | 'io' | 'lin';   // its own timing, where it should not follow the camera's
}
export interface Cut { kind: CutKind; at: V3; to?: V3; size: Span; rot?: Span; from?: number; till?: number; arc?: number; front?: boolean; tint?: string; soft?: boolean }
export type CameoKind = 'mama' | 'baby' | 'papa' | 'miner' | 'pixie' | 'pillow' | 'hunter' | 'apple';
export interface Cameo { kind: CameoKind; at: V3; to?: V3; key?: string; clip?: string; rate?: number; start?: number; size?: Span; rot?: Span; face?: 1 | -1; spin?: Span; from?: number; till?: number; arc?: number }
export type Cue =
  | [number, 'hit', number, number, boolean?]
  | [number, 'word', string, number, number, string?]
  | [number, 'card', string, string?]
  | [number, 'title']
  | [number, 'flash', string, number?]
  | [number, 'shake', number]
  | [number, 'ring', number, number, string, number?]
  | [number, 'burst', number, number, string, number?]
  | [number, 'dust', number, number?]
  | [number, 'sound', 'swing' | 'hit' | 'block' | 'big' | 'heavy' | 'super'];

export interface Shot {
  len: number;
  /** A deliberately short shot, part of a fast montage. Every other shot runs at least two seconds (120 frames). */
  quick?: boolean;
  /** The camera circles a point instead of travelling in a line: `a` is the angle (0 on the camera's usual side, in
   *  radians), `r` the distance, `y` the height. The eye and eye2 are then ignored. */
  orbit?: { c: V3; r: Span; a: Span; y: Span };
  eye: V3; eye2?: V3;
  look: V3; look2?: V3;
  roll?: Span; fov?: Span;
  sky: Sky;
  rise?: Span;                 // on a tall sky, how far up it the camera sees: 0 the foot, 1 the top
  a: Actor; v: Actor;
  cuts?: Cut[]; cameos?: Cameo[]; cues?: Cue[];
  speed?: number;              // speed lines over the picture
  track?: boolean;             // a close-up: the camera holds the attacker's head, whatever height it is at
  ease?: 'in' | 'out' | 'io' | 'lin';
  stop?: number;               // hit stop: both fighters freeze this many frames on the shot's first blow, the camera does not
}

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

const EASE = { lin: (t: number) => t, in: (t: number) => t * t * t, out: (t: number) => 1 - (1 - t) ** 3, io: (t: number) => t * t * (3 - 2 * t) };
const span = (s: Span | undefined, t: number, or: number) => (s === undefined ? or : typeof s === 'number' ? s : s[0] + (s[1] - s[0]) * t);
const between = (a: V3, b: V3 | undefined, t: number): V3 => (b ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] : a);

const TALL = new Set<Sky>(['heavens']);

export class Director {
  private shots: Shot[] = [];
  private total = 0;
  private x = 0; private facing = 1;
  private last = -1;                                     // script frame already played
  private shot = -1;
  private sprites: THREE.Sprite[] = [];
  private textures = new Map<`cut:${CutKind}` | `sky:${Sky}`, THREE.Texture>();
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
    const key = new THREE.DirectionalLight(0xfff0dc, 2.3), rim = new THREE.DirectionalLight(0xbfd6ff, 1.4);
    key.position.set(1.5, 2.5, 3);
    rim.position.set(-2, 1.5, -2);
    this.group.add(new THREE.HemisphereLight(0xffffff, 0x8a6a5c, 1.6), key, rim);       // the stage's own lamps go with it
    this.group.visible = false;
    scene.add(this.group);
  }

  get running() { return this.shots.length > 0; }

  private texture(key: `cut:${CutKind}` | `sky:${Sky}`, make: () => HTMLImageElement) {
    let t = this.textures.get(key);
    if (!t) {
      this.textures.set(key, (t = textureOf(make())));
    }
    return t;
  }

  start(c: Cinema, x: number, facing: number, backdrop?: THREE.Object3D) {
    this.shots = SCRIPTS[c.char][c.move === 'ultra' ? 'ultra' : 'super'];
    this.total = this.shots.reduce((n, s) => n + s.len, 0);
    this.x = x;
    this.facing = facing;
    this.last = -1;
    this.shot = -1;
    this.saved = { background: this.scene.background, fog: this.scene.fog };
    this.scene.fog = null;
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
    this.shots = [];
    this.helpers.hideRider();
    for (const s of this.sprites) s.visible = false;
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

  private place(stand: Stand, i: number, actor: Actor, facing: number, shot: Shot, u: number) {
    // the fighters' own clock: held through the hit stop, then caught up, and started late if asked
    const hit = shot.stop ? shot.cues?.find((c) => c[1] === 'hit')?.[0] : undefined;
    let at = u;
    if (hit !== undefined && u >= hit) {
      // freeze on the blow, then let go the way a held spring does: slow first, gathering to full pace by the end
      // of the shot, instead of jumping straight from standing still to a fast catch-up (a wheel that sticks)
      const rest = shot.len - 1 - hit, span_ = Math.max(1, rest - shot.stop!), s = u - hit - shot.stop!;
      if (s <= 0) at = hit;
      else {
        const x = Math.min(1, s / span_), m0 = 0.3, m1 = 1;
        const p = (x ** 3 - 2 * x ** 2 + x) * span_ * m0 + (-2 * x ** 3 + 3 * x ** 2) * rest + (x ** 3 - x ** 2) * span_ * m1;
        at = hit + Math.min(rest, Math.max(0, p));
      }
    }
    const from = actor.from ?? 0, frame = Math.max(0, at - from);
    const raw = Math.min(1, frame / Math.max(1, shot.len - 1 - from)), t = EASE[actor.ease ?? shot.ease ?? 'out'](raw);
    // a clip carries its own slow-in and slow-out: its playhead runs at an even pace unless the actor asks otherwise.
    // Easing it with the camera stalled every flip at the end of each shot and restarted it fast after the cut.
    const tc = actor.ease ? t : raw;
    const [x, y, z] = between(actor.at, actor.to, t);
    const size = span(actor.size, t, 1), wx = this.x + this.facing * x;
    const lift = (actor.arc ?? 0) * Math.sin(Math.PI * t);
    stand.holder.visible = !actor.hide;
    stand.view.root.rotation.y = this.facingAngle + span(actor.yaw, t, 0);
    // a tumble turns on the scene's own clock: it doesn't hold through a hit stop. Where a spin carries on into the
    // next shot (or on from the last), it crosses the cut at the speed both shots share, so several shots read as
    // one spin; where it starts or stops, it gathers speed or settles, never starting or stopping dead.
    const turn = Math.min(1, Math.max(0, u - from) / Math.max(1, shot.len - 1 - from));
    stand.tumble.rotation.z = -this.spun(actor, actor === shot.a ? 'a' : 'v', turn);
    const info = stand.view.clips[actor.clip] ? actor.clip : 'idle';
    const length = stand.view.clips[info].frames;
    const f = actor.f === undefined ? frame : span(actor.f, tc, 0);
    stand.view.pose(info, stand.view.clips[info].loop ? f : Math.min(f, length), 1, 5);
    stand.view.setFace({ ...stand.view.faceAt(), ...actor.face });
    // posed and simulated unmirrored, then flipped, as in the fight
    stand.holder.scale.set(size, size, size);
    stand.holder.position.set(wx * facing, y + lift, z);
    stand.view.physics(1 / 60);
    stand.holder.scale.x = facing * size;
    stand.holder.position.x = wx;
    const paint = actor.paint ?? null;
    if (paint !== this.painted[i]) stand.view.paint((this.painted[i] = paint));
  }

  /** How far round a tumble is at `turn` (0..1) of this shot: a cubic whose speed at each end matches the spin
   *  in the shot next to it, if that shot carries the same spin on, or is gentle (from rest, or settling) if not. */
  private spun(actor: Actor, role: 'a' | 'v', turn: number) {
    const s = actor.spin;
    if (s === undefined) return 0;
    if (typeof s === 'number') return s;
    const d = s[1] - s[0];
    if (Math.abs(d) < 1e-4) return s[0];
    const frames = (x: Shot, a: Actor) => Math.max(1, x.len - 1 - (a.from ?? 0));
    const rate = (x: Shot | undefined) => {
      const a = x?.[role], sp = a?.spin;
      return x && a && typeof sp === 'object' ? [sp[0], sp[1], (sp[1] - sp[0]) / frames(x, a)] as const : null;
    };
    const here = d / frames(this.shots[this.shot]!, actor);
    const before = rate(this.shots[this.shot - 1]), after = rate(this.shots[this.shot + 1]);
    const meet = (r: number) => (r * here <= 0 ? 0 : (2 * r * here) / (r + here));
    // speeds in this shot's own units (1 = its even pace)
    const v0 = before && Math.abs(before[1] - s[0]) < 0.05 ? meet(before[2]) / here : 0.35;
    const v1 = after && Math.abs(after[0] - s[1]) < 0.05 ? meet(after[2]) / here : 0.35;
    const t = turn, a0 = Math.min(3, v0), a1 = Math.min(3, v1);
    const k = (t ** 3 - 2 * t ** 2 + t) * a0 + (-2 * t ** 3 + 3 * t ** 2) + (t ** 3 - t ** 2) * a1;
    return s[0] + d * k;
  }

  private prop(n: number, c: Cut, u: number, frame: number) {
    let s = this.sprites[n];
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
      this.sprites.push(s);
      this.group.add(s);
    }
    const from = c.from ?? 0, till = c.till ?? Infinity;
    s.visible = frame >= from && frame <= till;
    if (!s.visible) return;
    const t = Math.min(1, Math.max(0, (u - from) / Math.max(1, Math.min(till, this.shots[this.shot].len) - from)));
    const [x, y, z] = between(c.at, c.to, EASE.out(t));
    const material = s.material;
    material.map = this.texture(`cut:${c.kind}`, () => cut(c.kind));
    if (!(material.map.image as HTMLImageElement).naturalWidth) { s.visible = false; return; }
    material.color.set(c.tint ?? '#ffffff');
    material.rotation = -this.facing * span(c.rot, t, 0);
    material.depthTest = !c.front;
    material.needsUpdate = true;
    s.renderOrder = c.front ? 15 : 0;
    // fades and swells a little as it goes when it leaves before the cut, instead of blinking out
    const shotLen = this.shots[this.shot].len, gone = till < shotLen - 1 ? Math.min(1, Math.max(0, (till - frame) / 8)) : 1;
    material.opacity = gone * gone;
    material.transparent = true;
    const size = span(c.size, t, 1) * (!c.soft && frame - from < 6 ? 1.35 - ((frame - from) / 6) * 0.35 : 1) * (1 + 0.15 * (1 - gone));       // slaps on
    s.scale.set(size, size, 1);
    s.position.set(this.x + this.facing * x, y + (c.arc ?? 0) * Math.sin(Math.PI * t), z);
  }

  private cameo(c: Cameo, u: number, len: number) {
    if (u < (c.from ?? 0) || u > (c.till ?? len)) return;
    const from = c.from ?? 0, t = Math.min(1, (u - from) / Math.max(1, (c.till ?? len) - from));
    // a pillow drops the way things drop, gathering speed; the walkers and the rider keep the even pace their feet are
    // matched to
    const [x, y, z] = between(c.at, c.to, c.kind === 'pillow' && c.to && c.to[1] < c.at[1] ? t * t : t);
    const wx = this.x + this.facing * x, f = this.facing * (c.face ?? 1);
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
    // nothing blinks in or out mid-shot: it pops in with a little overshoot and, when it leaves before the cut,
    // shrinks away gathering speed (ease-in), the way a thing leaves; a cut itself hides the rest
    const end = c.till ?? len, inside = end < len - 1;
    const enter = (c.from ?? 0) > 0 ? Math.min(1, (u - from) / 6) : 1;
    const pop = enter >= 1 ? 1 : 1 + 2.7 * (enter - 1) ** 3 + 1.7 * (enter - 1) ** 2;
    const leave = inside ? Math.min(1, Math.max(0, (end - u) / 8)) : 1;
    const size = span(c.size, t, 1) * pop * (1 - (1 - leave) ** 3);
    a.holder.visible = size > 0.01;
    a.holder.scale.set(size, size, size);
    a.holder.position.set(wx * f, y + (c.arc ?? 0) * Math.sin(Math.PI * t), z);
    a.spin.rotation.z = span(c.spin, t, 0);
    a.spin.rotation.y = span(c.rot, t, 0);
    if (c.kind === 'mama' || (c.kind === 'papa' && !c.clip)) gallopPose(a, u * 0.42);
    else if (c.kind === 'baby') { curlUp(a); a.view.root.position.y = -a.height * 0.42; }
    else if (c.kind === 'pillow' || c.kind === 'apple') a.view.root.position.y = -a.height / 2;
    else if (c.clip) a.view.pose(c.clip, u * (c.rate ?? 1));
    a.holder.scale.x = f * size;
    a.holder.position.x = wx;
  }

  private cue(c: Cue) {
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

  /** Show the scene as it stands at this frame of the sim's hold. */
  tick(c: Cinema, stands: Stand[]): View {
    // fractional: when the script and the sim's hold differ in length, whole frames would repeat or skip every few
    // frames, a hitch that shows most on anything spinning
    const script = Math.min(this.total - 1, (c.frame * this.total) / c.length);
    let u = script, i = 0;
    while (i < this.shots.length - 1 && u >= this.shots[i].len) u -= this.shots[i++].len;
    const shot = this.shots[i], start = script - u;
    const raw = shot.len > 1 ? u / (shot.len - 1) : 1, t = EASE[shot.ease ?? 'out'](raw);
    if (i !== this.shot) {
      this.shot = i;
      this.scene.background = this.texture(`sky:${shot.sky}`, () => sky(shot.sky));
      this.effect.card('', '');
      if (i > 0) this.effect.titleOff();
    }
    this.place(stands[c.who], c.who, shot.a, this.facing, shot, u);
    this.place(stands[1 - c.who], 1 - c.who, shot.v, -this.facing, shot, u);

    this.helpers.hideRider();
    for (const s of this.sprites) s.visible = false;
    for (const a of this.cameos.values()) a.holder.visible = false;
    shot.cuts?.forEach((k, n) => this.prop(n, k, u, u));
    shot.cameos?.forEach((k) => this.cameo(k, u, shot.len));
    for (const cue of shot.cues ?? []) {
      const when = start + cue[0];
      if (when > this.last && when <= script) this.cue(cue);
    }
    this.last = script;
    this.effect.speed(shot.speed ?? 0);
    const back = this.scene.background;
    if (back instanceof THREE.Texture && TALL.has(shot.sky)) {
      // a tall sky shows a screen's worth of itself, panned up it as the shot climbs
      const show = 720 / 2560;
      back.repeat.set(1, show);
      back.offset.set(0, (1 - show) * span(shot.rise, t, 0));
    }

    let eye = between(shot.eye, shot.eye2, t);
    const look = between(shot.look, shot.look2, t);
    if (shot.orbit) {
      const o = shot.orbit, a = span(o.a, t, 0), r = span(o.r, t, 4);
      eye = [o.c[0] + Math.sin(a) * r, span(o.y, t, 1.4), o.c[2] + Math.cos(a) * r];
    }
    this.view.eye.set(this.x + this.facing * eye[0], Math.max(0.9, eye[1]), eye[2]);      // never up anyone's skirt
    this.view.target.set(this.x + this.facing * look[0], look[1], look[2]);
    if (shot.track) {
      stands[c.who]!.holder.updateWorldMatrix(true, true);
      const head = stands[c.who]!.view.root.getObjectByName('Head')?.getWorldPosition(new THREE.Vector3());
      if (head) {
        const off = this.view.eye.clone().sub(this.view.target);
        this.view.target.set(head.x, head.y - 0.04, head.z);
        this.view.eye.copy(this.view.target).add(off);
      }
    }
    this.view.roll = this.facing * span(shot.roll, t, 0);
    this.view.fov = span(shot.fov, t, 30);
    return this.view;
  }
}
