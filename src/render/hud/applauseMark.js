// The applause on the bar over the Other Host's Health: hearts to the left are his and stars to the right are the
// contestants', as on the dial over his Wheel. All three of one side lit is when something comes of it.

const EACH = Object.freeze([-3, -2, -1, 1, 2, 3]);
const HEART = Object.freeze(['01010', '11111', '11111', '01110', '00100']);
const STAR = Object.freeze(['00100', '11111', '01110', '11111', '10001']);
const COLORS = Object.freeze({ his: '#ff8fce', yours: '#ffd24a', out: 'rgba(190,184,214,0.28)' });

function drawArt(ctx, art, x, y, size) {
  art.forEach((row, down) => {
    for (let across = 0; across < row.length; across += 1) if (row[across] === '1') ctx.fillRect(x + across * size, y + down * size, size, size);
  });
}

/** Draw it with its middle at `x` and its top at `y`. */
export function drawApplause(ctx, applause, { x, y, scale }) {
  const step = scale * 8;
  ctx.fillStyle = 'rgba(8,10,16,0.72)';
  ctx.fillRect(x - step * 3.5, y - 3, step * 7, HEART.length * scale + 6);
  for (const at of EACH) {
    const isHis = at < 0;
    const isOn = isHis ? applause <= at : applause >= at;
    ctx.fillStyle = isOn ? COLORS[isHis ? 'his' : 'yours'] : COLORS.out;
    drawArt(ctx, isHis ? HEART : STAR, Math.round(x + at * step - scale * 2.5), y, scale);
  }
  ctx.fillStyle = '#fff4d8';
  ctx.fillRect(Math.round(x - scale / 2), y - 2, scale, HEART.length * scale + 4);
}
