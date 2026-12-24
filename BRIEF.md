# Swapfall: brief

Turn-based on a small board, about 7x7. Enemies announce exactly where they will strike next. You have no weapon. You act, then all announced attacks land, then everyone aims anew.

## The twist: you are a hat

A living hat, and whoever wears you is in charge, and is everyone's target.
- You need a head. On your turn you either walk with your current wearer or jump onto another head in a clear line. The wearer you leave stays standing there, bewildered, exactly where the shots are about to land.
- Every wearer moves and attacks in their own way, as in chess. With the body you also get its abilities, so you choose not only a safe spot but also who you want to be next.
- Everyone aims at the hat. So you pull their aim to where you want it, jump away at the last moment and let them hit each other. Several in one turn multiply the points.
- A wearer you keep too long gets used to you, starts resisting and throws you off after a few turns. So you have to keep moving.
- A hat without a head survives one turn on the floor.

Short runs of a few minutes, with floors or waves, and small choices between them that change how you play (for example the hat grows a feather, becomes heavier, or can bounce off a wall).

## Two players

Two hats on one board, taking turns. You steal each other's heads and lure the shots onto the other. Fully playable by passing one phone back and forth.

## Controls

Tap or click the target square, with every possible move shown; arrow keys plus Enter on a keyboard. One undo per run, as long as nothing random was revealed.

## Main risk

Deaths must never be unavoidable: the generator has to guarantee at least one safe move every turn, and a test must prove it over thousands of boards. Threats, jump lines and each wearer's abilities must be readable without a manual. And turn-based must not mean stiff: let the resolution be quick, funny slapstick.

## Requirements for every game in this series

**Languages.** German and English, complete: every menu, hint, result, button, aria-label, page title and copied result text. Pick the language from `navigator.language` (German for `de*`, otherwise English), with a visible DE/EN switch that is remembered. Keep all strings in one file with the same keys for both languages, and test that the keys match. German uses informal "du", real umlauts and natural phrasing, not word-for-word translation. German text is longer: check it fits on a phone.

**Devices.** Equally good on phone and desktop. Touch, mouse and keyboard all work. Test 360x640 and 390x844 portrait, 844x390 landscape and 1440x900. No sideways scrolling, no page scroll or zoom while playing, touch targets at least 44 px, respect safe areas.

**Two players.** On one shared device, no server and no accounts. It must work both with two people touching one phone or tablet and with one keyboard on desktop. Single player stays the main mode.

**Feel.** Rules clear within 10 seconds of playing, taught inside the first run rather than by a wall of text. Instant restart. When you lose, it is clear why. Hard to master: skill must beat luck. Best scores kept in localStorage, and the game still runs when storage is blocked.

**Tech.** Plain HTML, CSS and JavaScript modules, no build step and no runtime dependencies, no requests to other servers (no web fonts, no CDN, no tracking). Graphics drawn in code, sound synthesised with WebAudio, with a mute button. Rules live in their own module without DOM access, use a seeded random generator and a fixed time step, so play is identical at 60 and 144 Hz. Runs from any static server, including from a subfolder.

**Look.** Its own distinct art direction that fits this game. Not a generic neon-on-black look, and not a copy of the sister games.

**Accessibility.** Respect `prefers-reduced-motion`, no harsh flashing, never rely on colour alone.

**Tests.** `node --test` for the rules and the translations. Also write simple bots of different skill, and use them to tune: a beginner's run lasts about 30 to 90 seconds, a stronger bot clearly outscores a weaker one, and no bot survives forever with a dull safe strategy. Keep each simulation under about a minute.

## Publishing

The user asked for each game to be published on GitHub Pages by GitHub Actions. Pages is already enabled for this repository, and `.github/workflows/pages.yml` is in place: on a push to `main` it runs `npm test`, and only if that passes it publishes the folder `public/`.
- Everything the browser needs lives in `public/`, with `public/index.html` as the start page. Nothing else gets published, and the site is open to anyone with the link, so keep notes, bots and tests outside it.
- Tests live in `tests/`, and `package.json` has a `test` script running `node --test`.
- The game is served from the subfolder `/swapfall/`, so all paths are relative.
- The first push that contains `public/` starts the pipeline, so push only once the game is playable.
- Address: https://johannesrabauer.github.io/swapfall/

## Fun comes first

The user cares most about gameplay: is it really fun, is the progression right, can you play it through, do look and feel hold up? Working and tested is not enough.

**Play it yourself.** Bots prove balance, not fun. Play many full runs in a real browser with real input, in every mode, and write down where it is dull, confusing, unfair or sluggish. Play first as someone who has never seen it, then as someone who wants the record. Fix the worst thing, play again, and repeat until a round turns up nothing serious.

**Progression within a run.** A small success in the first 10 seconds. After that something new roughly every 20 to 40 seconds (a new kind of creature, object, rule or place), each introduced safely before it gets dangerous. Tension rises in waves with short breathers, not in a straight line.

**Progression across runs.** A reason to come back on run 5 and on run 50: goals that teach better play, things to unlock that change how you play and not just colours, a daily challenge that is the same for everyone. No guilt mechanics, no waiting timers, no grind.

**Feel.** Every input answers at once in picture and sound. Big moments get a short freeze, a bit of shake and a rising sound; small ones stay small. Restart takes under a second. The end screen shows what you nearly had.

**Add cool things.** Once the core is fun, add two to four features that deepen the twist. Leave out anything that is only more content.

Record what you found and changed in a short `PLAYTEST.md`.

## Done means

- Playable start to finish in one-player and two-player mode, in both languages, checked in a real browser at the sizes above with no console errors
- Tests pass
- You played it through yourself in every mode, and the last round of play turned up nothing serious
- `README.md` in English with a German section: what it is, how to play, controls, how to run and test it
- The pipeline has run green and the published page loads and plays
- Committed in sensible steps and pushed to `main` of this repository

Not included unless the user asks: making the repository public (it stays private), a licence, accounts, online play, ads.

Local test server: use port 4180, since sister games are built at the same time on this computer. Memory is tight: run one bot simulation at a time, and close browser tabs and servers you no longer need.
