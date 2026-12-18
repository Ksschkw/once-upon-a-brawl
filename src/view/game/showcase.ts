// The fighters alive on the select and versus screens: the real models, lit and inked as in a fight, framed from the
// waist up on their own side of the screen. Hovering one shows them breathing in their idle and looking at us;
// choosing one makes them act out their pose and hold it.
import * as THREE from 'three';
import { CharId } from '../../sim/moves';
import { Fighter, hover, outlineUniforms } from '../fighter';
import type { Roster } from '../arena';
import { AURA } from '../hud';

/** What each of them does while we look them over. */
export const IDLE: Record<CharId, string> = {
  goldilocks: 'idle~fighting-idle', snowwhite: 'idle', pan: 'idle~floating', redhood: 'idle~angry', star: 'idle',
  wolf: 'idle~mutant-breathing-idle', pinocchio: 'idle~bouncing-fight-idle', santa: 'idle~boxing', jack: 'idle~bouncing-fight-idle', duckling: 'idle~mutant-breathing-idle',      // not the mutant idle: it hunched her over with long gorilla arms
};
/** Chosen: they play this clip up to `hold` and stay there. */
export const CHOSEN: Record<CharId, { clip: string; hold: number; face: Record<string, number> }> = {
  goldilocks: { clip: 'taunt~pointing-gesture', hold: 30, face: { smile: 1 } },
  snowwhite: { clip: 'taunt~pointing-gesture', hold: 32, face: { smirk: 1 } },
  pan: { clip: 'taunt~being-cocky', hold: 70, face: { smile: 1 } },
  redhood: { clip: 'taunt~mutant-flexing-muscles', hold: 66, face: { smirk: 1 } },   // flexed, fists clenched low: the raised block bent her arm like rubber
  star: { clip: 'superIntro', hold: 50, face: { smile: 1 } },
  wolf: { clip: 'taunt~mutant-flexing-muscles', hold: 70, face: {} },
  pinocchio: { clip: 'taunt~taunt-2', hold: 30, face: {} },
  santa: { clip: 'taunt~silly-dancing', hold: 60, face: {} },
  jack: { clip: 'taunt~threatening', hold: 60, face: {} },
  duckling: { clip: 'taunt~chicken-dance', hold: 50, face: {} },          // the pillow hoisted, ready to swing
};

export type Framing = 'waist' | 'bust';

interface Spot {
  id: CharId | null; view: Fighter | null;
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; rim: THREE.DirectionalLight;
  holder: THREE.Group;
  chosen: boolean; t: number; blinkIn: number; focus: THREE.Vector3 | null; enter: number;
}

export class Showcase {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private spots: Spot[];
  private made = new Map<string, Fighter>();
  framing: Framing = 'waist';

