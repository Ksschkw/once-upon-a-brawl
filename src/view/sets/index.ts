// The built sets, one per stage as they are made. A stage without one, or with the painted look picked,
// keeps its painted paper layers.
import type { PaintedId } from '../stages';
import { look } from '../looks';
import type { Scenery } from './kit';
import { Wolfwood } from './wolfwood';
import { QueensHall } from './queenshall';
import { BearsCottage } from './cottage';
import { Lagoon } from './lagoon';

const MAKERS: Partial<Record<PaintedId, () => Scenery>> = {
  wood: () => new Wolfwood(),
  hall: () => new QueensHall(),
  cottage: () => new BearsCottage(),
  lagoon: () => new Lagoon(),
};
const built = new Map<PaintedId, Scenery>();

/** The built set for a stage, made the first time it is needed; null if it has none or painted is picked. */
export function builtSet(id: PaintedId): Scenery | null {
  if (look('stages') !== 'built' || !MAKERS[id]) return null;
  let set = built.get(id);
  if (!set) built.set(id, (set = MAKERS[id]!()));
  set.reset?.();
  return set;
}
