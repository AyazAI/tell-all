# Tell-All

**A poker AI that tells you exactly how often it's lying. You still can't beat it in the long run.**

![The bot bets and says there is a 33% chance it is lying. The player folds a 6, and the bot shows a 1. Then a dial makes the bot honest, and it starts to lose.](demo.gif)

[Play it](https://ayazai.github.io/tell-all/), or download this repository and open `index.html`. It runs in your browser with no server and no API key. The chips aren't real money.

## The game

- There are ten cards, 1 to 10. You each put in 1 chip and get one card. The highest card wins.
- One of you may bet 2 more. The other folds or calls.
- You play 20 hands and take turns going first.

Before you choose, the bot shows how often it plays each card this way. Red cards are bluffs. After each hand it shows its card and says why it did what it did. It also tells you what your choice was worth, luck aside.

## Why does it bluff?

**With a 1, it can't win any other way.** A middle card can win without a bet, so the bot never bets one. A 1 only wins if you fold.

**Its lies get its good cards paid.** If it never lied, you would fold whenever it bet, unless you had a very good card.

**One bet in three is the balance.** At that rate, if you hold a 3 to 7, calling and folding are worth the same on average. Knowing the odds doesn't help you, so it can show them to you.

The page has a dial that changes how much it lies. This is what a perfect opponent who knows its habits would win:

| How it plays | Chips lost per 100 hands |
|---|---|
| Never bluffs | 13.3 |
| Bluffs half as often as it learned | 6.0 |
| As it learned | 0.02 |
| Bets every bad card | 46.9 |

You can still win a 20-hand game by luck. "Can't beat it" is about the average over many hands.

## How it learned

Nobody told it to bluff. It starts by betting every card half the time and plays itself. After each round it does more of whatever it regrets not doing. The method is called counterfactual regret minimization, and it's about 40 lines in [`brain.js`](brain.js). It isn't a neural network.

It practises 900,000 hands while the page opens, which takes a fraction of a second. The page can replay it.

## Limits

- This is a tiny game, not Texas hold'em. It is a ten-card version of [Kuhn poker](https://en.wikipedia.org/wiki/Kuhn_poker).
- The bot doesn't study you or change its play to punish your habits. It just can't be exploited.
- "Lie" means betting a card from 1 to 5.

## Similar projects

[poker-cfr](https://github.com/rkparikh77/poker-cfr) lets you play a Leduc hold'em bot that shows its odds after each hand and marks its bluffs. [Tiny GTO](https://github.com/melvincarvalho/poker) solves three small poker games in the browser and trains you on them. [Poker-AI](https://github.com/Gongsta/Poker-AI) plays full hold'em. Tell-All shows its odds before you decide, and lets you change how much it lies.

## Files

- `brain.js`: the rules, the learning and the sums
- `page.js`, `style.css`, `index.html`: the game
- `tools/film.js`: films the demo. The hands in it are picked by hand.

```
node --test test/brain.test.js   # check the claims above
node build.js                    # pack everything into one file, tell-all.html
```

## Credits

Typefaces: [Rokkitt](font/rokkitt-OFL.txt) and [Instrument Sans](font/instrument-sans-OFL.txt), both SIL Open Font License. Code is MIT.
