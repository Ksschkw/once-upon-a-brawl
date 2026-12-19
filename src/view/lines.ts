// Everything the fighters say: the words, the moment they are for and the recording of them. The balloon, the result page
// and the voice all read from here, so what is written is always what is heard. The full script is docs/LINES.md.
import type { CharId } from '../sim/moves';

/** The moment a line is for. `to`: meeting a certain rival. `over`: beating a certain rival. `comedy`: having landed a big one.
 *  `mirror`: turning a blow back. `low`: nearly beaten. */
export type When = 'open' | 'to' | 'over' | 'win' | 'special' | 'comedy' | 'mirror' | 'low' | 'super' | 'ultra' | 'hurt' | 'ko' | 'grunt';

export interface Line {
  id: string;
  when: When;
  /** As written in a balloon. The Duckling's are turned into quacks before anyone sees them. */
  text: string;
  /** Only to, or over, this one. */
  vs?: CharId;
  /** Only on these moves; without it, on any special. */
  moves?: string[];
  /** The recording, when it isn't called by the line's own id. */
  file?: string;
  /** A shout or a yelp, not a sentence: it may come as often as it likes. */
  cry?: true;
  /** Not recorded yet: shown in a balloon where one must be shown, never picked over a line that can be heard. */
  unrecorded?: true;
}

