// View-only impact: smear trails, afterimages, hit streaks, dust and rings. Nothing here touches the sim.
import * as THREE from 'three';
import { Fighter, FighterAsset } from './fighter';

// ---------- smear trails ----------
const LIMBS = [['LeftForeArm', 'LeftHand'], ['RightForeArm', 'RightHand'], ['LeftLeg', 'LeftFoot'], ['RightLeg', 'RightFoot']];
const SAMPLES = 8, SMOOTH = 6;                       // poses kept, and curve points drawn between each pair
const POINTS = (SAMPLES - 1) * SMOOTH + 1;

/** Painted-brush look across the ribbon: a hard bright leading edge and streaks fading inward. */
function brush() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d')!;
  [0, 0.05, 0.12, 0.3, 0.2, 0.45, 0.35, 0.2, 0.55, 0.4, 0.7, 0.55, 0.85, 1, 1, 0].forEach((alpha, i) => {
    g.fillStyle = `rgba(255,255,255,${alpha})`;
    g.fillRect(0, 60 - i * 4, 4, 4);
  });
  return new THREE.CanvasTexture(c);
}

/** A curved ribbon swept by whichever hand or foot is moving fastest. */
export class Trail {
  readonly mesh: THREE.Mesh;
  private paths = [...LIMBS, null].map(() => [] as [THREE.Vector3, THREE.Vector3][]);     // the last is a weapon
  private positions = new Float32Array(POINTS * 2 * 3);
  private colours = new Float32Array(POINTS * 2 * 4);
  private curve = new THREE.CatmullRomCurve3([], false, 'centripetal');
  private best = -1;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colours, 4));
    const uv = new Float32Array(POINTS * 4);
    for (let i = 0; i < POINTS; i++) uv.set([i / (POINTS - 1), 0, i / (POINTS - 1), 1], i * 4);
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const index: number[] = [];
    for (let i = 0; i < POINTS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      map: brush(), vertexColors: true, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }

  /**
   * Call once per sim frame after posing. `colour` null means no attack is swinging, so the ribbon dies down.
   * With `draw` false the swing is only followed, for heading(), and no ribbon is shown.
   */
  sample(view: Fighter, colour: THREE.ColorRepresentation | null, draw = true) {
    let best = -1, travel = 0.28;
    const weapon = view.weaponEnds();
    this.paths.forEach((path, i) => {
      const [from, to] = i < LIMBS.length ? LIMBS[i].map((n) => view.bone(n)) : [];
      if (colour === null || (i < LIMBS.length ? !from || !to : !weapon)) {
        path.shift();
        return;
      }
      if (i === LIMBS.length) path.push([weapon![0].clone().lerp(weapon![1], 0.35), weapon![1].clone()]);
      else {
        const a = from!.getWorldPosition(new THREE.Vector3()), b = to!.getWorldPosition(new THREE.Vector3());
        path.push([b.clone().lerp(a, 0.55), b.clone().addScaledVector(b.clone().sub(a).normalize(), 0.16)]);
      }
      if (path.length > SAMPLES) path.shift();
      let length = 0;
      for (let k = 1; k < path.length; k++) length += path[k][1].distanceTo(path[k - 1][1]);
      if (i === LIMBS.length) length *= 1.5;                       // the spoon wins over the hand holding it
      if (length > travel) { travel = length; best = i; }
    });
    this.best = best;
    this.mesh.visible = draw && best >= 0 && this.paths[best].length > 1;
    if (!this.mesh.visible) return;
    const path = this.paths[best];
    const c = new THREE.Color(colour ?? 0xffffff), white = new THREE.Color(0xffffff), tint = new THREE.Color();
    const edges = [0, 1].map((side) => {
      this.curve.points = path.map((p) => p[side]);
      return this.curve.getPoints(POINTS - 1);
    });
    for (let i = 0; i < POINTS; i++) {
      const fade = i / (POINTS - 1);
      tint.copy(c).lerp(white, fade ** 4 * 0.7);
      const outer = edges[1][i];
      const inner = edges[0][i].lerp(outer, 1 - Math.sqrt(fade));      // the tail thins to a point
      for (const [side, at] of [inner, outer].entries()) {
        const v = i * 2 + side;
        at.toArray(this.positions, v * 3);
        this.colours.set([tint.r, tint.g, tint.b, Math.sqrt(fade) * 0.85], v * 4);
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }

  /** Where the striking hand, foot or weapon's end is now (world), if anything is swinging. */
  tip(): THREE.Vector3 | null {
    const path = this.best >= 0 ? this.paths[this.best] : null;
    return path?.length ? path[path.length - 1]![1].clone() : null;
  }

  /** Which way the striking hand, foot or weapon is travelling now (world x and y, unit length), if anything is swinging. */
  heading(): [number, number] | null {
    const path = this.best >= 0 ? this.paths[this.best] : null;
    if (!path || path.length < 2) return null;
    const to = path[path.length - 1]![1], from = path[Math.max(0, path.length - 3)]![1];
    const x = to.x - from.x, y = to.y - from.y, length = Math.hypot(x, y);
    return length > 1e-3 ? [x / length, y / length] : null;
  }
}

// ---------- afterimages ----------
export interface Snapshot { clip: string; frame: number; x: number; y: number; facing: number }
const GHOSTS = 4, SPACING = 3;

/** Flat coloured copies of a fighter a few frames behind: dashes, charges and MAX mode. */
export class Ghosts {
  readonly group = new THREE.Group();
  private copies: { holder: THREE.Group; view: Fighter; material: THREE.MeshBasicMaterial }[] = [];
  private history: Snapshot[] = [];

  constructor(asset: FighterAsset) {
    for (let i = 0; i < GHOSTS; i++) {
      const view = new Fighter(asset);
      const material = view.silhouette(0xffffff, 0.22 * (1 - i / GHOSTS) + 0.05);
      view.root.rotation.y = THREE.MathUtils.degToRad(72);
      const holder = new THREE.Group();
      holder.add(view.root);
      holder.visible = false;
      this.group.add(holder);
      this.copies.push({ holder, view, material });
    }
  }

  record(s: Snapshot) {
    this.history.unshift(s);
    if (this.history.length > GHOSTS * SPACING + 1) this.history.pop();
  }

  show(colour: THREE.ColorRepresentation | null) {
    this.copies.forEach((g, i) => {
      const s = this.history[(i + 1) * SPACING];
      g.holder.visible = colour !== null && !!s;
      if (!g.holder.visible) return;
      g.material.color.set(colour!);
      g.view.pose(s.clip, s.frame);
      g.holder.position.set(s.x, s.y, -0.05 - i * 0.02);
      g.holder.scale.x = s.facing;
    });
  }
}

// ---------- particles ----------
function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fill.addColorStop(0, 'rgba(255,255,255,1)');
  fill.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fill;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** A tapered razor-sharp diamond needle extending from 0 to 1 along +X. */
function needleGeo() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    0, 0, 0,
    0.22, -0.5, 0,
    1, 0, 0,
    0.22, 0.5, 0,
  ]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

