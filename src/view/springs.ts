// Secondary motion: bones named Jiggle* and Hair* lag behind the body and settle back.
import * as THREE from 'three';

// stiffness pulls back to the modelled shape, damping kills the swing, limit caps the angle (radians).
// `hang` is how far each joint of a chain gives up the modelled direction and points at the floor instead.
const KINDS: { prefix: string; length: number; stiffness: number; damping: number; gravity: number; limit: number; hang?: number[] }[] = [
  { prefix: 'PillowEnd', length: 0.16, stiffness: 230, damping: 11, gravity: 0.6, limit: 0.14 },      // her hands rest on these ends
  { prefix: 'Jiggle', length: 0.08, stiffness: 330, damping: 11, gravity: 0, limit: 0.16 },
  { prefix: 'HairShort', length: 0.07, stiffness: 420, damping: 12, gravity: 0.5, limit: 0.24 },     // spiky crops
  { prefix: 'HairLong', length: 0.17, stiffness: 95, damping: 9, gravity: 1.6, limit: 0.22, hang: [0.3, 0.6, 0.8] },   // jointed: falls with gravity
  { prefix: 'Hair', length: 0.15, stiffness: 140, damping: 10, gravity: 1.4, limit: 0.36 },
];
const STEP = 1 / 120;
const AXIS = new THREE.Vector3(0, 1, 0);                          // bones point along their local Y
const DOWN = new THREE.Vector3(0, -1, 0);
const TORSO = 0.115;                                              // hair lies on the body, not in it

/** Push a point out of the capsules running hips - chest - neck. */
function keepOut(point: THREE.Vector3, body: THREE.Vector3[], radius: number) {
  for (let i = 1; i < body.length; i++) {
    const along = new THREE.Line3(body[i - 1]!, body[i]!).closestPointToPoint(point, true, new THREE.Vector3());
    const out = point.clone().sub(along);
    const d = out.length();
    if (d < radius && d > 1e-4) point.copy(along).addScaledVector(out, radius / d);
  }
}

export class Springs {
  private parts: { bone: THREE.Object3D; rest: THREE.Quaternion; kind: (typeof KINDS)[number]; tip?: THREE.Vector3; before: THREE.Vector3; root: THREE.Vector3 }[] = [];
  private spare = 0;
  /** Updates left in which everything is held where it hangs: a model that has just appeared is still blending into
   *  its first pose, and springs let loose then whip about for a second before they settle. */
  private calm = 40;
  private torso: THREE.Object3D[] = [];

  /** `stillHair` leaves the hair as modelled, riding the head, where swinging it looked worse than not. */
  constructor(private model: THREE.Object3D, stillHair = false) {
    model.traverse((o) => {
      const kind = KINDS.find((k) => o instanceof THREE.Bone && o.name.startsWith(k.prefix) && !(stillHair && k.prefix.startsWith('Hair')));
      if (kind) this.parts.push({ bone: o, rest: o.quaternion.clone(), kind, before: new THREE.Vector3(), root: new THREE.Vector3() });
    });
    for (const name of ['Hips', 'Spine1', 'Neck']) {
      const bone = model.getObjectByName(name);
      if (bone) this.torso.push(bone);
    }
  }

  /** Call after the animation has been applied, with the seconds that passed. `lively` lets things swing further. */
  update(dt: number, lively = false) {
    if (!this.parts.length) return;
    this.spare = Math.min(this.spare + dt, 0.1);
    const steps = Math.floor(this.spare / STEP);
    this.spare -= steps * STEP;
    if (this.calm > 0) this.calm--;
    for (const part of this.parts) part.bone.quaternion.copy(part.rest);
    this.model.updateWorldMatrix(true, true);
    const body = this.torso.map((b) => b.getWorldPosition(new THREE.Vector3()));
    const radius = TORSO * this.model.getWorldScale(new THREE.Vector3()).y;
    for (const part of this.parts) {
      const { bone, kind } = part;
      const head = bone.getWorldPosition(new THREE.Vector3());
      const parent = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
      const restQ = parent.clone().multiply(part.rest);
      const modelled = AXIS.clone().applyQuaternion(restQ);
      const restDir = modelled.clone();
      if (kind.hang) {
        const joint = Number(bone.name.slice(bone.name.lastIndexOf('_') + 1)) || 0;
        const fall = new THREE.Quaternion().setFromUnitVectors(modelled, DOWN);
        restDir.applyQuaternion(new THREE.Quaternion().slerp(fall, kind.hang[Math.min(joint, kind.hang.length - 1)]!));
      }
      const target = head.clone().addScaledVector(restDir, kind.length);
      if (!part.tip || this.calm > 0 || head.distanceTo(part.root) > 0.4) {          // first frames, or she was moved
        part.tip = target.clone();
        part.before.copy(target);
      }
      part.root.copy(head);
      const tip = part.tip;
      const drag = Math.exp(-kind.damping * (lively ? 0.7 : 1) * STEP);
      for (let i = 0; i < steps; i++) {
        const move = tip.clone().sub(part.before).multiplyScalar(drag);
        const pull = target.clone().sub(tip).multiplyScalar(kind.stiffness);
        pull.y -= kind.gravity;
        part.before.copy(tip);
        tip.add(move).addScaledVector(pull, STEP * STEP);
      }
      const dir = tip.clone().sub(head).normalize();
      const angle = restDir.angleTo(dir);
      const limit = kind.limit * (lively ? 1.4 : 1);
      const held = angle > limit;
      if (held) {
        const turn = new THREE.Quaternion().setFromUnitVectors(restDir, dir);
        dir.copy(restDir).applyQuaternion(new THREE.Quaternion().slerp(turn, limit / angle));
      }
      tip.copy(head).addScaledVector(dir, kind.length);
      // stopped at the limit, it stops: the speed it had into the stop is dropped, not kept to bang against it next
      // step (that rattled hair and ribbons on a fighter standing still)
      if (held) part.before.lerp(tip, 0.6);
      if (kind.hang) {
        keepOut(tip, body, radius);
        dir.copy(tip).sub(head).normalize();
        tip.copy(head).addScaledVector(dir, kind.length);
      }
      if (this.calm > 0) part.before.copy(tip);
      const swing = new THREE.Quaternion().setFromUnitVectors(modelled, dir);
      bone.quaternion.copy(parent.invert().multiply(swing.multiply(restQ)));
    }
  }
}