export const LINES: Record<CharId, Line[]> = {
  goldilocks: [
    { id: 'g5', when: 'open', text: 'Oh, sorry. Did that hurt, eh?', file: 'taunt' },
    { id: 'g8', when: 'open', text: 'Somebody’s been standing in my spot.' },
    { id: 'g9', when: 'open', text: 'Let’s see if you’re just right!' },
    { id: 'g10', when: 'open', text: 'I’ve broken better chairs than you!' },
    { id: 'g11', when: 'to', text: 'Nice hood. Red really isn’t your colour.', vs: 'redhood' },
    { id: 'g12', when: 'to', text: 'You’re in my bed again.', vs: 'star' },
    { id: 'g13', when: 'to', text: 'Shouldn’t you be in bed?', vs: 'pan' },
    { id: 'g14', when: 'to', text: 'Seven little beds? I’ve tried them all.', vs: 'snowwhite' },
    { id: 'g15', when: 'to', text: 'Wait, YOU break into houses too?', vs: 'santa' },
    { id: 'g16', when: 'over', text: 'Too slow, too loud. Next time, try just right.', vs: 'redhood' },
    { id: 'g17', when: 'over', text: 'Tell the seven thanks for the beds!', vs: 'snowwhite' },
    { id: 'g7', when: 'win', text: 'Good game. Wanna grab some breakfast after?', file: 'win' },
    { id: 'g21', when: 'win', text: 'Sorry! Sorry. Not sorry.' },
    { id: 'g3b', when: 'special', text: 'Papa! MUSH!', moves: ['63214S'] },
    { id: 'g3a', when: 'special', text: 'Right on the nose!', moves: ['236S'] },
    { id: 'g18', when: 'special', text: 'Mama! They started it!', moves: ['22S'] },
    { id: 'g19', when: 'special', text: 'Go get ’em, little guy!', moves: ['22H'] },
    { id: 'g2', when: 'comedy', text: 'Oof! Hope that wasn’t too bearable for you.', file: 'comedy' },
    { id: 'g20', when: 'low', text: 'Okay. Now I’m TOO hot.' },
    { id: 'g4', when: 'super', text: 'Hope you’re hungry. Porridge storm!', file: 'super' },
    { id: 'g1', when: 'ultra', text: 'Too hot. Too cold. JUST! RIGHT!' },
    { id: 'g6', when: 'ko', text: 'Oh no, my porridge.', file: 'ko' },
    { id: 'grunt', when: 'grunt', text: '', cry: true },
    { id: 'grunt_2', when: 'grunt', text: '', cry: true },
    { id: 'hurt', when: 'hurt', text: '', cry: true },
    { id: 'hurt_2', when: 'hurt', text: '', cry: true },
  ],
  snowwhite: [
    { id: 'q5', when: 'open', text: 'Mind your manners, darling. That footwork is dreadfully uncivilised.', file: 'taunt' },
    { id: 'q8', when: 'open', text: 'The mirror says I’m the fairest. It never said nicest.' },
    { id: 'q9', when: 'open', text: 'Seven miners taught me how to swing.' },
    { id: 'q10', when: 'open', text: 'One bite. That’s all you get.' },
    { id: 'q11', when: 'to', text: 'So YOU’RE the one eating our porridge.', vs: 'goldilocks' },
    { id: 'q12', when: 'to', text: 'Apple?', vs: 'redhood' },
    { id: 'q13', when: 'to', text: 'Come down here and fight!', vs: 'pan' },
    { id: 'q14', when: 'to', text: 'Another princess asleep on the job.', vs: 'star' },
    { id: 'q15', when: 'to', text: 'The mirror says you’re beautiful. I checked twice.', vs: 'duckling' },
    { id: 'q16', when: 'over', text: 'That was OUR porridge.', vs: 'goldilocks' },
    { id: 'q17', when: 'over', text: 'Sleep it off, darling.', vs: 'star' },
    { id: 'q7', when: 'win', text: 'Clean, efficient, and utterly composed. Cheerio, darling.', file: 'win' },
    { id: 'q21', when: 'win', text: 'Well? Say it.' },
    { id: 'q2', when: 'special', text: 'Step back, love. Mind the iron.', file: 'special' },
    { id: 'q19', when: 'special', text: 'Heigh-ho, boys!', moves: ['22H'] },
    { id: 'q18', when: 'mirror', text: 'How unbecoming!' },
    { id: 'q1', when: 'comedy', text: 'Good grief. You fight like a damp crumpet. Off to tea with you.', file: 'comedy' },
    { id: 'q20', when: 'low', text: 'I have been POISONED by better than you.' },
    { id: 'q3', when: 'super', text: 'One tiny bite, darling, and it’s curtains.', file: 'super' },
    { id: 'q4', when: 'ultra', text: 'Right then. Rest in pieces.', file: 'ultra' },
    { id: 'q6', when: 'ko', text: 'Bloody hell!', file: 'ko' },
    { id: 'grunt', when: 'grunt', text: '', cry: true },
    { id: 'grunt_2', when: 'grunt', text: '', cry: true },
    { id: 'hurt', when: 'hurt', text: '', cry: true },
    { id: 'hurt_2', when: 'hurt', text: '', cry: true },
  ],
  pan: [
    { id: 'p5', when: 'open', text: 'Too slow. Catch me if you can.', file: 'taunt' },
    { id: 'p8', when: 'open', text: 'Second star to the right, then straight through YOU!' },
    { id: 'p10', when: 'open', text: 'Ooh, are you a pirate? PLEASE be a pirate.' },
    { id: 'p21', when: 'open', text: 'You look funny from up here!' },
    { id: 'p11', when: 'to', text: 'Bedtime’s for grown-ups!', vs: 'goldilocks' },
    { id: 'p12', when: 'to', text: 'Make me!', vs: 'snowwhite' },
    { id: 'p13', when: 'to', text: 'A wolf? I beat a crocodile with a clock inside!', vs: 'redhood' },
    { id: 'p14', when: 'to', text: 'Wake up! It’s adventure time!', vs: 'star' },
    { id: 'p15', when: 'to', text: 'Did you get my letter?', vs: 'santa' },
    { id: 'p16', when: 'over', text: 'Sleep tight! I won’t!', vs: 'star' },
    { id: 'p17', when: 'over', text: 'The wolf never caught you? I did!', vs: 'redhood' },
    { id: 'p7', when: 'win', text: 'Now, that was a game. Rematch?', file: 'win' },
    { id: 'p20', when: 'win', text: 'You fight like somebody with a JOB.' },
    { id: 'p2b', when: 'special', text: 'Go get ’em, Tink!', moves: ['63214S'] },
    { id: 'p2a', when: 'special', text: 'Coming in hot!', moves: ['6S'] },
    { id: 'p18', when: 'special', text: 'Er-er-er-ERRRR!', moves: ['22S'] },
    { id: 'p1', when: 'comedy', text: 'You’re never, never landing a hit on me.', file: 'comedy' },
    { id: 'p19', when: 'low', text: 'Okay. Okay! NOW it’s fun.' },
    { id: 'p3', when: 'super', text: 'Forget the rules, never grow up!', file: 'super' },
    { id: 'p4', when: 'ultra', text: 'Straight on till morning. Second star to the right!', file: 'ultra' },
    { id: 'p6', when: 'ko', text: 'Wait, I wasn’t ready.', file: 'ko' },
    { id: 'grunt', when: 'grunt', text: '', cry: true },
    { id: 'grunt_2', when: 'grunt', text: '', cry: true },
    { id: 'p22a', when: 'hurt', text: '', cry: true },
    { id: 'p22b', when: 'hurt', text: '', cry: true },
    { id: 'p22c', when: 'hurt', text: '', cry: true },
    { id: 'p22d', when: 'hurt', text: '', cry: true },
  ],
  redhood: [
    { id: 'r1', when: 'open', text: 'Da, da. You talk very loud. Come. We fix that.' },
    { id: 'r9', when: 'open', text: 'What big hands I have. Is not question.' },
    { id: 'r10', when: 'open', text: 'I walk through worse woods than you. At night. For bread.' },
    { id: 'r11', when: 'open', text: 'Stay on path. This one is MINE.' },
    { id: 'r21', when: 'open', text: 'In my village, we wrestle bear before breakfast. You are… snack.' },
    { id: 'r12', when: 'to', text: 'You break into houses. I hunt things that do this.', vs: 'goldilocks' },
    { id: 'r13', when: 'to', text: 'Not from you.', vs: 'snowwhite' },
    { id: 'r14', when: 'to', text: 'Then you know how story ends. Tick. Tock.', vs: 'pan' },
    { id: 'r15', when: 'to', text: 'Grandma say, never wake sleeping beauty. Grandma is not here.', vs: 'star' },
    { id: 'r16', when: 'to', text: 'Funny. I look for you also. With basket. Of KNIVES.', vs: 'wolf' },
    { id: 'r17', when: 'to', text: 'You trade whole cow… for BEANS?', vs: 'jack' },
    { id: 'r18', when: 'over', text: 'Go home, Peter. Grow up. Little bit.', vs: 'pan' },
    { id: 'r19', when: 'over', text: 'Stay out of other people’s houses.', vs: 'goldilocks' },
    { id: 'r20', when: 'over', text: 'Will make very nice rug.', vs: 'wolf' },
    { id: 'r8', when: 'win', text: 'Poka, little wolf. Next time, stay on path.' },
    { id: 'r25', when: 'win', text: 'I am late. Soup is getting cold.' },
    { id: 'r2', when: 'special', text: 'Out of my way!', moves: ['236S', '6S', '22L'] },
    { id: 'r22', when: 'special', text: 'Sit. DOWN!', moves: ['63214S'] },
    { id: 'r23', when: 'special', text: 'Special delivery!', moves: ['2S', '22S', '22H', '5S'] },
    { id: 'r5', when: 'comedy', text: 'In my village, babushka hits harder than you.' },
    { id: 'r24', when: 'low', text: 'GOOD! Now I am awake!' },
    { id: 'r3', when: 'super', text: 'HUNTER! Tear them apart!' },
    { id: 'r4', when: 'ultra', text: 'Look closer, little rabbit. What big TEETH I have!' },
    { id: 'r6', when: 'hurt', text: 'Ha! Hit harder!' },
    { id: 'r7', when: 'ko', text: 'Nyet… not… finished…' },
    { id: 'r26a', when: 'grunt', text: 'DA!', cry: true },
    { id: 'r26b', when: 'grunt', text: 'Hyah!', cry: true },
    { id: 'r26c', when: 'grunt', text: 'RAAH!', cry: true },
  ],
  star: [
    { id: 'b4', when: 'open', text: 'Five more minutes.', file: 'taunt' },
    { id: 'b8', when: 'open', text: 'Mm… five more minutes. Then you’re done.' },
    { id: 'b9', when: 'open', text: 'A hundred years… and I’m STILL tired.' },
    { id: 'b10', when: 'open', text: 'You woke me up.' },
    { id: 'b21', when: 'open', text: 'Can we do this… next century?' },
    { id: 'b11', when: 'to', text: 'It was just right. Go ’way.', vs: 'goldilocks' },
    { id: 'b12', when: 'to', text: 'At least nobody had to poison me.', vs: 'snowwhite' },
    { id: 'b13', when: 'to', text: 'Shhh. Some of us are trying to sleep.', vs: 'pan' },
    { id: 'b14', when: 'to', text: 'Your grandma was right.', vs: 'redhood' },
    { id: 'b15', when: 'over', text: 'Lights out, little boy.', vs: 'pan' },
    { id: 'b16', when: 'over', text: 'Kiss your mirror goodnight.', vs: 'snowwhite' },
    { id: 'b7', when: 'win', text: 'Wait, did I win? Cool.', file: 'win' },
    { id: 'b20', when: 'win', text: 'Somebody… get the lights…' },
    { id: 'b1', when: 'special', text: 'Mm… wha?… ’m awake…', moves: ['6S', '5S', '4S', '22L'] },
    { id: 'b17', when: 'special', text: 'Huh…? …zzz.', moves: ['2S'] },
    { id: 'b18', when: 'special', text: 'Here… you look tired…', moves: ['236S'] },
    { id: 'b5', when: 'comedy', text: 'I literally beat you in my sleep.', file: 'comedy' },
    { id: 'b19', when: 'low', text: 'I am going to be so GRUMPY.' },
    { id: 'b2', when: 'super', text: 'Sweet dreams.', file: 'super' },
    { id: 'b3', when: 'ultra', text: 'Good night. For a hundred years.', file: 'ultra' },
    { id: 'b6', when: 'ko', text: 'Finally… bedtime.', file: 'ko' },
    { id: 'grunt', when: 'grunt', text: '', cry: true },
    { id: 'grunt_2', when: 'grunt', text: '', cry: true },
    { id: 'hurt', when: 'hurt', text: '', cry: true },
    { id: 'hurt_2', when: 'hurt', text: '', cry: true },
  ],
  wolf: [
    { id: 'w1', when: 'open', text: 'Now, now. What chapter were we on?' },
    { id: 'w7', when: 'open', text: 'I’ll huff, and I’ll puff, and you know the rest.' },
    { id: 'w8', when: 'open', text: 'What big fists I have. All the better to flatten you.' },
    { id: 'w9', when: 'open', text: 'Three pigs. A girl. Now you. I’m STILL hungry.' },
    { id: 'w15', when: 'open', text: 'Let me put my glasses on. Oh. Oh, you poor thing.' },
    { id: 'w10', when: 'to', text: 'You. Do you know how long it took to grow that fur back?', vs: 'redhood' },
    { id: 'w11', when: 'to', text: 'Wood. I shall be picking splinters for a week.', vs: 'pinocchio' },
    { id: 'w12', when: 'to', text: 'I’ll blow your beanstalk down.', vs: 'jack' },
    { id: 'w13', when: 'over', text: 'Grandmother put up more of a fight.', vs: 'redhood' },
    { id: 'w6', when: 'win', text: 'A lovely story. Truly. Same time tomorrow?' },
    { id: 'w20', when: 'win', text: 'And they all lived… well. I did.' },
    { id: 'w2', when: 'special', text: 'My, my. What a fragile little house.', moves: ['22S'] },
    { id: 'w16', when: 'special', text: 'Just a nibble!', moves: ['63214S'] },
    { id: 'w4', when: 'comedy', text: 'Huffing? Leave that to the professionals.' },
    { id: 'w19', when: 'low', text: 'That is QUITE enough reading.' },
    { id: 'w3', when: 'super', text: 'I’ll huff… AND I’LL PUFF!' },
    { id: 'w14', when: 'ultra', text: 'Chapter three. THE BRICK HOUSE!' },
    { id: 'w17', when: 'hurt', text: 'My word!' },
    { id: 'w18', when: 'hurt', text: '…You did not hear that.' },
    { id: 'w5', when: 'ko', text: 'Oh dear… my glasses…' },
    { id: 'w21a', when: 'grunt', text: 'Rrah!', cry: true },
    { id: 'w21b', when: 'grunt', text: 'Hah!', cry: true },
    { id: 'w21c', when: 'grunt', text: 'RAH!', cry: true },
  ],
  pinocchio: [
    { id: 't5', when: 'open', text: 'Statement: You are losing.', file: 'taunt' },
    { id: 't7', when: 'open', text: 'Greetings. I am one hundred percent real boy. Ignore the hinges.' },
    { id: 't8', when: 'open', text: 'I never lie. That was the wind.' },
    { id: 't9', when: 'open', text: 'No strings on me. None. Do not look.' },
    { id: 't10', when: 'to', text: 'Warning. This unit is not food.', vs: 'wolf' },
    { id: 't11', when: 'to', text: 'We both started off as something else.', vs: 'duckling' },
    { id: 't12', when: 'over', text: 'Told you. Real boy. Not stick house.', vs: 'wolf' },
    { id: 't6', when: 'win', text: 'Analysis complete. I am a real fighter.', file: 'win' },
    { id: 't17', when: 'win', text: 'You fought well. You did not.' },
    { id: 't4', when: 'special', text: 'Deception engaged. Nose lance.', file: 'special', moves: ['236S'] },
    { id: 't15', when: 'special', text: 'Fist. Detached. On purpose.', moves: ['6S'] },
    { id: 't1', when: 'comedy', text: 'No strings attached. Literally, I cut them.', file: 'comedy' },
    { id: 't16', when: 'low', text: 'I am… not… afraid.' },
    { id: 't13', when: 'super', text: 'Lie one. Lie two. Lie three. Launching.' },
    { id: 't14', when: 'ultra', text: 'I’m REAL! …Never mind.' },
    { id: 't2', when: 'hurt', text: 'Damage registered. Error.', file: 'hurt' },
    { id: 't3', when: 'ko', text: 'System shutting down.', file: 'ko' },
  ],
  santa: [
    { id: 's1', when: 'open', text: 'You’re on the list, kid. The BAD one.' },
    { id: 's2', when: 'open', text: 'Ho! Ho! No.' },
    { id: 's3', when: 'open', text: 'One night off a year. And I spend it on YOU.' },
    { id: 's8', when: 'open', text: 'Milk. Cookies. MUSCLE.' },
    { id: 's4', when: 'to', text: 'Breaking in. Eating porridge. Tsk tsk, Goldie. Coal!', vs: 'goldilocks' },
    { id: 's5', when: 'to', text: 'Never grew up, huh? Forty years of toy trains, kid. You OWE me.', vs: 'pan' },
    { id: 's6', when: 'over', text: 'Coal. LOTS of coal.', vs: 'goldilocks' },
    { id: 's7', when: 'win', text: 'HO! HO! HO! Clean this up.' },
    { id: 's18', when: 'win', text: 'Back to bed. Eleven months and change.' },
    { id: 's9', when: 'special', text: 'Special delivery!', moves: ['236S', '22S'] },
    { id: 's10', when: 'special', text: 'COMING DOWN!', moves: ['6S', '63214S', '22H'] },
    { id: 's13', when: 'comedy', text: 'Batteries not included!' },
    { id: 's14', when: 'comedy', text: 'No returns!' },
    { id: 's20', when: 'comedy', text: 'HO! HO! HO!' },
    { id: 's16', when: 'low', text: 'Right. The beard is coming OFF.' },
    { id: 's11', when: 'super', text: 'Naughty… naughty… NAUGHTY!' },
    { id: 's12', when: 'ultra', text: 'Silent night… NOT TONIGHT!' },
    { id: 's15a', when: 'hurt', text: 'Oof! My cookies!' },
    { id: 's15b', when: 'hurt', text: 'HEY! I know where you LIVE!' },
    { id: 's17', when: 'ko', text: 'Tell the elves… they’re on their own…' },
    { id: 's19a', when: 'grunt', text: 'HO!', cry: true },
    { id: 's19b', when: 'grunt', text: 'Hup!', cry: true },
    { id: 's19c', when: 'grunt', text: 'HRRGH!', cry: true },
  ],
  jack: [
    { id: 'j1', when: 'open', text: 'Jack hit hard. You… fall down.' },
    { id: 'j7', when: 'open', text: 'Fee. Fi. Fo… Jack forget.' },
    { id: 'j8', when: 'open', text: 'Jack sell cow. Get beans. Jack VERY smart.' },
    { id: 'j9', when: 'open', text: 'You small giant… or big small man?' },
    { id: 'j19', when: 'open', text: 'Why you look at Jack’s beans?' },
    { id: 'j10', when: 'to', text: 'DOGGY!', vs: 'wolf' },
    { id: 'j11', when: 'to', text: 'You have hood. Jack have head.', vs: 'redhood' },
    { id: 'j12', when: 'over', text: 'Doggy broke.', vs: 'wolf' },
    { id: 'j6', when: 'win', text: 'Jack win! …What Jack win?' },
    { id: 'j18', when: 'win', text: 'Is okay. Jack have bean for you.' },
    { id: 'j2a', when: 'special', text: 'Bean go in ground.', moves: ['236S'] },
    { id: 'j2b', when: 'special', text: 'Ohhh. BIG foot coming!', moves: ['63214S'] },
    { id: 'j15', when: 'special', text: 'Ooooh. Big HAND.', moves: ['22S'] },
    { id: 'j3', when: 'comedy', text: 'Whoa. Jack did that?' },
    { id: 'j17', when: 'low', text: 'Jack… not like this game.' },
    { id: 'j13', when: 'super', text: 'GROW, BEAN! GROW!' },
    { id: 'j14', when: 'ultra', text: 'HEY! GIANT! It was HIM!' },
    { id: 'j16a', when: 'hurt', text: 'Ow.', cry: true },
    { id: 'j16b', when: 'hurt', text: '…Hey.', cry: true },
    { id: 'j5', when: 'ko', text: 'Jack… sleepy now…' },
    { id: 'j4a', when: 'grunt', text: 'Huh!', cry: true },
    { id: 'j4b', when: 'grunt', text: 'Bap!', cry: true },
    { id: 'j4c', when: 'grunt', text: 'SMASH!', cry: true },
  ],
  duckling: [
    { id: 'o1', when: 'open', text: 'They called me ugly. They’re not laughing now.', file: 'honk_1' },
    { id: 'o2', when: 'open', text: 'I grew up. You can’t say the same.', file: 'honk_2' },
    { id: 'o3', when: 'open', text: 'Quack. That means run.', file: 'honk_3' },
    { id: 'o4', when: 'to', text: 'At least yours is nicer to look at.', file: 'honk_2', vs: 'pinocchio' },
    { id: 'o5', when: 'to', text: 'Two of the fairest. Just one of us is good at it.', file: 'honk_1', vs: 'snowwhite' },
    { id: 'o6', when: 'over', text: 'Let that be a lesson in beauty.', file: 'roar_1', vs: 'pinocchio' },
    { id: 'o7', when: 'win', text: 'I was never ugly. You were just looking wrong.', file: 'roar_1' },
    { id: 'o8', when: 'win', text: 'Honk if you love winning.', file: 'roar_2' },
    { id: 'honk_1', when: 'special', text: '', cry: true },
    { id: 'honk_2', when: 'special', text: '', cry: true },
    { id: 'honk_3', when: 'special', text: '', cry: true },
    { id: 'honk_4', when: 'comedy', text: '', cry: true },
    { id: 'roar_2', when: 'low', text: '', cry: true },
    { id: 'roar_1', when: 'super', text: '', cry: true },
    { id: 'roar_3', when: 'ultra', text: '', file: 'roar_2', cry: true },
    { id: 'hurt_1', when: 'hurt', text: '', cry: true },
    { id: 'hurt_2', when: 'hurt', text: '', cry: true },
    { id: 'hurt_3', when: 'hurt', text: '', cry: true },
    { id: 'hurt_4', when: 'hurt', text: '', cry: true },
    { id: 'ko', when: 'ko', text: '', file: 'hurt_3', cry: true },
    { id: 'grunt_1', when: 'grunt', text: '', file: 'honk_3', cry: true },
    { id: 'grunt_2', when: 'grunt', text: '', file: 'hurt_1', cry: true },
  ],
};

