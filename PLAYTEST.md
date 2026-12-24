# Playtest notes

Played by hand move by move (opening, floor 2, floor 5, start of a duel), and in full runs in Chrome with real taps, clicks and keys where a script chose the moves. Bots (`tools/`) were used for balance.

## What was wrong and what changed

| Found | Changed |
|---|---|
| First opening had one safe move out of twelve; the nearest tap cost a stitch | Two sleeping heads and a free column. Every move off the red row knocks out two or three |
| A dodge-only player never died, because a safe move always exists | Thread: a limited number of turns per floor, then a stitch per turn |
| First quotas were so mild that the careful bot won 53 of 60 runs | Higher quotas, less thread; it now wins about a third and always runs out of thread in the end |
| "Three safe moves on floor 1" put everyone to sleep: an empty turn | At least two dolls stay armed while a safe move exists |
| A doll directly above the tall hat did not look reachable | Blue arrow over every head you can take |
| Wearing a pincushion painted all neighbours red, though walking there is safe | Red shows only what lands anyway; your own burst has a dashed outline and shows in the preview |
| A turn took about 2 seconds on later floors | Faster playback, overlapping steps, tap to fast-forward: about 1 second |
| After eight floors every hat had every trim | Trims only after some floors, so builds differ |
| Score jumped before the hits landed | Numbers change when the dolls fall |
| Goal messages and floor banners covered the board or the result | Banner sits over the info card; goals appear inside the sheets |
| At 1024x768 the board took its width from the window height alone and pushed the side panels off screen | The panels get their room first, the board takes the rest; 1.3:1 and narrower windows use the stacked layout |
| The two-player intro was wider than a phone in portrait | Fixed picture widths |
| "3 in one turn" was reached on the first tap | Goal raised to 4, the big one to 6, score goal to 5,000 |

## Second round: look, choices, reasons to return

| Found | Changed |
|---|---|
| In 30% of all turns every safe move knocked out the same number, so it did not matter which one you took | New dolls are dealt up to five times and the first layout with a real choice is kept. Now about 4%; turns with only one safe move fell from about 5% to almost none |
| Four or more at once were possible in about a quarter of turns on the main floors | Now in more than a third, with a counter on every falling doll, a freeze, confetti and gasping survivors. Four at once also wind one turn of thread back on |
| Nothing new after the ninth floor except bigger numbers | Every other floor ends at two trapdoors. Five special rooms bend one rule each, and each door comes with a gift |
| You could not tell a good turn from the best one | "Best move!" on strong turns, and the share of best moves on the end screen |
| All needles looked the same | Three cloths per kind, and scarves, bow ties, glasses or moustaches. Dolls aim, sweat on red squares, panic, gasp, beam under your hat and grumble before they throw you off |
| "Faden: noch 1 Züge", "Sie treffen sich selbst" (hit themselves), "ihn" for the needle, "1 turns left" | Plural forms, and all texts reread in both languages |

## Balance (60 runs per bot)

| Bot | Median turns | Median floor | Reaches the ending |
|---|---|---|---|
| Beginner | 30 (was 22) | 5 (was 4) | 3 of 60 |
| Careful, no planning | 91 | 10 | 31 of 60 |
| Counts hits one move ahead | 198 | 20 | 59 of 60 |

The special rooms are about as hard as the same floor without one; the carousel is the hardest for beginners.

Duel: whoever starts wins about half of the rounds; the stronger bot wins about nine out of ten.

## Changed from the brief

- The undo works once per run at any time, also after a fatal move. New dolls drop almost every turn, so "only if nothing random was revealed" would have blocked it nearly always. The seed stays the same, so nothing can be rerolled.
- New: thread (see above). Without it the safe-move guarantee makes careful play endless.
- A hit costs a stitch and the head instead of ending the run.
- The safe-move guarantee covers the dolls, not what a human opponent does to you in a duel.

## Not checked

Real phones, Safari and Firefox, how the sound and music feel to the ear, and play with real first-time players or two real people.
