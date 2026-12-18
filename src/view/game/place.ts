/** Where a speech balloon goes: ahead of the speaker's face, never over either fighter's head. Pure, so a preview can
 *  draw the same placement the game does. Everything in screen pixels, y down. */
export interface HeadOnScreen {
  /** the middle of the head */
  x: number; y: number;
  /** its radius on screen */
  r: number;
  /** which way the speaker faces on screen: 1 right, -1 left */
  dir: number;
}

/** Ways out from the speaker's head, in degrees above the way they face: ahead and a little up first, then
 *  higher, then level, then over the top and behind as a last resort. */
const WAYS = [28, 12, 46, 64, 0, 84, -14, 108, 130];

export function placeBalloon(me: HeadOnScreen, other: HeadOnScreen | null, rx: number, ry: number, W: number, H: number, prev = -1) {
  const heads = other ? [me, other] : [me];
  const gap = 0.014 * H;
  let best = { cx: me.x, cy: me.y, pick: 0 }, bestScore = Infinity;
  WAYS.forEach((deg, i) => {
    const a = (deg * Math.PI) / 180, ux = me.dir * Math.cos(a), uy = -Math.sin(a);
    // how far the ellipse reaches back along this way, so its rim clears the head by a gap
    const reach = (rx * ry) / Math.hypot(ry * ux, rx * uy);
    const d = me.r * 1.3 + reach + gap;
    let cx = me.x + ux * d, cy = me.y + uy * d - me.r * 0.45;       // and lifted a little: clear air between the tail and the face
    const ox = cx, oy = cy;
    cx = Math.min(W - rx - 0.02 * W, Math.max(rx + 0.02 * W, cx));
    cy = Math.min(H * 0.72, Math.max(ry + 0.02 * H, cy));
    let score = i * 0.6 + (Math.hypot(cx - ox, cy - oy) / H) * 4 + (prev === i ? -1.5 : 0);
    for (const h of heads) {
      const R = h.r * (h === me ? 1.25 : 1.4);
      const q = ((h.x - cx) / (rx + R)) ** 2 + ((h.y - cy) / (ry + R)) ** 2;
      if (q < 1) score += 100 * (1 - q) + 20;
    }
    if (score < bestScore) { bestScore = score; best = { cx, cy, pick: i }; }
  });
  return best;
}