  constructor(private roster: Roster) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = false;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'showcase';
    let scenes = 0;
    this.spots = [0, 1].map(() => {
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xfff6ea, 0x5a4458, 1.55));
      const key = new THREE.DirectionalLight(0xfff0dc, 2.1);
      key.position.set(1.5, 2.4, 3);
      const rim = new THREE.DirectionalLight(0xffffff, 2.6);
      rim.position.set(-2.5, 1.6, -2.2);
      if (scenes++ === 1) { key.position.x *= -1; rim.position.x *= -1; }   // the right-hand side is lit as the mirror image
      scene.add(key, rim);
      const holder = new THREE.Group();
      scene.add(holder);
      return { id: null, view: null, scene, camera: new THREE.PerspectiveCamera(22, 1, 0.05, 40), rim, holder, chosen: false, t: 0, blinkIn: 90, focus: null, enter: 0 };
    });
  }

  /** Put the canvas on a screen, under its names and over its panels. */
  attach(host: HTMLElement) {
    host.append(this.canvas);
  }

  detach() {
    this.canvas.remove();
    for (const spot of this.spots) { spot.holder.clear(); spot.id = null; spot.view = null; }
  }

  /** Nobody on this side yet. */
  empty(side: number) {
    const spot = this.spots[side];
    spot.holder.clear();
    spot.id = null;
    spot.view = null;
  }

  /** Show `id` on a side (0 left, 1 right); `chosen` plays their pose and holds it. */
  set(side: number, id: CharId, chosen = false) {
    const spot = this.spots[side];
    if (spot.id === id && spot.chosen === chosen) return;
    const fresh = spot.id !== id;
    if (fresh) {
      const key = `${id}:${side}`;
      let view = this.made.get(key);
      if (!view) this.made.set(key, (view = new Fighter(this.roster.assets[id])));
      spot.holder.clear();
      spot.holder.add(view.root);
      spot.holder.scale.x = side ? -1 : 1;                        // the right-hand one is the mirror image, as in a fight
      view.root.rotation.y = 0.55;                                // turned in toward the middle of the screen
      spot.view = view;
      spot.id = id;
      spot.focus = null;
      spot.enter = 0;
      spot.rim.color.set(AURA[id]);
    }
    spot.chosen = chosen;
    spot.t = 0;
  }

  /** One frame of both: dt in seconds. */
  frame(dt: number) {
    const width = this.canvas.clientWidth, height = this.canvas.clientHeight;
    if (!width || !height) return;
    const size = this.renderer.getSize(new THREE.Vector2());
    if (size.x !== width || size.y !== height) this.renderer.setSize(width, height, false);
    const pixels = this.renderer.getPixelRatio();
    const steps = dt * 60;
    this.renderer.setScissorTest(false);
    this.renderer.clear();
    const before = { aspect: outlineUniforms.uAspect.value, width: outlineUniforms.uWidth.value };
    this.spots.forEach((spot, side) => {
      const view = spot.view;
      if (!view || !spot.id) return;
      spot.t += steps;
      spot.enter = Math.min(1, spot.enter + dt * 3.2);
      const chosen = CHOSEN[spot.id];
      let clip = IDLE[spot.id] in view.clips ? IDLE[spot.id] : 'idle', frame = spot.t, face: Record<string, number>;
      if (spot.chosen && view.clips[chosen.clip]) {
        clip = chosen.clip;
        frame = Math.min(spot.t, chosen.hold);
        face = { ...view.faceAt(clip, Math.floor(frame)), ...chosen.face };
      } else face = view.faceAt(clip, Math.floor(frame) % (view.clips[clip]?.frames ?? 1));
      // a blink every few seconds, out of step with the other side
      spot.blinkIn -= steps;
      if (spot.blinkIn < 0) spot.blinkIn = 150 + Math.random() * 160;
      // up close the face stays readable: no gritted or gaping mouth from the clip's own face track
      face.open = Math.min(face.open ?? 0, 0.3);
      face.angry = Math.min(face.angry ?? 0, 0.8);
      if (spot.blinkIn < 8) face.blink = 1 - Math.abs(spot.blinkIn - 4) / 5;
      spot.scene.updateMatrixWorld(true);
      view.look(spot.camera.position, spot.chosen ? 0.75 : 0.9);
      view.pose(clip, Math.floor(frame), Math.max(1, Math.round(steps)), 14);
      view.setFace(face);
      spot.holder.scale.x = 1;                                     // hair swings unmirrored, then the mirror goes back
      view.physics(dt);
      spot.holder.scale.x = side ? -1 : 1;
      const [lift, sway] = hover(spot.id, spot.t);
      spot.holder.position.y = lift;
      spot.holder.rotation.z = sway * (side ? -1 : 1);
      spot.scene.updateMatrixWorld(true);

      // the camera follows the head gently, so a bob or a lunge never shakes the picture
      const head = view.bone('Head')!.getWorldPosition(new THREE.Vector3());
      const waist = this.framing === 'waist';
      const span = waist ? 1.15 : 0.85, below = waist ? 0.29 : 0.17;      // head high, the frame ending about the hips
      const want = new THREE.Vector3(head.x, head.y - below - spot.holder.position.y, head.z);   // the bob shows; the camera holds
      spot.focus = spot.focus ? spot.focus.lerp(want, 1 - Math.pow(0.9, steps)) : want;
      const vw = width * 0.58, vx = side ? width - vw : 0;   // each fighter keeps to their own side; the view runs a little past the middle so wide arms and weapons are never cut off
      spot.camera.aspect = vw / height;
      spot.camera.fov = 22;
      const distance = span / 2 / Math.tan(THREE.MathUtils.degToRad(11));
      const slide = (1 - spot.enter) ** 3 * (side ? -1 : 1) * 0.8;   // they come in from their own edge
      const across = (side ? -1 : 1) * 0.12;
      const inward = (0.06 * width / height) * span * (side ? -1 : 1);      // the wider view would pull them toward the middle: slide the camera so they stay where they were
      spot.camera.position.set(spot.focus.x - across + slide + inward, spot.focus.y + 0.12, spot.focus.z + distance);
      spot.camera.lookAt(spot.focus.x + slide * 0.9 - across * 0.4 + inward, spot.focus.y, spot.focus.z);
      spot.camera.updateProjectionMatrix();

      outlineUniforms.uAspect.value = spot.camera.aspect;
      outlineUniforms.uWidth.value = 3.4 / (height * pixels) * pixels;
      this.renderer.setViewport(vx, 0, vw, height);
      this.renderer.clearDepth();
      this.renderer.render(spot.scene, spot.camera);
    });
    outlineUniforms.uAspect.value = before.aspect;
    outlineUniforms.uWidth.value = before.width;
  }
}
