// Game pads: up to two, one for each player. In a fight the sim reads them straight (keys.ts); everywhere else a
// press is turned into the key that player would have pressed, so every menu works with a pad as it does with keys.
// The labels on screen follow whatever was used last: the keyboard, an Xbox-style pad or a PlayStation pad.

export type Device = 'keys' | 'xbox' | 'ps';
export type Action = 'light' | 'heavy' | 'special' | 'throw' | 'max' | 'jump' | 'crouch' | 'walk' | 'pause' | 'yes' | 'back' | 'next' | 'moves' | 'lesson';

let device: Device = 'keys';
const watchers: (() => void)[] = [];
/** The device the labels are drawn for. */
export const currentDevice = () => device;
/** Called whenever the player switches between the keyboard and a pad, so a screen can redraw its labels. */
export const onDevice = (f: () => void) => watchers.push(f);
function use(d: Device) {
  if (d === device) return;
  device = d;
  document.documentElement.dataset.device = d;
  watchers.forEach((f) => f());
}
window.addEventListener('keydown', (e) => { if (e.isTrusted) use('keys'); });

/** A DualShock or DualSense says so in its id (Sony's vendor id is 054c); anything else is labelled as an Xbox pad. */
export const padStyle = (id: string): Device => (/054c|sony|playstation|dualshock|dualsense|wireless controller/i.test(id) ? 'ps' : 'xbox');

/** The pads plugged in, in the order they were connected: the first is player one's. */
export const pads = () => [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected);

const KEY: Record<Action, string> = {
  light: 'J', heavy: 'K', special: 'L', throw: 'U', max: 'I', jump: 'W', crouch: 'S', walk: 'A D', pause: 'Esc', yes: 'J', back: 'Esc', next: 'N', moves: 'H', lesson: 'T',
};
const XBOX: Record<Action, string> = {
  light: 'X', heavy: 'Y', special: 'B', throw: 'RB', max: 'A', jump: '↑', crouch: '↓', walk: '← →', pause: '☰', yes: 'A', back: 'B', next: '⧉', moves: 'LB', lesson: 'LT',
};
const PS: Record<Action, string> = {
  light: '□', heavy: '△', special: '○', throw: 'R1', max: '✕', jump: '↑', crouch: '↓', walk: '← →', pause: 'OPTIONS', yes: '✕', back: '○', next: 'SHARE', moves: 'L1', lesson: 'L2',
};

/** The label for one action on the device in use, as a key cap, coloured like the button on a pad. */
export function glyph(action: Action, on: Device = device) {
  const text = (on === 'keys' ? KEY : on === 'ps' ? PS : XBOX)[action];
  return text.split(' ').map((t) => ARROW[t] !== undefined ? arrow(t) : `<kbd class="cap ${on} ${on}-${btnClass(t)}">${t}</kbd>`).join('');
}
/** A direction as a bold drawn arrow on a light cap, not a thin arrow character that is lost on the page. */
const ARROW: Record<string, number> = { '↑': 0, '→': 90, '↓': 180, '←': 270 };
const arrow = (t: string) =>
  `<kbd class="cap arrow" aria-label="${t}"><svg viewBox="0 0 24 24" style="transform:rotate(${ARROW[t]}deg)"><path d="M12 2 L22 13 H15.5 V22 H8.5 V13 H2 Z"/></svg></kbd>`;
const btnClass = (t: string) => ({ X: 'x', Y: 'y', B: 'b', A: 'a', '□': 'x', '△': 'y', '○': 'b', '✕': 'a' } as Record<string, string>)[t] ?? 'plain';

/** A move's command, written as the keyboard letters it is stored in (L special, K heavy, down), in the labels
 *  of the device in use. */
export function command(text: string, on: Device = device) {
  return text.replace(/forward/g, arrow('→')).replace(/back/g, arrow('←'))
    .replace(/down/g, glyph('crouch', on)).replace(/\bL\b/g, glyph('special', on)).replace(/\bK\b/g, glyph('heavy', on)).replace(/\bJ\b/g, glyph('light', on));
}

// ---------- pads in the menus ----------
/** What a pad press means on the screen showing: a menu, or a fight where only Start (and, while they talk, A) count. */
export type PadMode = 'menu' | 'fight' | 'intro' | 'lessons';

const DIRS: [number, string, string][] = [[12, 'KeyW', 'ArrowUp'], [13, 'KeyS', 'ArrowDown'], [14, 'KeyA', 'ArrowLeft'], [15, 'KeyD', 'ArrowRight']];
const down = new Map<string, number>();          // key code -> when it went down (for the menu repeat)

function send(code: string, type: 'keydown' | 'keyup', repeat = false) {
  window.dispatchEvent(new KeyboardEvent(type, { code, key: code, repeat, bubbles: true }));
}

/** Once a frame: pad presses become key presses for the screen showing, and the labels follow the last device used. */
export function pollPads(mode: PadMode) {
  const now = performance.now();
  const want = new Set<string>();
  pads().slice(0, 2).forEach((p, player) => {
    const pressed = (b: number) => !!p.buttons[b]?.pressed;
    if (p.buttons.some((b) => b.pressed) || Math.abs(p.axes[0] ?? 0) > 0.5 || Math.abs(p.axes[1] ?? 0) > 0.5) use(padStyle(p.id));
    if (pressed(9)) want.add('Escape');
    if (mode === 'fight') return;
    if (mode === 'intro') { if (pressed(0)) want.add(player ? 'Numpad1' : 'KeyJ'); return; }
    if (mode === 'lessons') {
      if (player) return;
      for (const [b, code] of [[8, 'KeyN'], [4, 'KeyH'], [6, 'KeyT']] as const) if (pressed(b)) want.add(code);
      return;
    }
    for (const [b, one, two] of DIRS) {
      const stick = b === 12 ? p.axes[1] < -0.55 : b === 13 ? p.axes[1] > 0.55 : b === 14 ? p.axes[0] < -0.55 : p.axes[0] > 0.55;
      if (pressed(b) || stick) want.add(player ? two : one);
    }
    if (pressed(0)) want.add(player ? 'Numpad1' : 'KeyJ');
    if (pressed(1)) want.add('Escape');
    if (pressed(8)) want.add('KeyN');
  });
  for (const code of want) {
    const since = down.get(code);
    if (since === undefined) { down.set(code, now); send(code, 'keydown'); }
    else if (/Key[WSAD]|Arrow/.test(code) && now - since > 380) { down.set(code, now - 230); send(code, 'keydown', true); }   // held: repeats
  }
  for (const code of [...down.keys()]) if (!want.has(code)) { down.delete(code); send(code, 'keyup'); }
}
