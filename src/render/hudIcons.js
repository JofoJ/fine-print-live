// The small pictures in the band along the bottom of the HUD: the five stats and what is
// counted. 12x12 pixel grids in the skill icons' colours, with no ground of their own: an
// ink line is drawn round each, so that it reads over any floor.

import { ICON_PALETTE } from './skillIcons.js';

const SIZE = 12;
export const HUD_ICON_SIZE = SIZE + 2; // with the line round it

const ART = Object.freeze({
  brawn: ['............', '..ee.ee.ee..', '.ewweewweww.', '.eeeeeeeeeee', '.tetteetteee', '.eeeeeeeeewe', '.eeeeeeeeeee', '.teeeeeeeet.', '..teeeeeet..', '...rrrrrr...', '...rrrrrr...', '............'],
  reflex: ['......yyyy..', '.....ywyy...', '....ywyy....', '...ywyy.....', '..ywyyyyyy..', '.yyyyyywyo..', '....oywyo...', '....ywyo....', '...ywyo.....', '...yyo......', '..yyo.......', '..yo........'],
  grit: ['.ss......ss.', '.sssssssssd.', '.swwssssssd.', '.swsbbbbsdd.', '.swsbccbsdd.', '.sssbcbbsdd.', '.sssbbbbsdd.', '..sssbbsdd..', '..ssssssdd..', '...sssddd...', '....sddd....', '.....dd.....'],
  smarts: ['............', '.www....www.', 'wwwwww.wwwww', 'wssssw.wsssw', 'wwwwww.wwwww', 'wssssw.wsssw', 'wwwwww.wwwww', 'wssssw.wssww', 'wwwwww.wwwww', 'bbbbbwwwbbbb', '.bbbbbbbbbb.', '............'],
  charm: ['.......sss..', '......swwss.', '.....swsssss', '.....sssssds', '.....ssssdds', '......pdddd.', '.....vpppd..', '....vpp.....', '...vpp......', '..vpp.......', '.vpp........', '.pp.........'],
  gold: ['....eeee....', '..eeyyyyee..', '.eyywwyyyye.', '.eywyyyyyye.', 'eywyyeeyyyye', 'eywyyeeyyyye', 'eyyyyeeyyyoe', 'eyyyyeeyyyoe', '.eyyyyyyyoe.', '.eyyyyyyooe.', '..eeyyooee..', '....eeee....'],
  banked: ['............', 'ssssssssssss', 'swwwwwwwwwwd', 'swssssssssdd', 'swssddddssdd', 'swsdccccdsdd', 'swsdcyycdsdd', 'swsdccccdsdd', 'swssddddssdd', 'sddddddddddd', '.dd......dd.', '............'],
  slain: ['...wwwwww...', '..wwwwwwww..', '.wwwwwwwwww.', '.wwwwwwwwww.', '.wkkwwwwkkw.', '.wkkkwwkkkw.', '.wkkwwwwkkw.', '.swwwkkwwws.', '..sswwwwss..', '...wkwkww...', '...wkwkww...', '....ssss....'],
  viewers: ['............', '............', '....wwww....', '..wwwrrwww..', '.wwwrrrrwww.', 'wwwrrkkrrwww', 'wwwrrkkrrwww', '.wwwrrrrwww.', '..wwwrrwww..', '....wwww....', '............', '............'],
  subscribers: ['.....yy.....', '....yyyy....', '...ywyyyy...', '..ywyyyyyo..', '..ywyyyyyo..', '..ywyyyyyo..', '..yyyyyyoo..', '.yyyyyyyyoo.', 'yyyyyyyyyooo', '............', '....eeee....', '.....ee.....'],
});
export const HUD_ICONS = Object.freeze(Object.keys(ART));

/** The colour at a point of a picture, its line included, or null where there is none. */
function inkAt(rows, x, y) {
  const at = (cx, cy) => {
    const letter = rows[cy]?.[cx] ?? '.';
    return letter === '.' ? null : letter;
  };
  const own = at(x, y);
  if (own) return ICON_PALETTE[own];
  return at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? ICON_PALETTE.k : null;
}

/** Fills `HUD_ICON_SIZE * scale` pixels each way. */
export function drawHudIcon(ctx, name, scale) {
  const rows = ART[name];
  for (let y = -1; y <= SIZE; y += 1) {
    for (let x = -1; x <= SIZE; x += 1) {
      const ink = inkAt(rows, x, y);
      if (!ink) continue;
      ctx.fillStyle = ink;
      ctx.fillRect((x + 1) * scale, (y + 1) * scale, scale, scale);
    }
  }
}
