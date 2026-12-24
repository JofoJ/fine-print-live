// The skill icons: 16x16 pixel grids, drawn as integer-sized rectangles like the
// pixel font, so the game needs no image file. A `.` shows the icon's back colour.

export const ICON_SIZE = 16;

export const ICON_PALETTE = Object.freeze({
  k: '#14121a', // outline
  w: '#f4eee0', // white
  s: '#aeb4c0', // steel
  d: '#6b7280', // dark steel
  y: '#ffd24a', // yellow
  o: '#f08a2c', // orange
  r: '#c8402e', // red
  b: '#4a8ee0', // blue
  c: '#9ad8f4', // pale blue
  g: '#5c9a3e', // green
  l: '#a6d86a', // pale green
  p: '#9a5cd0', // purple
  v: '#d6a6f4', // pale violet
  t: '#8a5a34', // brown
  e: '#d6a060', // gold
});

const WIPE_COLOR = 'rgba(6,8,14,0.58)';

function icon(back, rows) {
  return Object.freeze({ back, rows: Object.freeze(rows) });
}

export const SKILL_ICONS = Object.freeze({
  stapler: icon('#3b2a20', [
    '................',
    '.............ww.',
    '............wsw.',
    '...........wsw..',
    '..........wsw...',
    '.........wsw....',
    '........wsw.....',
    '.......wsw......',
    '...e..wsw.......',
    '....ewsw........',
    '.....ew.........',
    '....t.e.........',
    '...t...e........',
    '..t.............',
    '.e..............',
    '................',
  ]),
  walk_it_off: icon('#1f3a24', [
    '................',
    '.....eeee.......',
    '.....tttt....l..',
    '.....tttt...lll.',
    '.....tttt....l..',
    '.....tttt.......',
    '.....tttt.......',
    '.....ttttt......',
    '.....tttttee....',
    '.....ttttttte...',
    '.....ttttttttt..',
    '.....ttttttttt..',
    '....kkkkkkkkkkk.',
    '....kkkk..kkkkk.',
    '................',
    '................',
  ]),
  localized_weather: icon('#1c2c4a', [
    '................',
    '................',
    '......www.......',
    '....wwwwwww.....',
    '...wwwwwwwwww...',
    '..wwwwwwwwwwww..',
    '..wsswwwwwsssw..',
    '...ssssssssss...',
    '................',
    '...c...c...c....',
    '...c...c...c....',
    '.....c...c...c..',
    '.....c...c...c..',
    '...c...c...c....',
    '...c...c...c....',
    '................',
  ]),
  make_a_scene: icon('#4a2038', [
    '................',
    '................',
    '................',
    '..........rr....',
    '........rroo..y.',
    '......rroooo...y',
    '.wwwrroooooo....',
    '.wwwoooooooo.yyy',
    '.wwwoooooooo....',
    '.wwwrroooooo...y',
    '..kk..rroooo..y.',
    '..kk....rroo....',
    '..kk......rr....',
    '................',
    '................',
    '................',
  ]),
  cleave_allegedly: icon('#3a2420', [
    '................',
    '..........tt....',
    '...ww.....tt....',
    '..wssss...tt....',
    '.wssssssd.tt....',
    '.wssssssddttd...',
    '.wssssssddttd...',
    '.wssssssd.tt....',
    '..wssss...tt....',
    '...ww.....tt....',
    '..........tt....',
    '..........tt....',
    '..........tt....',
    '..........tt....',
    '..........ee....',
    '................',
  ]),
  filing_cabinet: icon('#2a2a3a', [
    '................',
    '...y....y....y..',
    '...y....y....y..',
    '................',
    '................',
    '.ssssssssssssss.',
    '..sddddddddddds.',
    '...dddddddddd...',
    '.....dddddd.....',
    '......dddd......',
    '......dddd......',
    '.....dddddd.....',
    '...dddddddddd...',
    '..dddddddddddd..',
    '..kkkkkkkkkkkk..',
    '................',
  ]),
  shield_bash: icon('#3a3020', [
    '................',
    '..ss.ss..ss.ss..',
    '..s..........s..',
    '................',
    '..s....yy....s..',
    '..s...yooy...s..',
    '.....yooooy.....',
    '..s..yooooy..s..',
    '..s...yooy...s..',
    '.......yy.......',
    '...s........s...',
    '....s......s....',
    '................',
    '......s..s......',
    '.......ss.......',
    '................',
  ]),
  tectonic_stomp: icon('#3a2c1c', [
    '................',
    '......oooo......',
    '......oooo......',
    '......oooo......',
    '...oooooooooo...',
    '....oooooooo....',
    '.....oooooo.....',
    '.y....oooo....y.',
    '..y....oo....y..',
    'tttttttkkttttttt',
    'ttttttktkttttttt',
    'tttttkttktttkttt',
    'ttkttkttttkktttt',
    'tttkktttttkttttt',
    'tttttttttttttttt',
    'tttttttttttttttt',
  ]),
  cheap_shot: icon('#2a1c2c', [
    '................',
    '.......ee.......',
    '.......tt.......',
    '.......tt.......',
    '....eeeeeeee....',
    '......wssd......',
    '......wssd......',
    '......wssd......',
    '......wssd......',
    '......wssd......',
    '.......wsd......',
    '.......wd..r....',
    '........d.rrr...',
    '..........rrr...',
    '...........r....',
    '................',
  ]),
  phase_step: icon('#241c3c', [
    '................',
    '................',
    '................',
    '..pp.......vv...',
    '..pp.......vv...',
    '.pppp.....vvvv..',
    '.pppp.....vvvv..',
    '.pppp.c.c.vvvv..',
    '..pp.......vv...',
    '..pp.......vv...',
    '.p..p.....v..v..',
    '.p..p.....v..v..',
    '.p..p.....v..v..',
    '................',
    '................',
    '................',
  ]),
  hot_coffee: icon('#3c1c14', [
    '................',
    '..........r.....',
    '.....r...rr.....',
    '.....rr.rro.....',
    '....rrorroor....',
    '...rrooooooor...',
    '..rrooyyyooorr..',
    '..rooyyyyyooor..',
    '..rooywwwyyoor..',
    '..rooywwwwyoor..',
    '..rooyywwyyoor..',
    '..rrooyyyyoorr..',
    '...rrooooooor...',
    '....rrrooorrr...',
    '......rrrrr.....',
    '................',
  ]),
  extension_cord: icon('#1a2040', [
    '................',
    '........yyyy....',
    '.......yyyy.....',
    '......yyyy......',
    '.....yyyy.......',
    '....yyyyyyyy....',
    '.......yyyy.....',
    '......yyyy......',
    '.....yyyy.......',
    '....yyy.........',
    '...yyy..........',
    '...yy...........',
    '..yy............',
    '..y.............',
    '................',
    '................',
  ]),
  strongly_worded: icon('#2c1c3c', [
    '................',
    '................',
    '..wwwwwwwwwwww..',
    '.wwwwwwwwwwwwww.',
    '.wwpwpwwrwkwkww.',
    '.wpppppwrwwkwww.',
    '.wwpwpwwrwkwkww.',
    '.wpppppwwwwwwww.',
    '.wwpwpwwrwwwwww.',
    '.wwwwwwwwwwwwww.',
    '..wwwwwwwwwwww..',
    '....www.........',
    '...www..........',
    '..ww............',
    '................',
    '................',
  ]),
  vote_of_confidence: icon('#3a3214', [
    '................',
    '................',
    '..wwwwwwwwwwww..',
    '..wwwwwwwwwwww..',
    '..wwwwwwwwwglw..',
    '..wwwwwwwwggww..',
    '..wwwwwwwggwww..',
    '..wgwwwwggwwww..',
    '..wggwwggwwwww..',
    '..wwggggwwwwww..',
    '..wwwggwwwwwww..',
    '..wwwwwwwwwwww..',
    '..wwwwwwwwwwww..',
    '................',
    '................',
    '................',
  ]),
  cpr_probably: icon('#3a1c28', [
    '................',
    '................',
    '..rrr...rrr.....',
    '.rrrrr.rrrrr....',
    '.rwrrrrrrrrr....',
    '.rwrrrrrrrrr....',
    '.rrrrrrrrrrr.yy.',
    '..rrrrrrrrr.y..y',
    '...rrrrrrr.....y',
    '....rrrrr.....y.',
    '.....rrr.....y..',
    '......r......y..',
    '................',
    '.............y..',
    '................',
    '................',
  ]),
  gravity_assist: icon('#2a2438', [
    '................',
    '......ssss......',
    '......ssss......',
    '......ssss......',
    '......ssss......',
    '...wwwssssww....',
    '....wssssssw....',
    '.....wsssswd....',
    '......wsswd.....',
    '.......ww.......',
    '................',
    '..y...........y.',
    '...y..kkkk..y...',
    'tttttkttttktttt.',
    'ttkkttttttttktt.',
    '................',
  ]),
  meteor_hand_thrown: icon('#1a1830', [
    '..............r.',
    '............ro..',
    '...........ro.r.',
    '.........rooor..',
    '........rooy.ro.',
    '......ttooyr....',
    '....ttetttoy....',
    '...teettttty....',
    '..teettttttto...',
    '..teetttktttt...',
    '..tttttttttkt...',
    '..ttkttttttkt...',
    '...ttttkkttk....',
    '....tttttkk.....',
    '.....kkkk.......',
    '................',
  ]),
  second_wind: icon('#17383c', [
    '................',
    '................',
    '.........www....',
    '........w...w...',
    '............w...',
    '..cccccccccc....',
    '................',
    '.....wwwwwwwww..',
    '..............w.',
    '..........w...w.',
    '...........www..',
    '.cccccccc.......',
    '.........c......',
    '.......c.c......',
    '........c.......',
    '................',
  ]),
  last_one_standing: icon('#3c2c14', [
    '.......ee.......',
    '......eeee......',
    '.....e.ee.e.....',
    '................',
    '......wwww......',
    '......wkkw......',
    '......wwww......',
    '....ssssssss....',
    '...s.ssssss.s...',
    '...s.ssssss.s...',
    '.....ss..ss.....',
    '.....ss..ss.....',
    '.....ss..ss.....',
    '....ddd..ddd....',
    '................',
    'ttttttttttttttt.',
  ]),
  sudden_floor: icon('#241f2e', [
    '................',
    '..w.....w.....w.',
    '..w..w..w..w..w.',
    '.....w.....w....',
    '................',
    '.eeeeeeeeeeeeee.',
    '.esssssdsssssse.',
    '.esssssdsssssse.',
    '.esssssdsssssse.',
    '.dddddddddddddd.',
    '.sssdssssssdsss.',
    '.sssdssssssdsss.',
    '.dddddddddddddd.',
    '................',
    '....y......y....',
    '...y........y...',
  ]),
  two_for_one: icon('#3a2020', [
    '................',
    '.......w......w.',
    '......ws.....ws.',
    '......ws.....ws.',
    '.....ws.....ws..',
    '.....ws.....ws..',
    '....ws.....ws...',
    '....ws.....ws...',
    '...ws.....ws....',
    '...ws.....ws....',
    '..ws.....ws.....',
    '..ws.....ws.....',
    '.ws.....ws......',
    '.w......w.......',
    '................',
    '..rr....rr......',
  ]),
  before_you_blink: icon('#261a3c', [
    '................',
    '................',
    '.....vvvvvv.....',
    '...vv......vv...',
    '..v...wwww...v..',
    '.v...wbbbbw...v.',
    'wwwwwwwwwwwwwwww',
    'cccccbbkkbbccccc',
    '.v...wbbbbw...v.',
    '..v...wwww...v..',
    '...vv......vv...',
    '.....vvvvvv.....',
    '...v...v....v...',
    '..v....v.....v..',
    '................',
    '................',
  ]),
  expired_yogurt: icon('#1e2a18', [
    '................',
    '......tttt......',
    '......tttt......',
    '......wssw......',
    '......wssw......',
    '.....ws..sw.....',
    '....ws....sw....',
    '...wsllllllsw...',
    '...slgllllgls...',
    '...sggglgllgs...',
    '...sggkggggkg...',
    '...sgggggkggg...',
    '....sggggggs....',
    '.....ssssss.....',
    '..l..........l..',
    '................',
  ]),
  fire_drill: icon('#33140e', [
    '................',
    '........r.......',
    '.......rr.......',
    '...r...rr....r..',
    '...rr.rorr..rr..',
    '..rorrroorrrro..',
    '..roorroorroor..',
    '.rroorooyoroorr.',
    '.roooooyyooooor.',
    '.royooyyyyooyor.',
    '.royyoywwyoyyor.',
    '.rroyyywwyyyorr.',
    '..rroyywwyyorr..',
    '...rrooyyoorr...',
    '................',
    'tttttttttttttttt',
  ]),
  charm_offensive: icon('#3a1a34', [
    '.......v........',
    '..v....v....v...',
    '...v.......v....',
    '....pp...pp.....',
    '...pvvp.pvvp....',
    '..pvwvvpvvvvp...',
    'v.pvwvvvvvvvp.v.',
    '..pvvvvvvvvvp...',
    '...pvvvvvvvp....',
    '....pvvvvvp.....',
    '.....pvvvp......',
    '......pvp.......',
    '...v...p...v....',
    '..v.........v...',
    '.......v........',
    '................',
  ]),
  loophole: icon('#2c1634', [
    '................',
    '................',
    '......yyyy......',
    '....ee....ee....',
    '...e........e...',
    '...e........e...',
    'vvvvvvvvvvvvvvvv',
    'wwwwwwwwwwwwwwww',
    'vvvvvvvvvvvvvvvv',
    '...e........e...',
    '...e........e...',
    '....ee....ee....',
    '......yyyy......',
    '................',
    '................',
    '................',
  ]),
  damp_smite: icon('#122a42', [
    '................',
    '.......c........',
    '.......bc.......',
    '......bbcc......',
    '.....bbbbcc.....',
    '....bbwbbbbc....',
    '...bbwbbbbbbc...',
    '...bbwbbbbbbb...',
    '...bbbbbbbbbb...',
    '....bbbbbbbb....',
    '.....bbbbbb.....',
    '................',
    '.c....c..c....c.',
    '..cc..cccc..cc..',
    'bbbbbbbbbbbbbbbb',
    '................',
  ]),
});