export const clipOf = (char: CharId, line: Line) => line.unrecorded ? undefined : `audio/voices/${char}/${line.file ?? line.id}.ogg`;

const heard = new Map<string, Line[]>();
/** One of these lines, and never one again until all the others have had their turn. Lines with a recording come first. */
export function turn(char: CharId, lines: Line[], random = Math.random): Line | undefined {
  const spoken = lines.filter((l) => !l.unrecorded), from = spoken.length ? spoken : lines;
  if (!from.length) return undefined;
  const key = `${char}:${from[0]!.when}`, said = heard.get(key) ?? [];
  let left = from.filter((l) => !said.includes(l));
  if (!left.length) {                                                // all said: start over, but not with the one just heard
    const last = said[said.length - 1];
    left = from.length > 1 ? from.filter((l) => l !== last) : from;
    heard.set(key, said.filter((l) => !from.includes(l)));
  }
  const line = left[Math.floor(random() * left.length)]!;
  heard.set(key, [...(heard.get(key) ?? []), line]);
  return line;
}

/** What these two say before the fight: rivals who have words for each other trade them, strangers say their own piece. */
export function opening(a: CharId, b: CharId): [Line, Line] {
  const to = (x: CharId, y: CharId) => LINES[x].find((l) => l.when === 'to' && l.vs === y);
  const mine = to(a, b), theirs = to(b, a);
  if (mine && theirs) return [mine, theirs];
  const own = (x: CharId) => turn(x, LINES[x].filter((l) => l.when === 'open'))!;
  return [own(a), own(b)];
}

/** The winner's parting words: written for this loser if there are any, otherwise one of their own. */
export function winning(winner: CharId, loser: CharId): Line {
  return LINES[winner].find((l) => l.when === 'over' && l.vs === loser) ?? turn(winner, LINES[winner].filter((l) => l.when === 'win'))!;
}

/** The lines that fit this moment, and this move if there is one: the ones written for the move before the ones for any. */
export function fitting(char: CharId, when: When, move?: string): Line[] {
  const all = LINES[char].filter((l) => l.when === when && !l.unrecorded);
  const exact = move ? all.filter((l) => l.moves?.includes(move)) : [];
  return exact.length ? exact : all.filter((l) => !l.moves);
}
