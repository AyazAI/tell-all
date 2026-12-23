{
const $ = id => document.getElementById(id), B = Brain, HANDS = 20, FILM = window.FILM;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// Learn from scratch, keeping snapshots for the replay.
const learner = new B.Learner(), story = [{ rounds: 0, p: learner.now() }];
for (let i = 1; i <= 60; i++) { const n = Math.round(Math.pow(10, i / 15)); if (n > learner.rounds) { learner.practise(n - learner.rounds); } story.push({ rounds: learner.rounds, p: learner.average() }); }
const learned = story[60].p;

let lies = 1, bot = learned, rng = FILM ? FILM.rng : Math.random, G, S;
const queue = []; // the film steps this clock by hand
const wait = ms => new Promise(ok => FILM ? queue.push([ms, ok]) : setTimeout(ok, still ? Math.min(ms, 300) : ms));
const the = c => 'the ' + (c + 1), chips = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} chip${Math.abs(n) === 1 ? '' : 's'}`;
const percent = x => Math.round(x * 100) + '%', isLow = c => c < B.BLUFFS;
const say = html => { $('says').innerHTML = '<span>' + html + '</span>'; };

// ---- sound: a card flick and a chip click
let ac, loud = true;
const SOUNDS = window.SOUNDS = [];
const play = window.play = (ac, s, t) => {
  if (s === 'card') { const n = ac.sampleRate * .06, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; const q = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); q.buffer = b; f.type = 'bandpass'; f.frequency.value = 2600; g.gain.value = .5; q.connect(f).connect(g).connect(ac.destination); q.start(t); return; }
  for (const [f, at, len] of s === 'chip' ? [[2100, 0, .05], [2900, .05, .07]] : s === 'lie' ? [[330, 0, .12], [247, .13, .3]] : [[523, 0, .1], [784, .1, .22]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = s === 'chip' ? 'sine' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.16, t + at); g.gain.exponentialRampToValueAtTime(.001, t + at + len); o.connect(g).connect(ac.destination); o.start(t + at); o.stop(t + at + len); }
};
const sound = s => { if (FILM) return void SOUNDS.push(s); if (!loud) return; try { ac ||= new AudioContext(); if (ac.state === 'running') play(ac, s, ac.currentTime); else ac.resume(); } catch {} };
$('sound').onclick = () => { loud = !loud; $('sound').textContent = loud ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', loud); };

// ---- a rack of ten cards: each stands as tall as its chance
const rack = el => { el.innerHTML = Array.from({ length: 10 }, (_, c) => `<li><b>${c + 1}</b></li>`).join(''); return (p, cls) => [...el.children].forEach((li, c) => { li.style.setProperty('--p', p[c]); li.className = cls(c); li.setAttribute('aria-label', `${c + 1}: ${percent(p[c])}`); }); };
const show = rack($('rack')), showLesson = rack($('lesson'));
const mind = (text, p, betting, open) => { $('mindis').textContent = text; const m = G.mine; show(p.map((x, c) => c === m ? .12 : x), c => c === m ? 'yours' : (open && c === G.its ? 'it ' : '') + (p[c] < .015 ? 'no' : betting && isLow(c) ? 'lie' : '')); };

// ---- the game
const newMatch = intro => { S = { hand: 0, net: 0, lies: 0, fell: 0, caught: 0, chances: 0, bluffs: 0, cost: 0, costFold: 0, costCall: 0 }; $('report').hidden = true; intro ? welcome() : deal(); };
const welcome = () => {
  G = { mine: -1, its: -1, pot: 0, done: true }; flip($('its'), 0, false); flip($('mine'), 0, false); $('its').classList.remove('lie'); $('pot').textContent = '';
  say('I’m a poker AI. I’ll tell you exactly how often I lie. You still won’t beat me in the long run.');
  $('note').textContent = 'You each put in 1 chip and get one card, from 1 to 10. Highest card wins. One of you may bet 2 more.';
  mind('How often I bet each card. Red is a lie.', bot.open, true); buttons('Deal me in');
};
const buttons = (a, b) => { $('buttons').hidden = !a; if (!a) return; $('buttons').className = b ? '' : 'one'; $('safe').hidden = !b; if (b) $('safe').innerHTML = a; $('bold').innerHTML = b || a; };
const pot = () => { $('pot').innerHTML = '<i></i>'.repeat(G.pot) + `<span>${G.pot} in the middle</span>`; };
const flip = (el, c, up) => { if (up) el.querySelector('.face').textContent = c + 1; el.classList.toggle('up', up); };

const deal = async () => {
  S.hand++; const mine = Math.floor(rng() * 10); let its = Math.floor(rng() * 9); if (its >= mine) its++;
  const g = G = { mine, its, first: S.hand % 2 ? 'bot' : 'you', pot: 2, done: false };
  $('count').textContent = `Hand ${S.hand} of ${HANDS}`; buttons(); $('its').classList.remove('lie'); flip($('its'), 0, false); flip($('mine'), 0, false);
  $('note').textContent = 'You each put in 1 chip.'; pot(); sound('card');
  say(g.first === 'bot' ? 'I go first this time.' : 'You go first this time.');
  mind(g.first === 'bot' ? 'How often I bet each card' : 'If you bet, how often I call', g.first === 'bot' ? bot.open : bot.callOpen, g.first === 'bot');
  await wait(450); if (g !== G) return; flip($('mine'), mine, true); sound('card');
  mind($('mindis').textContent, g.first === 'bot' ? bot.open : bot.callOpen, g.first === 'bot');
  await wait(700); if (g !== G) return;
  if (g.first === 'bot') { g.bold = rng() < bot.open[its]; g.bold ? botBets('bet first') : yourTurn('second'); } else yourTurn('first');
};
const yourTurn = spot => {
  const g = G, second = spot === 'second'; g.spot = spot;
  say(second ? 'I check. Your turn.' : 'You go first. If you check, I might bet.');
  mind('If you bet, how often I call', second ? bot.callStab : bot.callOpen);
  $('note').textContent = second ? 'Check to compare cards now, or bet 2 more.' : 'Check for free, or bet 2 more.';
  buttons('Check', 'Bet 2'); if (isLow(g.mine)) S.chances++;
};
const botBets = seen => {
  const g = G; g.spot = 'facing'; g.seen = seen; g.pot += B.BET; pot(); sound('chip'); if (isLow(g.its)) S.lies++;
  const lie = B.belief(bot, g.mine, seen).reduce((t, x, c) => t + (isLow(c) ? x : 0), 0); g.lie = lie;
  say(`I bet 2. There’s a <b>${percent(lie)} chance I’m lying.</b>`);
  mind(`How often I bet each card${seen === 'bet first' ? '' : ' after you check'}. Red is a lie.`, seen === 'bet first' ? bot.open : bot.stab, true);
  $('note').textContent = `You have ${the(g.mine)}. Is it lying?`;
  buttons('Fold<small>lose 1</small>', 'Call 2<small>win or lose 3</small>');
};
// What was that choice worth, luck aside?
const judge = (did, other, v) => {
  const lost = Math.max(0, v[other] - v[did]), c = G.mine + 1; S.cost += lost;
  if (did === 'fold') S.costFold += lost; if (did === 'call') S.costCall += lost;
  if (Math.abs(v[did] - v[other]) < .02) return did === 'fold' || did === 'call' ? `With a ${c}, calling and folding were worth the same. That’s why it lies this often.` : `With a ${c}, checking and betting were worth the same.`;
  if (!lost) return { fold: `Good fold. A ${c} loses too often to call.`, call: `Good call with a ${c}, whatever it had.`, check: `Good check with a ${c}.`, bet: `Good bet with a ${c}.` }[did];
  return `On average, ${{ fold: 'folding', call: 'calling', check: 'checking', bet: 'betting' }[did]} a ${c} there costs you ${lost.toFixed(1)} chips.`;
};
const act = bold => {
  const g = G; buttons();
  if (g.done) return S.hand >= HANDS ? report() : deal();
  if (g.spot === 'facing') {
    const v = B.value.facing(bot, g.mine, g.seen); g.judged = judge(bold ? 'call' : 'fold', bold ? 'fold' : 'call', v);
    if (bold) { g.pot += B.BET; pot(); sound('chip'); }
    return finish(bold ? B.win(g.mine, g.its) * B.BIG : -B.ANTE, bold ? 'called' : 'folded');
  }
  const v = B.value[g.spot](bot, g.mine); g.judged = judge(bold ? 'bet' : 'check', bold ? 'check' : 'bet', v);
  if (bold) {
    if (isLow(g.mine)) S.bluffs++;
    g.pot += B.BET; pot(); sound('chip'); const calls = rng() < (g.spot === 'first' ? bot.callOpen : bot.callStab)[g.its];
    if (calls) { g.pot += B.BET; pot(); }
    return finish(calls ? B.win(g.mine, g.its) * B.BIG : B.ANTE, calls ? 'it called' : 'it folded');
  }
  if (g.spot === 'first' && rng() < bot.stab[g.its]) return botBets('bet after check');
  finish(B.win(g.mine, g.its) * B.ANTE, 'checked');
};
const why = (g, how, net) => { // the bot explains itself
  const low = isLow(g.its), n = g.its + 1, had = `I had ${the(g.its)}. `, more = g.mine > g.its;
  if (how === 'folded') return low ? had + (more ? '<b>I lied and you folded the better card.</b> ' : '<b>I lied,</b> but yours was even worse. ') + `A ${n} ${n === 1 ? 'never' : 'rarely'} wins unless you fold.` : had + (more ? 'You folded the better card, and I wasn’t even lying.' : 'I told the truth. My lies are why you couldn’t be sure.');
  if (how === 'called') return low ? had + (more ? '<b>I lied and you caught me.</b> But if I never lied, you’d never pay my good cards.' : '<b>I lied,</b> and still won.') : had + (more ? 'I told the truth. You were just better.' : 'I told the truth. You paid because I sometimes lie. That’s what the lies are for.');
  if (how === 'it folded') return had + (more ? (isLow(g.mine) ? 'You lied too, but I couldn’t have won anyway.' : 'You bet, I believed you.') : `You had ${the(g.mine)}. You lied to me, and it worked.`);
  if (how === 'it called') return had + (more ? (isLow(g.mine) ? 'I thought you were lying. You were, but your card was still better.' : 'I called in case you were lying. You weren’t.') : isLow(g.mine) ? `I knew you might be lying with a card like ${the(g.mine)}.` : 'You had a good card. Mine was better.');
  const p = g.first === 'bot' ? bot.open[g.its] : bot.stab[g.its];
  return had + (p >= .015 && low ? `I could have lied. With a ${n} here I do it ${percent(p)} of the time.` : n >= 3 && n <= 7 ? `I don’t lie with a ${n}. It can win without a lie.` : net > 0 ? 'Yours was better.' : 'Mine was better.');
};
const finish = async (net, how) => {
  const g = G; g.done = true; g.how = how; await wait(350); if (g !== G) return;
  const lied = isLow(g.its) && (how === 'called' || how === 'folded'); if (lied) { how === 'called' ? S.caught++ : g.mine > g.its && S.fell++; }
  $('its').classList.toggle('lie', lied); flip($('its'), g.its, true); sound('card'); S.net += net;
  const p = how === 'called' || how === 'folded' ? (g.seen === 'bet first' ? bot.open : bot.stab) : how === 'checked' ? (g.first === 'bot' ? bot.open : bot.stab) : g.first === 'bot' ? bot.callStab : bot.callOpen, betting = how !== 'it called' && how !== 'it folded';
  mind($('mindis').textContent, p, betting, true); $('mindis').textContent = betting ? 'How often I bet each card. Red is a lie.' : 'How often I call with each card';
  await wait(350); if (g !== G) return; sound(net > 0 ? 'win' : lied ? 'lie' : 'chip');
  say(why(g, how, net)); $('score').textContent = `You: ${S.net > 0 ? '+' : S.net < 0 ? '−' : ''}${Math.abs(S.net)}`; $('note').textContent = g.judged; $('pot').innerHTML = `<span>${net > 0 ? 'You win' : 'You lose'} ${Math.abs(net)}</span>`;
  buttons(S.hand >= HANDS ? 'See how you did' : 'Next hand');
};
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times';
const report = () => {
  const s = S, title = s.costFold > 1.5 && s.costFold >= s.costCall ? 'You scare easily' : s.costCall > 1.5 ? 'You can’t let go' : !s.bluffs && s.chances > 3 ? 'You’re too honest' : s.bluffs > s.chances * .6 && s.chances > 3 ? 'You lie more than the bot' : 'Hard to read';
  s.title = title; $('report').querySelector('h2').textContent = title;
  $('report').querySelector('ul').innerHTML = [`You finished with <b>${chips(s.net)}</b> after ${HANDS} hands.`,
    s.lies ? `It lied ${times(s.lies)}. You folded the better card to ${s.fell} of those and caught ${s.caught}.` : 'It didn’t lie to you once this time.',
    `You bet a bad card ${s.bluffs} out of ${s.chances} times.`,
    s.cost < .05 ? 'You made no mistakes. The rest was luck.' : `Your mistakes cost about ${s.cost.toFixed(1)} chips. The rest was luck.`].map(x => `<li>${x}</li>`).join('');
  $('report').hidden = false; $('again').focus({ preventScroll: true });
};
$('safe').onclick = () => act(false); $('bold').onclick = () => act(true); $('again').onclick = () => { $('score').textContent = 'You: 0'; newMatch(); };
$('share').onclick = async () => { const t = `Tell-All, the poker AI that says how often it lies: ${S.title}. It lied ${times(S.lies)} and I fell for ${S.fell}. I finished ${chips(S.net)}.\nhttps://ayazai.github.io/tell-all/`; try { await navigator.clipboard.writeText(t); $('share').textContent = 'Copied'; } catch { $('share').textContent = 'Couldn’t copy'; } setTimeout(() => $('share').textContent = 'Copy result', 1600); };

