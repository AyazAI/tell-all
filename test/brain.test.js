// node --test test/brain.test.js
const { test } = require('node:test'), assert = require('node:assert'), B = require('../brain.js');
const bot = new B.Learner().practise(10000).average(), near = (a, b, e) => assert.ok(Math.abs(a - b) < e, `${a} is not within ${e} of ${b}`);

test('a perfect opponent wins almost nothing from it', () => { const v = B.beatenBy(bot); assert.ok(v.both > -1e-9 && v.both < .001, String(v.both)); });
test('one bet in three is a bluff', () => { for (const s of ['open', 'stab']) near(bot[s].slice(0, 5).reduce((a, b) => a + b) / bot[s].reduce((a, b) => a + b), 1 / 3, .002); });
test('with a 3 to 7, calling and folding are worth the same', () => { for (const seen of ['bet first', 'bet after check']) for (let m = 2; m <= 6; m++) near(B.value.facing(bot, m, seen).call, -1, .05); });
test('it bluffs its worst card most and never bets a middle card', () => { for (const s of ['open', 'stab']) { assert.ok(bot[s][0] > bot[s][1] && bot[s][1] > bot[s][2]); for (let c = 3; c < 7; c++) assert.ok(bot[s][c] < .01); } });
test('telling more lies or fewer both make it easier to beat', () => { const at = i => B.beatenBy(B.withLies(bot, i / 10)).both; for (let i = 0; i < 10; i++) assert.ok(at(i) > at(i + 1)); for (let i = 10; i < 20; i++) assert.ok(at(i) < at(i + 1)); });

// The numbers above come from formulas. This plays the game out move by move instead, trying every fixed plan for every card.
test('brute force agrees with the formula', () => {
  for (const lies of [0, .5, 1, 1.5, 2]) {
    const p = B.withLies(bot, lies); let first = 0, second = 0;
    for (let m = 0; m < 10; m++) {
      const f = [0, 0, 0], s = [[0, 0], [0, 0]]; // first: bet | check-fold | check-call. second: [fold, call] x [check, bet]
      for (let c = 0; c < 10; c++) if (c !== m) {
        const w = m > c ? 1 : -1;
        f[0] += p.callOpen[c] * 3 * w + (1 - p.callOpen[c]); f[1] += p.stab[c] * -1 + (1 - p.stab[c]) * w; f[2] += p.stab[c] * 3 * w + (1 - p.stab[c]) * w;
        for (const call of [0, 1]) for (const bet of [0, 1]) s[call][bet] += p.open[c] * (call ? 3 * w : -1) + (1 - p.open[c]) * (bet ? p.callStab[c] * 3 * w + (1 - p.callStab[c]) : w);
      }
      first += Math.max(...f) / 90; second += Math.max(...s.flat()) / 90;
    }
    near((first + second) / 2, B.beatenBy(p).both, 1e-9);
  }
});
