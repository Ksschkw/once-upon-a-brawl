// The called-in helpers: the three bears, the dwarf and the pixie. View only; the sim says where they are.
import * as THREE from 'three';
import { art, textureOf } from './paint';
import type { Game } from '../sim/game';
import type { AssistKind } from '../sim/moves';
import { Fighter, FighterAsset, loadGltf } from './fighter';

type Kind = AssistKind | 'papa' | 'horse' | 'rider';
type Model = Exclude<Kind, 'hunter'>;
const HEIGHT: Record<Model, number> = { papa: 2.25, mama: 1.95, baby: 1.0, miner: 1.2, pixie: 0.6, horse: 1.8, rider: 1.9, pillow: 0.4 };
export const HELPER_HEIGHT = HEIGHT;
const SIDE = THREE.MathUtils.degToRad(90);           // models face +Z; turned to face along the stage

export async function loadHelpers(): Promise<Record<Model, FighterAsset>> {
  const kinds = Object.keys(HEIGHT) as Model[];
  const loaded = await Promise.all(kinds.map((k) => loadGltf(`assists/${k}.glb`)));
  return Object.fromEntries(kinds.map((k, i) => {
    const { scene, animations } = loaded[i];
    const clips = Object.fromEntries(animations.map((a) => [a.name, { frames: Math.max(2, Math.round(a.duration * 60)), loop: true, face: [] }]));
    return [k, { scene, animations, clips }];
  })) as unknown as Record<Model, FighterAsset>;
}

interface Actor { view: Fighter; holder: THREE.Group; spin: THREE.Group; rest: Map<THREE.Object3D, THREE.Quaternion>; height: number }

export function buildActor(asset: FighterAsset, height: number): Actor {
  const view = new Fighter(asset);
  const holder = new THREE.Group(), spin = new THREE.Group();
  view.root.rotation.y = SIDE;
  view.root.updateWorldMatrix(true, true);
  const head = view.bone('mixamorigHeadTop_End'), toe = view.bone('mixamorigLeftToeBase');
  let tall = head && toe ? head.getWorldPosition(new THREE.Vector3()).y - toe.getWorldPosition(new THREE.Vector3()).y : 0;
  if (!tall) tall = new THREE.Box3().setFromObject(view.root).getSize(new THREE.Vector3()).y || 1.7;      // the horse
  view.root.scale.setScalar(height / tall);
  spin.add(view.root);
  holder.add(spin);
  holder.visible = false;
  const rest = new Map<THREE.Object3D, THREE.Quaternion>();
  view.root.traverse((o) => { if (o instanceof THREE.Bone) rest.set(o, o.quaternion.clone()); });
  return { view, holder, spin, rest, height };
}

const v = () => new THREE.Vector3(), q = () => new THREE.Quaternion();

/** Turn a bone so the line to its child points along `dir`, given in the model's own axes (+Z forward, +Y up, +X its left). */
function aim(actor: Actor, bone: string, child: string, x: number, y: number, z: number) {
  const b = actor.view.bone(`mixamorig${bone}`), c = actor.view.bone(`mixamorig${child}`);
  if (!b || !c) return;
  b.updateWorldMatrix(true, true);
  const now = c.getWorldPosition(v()).sub(b.getWorldPosition(v())).normalize();
  const want = v().set(x, y, z).normalize().applyQuaternion(actor.view.root.getWorldQuaternion(q()));
  const world = q().setFromUnitVectors(now, want).multiply(b.getWorldQuaternion(q()));
  b.quaternion.copy(b.parent!.getWorldQuaternion(q()).invert().multiply(world));
}

/** Put the lowest paw on the floor. */
function stand(actor: Actor, lift: number, paws = ['mixamorigLeftHandMiddle4', 'mixamorigRightHandMiddle4', 'mixamorigLeftToeBase', 'mixamorigRightToeBase']) {
  actor.view.root.position.y = 0;
  actor.view.root.updateWorldMatrix(true, true);
  let low = Infinity;
  for (const n of paws) {
    const bone = actor.view.bone(n);
    if (bone) low = Math.min(low, bone.getWorldPosition(v()).y);
  }
  if (low < Infinity) actor.view.root.position.y = lift - low + 0.02;
}