// ---- the honesty dial
const cost = x => Math.max(0, 100 * B.beatenBy(B.withLies(learned, x)).both), line = Array.from({ length: 41 }, (_, i) => [i / 20, cost(i / 20)]);
const curve = () => {
  const el = $('curve'), W = el.clientWidth, H = 320, x = v => 12 + v / 2 * (W - 24), y = v => H - 46 - v / 50 * (H - 96), v = +$('lies').value / 100, c = cost(v), path = line.map(([a, b]) => `${x(a).toFixed(1)} ${y(b).toFixed(1)}`).join('L');
  const left = v > 1.2, tx = left ? x(v) - 78 : Math.max(66, x(v) - (v > .85 ? 44 : 0)), ty = left ? y(c) - 14 : y(c) - 78;
  el.setAttribute('viewBox', `0 0 ${W} ${H}`);
  el.innerHTML = `<path d="M${path}L${x(2)} ${y(0)}L${x(0)} ${y(0)}Z" fill="#15161c" opacity=".14"/><path d="M${path}" fill="none" stroke="#15161c" stroke-width="5" stroke-linejoin="round"/><path d="M0 ${y(0)}H${W}" stroke="#15161c" stroke-width="3"/><g fill="#15161c"><text x="12" y="${H - 18}">Never lies</text><text x="${x(1)}" y="${H - 18}" text-anchor="middle">As it learned</text><text x="${W - 12}" y="${H - 18}" text-anchor="end">Always lies</text></g><circle cx="${x(v)}" cy="${y(c)}" r="11" fill="#e5262b" stroke="#15161c" stroke-width="4"/><text x="${tx}" y="${ty}" text-anchor="middle" font-family="Rokkitt" font-weight="800" font-size="32" fill="#15161c">${Math.round(c)} chip${Math.round(c) === 1 ? '' : 's'}</text><text x="${tx}" y="${ty + 20}" text-anchor="middle" fill="#15161c">per 100 hands</text>`;
};
const dial = () => {
  const v = +$('lies').value / 100, p = B.withLies(learned, v), same = [], call = [];
  for (let m = 0; m < 10; m++) { const f = B.value.facing(p, m, 'bet after check'); Math.abs(f.call - f.fold) < .02 ? same.push(m + 1) : f.call > f.fold && call.push(m + 1); }
  const share = p.stab.slice(0, B.BLUFFS).reduce((a, b) => a + b, 0) / p.stab.reduce((a, b) => a + b, 0);
  $('liesis').textContent = v === 0 ? 'It never lies' : `${percent(share)} of its bets after you check are lies${v === 1 ? ', as it learned' : ''}`;
  $('answer').textContent = same.length > 1 ? `When it bets, a ${same[0]} to ${same.at(-1)} is worth the same whether you call or fold. There’s nothing to exploit, so nobody can beat it in the long run.` : `When it bets, call with a ${call[0]} or higher and fold everything else. ${v < 1 ? 'You only pay when you’re likely to win, so it earns too little from its good cards.' : 'It lies so often that calling pays.'}`;
  curve();
};
$('lies').oninput = dial; $('try').onclick = () => { lies = +$('lies').value / 100; bot = B.withLies(learned, lies); $('score').textContent = 'You: 0'; newMatch(); scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); };
const watcher = new ResizeObserver(curve); watcher.observe($('curve'));

// ---- the replay of its practice
const lesson = () => { const s = story[$('rounds').value], n = s.rounds * 90; $('roundsis').textContent = n ? `After ${n.toLocaleString('en')} practice hands` : 'Before any practice'; showLesson(s.p.stab, c => s.p.stab[c] < .015 ? 'no' : isLow(c) ? 'lie' : ''); };
let run = 0;
$('rounds').oninput = () => { run++; lesson(); };
$('learn').onclick = async () => { const me = ++run; for (let i = 0; i <= 60 && me === run; i++) { $('rounds').value = i; lesson(); await wait(i ? 90 : 700); } };

addEventListener('keydown', e => { if (e.target.matches('input') || $('buttons').hidden || !$('report').hidden) return; if (e.key === 'ArrowLeft' && !$('safe').hidden) act(false); if (e.key === 'ArrowRight') act(true); });
dial(); lesson(); newMatch(true);
if (FILM) window.film = { queue, newMatch, act, get G() { return G; }, get S() { return S; }, dial, lesson };
}
