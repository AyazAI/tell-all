// Films the real page for the README and X. The hands are picked by hand; the odds and explanations are the page's own.
// node tools/film.js shard shards outdir   (needs: npm i playwright)
const { chromium } = require(process.env.PW || 'playwright'), fs = require('fs');
const [, , shard, shards, dir] = process.argv, FPS = 30;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 720, height: 720 }, deviceScaleFactor: 1.5 });
  await p.addInitScript(() => {
    // each hand: your card, its card, then the dice for its choices
    const d = (mine, its, ...dice) => [(mine - .5) / 10, ((its > mine ? its - 1 : its) - .5) / 9, ...dice];
    const dice = [...d(6, 1, .1), ...d(7, 9, .1), ...d(5, 9, .1), ...d(4, 1, .1), ...d(8, 10, .1), ...d(3, 1, .1)]; window.FILM = { rng: () => dice.shift() ?? .5 };
  });
  await p.goto('file://' + __dirname + '/../index.html'); await p.evaluate(() => document.fonts.ready);
  await p.addStyleTag({ content: `header{display:none!important}#table{min-height:720px;height:720px;padding-top:96px}#jack{max-height:290px}#says{font-size:23px;line-height:1.25;min-height:6.1em}#mindis{font-size:21px}#note{font-size:20px}#pot{display:none}
    #cap{position:fixed;left:18px;right:18px;top:20px;font:800 38px/1.02 Rokkitt;z-index:9;text-wrap:balance}body.b #cap{color:#15161c}
    .band{height:720px;padding:110px 40px 20px;grid-template-columns:1fr;gap:0;align-content:start}.band h2,#lab p:not(#answer),#school p,.band button{display:none}.band label{font-size:22px}#answer{font-size:19px;margin-top:8px}#curve{height:330px}#school .rack{height:330px}#school .rack b{transform:translateY(calc((1 - var(--p)) * 270px));font-size:34px}figcaption{font-size:20px;margin-top:24px}
    .press{transform:translateY(3px);box-shadow:0 0 0 6px #fff!important}` });
  await p.evaluate(() => {
    const cap = document.createElement('p'); cap.id = 'cap'; document.body.append(cap); const $ = i => document.getElementById(i); let t = 0, at = 0; const plan = [];
    const on = (gap, f) => plan.push([at += gap, f]), text = s => cap.textContent = s, press = (id, gap) => { on(gap, () => $(id).classList.add('press')); on(300, () => { $(id).classList.remove('press'); $(id).click(); }); };
    const place = (id, dark) => { scrollTo(0, id ? $(id).offsetTop : 0); document.body.className = dark ? 'b' : ''; };
    const slide = (id, from, to, ms, gap) => { const s = at + gap; for (let k = 0; k <= ms / 33; k++) { const x = from + (to - from) * (1 - Math.cos(Math.PI * k / (ms / 33))) / 2; plan.push([s + k * 33, () => { $(id).value = x; $(id).oninput(); }]); } at = s + ms; };
    text('This poker AI tells you how often it’s lying.'); $('bold').click();
    press('safe', 3800); on(900, () => text('It told me the odds. It still got me.')); // folds a 6 to a 1
    press('bold', 3300); on(100, () => text('So next time I call.')); press('safe', 2000); // second hand: you go first and check
    press('bold', 1900); on(900, () => text('It was telling the truth.'));
    on(3300, () => { text('What if you make it honest?'); place('lab', true); }); slide('lies', 100, 0, 1500, 700); on(300, () => text('Honest, it loses to a sharp player.'));
    on(2200, () => text('Too many lies, it loses faster.')); slide('lies', 0, 200, 2000, 100); on(1500, () => text('One lie in three. Nobody can beat that in the long run.')); slide('lies', 200, 100, 1200, 100);
    on(3000, () => { text('And nobody taught it to lie.'); place('school', true); $('rounds').value = 0; $('rounds').oninput(); }); slide('rounds', 0, 60, 4800, 900); on(100, () => text('It learned to bluff by playing itself.'));
    on(2600, () => { $('lies').value = 100; text('Can you beat it over 20 hands?'); place(); film.newMatch(true); }); window.LEN = at + 2800;
    window.nextFrame = () => {
      t += 1000 / 30; while (plan.length && plan[0][0] <= t) plan.shift()[1]();
      for (const q of film.queue.splice(0)) { q[0] -= 1000 / 30; q[0] <= 0 ? q[1]() : film.queue.push(q); }
      return t < LEN;
    };
    // move every CSS transition on by exactly one frame
    window.settle = () => { for (const a of document.getAnimations()) { a.pause(); const e = a.effect.getComputedTiming().endTime, n = (a.currentTime || 0) + 1000 / 30; n >= e ? a.finish() : a.currentTime = n; } };
  });
  const marks = []; let k = 0, go = true; const total = Math.ceil(await p.evaluate(() => LEN) * FPS / 1000), from = Math.floor(total * shard / shards), to = Math.floor(total * (+shard + 1) / shards);
  for (; go; k++) {
    let ev; [go, ev] = await p.evaluate(async () => { const r = nextFrame(); await 0; await 0; settle(); return [r, SOUNDS.splice(0)]; }); for (const s of ev) marks.push([k / FPS, s]);
    if (k >= from && k < to) await p.screenshot({ path: `${dir}/${String(k).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 94 });
  }
  console.log(shard, k, 'frames');
  if (shard === '0') { // the page's own sounds, rendered to a file
    const wav = await p.evaluate(async ([marks, len]) => { const ac = new OfflineAudioContext(1, 44100 * len, 44100); for (const [t, s] of marks) play(ac, s, t); const d = (await ac.startRendering()).getChannelData(0); let o = ''; for (let i = 0; i < d.length; i++) { const v = Math.max(-1, Math.min(1, d[i])) * 32767 & 65535; o += String.fromCharCode(v & 255, v >> 8); } return btoa(o); }, [marks, k / FPS]);
    fs.writeFileSync(dir + '/sound.raw', Buffer.from(wav, 'base64'));
  }
  if (shard === '0') { // the link card
    const c = await b.newPage({ viewport: { width: 1200, height: 630 } }); await c.goto('file://' + __dirname + '/../index.html'); await c.evaluate(() => document.fonts.ready);
    await c.addStyleTag({ content: '*{transition:none!important}header,#you{display:none!important}#table{min-height:630px;height:630px;max-width:1080px;padding:20px 18px 0}#jack{max-height:400px}#its{display:none!important}#says{font-size:46px;line-height:1.1;padding:26px 30px;font-family:Rokkitt;font-weight:800;margin-bottom:60px}#says b{font-weight:800}#mindis{font-size:24px}#mind{margin:0}' });
    await c.evaluate(() => { document.getElementById('says').innerHTML = '<span>I bet 2. There’s a <b>33% chance I’m lying.</b></span>'; }); await c.waitForTimeout(200); await c.screenshot({ path: __dirname + '/../card.png' });
  }
  await b.close();
})();