/** All fours, flat out. `phase` runs one full turn per bound. */
export function gallopPose(actor: Actor, phase: number) {
  for (const [bone, rest] of actor.rest) bone.quaternion.copy(rest);
  const fore = Math.sin(phase), hind = Math.sin(phase + 2.4), heave = Math.sin(phase + 0.6);
  aim(actor, 'Hips', 'Spine', 0, 0.2 + 0.16 * heave, 1);
  aim(actor, 'Neck', 'Head', 0, 0.55 - 0.2 * heave, 0.85);
  aim(actor, 'Head', 'HeadTop_End', 0, 1, 0.1);
  for (const [side, sx, lag] of [['Left', 1, 0], ['Right', -1, 0.5]] as const) {
    const f = Math.sin(phase + lag), h = Math.sin(phase + 2.4 + lag);
    aim(actor, `${side}Arm`, `${side}ForeArm`, sx * 0.3, -1, 0.15 + 0.85 * f);
    aim(actor, `${side}ForeArm`, `${side}Hand`, sx * 0.08, -1, 0.25 + 0.7 * f - 0.5 * Math.max(0, Math.cos(phase + lag)));
    aim(actor, `${side}Hand`, `${side}HandMiddle4`, 0, -0.6, 0.8);
    aim(actor, `${side}UpLeg`, `${side}Leg`, sx * 0.25, -0.6, 0.5 + 0.7 * h);
    aim(actor, `${side}Leg`, `${side}Foot`, sx * 0.1, -0.8, -0.65 + 0.6 * h);
    aim(actor, `${side}Foot`, `${side}ToeBase`, 0, -0.25, 1);
  }
  stand(actor, Math.max(0, fore * hind) * 0.16);
}

/** Curled up for rolling. */
export function curlUp(actor: Actor) {
  for (const [bone, rest] of actor.rest) bone.quaternion.copy(rest);
  aim(actor, 'Head', 'HeadTop_End', 0, 0.7, 0.7);
  for (const [side, sx] of [['Left', 1], ['Right', -1]] as const) {
    aim(actor, `${side}Arm`, `${side}ForeArm`, sx * 0.5, -0.6, 0.6);
    aim(actor, `${side}ForeArm`, `${side}Hand`, -sx * 0.4, -0.3, 0.9);
    aim(actor, `${side}UpLeg`, `${side}Leg`, sx * 0.4, 0, 1);
    aim(actor, `${side}Leg`, `${side}Foot`, 0, -1, -0.1);
  }
}

function scythe(): THREE.Group {
  const g = new THREE.Group();
  const map = textureOf(art('cut/scythe'));
  // drawn lying down with the blade at the right: stood up, the blade hooks forward
  const flat = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.41), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
  flat.rotation.z = Math.PI / 2;
  flat.position.set(0.28, 0.5, 0);
  g.add(flat);
  return g;
}

/** Torn strips of black cloth streaming backwards (-X) from his shoulders. */
function rags(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x3a1420, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 7; i++) {
    const long = 1.0 + ((i * 37) % 10) / 12, strip = new THREE.PlaneGeometry(long, 0.2, 14, 2).translate(-long / 2, 0, 0);
    const p = strip.attributes.position;
    for (let n = 0; n < p.count; n++) {
      const along = -p.getX(n) / long;
      p.setY(n, p.getY(n) * (1 - along * 0.85) + (Math.sin(n * 7.3 + i) * 0.035) * along);        // ragged and tapering
    }
    strip.userData = { rest: Float32Array.from(p.array), long, seed: i * 1.7 };
    const mesh = new THREE.Mesh(strip, mat);
    mesh.position.set(0, 0.06 - i * 0.075, ((i % 3) - 1) * 0.13);
    mesh.rotation.z = -0.08 - i * 0.045;
    mesh.frustumCulled = false;
    g.add(mesh);
  }
  return g;
}

function ripple(g: THREE.Group, t: number) {
  for (const mesh of g.children as THREE.Mesh[]) {
    const { rest, long, seed } = mesh.geometry.userData as { rest: Float32Array; long: number; seed: number };
    const p = mesh.geometry.attributes.position;
    for (let n = 0; n < p.count; n++) {
      const along = -rest[n * 3] / long, wave = Math.sin(along * 9 - t * 0.55 + seed);
      p.setXYZ(n, rest[n * 3], rest[n * 3 + 1] + wave * 0.16 * along, wave * 0.1 * along);
    }
    p.needsUpdate = true;
  }
}

/** A soft round wash of colour, so a black shape still reads against a dark stage. */
function glow(inner: string, outer: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const fill = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  fill.addColorStop(0, inner);
  fill.addColorStop(1, outer);
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
}

export interface Ride { owner: number; frame: number; x: number; facing: number }

export class HelperViews {
  readonly group = new THREE.Group();
  private actors = new Map<string, Actor>();

  constructor(private assets: Record<Model, FighterAsset>, private dust: (x: number, count: number, spread: number) => void) {}

  private actor(key: string, kind: Model): Actor {
    let a = this.actors.get(key);
    if (!a) {
      this.actors.set(key, (a = buildActor(this.assets[kind], HEIGHT[kind])));
      this.group.add(a.holder);
    }
    return a;
  }

