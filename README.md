# Lollop
by Kent Boyle

A small round bird, a long warm scarf, and winter right behind. Play it in a browser, or on an iPhone or iPad open the site in Safari and choose Share, then Add to Home Screen.

- Hold **Space** (or click/touch) to dive, release to soar. Three smooth landings in a row light a boost that lasts until a bad landing (gold stars and a timer show it is running). Hold **Shift** (or the Look back button) to see winter behind you; the game keeps running. **P** pauses, **M** mutes.
- **Choose character** picks who flies: Lollop the bird, Pebble the penguin or Puddle the platypus. They all handle the same; looks and voices are in `CAST` and `BUILD` in `src/bird.js`.
- Add `?auto` to the address to watch the demo pilot.
- Source is in `src/`. After editing, run `python3 build.py` to rebuild `index.html` (the website) and `lollop.html` (one file to play locally).
- Tuning: how hard winter chases is the `WINTER` block in `src/sim.js`, next to gravity and boosts; `LANDING` there sets how forgiving landings are, `GUST` the wind at the end of an island and `CROSS` the glide between islands; the first island's guiding wind is planned in `src/plan.js`; hills in `src/course.js`; island colours in `src/materials.js`.

Uses three.js (MIT, see `vendor/three/LICENSE`).

Graphics: `src/quality.js` decides how sharp to draw (phones start at one pixel per screen pixel and give up small extras before sharpness); `src/post.js` does the glow and colour finish. The pause screen has a "Show graphics info" button with the frame rate and sharpness.
