# Swapfall

A turn-based slapstick tactics game in which **you are a hat**. Whoever wears you does what you want, and everyone else aims at you. You have no weapon: jump to another head at the last moment and let them hit each other.

Play it: https://johannesrabauer.github.io/swapfall/ (phone or desktop, German or English)

![Swapfall: the hat on its doll beside the carousel, with red squares about to be hit](docs/screenshots/play.webp)

<p align="center">
  <img src="docs/screenshots/menu.webp" height="200" alt="Start screen">
  <img src="docs/screenshots/two-players.webp" height="200" alt="Two players on one device">
  <img src="docs/screenshots/phone.webp" height="200" alt="On a phone, in German">
</p>

## How to play

- **Red squares get hit** after your move. Everything standing there is knocked out, whoever it is.
- **Jump** along a blue line onto another head, or **walk** with your current head to a blue button. Every kind of doll moves, aims and helps in its own way.
- 1 knockout in a turn gives 10 points, 2 give 40, 3 give 90, and so on. From 4 at once you also win back one turn of thread.
- A head tires of you after three turns and throws you off. Without a head you have one turn to find a new one.
- Knock out enough dolls before the **thread** runs out. After that every turn costs a stitch. You have three stitches.
- Nine floors, a rival crown on floors 4 and 9, then endless themed floors. Between floors you sew on trims that change how you play, or choose one of two trapdoors.
- Behind the trapdoors (from floor 5) wait **special rooms** that bend one rule: draughty hall, carousel, waxed floor, hot heads, courier.
- There is always at least one move that costs you nothing (one turn's safety; planning your thread is up to you).

**Two players:** two people take turns on one device. Dolls aim at the nearer hat, and the shots land once both have moved. Jump onto the other hat's head to steal it. First to win two rounds; the loser of a round sews on a trim, and later rounds take place in a special room.

**Daily run:** the same run for everyone that day.

## Controls

| | |
|---|---|
| Touch or mouse | Tap a target. Hold (or hover) to see what would happen, slide off to cancel. Press a doll to see its aim. |
| Keyboard | Arrows or WASD choose, Enter or Space plays, U undo (once per run), M sound, Esc pause, 1 to 3 pick a trim or trapdoor |

Tapping during the action fast-forwards it.

## Run and test

Plain HTML, CSS and JavaScript modules: no build, no dependencies, no requests to other servers. Needs Node 22 or newer for the tools.

```
npm start        # http://localhost:4180/swapfall/
npm test         # rules, fairness over thousands of boards, translations
npm run sim      # how far bots of different skill get (options: runs, bots, knots, hat)
node tools/duelsim.js
```

`public/js/game.js` holds all rules without any DOM access and with its own seeded random generator. `stage.js` draws and animates, `art.js` holds the drawings, `main.js` the screens and input, `i18n.js` every text. `series.css` and `series.js` are shared by all ten games of the series and must not be changed here; `STYLE.md` explains the common look. A push to `main` runs the tests and publishes `public/` to GitHub Pages.

---

## Deutsch

Ein rundenbasiertes Slapstick-Spiel, in dem **du ein Hut bist**. Wer dich trägt, tut, was du willst, und alle anderen zielen auf dich. Eine Waffe hast du nicht: Spring im letzten Moment auf einen anderen Kopf und lass sie sich gegenseitig treffen.

- **Rote Felder werden** nach deinem Zug **getroffen**, egal wer dort steht.
- **Spring** an einer blauen Linie entlang auf einen anderen Kopf oder **lauf** mit deinem Kopf zu einem blauen Knopf.
- Mehrere auf einmal zählen viel mehr: 10, 40, 90 Punkte und so weiter. Ab 4 auf einmal bekommst du Faden für einen Zug zurück.
- Jeder Kopf hat nach drei Zügen genug von dir und wirft dich ab. Ohne Kopf hast du einen Zug Zeit, einen neuen zu finden.
- Hau genug Puppen um, bevor der **Faden** zu Ende ist. Danach kostet jeder Zug eine Naht.
- Neun Etagen, auf Etage 4 und 9 wartet die Krone, danach geht es endlos weiter.
- Zwischen den Etagen nähst du dir etwas an oder wählst eine von zwei Falltüren. Dahinter warten **besondere Räume**: Durchzug, Karussell, Bohnerwachs, Hitzköpfe, Eilbote.

**Zu zweit:** Zwei Leute ziehen abwechselnd an einem Gerät und klauen sich gegenseitig die Köpfe. **Steuerung:** Antippen oder Klicken; gedrückt halten zeigt, was passieren würde. Tastatur: Pfeile oder WASD, Enter, U zurück, M Ton, Esc Pause. **Starten:** `npm start`, **testen:** `npm test`.

## Licence / Lizenz

[MIT](LICENSE) © 2026 Johannes Rabauer
