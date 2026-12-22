# Sushi Slice

*Cut Smart. Pack Perfect.*

A cozy cutting-and-packing puzzle that runs in the browser. Each level puts sushi on a cutting board next to a bento box. The sushi is too big or the wrong shape to fit, so you slice it into pieces and pack every piece in. Cuts are always straight lines between the squares, and you only get a few. Line pieces up against each other on the board and one slice cuts them all, for the price of one cut. The goal isn't to cut a lot. It's to make the *right* cuts.

- 60 hand-made levels in 6 chapters, plus 20 Perfect Cut puzzles and 12 Challenge puzzles
- Endless, Time Attack and Daily Challenge modes, with fresh puzzles made by the game
- 7 ingredients (salmon, tuna, cucumber, avocado, tamago, crab and shrimp), customers with orders, locked pieces, garnishes, dividers and boxes that only take certain ingredients
- Stars, coins, 30 achievements, a daily gift, and a shop with 42 cosmetic items: sushi styles, bentos, restaurants, cutting boards, knives with their own cut effects, chef mascots and music
- Every picture is SVG drawn in code, and all music and sound is made live with Web Audio, so there are no image or sound files apart from the app icons
- Works with a mouse, touch or keyboard, on phones and desktops
- Installs as an app on phones and computers, with its own icon, and plays without the internet

## How to run it

There is nothing to install and no build step. The game is plain HTML, CSS and JavaScript, the same as FitXPress.

- **Quickest:** double-click `index.html`. It opens in your browser and runs straight from the folder.
- **As a website:** upload the whole folder to any static web host, such as Vercel, GitHub Pages, Netlify or your own server. Keep the folders as they are. Players don't need the `tools` folder, so you can leave it out. Only the website version can be installed as an app (see below).

The two fonts (Fredoka and Zen Maru Gothic) come from Google Fonts. Once the game has been opened from its website, it keeps a copy of them for playing offline. Opened as a file without an internet connection, it uses the computer's own fonts instead.

Progress is saved in the browser (`localStorage`, keys starting with `sushislice.`), so it stays on that browser and device. **Settings → Reset progress** clears it.

## Install it as an app

Sushi Slice is a PWA (progressive web app): a website that players can install like an app. Once installed, it has its own icon on the home screen or desktop, opens in its own window without the browser's address bar, and plays without the internet. There's no app store and nothing to pay.

How players install it, from the game's website:

| Device | How |
| --- | --- |
| Android phone (Chrome, Edge, Samsung Internet) | **Settings → Get the app → Install Sushi Slice**, or **Install app** in the browser's menu |
| Computer (Chrome or Edge) | The same button, or the install icon at the right of the address bar |
| iPhone or iPad | Tap the **Share** button, then **Add to Home Screen**. The game's Settings say so too |
| Mac (Safari) | **File → Add to Dock** |

- **Updates are automatic.** The app always asks the website for the newest files, so after you push a change, players get it the next time they open the app while online. Offline, it opens the last version it saw.
- **Saves:** on Android and in Chrome or Edge, the app and the browser share one save. On iPhone, iPad and Mac Safari, the installed app keeps its own save, separate from Safari's.

How it works:

- `manifest.webmanifest` gives the app its name, colors and icons.
- `sw.js` is the offline helper (a "service worker"). The browser runs it in the background and it keeps a copy of the game's files. It only runs on a website (https), never when `index.html` is opened as a file. **When you add a new file to `index.html`, add it to the `FILES` list in `sw.js` too.**
- `js/install.js` starts `sw.js` and runs the **Get the app** card in Settings.
- The icons are made from `icons/icon.svg`. To change them, edit that file, then run `node tools/make-icons.js` (it needs Google Chrome or Microsoft Edge to draw the pictures).
- Opened as a file, the browser's console shows an error about `manifest.webmanifest`. That's harmless: browsers only read the manifest from a website.

## How to play

Fill every square of the bento with sushi to finish the level.

1. **Aim:** tap a piece of sushi. A dashed knife line appears on the grid line nearest your finger. Tap somewhere else on the piece to move it.
2. **Cut:** tap **Slice!**, or tap the same spot again. The cut goes straight through the whole piece, so a U-shaped piece can fall into three.
3. **Stack:** pieces on the cutting board snap to its squares. Push one right up against another so the knife's line runs through both, and one slice cuts every piece touching along that line. It counts as a single cut, and a "2 in 1!" pops up. Leave a square of space and a piece is safe. Pieces already in the bento are always cut on their own.
4. **Pack:** drag the pieces into the bento. A **green** outline shows where a piece will land. A **red** one means it can't go there, and a short message says why.
5. **Turn:** pieces can be turned, but not flipped over. Turning a piece can save you a cut, or line it up for a stacked slice.

