// The controls card in the pause sheet and the lesson room: key caps for the keyboard, or the pad itself with a
// label on each button for what it does, drawn for whichever device was used last.
import { asset } from '../assets';
import { Action, currentDevice, glyph } from '../pads';

/** Where each button sits on the pad drawing (512 x 361) and what it does. The buttons get their own mark drawn on
 *  them (letter or shape, in the pad's colours), and a legend down the side says what each does; the sticks and the
 *  d-pad have a label on a line. */
const BUTTONS: [number, number, number, Action, string][] = [
  [400, 24, 13, 'throw', 'Throw'],
  [382, 80, 15, 'heavy', 'Heavy'],
  [348, 113, 15, 'light', 'Light'],
  [418, 113, 15, 'special', 'Special'],
  [382, 148, 15, 'max', 'MAX mode (2 bars)'],
  [293, 115, 11, 'pause', 'Pause'],
  [215, 115, 11, 'next', 'Next lesson'],
  [112, 24, 13, 'moves', 'Move list'],
];
const STICKS: [number, number, number, string][] = [[115, 110, 80, 'Move, jump, crouch'], [190, 195, 190, 'Move (d-pad)']];
const INK: Record<string, string> = { a: '#3fae49', b: '#d8323c', x: '#2f6fd8', y: '#e8b020' };

/** The pad drawing with its buttons marked in their own colours, a legend that matches them, and the sticks labelled.
 *  The pad is drawn small and the words large: the whole card is scaled to fit the sheet, so text sized for the
 *  drawing came out tiny on screen. */
function padMap(lessons: boolean) {
  const on = currentDevice() === 'ps' ? 'ps' : 'xbox';
  const K = 0.78, W = 512 * K, H = 361 * K, M = 370, LEG = 440, ROW = 58;
  const buttons = BUTTONS.filter((b) => lessons || (b[3] !== 'next' && b[3] !== 'moves'));
  const tall = Math.max(H, buttons.length * ROW + 10);
  const top = (tall - H) / 2;                                    // the pad sits level with the middle of the legend
  const at = (x: number, y: number) => [x * K, top + y * K] as const;
  const marks = buttons.map(([bx, by, r, action]) => {
    const cap = glyph(action, on).match(/class="cap [^"]*-(\w+)">([^<]*)</)!;
    const [kind, text] = [cap[1], cap[2]];
    const [x, y] = at(bx, by), rr = r * K * 1.55;
    const fill = on === 'xbox' && INK[kind] ? INK[kind] : '#2a2230', colour = on === 'ps' && INK[kind] ? { a: '#8fb6ff', b: '#ff6f7a', x: '#f49ad8', y: '#5fe0c0' }[kind] : kind === 'y' ? '#120a10' : '#fff';
    return `<circle cx="${x}" cy="${y}" r="${rr}" fill="${fill}"/><text x="${x}" y="${y}" fill="${colour}" font-size="${(text.length > 2 ? 7 : text.length > 1 ? 10 : 15) * K * 1.55}">${text}</text>`;
  }).join('');
  const rowY = (i: number) => 5 + i * ROW + ROW / 2;
  const sticks = STICKS.map(([sx, sy, ly], i) => {
    const [x, y] = at(sx, sy), ty = top + ly * K + (i ? 24 : -24);
    return `<path d="M${x},${y} L${x - 22},${y} L-14,${ty}"/>` +
      `<foreignObject x="${-M - 6}" y="${ty - 25}" width="${M - 8}" height="50"><div class="spot l"><span>${STICKS[i][3]}</span></div></foreignObject>`;
  }).join('');
  const legend = buttons.map(([, , , action, what], i) =>
    `<foreignObject x="${W + 26}" y="${rowY(i) - 25}" width="${LEG}" height="50"><div class="spot r">${glyph(action, on)}<span>${what}</span></div></foreignObject>`).join('');
  return `<div class="pad-map"><svg viewBox="${-M - 12} -4 ${W + M + LEG + 46} ${tall + 8}">
    <image href="${asset('ui/controller.png')}" y="${top}" width="${W}" height="${H}"/><g class="marks">${marks}</g><g class="leads">${sticks}</g>${legend}</svg>
    <p>Hold away from your rival to block. Tap forward twice to dash.</p></div>`;
}

/** The keyboard's keys and what they do. */
function keyList(lessons: boolean) {
  const keys: [string, string][] = [['<kbd>A</kbd><kbd>D</kbd>', 'Walk; tap twice to dash'], ['<kbd>W</kbd>', 'Jump'], ['<kbd>S</kbd>', 'Crouch'], ['<kbd>J</kbd>', 'Light'],
    ['<kbd>K</kbd>', 'Heavy'], ['<kbd>L</kbd>', 'Special'], ['<kbd>U</kbd>', 'Throw'], ['<kbd>I</kbd>', 'MAX mode (2 bars)'],
    ...(lessons ? [['<kbd>N</kbd>', 'Next lesson'], ['<kbd>T</kbd>', 'Lesson card on or off'], ['<kbd>H</kbd>', 'Move list']] as [string, string][] : []), ['<kbd>Esc</kbd>', lessons ? 'Menu' : 'Back to the fight']];
  return `<dl>${keys.map(([k, what]) => `<dt>${k}</dt><dd>${what}</dd>`).join('')}</dl>`;
}

/** The controls for the device in use: keys, or the pad drawing. */
export const controls = (lessons = false) => (currentDevice() === 'keys' ? keyList(lessons) : padMap(lessons));
