// Switchable looks: alternative styles for the hit effects and the screens, kept in the browser so the
// dev rooms can flip between them and the game shows whichever was picked last.
export const LOOKS = {
  hits: {
    label: 'Hit effects',
    options: {
      ink: 'Ink: light streaks and brush splashes in the striker\'s colour',
      light: 'Light: white-hot streak bursts only, no paint',
      paint: 'Paint: multicolour brush bursts in the striker\'s three paints',
      classic: 'Classic: the original stacked sprites',
    },
  },
  splash: {
    label: 'Splash colour',
    options: {
      fighter: 'The striker\'s colour',
      ink: 'Black and red ink for everyone',
    },
  },
  faces: {
    label: 'Faces',
    options: {
      classic: 'Classic: the skin as painted',
      clean: 'Clean: broad shadows painted into the skin are evened out, so only the stage light shades the face',
    },
  },
  select: {
    label: 'Character select',
    options: {
      lineup: 'Line-up: the whole cast stands together like the cover, the picked ones step forward and their colour glows',
      silhouette: 'Shadows: black cut-outs on red paper, a 1P / 2P pointer hangs over them and glides across; picking just colours one in',
      clash: 'Face-off: two big fighters, one each side, with a thick rough line of paint between them, and a slanted roster',
      classic: 'Classic: polaroid strip',
    },
  },
  stages: {
    label: 'Stages',
    options: {
      built: 'Built: 3D sets with ground, trees and moving things, where a stage has one',
      painted: 'Painted: flat paper layers',
    },
  },
  versus: {
    label: 'Versus splash',
    options: {
      split: 'Split: diagonal clash with a torn seam and sparks',
      classic: 'Classic: halves slide in',
    },
  },
  grit: {
    label: 'Paint grit',
    options: {
      gritty: 'Gritty: splashes and brush bands wear thin in patches, scratch and pit like real paint',
      clean: 'Clean: flat shapes with a solid ink edge',
    },
  },
  fighters: {
    label: 'Fighter look',
    options: {
      original: 'Original: smooth 3D animation with the usual ink and toon shading',
      inked: 'Inked: bold ink lines and comic shading, a hard shadow edge with halftone dots',
      sprite: 'Sprite-like: poses step frame by frame like hand-drawn sprites, held on threes',
      both: 'Both: inked and sprite-like together',
    },
  },
  fidgets: {
    label: 'Idle fidgets',
    options: {
      on: 'On: left standing apart, each fighter fidgets in character and pulls a face to suit the fight',
      off: 'Off: the plain fighting idle',
    },
  },
} as const;

export type LookId = keyof typeof LOOKS;
type Choice<K extends LookId> = keyof (typeof LOOKS)[K]['options'];

const STORE = 'oub.looks';
const picks: Partial<Record<LookId, string>> = (() => {
  try { return JSON.parse(localStorage.getItem(STORE) ?? '{}'); } catch { return {}; }
})();

/** The picked option, or the first one listed. A `?hits=paint` style query wins, for quick links. */
export function look<K extends LookId>(id: K): Choice<K> {
  const query = new URLSearchParams(location.search).get(id);
  const options = Object.keys(LOOKS[id].options);
  const pick = query && options.includes(query) ? query : picks[id] && options.includes(picks[id]!) ? picks[id]! : options[0];
  return pick as Choice<K>;
}

export function setLook(id: LookId, option: string) {
  picks[id] = option;
  localStorage.setItem(STORE, JSON.stringify(picks));
  window.dispatchEvent(new CustomEvent('looks'));
}

/** A row of buttons for one look, for any dev panel. */
export function lookPicker(id: LookId, onChange?: () => void) {
  const box = document.createElement('div');
  box.className = 'row';
  const title = document.createElement('h2');
  title.textContent = LOOKS[id].label;
  const draw = () => {
    box.replaceChildren(title, ...Object.entries(LOOKS[id].options).map(([key, text]) => {
      const b = document.createElement('button');
      b.className = 'tab' + (look(id) === key ? ' on' : '');
      b.textContent = key;
      b.title = text;
      b.onclick = () => { setLook(id, key); draw(); onChange?.(); };
      return b;
    }));
  };
  draw();
  return box;
}
