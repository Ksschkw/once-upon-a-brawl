// What the fighters say to each other before the first round and after the last: a line each while the camera
// opens on them, picked for the matchup when there is one, and a parting shot written for the one who lost.
import { CharId } from '../../sim/moves';
import { AURA } from '../hud';

type Pair = `${CharId}:${CharId}`;

/** Things anyone can hear from them. */
const OPENERS: Record<CharId, string[]> = {
  goldilocks: ['Somebody’s been standing in my spot.', 'Let’s see if you’re just right.', 'I’ve broken better chairs than you.'],
  snowwhite: ['The mirror says I’m the fairest. It never said nicest.', 'Seven taught me to swing. You’ll meet every one.', 'One bite. That’s all you get.'],
  pan: ['Second star to the right, then straight through you!', 'Catch me if you can. You can’t.', 'I’ll never grow up, and you’ll never land a hit.'],
  redhood: ['What big hands I have.', 'I’ve walked through worse woods than you.', 'Stay on the path. Mine.'],
  star: ['Mm… five more minutes. Then you’re done.', 'A hundred years of sleep. I am very well rested.', 'Don’t wake me. Oh. You did.'],
};

/** What one says to the other, when the two of them meet. Each pair answers the other. */
const TO: Partial<Record<Pair, string>> = {
  'goldilocks:redhood': 'Nice hood. Red really isn’t your colour.',
  'redhood:goldilocks': 'You break into houses. I hunt things that do that.',
  'goldilocks:star': 'You’re in my bed again.',
  'star:goldilocks': 'It was just right. Go away.',
  'goldilocks:pan': 'Shouldn’t you be in bed?',
  'pan:goldilocks': 'Bedtime’s for grown-ups!',
  'goldilocks:snowwhite': 'Seven little beds? I’ve tried them all.',
  'snowwhite:goldilocks': 'So you’re the one eating our porridge.',
  'snowwhite:redhood': 'Apple?',
  'redhood:snowwhite': 'Not from you.',
  'snowwhite:pan': 'Come down here and fight.',
  'pan:snowwhite': 'Make me!',
  'snowwhite:star': 'Another princess asleep on the job.',
  'star:snowwhite': 'At least nobody had to poison me.',
  'pan:redhood': 'A wolf? I beat a crocodile with a clock inside!',
  'redhood:pan': 'Then you know how this ends. Tick tock.',
  'pan:star': 'Wake up! It’s adventure time!',
  'star:pan': 'Shh. Some of us are trying to sleep.',
  'redhood:star': 'Grandma said never wake a sleeping beauty.',
  'star:redhood': 'Your grandma was right.',
};

/** What the winner says over the one who lost, when it's personal. */
const OVER: Partial<Record<Pair, string>> = {
  'goldilocks:redhood': '“Too slow, too loud. Next time, try just right.”',
  'goldilocks:snowwhite': '“Tell the seven I said thanks for the beds.”',
  'snowwhite:goldilocks': '“That was our porridge.”',
  'snowwhite:star': '“Sleep it off. The mirror will tell you who won.”',
  'pan:star': '“Sleep tight! I won’t.”',
  'pan:redhood': '“The wolf never caught you? I did!”',
  'redhood:pan': '“Go home, Peter. Grow up a little.”',
  'redhood:goldilocks': '“Stay out of other people’s houses.”',
  'star:pan': '“Lights out, little boy.”',
  'star:snowwhite': '“Kiss your mirror goodnight.”',
};

const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

/** The parting line for the result screen: written for this loser if there is one, otherwise the winner's own. */
export function parting(winner: CharId, loser: CharId, own: string) {
  return (winner !== loser && OVER[`${winner}:${loser}`]) || own;
}

/** The two speech balloons over the opening shot. */
export class Banter {
  private bubbles: HTMLElement[] = [];
  private lines: [string, string] = ['', ''];

  /** Picks the lines for this matchup: a pair that knows each other trade barbs, strangers say their own piece. */
  begin(a: CharId, b: CharId) {
    this.end();
    const known = a !== b && TO[`${a}:${b}`] && TO[`${b}:${a}`];
    this.lines = known ? [TO[`${a}:${b}`]!, TO[`${b}:${a}`]!] : [pick(OPENERS[a]), pick(OPENERS[b])];
    this.who = [a, b];
    this.told = [false, false];
  }
  private who: [CharId, CharId] = ['goldilocks', 'goldilocks'];

  private told = [false, false];
  /** Whether this side has had their balloon this opening. */
  said(side: 0 | 1) { return this.told[side]; }

  /** One speaker's balloon; the other one's goes, so they take turns. */
  say(side: 0 | 1) {
    this.bubbles[side]?.remove();
    this.told[side] = true;
    const other = this.bubbles[1 - side];
    if (other) { other.classList.add('gone'); setTimeout(() => other.remove(), 250); delete this.bubbles[1 - side]; }
    const node = document.createElement('div');
    node.className = `speech p${side + 1}`;
    node.style.setProperty('--aura', AURA[this.who[side]]);
    node.textContent = this.lines[side];
    document.body.append(node);
    this.bubbles[side] = node;
  }

  /** Takes the balloons away. */
  end() {
    for (const node of this.bubbles) {
      if (!node) continue;
      node.classList.add('gone');
      setTimeout(() => node.remove(), 250);
    }
    this.bubbles = [];
  }
}