| Action | Mouse / keyboard | Touch |
| --- | --- | --- |
| Aim the knife | Click a piece. Arrow keys slide the line along it | Tap a piece |
| Cut | **Slice!**, click the same spot again, or `Enter` | **Slice!** or tap the same spot again |
| Move a piece | Drag it | Drag it |
| Stack pieces | Drag a piece right up against another. The knife line then shows every piece it will cut | Same |
| Turn a piece | **Turn** button, `R` (`Shift`+`R` the other way) or right-click. While dragging: `R`, `Space` or the mouse wheel | **Turn** button, or tap with a second finger while dragging |
| Stop aiming | `Esc` or the ✕ button | The ✕ button |
| Undo your last move: a slice, or putting, moving or turning a piece | **Undo**, `U` or `Ctrl`+`Z` | **Undo** |
| Get a hint (it lines pieces up for you when a stacked slice is best) | **Hint** or `H` | **Hint** |
| Pause | `Esc` or the pause button | The pause button |

### Things you'll meet

- **Garnishes** (wasabi, ginger, shiso, lemon, edamame, a dish of soy sauce) sit in some squares. Those squares stay empty.
- **Locked pieces** have a dashed edge and a little padlock. They can't be cut, but you can still move and turn them.
- **Dividers** split a bento into sections. A piece can't lie across a divider.
- **Section tags** on the frame, like *Salmon*, mean that section only takes that ingredient. A section in the middle of the box shows its tag as a small badge inside it.
- **Customers** bring an order card, such as "exactly three pieces of tuna", "every salmon piece the same size" or "no piece bigger than four squares". The bento only counts as finished when the order is met, and the card ticks off each part.
- **Two bentos:** later levels have two boxes to fill at once.

### Stars and coins

- **3 stars:** finish with the fewest cuts possible (the gold dots on the knife counter), without a hint. The fewest counts stacking, so on many levels three stars means slicing several pieces at once.
- One cut over the target, or a hint, costs a star. Two or more cuts over costs two. You always get at least 1 star.
- **Undo** takes back your last move, whatever it was: a slice, or putting a piece in the bento, moving it, taking it out or turning it (or a hint lining pieces up). Undo never costs a star. An undone slice gives the cut back, so it doesn't count at all, and any star it cost comes back.
- You can't make more cuts than the counter allows. The counter always has room to finish by cutting one piece at a time, plus the chapter's spare cuts: early chapters give spare cuts, and from Chapter 5 on there are none, and only a few slices can be undone. Perfect Cut is the exception: there you get exactly the target, so stacking is a must.
- The pause menu lists the level's rules, and says so when stacking can save cuts.
- Coins come from first clears, new stars, perfect cuts, customer orders, achievements, the daily gift and the modes. Spend them in the **Shop**. Everything there only changes how the game looks or sounds.

### Unlocking

- Levels open one after another. Finishing a chapter opens the next one and gives that chapter's reward item.
- **Time Attack**, **Endless** and **Daily Challenge** open after Chapter 1, **Perfect Cut** after Chapter 2 and **Challenge** after Chapter 3.

## Chapters and modes

| Chapter | What's new | Spare cuts | Reward |
| --- | --- | --- | --- |
| 1. The Beginner Chef | Tiny bentos, straight rolls, step-by-step tutorials (Square Meal teaches stacking) | 2 | Bamboo cutting board |
| 2. The Sushi Apprentice | L, T, U and S shapes, bigger boxes, turning matters | 1 | Sesame sushi style |
| 3. The Skilled Cutter | Garnish squares and locked pieces | 1 | Lacquer bento |
| 4. The Bento Specialist | Dividers, section tags and customer orders | 1 | Tatami room |
| 5. The Sushi Master | Two bentos, big grids, 3 slice undos | 0 | Golden sushi style |
| 6. The Grand Sushi Chef | Everything at once, 1 slice undo | 0 | Golden knife and the Toro chef |

| Mode | How it works |
| --- | --- |
| Classic | The six chapters above |
| Time Attack | Three minutes to pack as many bentos as you can. Skipping one costs 10 seconds |
| Endless | Puzzle after puzzle, slowly getting harder. It remembers where you got to |
| Daily Challenge | One new puzzle a day with a twist, and a bonus for keeping a streak |
| Perfect Cut | You get exactly the fewest cuts possible, stacking included, never a spare one |
| Challenge | Each puzzle has its own odd rule, such as no turning, no undoing slices, or seven ingredients in seven sections |