  private place(a: Actor, x: number, y: number, z: number, facing: number, pose: () => void) {
    // posed unmirrored, then flipped, like the fighters
    a.holder.visible = true;
    a.holder.scale.x = 1;
    a.holder.position.set(x * facing, y, z);
    pose();
    a.holder.scale.x = facing;
    a.holder.position.x = x;
  }

  private play(a: Actor, clip: string, frame: number) {
    a.view.pose(clip, frame);
  }

  private gear = new Map<number, { scythe: THREE.Group; rags: THREE.Group; aura: THREE.Sprite; eyes: THREE.Sprite[] }>();

  /** The Hunter: faceless, in rags, on a black horse, with a scythe. */
  /** `gait`: the horse's stride frame; by default it keeps pace with his age, as he rides in the fight. A scene that
   *  slows time passes the distance ridden instead, so the hooves never slide over the ground. */
  private hunter(owner: number, x: number, f: number, age: number, gait = age * 1.4) {
    const horse = this.actor(`${owner}:horse`, 'horse');
    this.place(horse, x, 0, -0.15, f, () => {
      this.play(horse, 'horse_Sprint', gait);
      stand(horse, Math.abs(Math.sin(age * 0.23)) * 0.12, ['frontToeL', 'frontToeR', 'rearToeL', 'rearToeR']);
    });
    horse.view.flash(0x8a2036, 0.2);                       // black on a dark stage: lift him out with a blood-red sheen
    horse.holder.updateWorldMatrix(true, true);
    const back = (horse.view.bone('spine_04') ?? horse.view.bone('chest'))?.getWorldPosition(v()) ?? v().set(x, 1.3, -0.15);
    const rider = this.actor(`${owner}:rider`, 'rider');
    const swing = Math.max(0, Math.min(1, (age - 30) / 10)), reap = -1.1 + swing * 2.9 - Math.min(1, Math.max(0, (age - 52) / 16)) * 1.8;   // up, one cut down, then carried; never round again
    this.place(rider, back.x, back.y - rider.height * 0.47, back.z, f, () => {
      for (const [bone, rest] of rider.rest) bone.quaternion.copy(rest);
      aim(rider, 'Spine', 'Spine1', 0, 1, 0.25 + 0.35 * swing);
      for (const [side, s] of [['Left', 1], ['Right', -1]] as const) {
        aim(rider, `${side}UpLeg`, `${side}Leg`, s * 0.75, -0.55, 0.45);
        aim(rider, `${side}Leg`, `${side}Foot`, s * 0.1, -1, -0.15);
      }
      aim(rider, 'LeftArm', 'LeftForeArm', 0.3, -0.7, 0.65);
      aim(rider, 'LeftForeArm', 'LeftHand', -0.1, -0.2, 1);
      aim(rider, 'RightArm', 'RightForeArm', -0.6, 0.55 - swing, 0.1 + swing * 0.8);
      aim(rider, 'RightForeArm', 'RightHand', -0.2, 0.9 - swing * 1.4, 0.2 + swing);
    });
    rider.view.flash(0x9a3a6a, 0.3);
    let gear = this.gear.get(owner);
    if (!gear) {
      const eyes = [0, 1].map(() => glow('rgba(255,250,220,1)', 'rgba(255,40,30,0)'));
      this.gear.set(owner, (gear = { scythe: scythe(), rags: rags(), aura: glow('rgba(196,30,50,0.85)', 'rgba(80,0,30,0)'), eyes }));
      eyes.forEach((e) => (e.renderOrder = 6));
      this.group.add(gear.scythe, gear.rags, gear.aura, ...eyes);
    }
    rider.holder.updateWorldMatrix(true, true);
    const hand = rider.view.bone('mixamorigRightHand')!.getWorldPosition(v());
    const neck = rider.view.bone('mixamorigNeck')!.getWorldPosition(v());
    gear.scythe.visible = gear.rags.visible = gear.aura.visible = true;
    gear.aura.position.set(x - f * 0.25, 1.25, -0.6);
    gear.aura.scale.set(3.6, 2.9 + Math.sin(age * 0.4) * 0.15, 1);
    const head = rider.view.bone('mixamorigHead')!.getWorldPosition(v());
    gear.eyes.forEach((eye, k) => {                            // nothing under the hood but two coals
      eye.visible = true;
      eye.position.set(head.x + f * (0.1 + k * 0.065), head.y + 0.085, head.z + 0.19);
      eye.scale.setScalar(0.11 + Math.sin(age * 0.9 + k) * 0.012);
    });
    gear.scythe.position.copy(hand);
    gear.scythe.scale.set(f, 1, 1);
    gear.scythe.rotation.z = -f * reap;
    gear.rags.position.set(neck.x - f * 0.1, neck.y - 0.05, neck.z - 0.12);
    gear.rags.scale.x = f;
    ripple(gear.rags, age);
    if (age % 3 === 0) this.dust(x - f * 0.9, 6, 0.8);
  }