/** The icon of the skill with this id, or null. */
export function iconFor(id) {
  return Object.hasOwn(SKILL_ICONS, id) ? SKILL_ICONS[id] : null;
}

const greys = new Map();

/** The same colour with the colour taken out, and darker: a skill that cannot be paid for. */
function grey(color) {
  if (!greys.has(color)) {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
    const level = Math.round((0.3 * r + 0.59 * g + 0.11 * b) * 0.55).toString(16).padStart(2, '0');
    greys.set(color, `#${level}${level}${level}`);
  }
  return greys.get(color);
}

/**
 * Whether the cooldown wipe still covers this cell. `cooling` is the share of the
 * cooldown left. The wipe clears clockwise from twelve o'clock, a cell at a time.
 */
export function wipeCovers(col, row, cooling) {
  if (cooling <= 0) return false;
  const half = ICON_SIZE / 2;
  const angle = Math.atan2(col + 0.5 - half, half - (row + 0.5));
  const share = (angle < 0 ? angle + Math.PI * 2 : angle) / (Math.PI * 2);
  return share >= 1 - cooling;
}

/**
 * Draw a skill's icon as a square of `ICON_SIZE * cell` pixels. Returns false, having
 * drawn nothing, when the skill has no icon.
 */
export function drawSkillIcon(ctx, id, x, y, cell, { grey: greyed = false, cooling = 0 } = {}) {
  const found = iconFor(id);
  if (!found) return false;
  const tint = greyed ? grey : (color) => color;
  ctx.fillStyle = tint(found.back);
  ctx.fillRect(x, y, ICON_SIZE * cell, ICON_SIZE * cell);
  found.rows.forEach((row, r) => {
    for (let c = 0; c < ICON_SIZE; c += 1) {
      if (row[c] === '.') continue;
      ctx.fillStyle = tint(ICON_PALETTE[row[c]]);
      ctx.fillRect(x + c * cell, y + r * cell, cell, cell);
    }
  });
  if (cooling > 0) {
    ctx.fillStyle = WIPE_COLOR;
    for (let r = 0; r < ICON_SIZE; r += 1) {
      for (let c = 0; c < ICON_SIZE; c += 1) {
        if (wipeCovers(c, r, cooling)) ctx.fillRect(x + c * cell, y + r * cell, cell, cell);
      }
    }
  }
  return true;
}
