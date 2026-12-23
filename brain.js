// Tell-All's brain. It learns by playing itself (counterfactual regret minimisation).
// The game: ten cards, 1 to 10. Each player puts in 1 chip and gets one card.
// The first player checks or bets 2. After a check, the second player may check or bet 2.
// Whoever faces a bet folds or calls. Highest card wins.
(root => {
  const N = 10, ANTE = 1, BET = 2, BIG = ANTE + BET;
  // The four moments where a player chooses. Each holds, for every card, the chance of the bold choice (bet or call).
  const SPOTS = ['open', 'stab', 'callOpen', 'callStab'];
  //  open: going first, bet?           callOpen: they went first and bet, call?
  //  stab: they checked to you, bet?   callStab: you checked and they bet, call?
  const table = v => Object.fromEntries(SPOTS.map(s => [s, Array(N).fill(v)]));
  const win = (a, b) => a > b ? 1 : -1;

  class Learner {
    constructor() { this.regret = table(0).open && Object.fromEntries(SPOTS.map(s => [s, Array.from({ length: N }, () => [0, 0])])); this.total = table(0); this.weight = 0; this.rounds = 0; }
    now() { // play each choice in proportion to how much we regret not having made it
      const p = table(.5);
      for (const s of SPOTS) for (let c = 0; c < N; c++) { const [no, yes] = this.regret[s][c]; if (no + yes > 0) p[s][c] = yes / (no + yes); }
      return p;
    }
    practise(rounds = 1) { // one round = every one of the 90 possible deals, once
      while (rounds--) {
        const p = this.now(), gain = Object.fromEntries(SPOTS.map(s => [s, Array.from({ length: N }, () => [0, 0])]));
        for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (a !== b) { // a goes first
          const w = win(a, b), o = p.open[a], t = p.stab[b], cb = p.callOpen[b], ca = p.callStab[a];
          const facedA = ca * w * BIG - (1 - ca) * ANTE;          // a's result after check, bet
          const checked = t * facedA + (1 - t) * w * ANTE;        // a's result after checking
          const bet = cb * w * BIG + (1 - cb) * ANTE;             // a's result after betting
          gain.open[a][0] += checked; gain.open[a][1] += bet;
          gain.callStab[a][0] -= t * ANTE; gain.callStab[a][1] += t * w * BIG;
          gain.callOpen[b][0] -= o * ANTE; gain.callOpen[b][1] -= o * w * BIG;
          gain.stab[b][0] -= (1 - o) * w * ANTE; gain.stab[b][1] -= (1 - o) * facedA;
        }
        const r = ++this.rounds; this.weight += r;
        for (const s of SPOTS) for (let c = 0; c < N; c++) {
          const [no, yes] = gain[s][c], q = p[s][c], got = (1 - q) * no + q * yes, R = this.regret[s][c];
          R[0] = Math.max(0, R[0] + no - got); R[1] = Math.max(0, R[1] + yes - got);
          let w = r; if (s === 'callStab') w *= 1 - p.open[c]; // moments that rarely come up count for less
          this.total[s][c] += w * q; if (s === 'callStab') (this.seen ||= Array(N).fill(0))[c] += w;
        }
      }
      return this;
    }
    average() { // the average of everything it has tried is what settles down
      const p = table(.5);
      for (const s of SPOTS) for (let c = 0; c < N; c++) { const w = s === 'callStab' ? this.seen?.[c] : this.weight; if (w > 0) p[s][c] = this.total[s][c] / w; }
      return p;
    }
  }

  const BLUFFS = 5; // cards 1 to 5 lose to most hands, so betting them is a bluff
  // lies = 0: never bluffs. 1: as it learned. 2: always bets its worst cards.
  const withLies = (p, lies) => {
    const f = v => v.map((x, c) => c >= BLUFFS ? x : lies <= 1 ? x * lies : x + (1 - x) * (lies - 1));
    return { ...p, open: f(p.open), stab: f(p.stab) };
  };

  // Everything below is seen from the player's side, against a bot whose habits p are known.
  // Which cards could the bot hold, given yours and what it just did?
  const belief = (p, mine, seen) => {
    const w = Array.from({ length: N }, (_, c) => c === mine ? 0 : seen === 'bet first' ? p.open[c] : seen === 'checked first' ? 1 - p.open[c] : seen === 'bet after check' ? p.stab[c] : seen === 'checked after check' ? 1 - p.stab[c] : 1);
    const t = w.reduce((x, y) => x + y, 0); return w.map(x => t ? x / t : 0);
  };
  const versus = (b, f) => b.reduce((t, w, c) => t + w * f(c), 0);
  // Average chips for each choice, if the player plays perfectly afterwards.
  const value = {
    facing(p, mine, seen) { const b = belief(p, mine, seen); return { fold: -ANTE, call: versus(b, c => win(mine, c) * BIG), winning: versus(b, c => +(mine > c)) }; },
    first(p, mine) {
      const b = belief(p, mine), bet = versus(b, c => p.callOpen[c] * win(mine, c) * BIG + (1 - p.callOpen[c]) * ANTE);
      const chance = versus(b, c => p.stab[c]), f = value.facing(p, mine, 'bet after check');
      return { bet, check: versus(b, c => (1 - p.stab[c]) * win(mine, c) * ANTE) + chance * Math.max(f.fold, f.call) };
    },
    second(p, mine) { const b = belief(p, mine, 'checked first'); return { bet: versus(b, c => p.callStab[c] * win(mine, c) * BIG + (1 - p.callStab[c]) * ANTE), check: versus(b, c => win(mine, c) * ANTE) }; },
  };
  // Chips a perfect player who knows p wins per hand, going first half the time. 0 means it can't be beaten.
  const beatenBy = p => {
    let first = 0, second = 0;
    for (let m = 0; m < N; m++) {
      const f = value.first(p, m); first += Math.max(f.bet, f.check) / N;
      const bets = p.open.reduce((t, x, c) => t + (c === m ? 0 : x), 0) / (N - 1), a = value.facing(p, m, 'bet first'), k = value.second(p, m);
      second += ((bets ? bets * Math.max(a.fold, a.call) : 0) + (bets < 1 ? (1 - bets) * Math.max(k.bet, k.check) : 0)) / N;
    }
    return { first, second, both: (first + second) / 2 };
  };
  const api = { N, ANTE, BET, BIG, BLUFFS, Learner, withLies, belief, value, beatenBy, win };
  if (typeof module === 'object') module.exports = api; else root.Brain = api;
})(this);