  /** For the super scenes: the Hunter at a chosen spot, without the sim. */
  ride(owner: number, x: number, facing: number, age: number, gait?: number) {
    this.group.visible = true;
    this.hunter(owner, x, facing, age, gait);
  }

  hideRider() {
    for (const [key, a] of this.actors) if (key.endsWith(':horse') || key.endsWith(':rider')) a.holder.visible = false;
    for (const gear of this.gear.values()) gear.scythe.visible = gear.rags.visible = gear.aura.visible = gear.eyes[0].visible = gear.eyes[1].visible = false;
  }

  /** Call once per sim frame. Returns how high each fighter is carried by Papa Bear. */
  update(g: Game, rides: Ride[]): [number, number] {
    for (const a of this.actors.values()) a.holder.visible = false;
    for (const gear of this.gear.values()) gear.scythe.visible = gear.rags.visible = gear.aura.visible = gear.eyes[0].visible = gear.eyes[1].visible = false;
    const carried: [number, number] = [0, 0];
    for (const assist of g.assists) {
      const x = assist.x / 1000, age = assist.age, f = assist.facing;
      if (assist.kind === 'hunter') {
        this.hunter(assist.owner, x, f, age);
        continue;
      }
      const a = this.actor(`${assist.owner}:${assist.kind}`, assist.kind);
      if (assist.kind === 'mama') {
        this.place(a, x, 0, -0.1, f, () => gallopPose(a, age * 0.46));
        if (age % 6 === 0) this.dust(x - f * 0.4, 4, 0.3);
      } else if (assist.kind === 'baby') {
        const radius = a.height * 0.42;
        this.place(a, x, radius + Math.abs(Math.sin(age * 0.22)) * 0.12, 0.2, f, () => {
          curlUp(a);
          a.view.root.position.y = -radius;
          a.spin.rotation.z = -age * 0.36;
        });
        if (age % 8 === 0) this.dust(x, 3, 0.2);
      } else if (assist.kind === 'miner') {
        const up = age < 22 ? -1.5 : age < 30 ? -1.5 + ((age - 22) / 8) * 1.75 : age < 40 ? 0.25 - ((age - 30) / 10) * 0.25 : age > 52 ? -(age - 52) * 0.11 : 0;
        this.place(a, x, up, 0.15, f, () => this.play(a, age < 40 ? 'Basic_Jump' : 'Chest_Pound_Taunt', age < 40 ? age + 20 : age - 40));
        if (age < 26 && age % 4 === 0) this.dust(x, 6, 0.35);
      } else if (assist.kind === 'pillow') {
        this.place(a, x, assist.y / 1000, 0.1, f, () => {
          a.view.root.position.y = -a.height / 2;                      // spins about its middle
          a.spin.rotation.z = -age * 0.3;
          a.spin.scale.set(assist.hit ? 0.7 : 1.12, assist.hit ? 1.35 : 0.9, 1);
        });
      } else if (assist.kind === 'pixie') {
        this.place(a, x, assist.y / 1000 - 0.25 + Math.sin(age / 5) * 0.08, 0.25, f, () => this.play(a, 'mage_soell_cast', age * 2));
      }
    }
    for (const ride of rides) {
      const f = ride.facing, t = ride.frame, x = ride.x / 1000;
      if (t < 58) {
        const arrive = Math.max(0, 1 - t / 14);
        const bear = this.actor(`${ride.owner}:gallop`, 'papa');
        this.place(bear, x - f * (0.15 + 3.6 * arrive * arrive), 0, -0.22, f, () => gallopPose(bear, t * 0.42));
        const back = bear.view.bone('mixamorigSpine1')!.getWorldPosition(v()).y;
        carried[ride.owner] = Math.max(0, back - 0.55) * Math.min(1, Math.max(0, (t - 4) / 10));
        if (t % 5 === 0) this.dust(x - f * 0.7, 5, 0.5);
      } else {                                            // she hops off; he rears up and beats his chest
        const bear = this.actor(`${ride.owner}:stand`, 'papa');
        this.place(bear, x - f * 0.75, t > 72 ? -(t - 72) * 0.2 : 0, -0.3, f, () => this.play(bear, 'Chest_Pound_Taunt', (t - 58) * 3));
        carried[ride.owner] = 0.8 * Math.max(0, 1 - (t - 58) / 12);
      }
    }
    return carried;
  }
}