interface Bit { object: THREE.Object3D; material: THREE.Material; age: number; life: number; step: (t: number) => void }

export class Particles {
  readonly group = new THREE.Group();
  private bits: Bit[] = [];
  private dot = softDot();
  private needle = needleGeo();
  private circle = new THREE.RingGeometry(0.82, 1, 40);

  private add(object: THREE.Object3D, material: THREE.Material, life: number, step: Bit['step']) {
    this.group.add(object);
    this.bits.push({ object, material, age: 0, life, step });
    step(0);
  }

  /** Razor-sharp needle streaks flung out from a contact point, leaning the way the blow travelled. */
  streaks(x: number, y: number, dir: number, colour: number, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.random() - 0.5) * 2.4 + (dir > 0 ? 0 : Math.PI);
      const reach = speed * (0.55 + Math.random()), width = 0.018 + Math.random() * 0.028;
      const len = 0.55 + Math.random() * 0.65;
      const material = new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(this.needle, material);
      mesh.renderOrder = 11;
      mesh.rotation.z = angle;
      this.add(mesh, material, 11 + Math.random() * 8, (t) => {
        const d = reach * (1 - (1 - t) ** 3);
        mesh.position.set(x + Math.cos(angle) * d, y + Math.sin(angle) * d, 0.45);
        mesh.scale.set(len * (1 - t * 0.65) + 0.05, width * (1 - t), 1);
        material.opacity = 1 - t * t;
      });
    }
  }

  /** High-velocity radial needle rays and paint-droplet streaks bursting outward on heavy/counter/sweet hits. */
  rays(x: number, y: number, dir: number, colour: number, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const radial = i % 3 !== 0;
      const angle = radial ? (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35 : (Math.random() - 0.5) * 1.8 + (dir > 0 ? 0 : Math.PI);
      const reach = speed * (0.65 + Math.random() * 0.95);
      const len = 0.75 + Math.random() * 1.15;
      const width = 0.016 + Math.random() * 0.032;
      const material = new THREE.MeshBasicMaterial({ color: i % 4 === 0 ? 0xffffff : colour, transparent: true, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(this.needle, material);
      mesh.renderOrder = 12;
      mesh.rotation.z = angle;
      this.add(mesh, material, 10 + Math.random() * 7, (t) => {
        const d = reach * (1 - (1 - t) ** 4);
        mesh.position.set(x + Math.cos(angle) * d * 0.65, y + Math.sin(angle) * d * 0.65, 0.46);
        mesh.scale.set(len * (0.4 + 0.8 * (1 - t)), width * (1 - t * 0.9), 1);
        material.opacity = t < 0.3 ? 1 : Math.max(0, 1 - (t - 0.3) / 0.7);
      });
    }

    const drops = Math.ceil(count * 0.6);
    for (let i = 0; i < drops; i++) {
      const angle = Math.random() * Math.PI * 2;
      const reach = speed * (0.4 + Math.random() * 0.8);
      const size = 0.045 + Math.random() * 0.07;
      const material = new THREE.SpriteMaterial({ map: this.dot, color: i % 3 === 0 ? 0xffffff : colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const sprite = new THREE.Sprite(material);
      sprite.renderOrder = 11;
      this.add(sprite, material, 14 + Math.random() * 10, (t) => {
        const d = reach * (1 - (1 - t) ** 3);
        sprite.position.set(x + Math.cos(angle) * d, y + Math.sin(angle) * d - t * t * 0.22, 0.44);
        sprite.scale.setScalar(size * (1 - t * 0.6));
        material.opacity = 0.9 * (1 - t);
      });
    }
  }

  /** Dramatic multi-ring shockwave for heavy, counter, sweet, and KO impacts. */
  bolt(x: number, y: number, colour: number, size = 1.2) {
    size = Math.min(size, 1.1);                              // its widest ring is half again this, as a radius
    const specs: [number, number, number][] = [
      [0xffffff, size * 0.72, 11],
      [colour, size * 1.15, 16],
      [colour, size * 1.55, 20],
    ];
    for (const [tint, target, life] of specs) {
      const material = new THREE.MeshBasicMaterial({ color: tint, transparent: true, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(this.circle, material);
      mesh.renderOrder = 10;
      mesh.position.set(x, y, 0.43);
      this.add(mesh, material, life, (t) => {
        mesh.scale.setScalar(0.12 + target * (1 - (1 - t) ** 3));
        material.opacity = (tint === 0xffffff ? 0.85 : 0.6) * (1 - t);
      });
    }
  }

  /** Puffs kicked up off the floor. */
  dust(x: number, count: number, spread = 0.5) {
    for (let i = 0; i < count; i++) {
      const material = new THREE.SpriteMaterial({ map: this.dot, color: 0xcfc4ae, transparent: true, depthWrite: false });
      const sprite = new THREE.Sprite(material);
      const vx = (Math.random() - 0.5) * spread * 2, size = 0.14 + Math.random() * 0.22;
      this.add(sprite, material, 22 + Math.random() * 14, (t) => {
        sprite.position.set(x + vx * (1 - (1 - t) ** 2), 0.05 + t * 0.18 * size * 4, 0.2 + (i % 2) * 0.1);
        sprite.scale.setScalar(size * (0.6 + t * 1.2));
        material.opacity = 0.55 * (1 - t);
      });
    }
  }

  /** A shock ring: flat on the floor for slams, facing the camera for big hits. */
  ring(x: number, y: number, colour: number, size: number, floor = false) {
    const material = new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(this.circle, material);
    mesh.renderOrder = 9;
    mesh.position.set(x, floor ? 0.02 : y, floor ? 0 : 0.42);
    if (floor) mesh.rotation.x = -Math.PI / 2;
    else size = Math.min(size, 2);                           // a ring facing the camera fills the screen past this
    this.add(mesh, material, 16, (t) => {
      mesh.scale.setScalar(0.1 + size * (1 - (1 - t) ** 3));
      material.opacity = 0.6 * (1 - t);
    });
  }

  update() {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const bit = this.bits[i];
      if (++bit.age >= bit.life) {
        this.group.remove(bit.object);
        bit.material.dispose();
        this.bits.splice(i, 1);
      } else bit.step(bit.age / bit.life);
    }
  }
}
