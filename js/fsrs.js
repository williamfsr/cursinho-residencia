// FSRS-4.5 (repetição espaçada) -----------------------------------------------
const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5, FACTOR = 19 / 81, DAY = 864e5, MIN = 6e4;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const newCard = () => ({ s: 0, d: 0, due: 0, last: 0, reps: 0, lapses: 0, st: 0 });
export const retrievability = (c, now) => {
  if (!c || !c.s || !c.last) return 0;
  const t = Math.max(0, (now - c.last) / DAY);
  return Math.pow(1 + FACTOR * t / c.s, DECAY);
};
const initS = g => Math.max(W[g - 1], 0.1);
const initD = g => clamp(W[4] - W[5] * (g - 3), 1, 10);
function nextD(d, g) {
  const nd = d - W[6] * (g - 3);
  return clamp(W[7] * initD(4) + (1 - W[7]) * nd, 1, 10);
}
function recallS(d, s, r, g) {
  const hard = g === 2 ? W[15] : 1, easy = g === 4 ? W[16] : 1;
  return s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * hard * easy);
}
function forgetS(d, s, r) {
  return Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]));
}
export function interval(s, ret = 0.9) { return Math.max(1, Math.round(s / FACTOR * (Math.pow(ret, 1 / DECAY) - 1))); }

// rating: 1 errei, 2 difícil, 3 bom, 4 fácil
export function review(card, rating, now, ret = 0.9) {
  const c = { ...(card || newCard()) };
  const g = rating;
  if (c.st === 0 || !c.s) {
    c.s = initS(g); c.d = initD(g);
  } else {
    const r = retrievability(c, now);
    if (g === 1) { c.s = Math.max(0.1, forgetS(c.d, c.s, r)); c.lapses++; }
    else c.s = recallS(c.d, c.s, r, g);
    c.d = nextD(c.d, g);
  }
  c.reps++; c.last = now;
  if (g === 1) { c.st = c.reps === 1 ? 1 : 3; c.due = now + 10 * MIN; }
  else { c.st = 2; c.due = now + interval(c.s, ret) * DAY; if (g === 2 && c.reps === 1) c.due = now + Math.max(1, Math.round(c.s)) * DAY; }
  return c;
}
export function preview(card, now, ret = 0.9) {
  return [1, 2, 3, 4].map(g => {
    const c = review(card, g, now, ret);
    const ms = c.due - now;
    return ms < 60 * MIN ? Math.max(1, Math.round(ms / MIN)) + ' min'
      : ms < 20 * 60 * MIN ? Math.round(ms / 60 / MIN) + ' h'
        : ms < 31 * DAY ? Math.round(ms / DAY) + ' d'
          : ms < 365 * DAY ? (ms / DAY / 30).toFixed(1).replace('.0', '') + ' m' : (ms / DAY / 365).toFixed(1) + ' a';
  });
}