## Files

```
index.html            the page: every screen and overlay
css/style.css         all styles, including the shop looks (as CSS variables)
js/core.js            shared helpers, ingredients, saving, random numbers
js/poly.js            shapes made of squares: turning, cutting, outlines
js/solver.js          the bento grid, the packer, the fewest-cuts and fewest-slices searches, stacking and the win check
js/levels.js          the six chapters, Perfect Cut and Challenge puzzles
js/leveldata.js       made by tools/build-levels.js: the fewest slices, the fewest without stacking, and a solution for each puzzle
js/generator.js       makes the Endless, Time Attack and Daily puzzles
js/art.js             all the SVG art: sushi, faces, garnishes, knives, mascots, customers, icons
js/shop.js            the shop's items and prices
js/audio.js           music themes and sound effects (Web Audio)
js/game.js            the puzzle screen: aiming, cutting, dragging, turning, hints, winning
js/ui.js              menus, progress, rewards, achievements, modes, shop, settings
js/install.js         installing it as an app: starts sw.js and runs the Get the app card in Settings
sw.js                 the offline helper (service worker): keeps a copy of the game's files
manifest.webmanifest  the app's name, colors and icons
icons/                the app icons: icon.svg and the PNGs made from it
tools/build-levels.js checks every puzzle and writes js/leveldata.js (needs Node.js)
tools/make-icons.js   makes the PNG icons from icons/icon.svg (needs Node.js and Chrome or Edge)
```

The puzzle code (`core`, `poly`, `solver`, `levels`, `generator`) doesn't touch the page, so Node can load it to check levels.

**How a win is checked.** When the last square is filled, `SS.solver.validate()` checks the whole bento from scratch: no piece outside the box, on a garnish, overlapping another, across a divider or in a section that doesn't take it, no empty squares, no pieces left on the board, the cut limit kept, and the customer's order met. Only then does the level end.

**How stacking works.** One rule decides which pieces a slice goes through: `SS.solver.boardRun()`. A piece joins when the knife's line crosses it and it touches the knife level with, or one square along from, a piece already in the slice. The solver's fewest-slices search (`SS.solver.minSlices()`) only counts a slice as possible if `SS.solver.stackLayout()` can really line its pieces up that way on a board, and the hint uses the same layout to line the pieces up for you.

## Making levels

Levels live in `js/levels.js`. A level looks like this:

```js
L('Salmon Side', ['AAB', 'AAB', 'AAB', 'AAB'], [['salmon', '11111/1..../1..../1....'], ['tuna', '11./.11']], {
  rules: { A: 'salmon' }, tip: 'See the tag on the box? That side only takes salmon.'
})
```

- **The bento:** one string per row. `.` is a square, `#` is a garnish, and letters name sections, with dividers drawn between different letters.
- **The sushi:** `[ingredient, shape]`, with shape rows split by `/` and `1` for a square. Add `{ lock: true }` for a piece that can't be cut.
- The sushi must have exactly as many squares as the bento has free squares.
- Other options: `rules`, `boxes` (two bentos), `goal` (a customer's order), `customer` and `say`, `limit`, `slack`, `undo`, `turn: false`, `tip` and `twist`. The notes at the top of `js/levels.js` explain each one.

After changing levels, run:

```
node tools/build-levels.js
```

It checks that every puzzle has the right number of squares and can be solved. It finds the fewest slices with stacking (the 3-star target) and the fewest cutting one piece at a time (which sets the cut limit). It replays both answers from scratch, checks that every stacked slice can really be lined up on a board, puts each through the same win check the game uses, and writes `js/leveldata.js`. Add `--check` to check without writing, or a name such as `bento` to rebuild only those levels. If you forget, the game still works. It notices that a level changed and works out the answer itself, which takes a moment on big puzzles.

## Shortcuts for testing

Add these to the end of the address in the browser:

| Address ending | What it does |
| --- | --- |
| `#unlock` | Opens every chapter, level and mode for this visit. Nothing is saved, so it's gone after a reload without it |
| `#rich` | Adds 5000 coins |
| `#dev-bento-3` | Starts that level (chapter id and number: `beginner`, `apprentice`, `cutter`, `bento`, `master`, `grand`, `perfect`, `challenge`) |
| `#dev-bento-3-solve` | Starts it and solves it. `-solve1` leaves the last piece for you to place |
| `#mode-endless` | Starts a mode: `time`, `endless`, `daily`, `perfect`, `challenge` |
| `#levels`, `#shop` | Opens that screen |
