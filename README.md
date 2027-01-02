# RoboRescue

**[Play RoboRescue](https://sanilsharpsheep.github.io/roborescue/)** in your browser. Nothing to install.

[![The RoboRescue welcome screen: a gecko guide and a friendly rescue robot by a river](docs/images/welcome.jpg)](https://sanilsharpsheep.github.io/roborescue/)

A browser game for kids ages 6 to 12 where players (Rescuers) build one friendly Rescue Bot, give it animal-inspired parts (biomimicry), and use it on Texas flood missions. Built for the Congressional App Challenge.

Works on iPad, Chromebook, laptop and phone. Water World has 3 missions (Clear the Flood, Inspect the Bridge, Deep Water Rescue) and Underground has its first one (Burrow Rescue); other worlds are coming soon.

## Play
Pick a Rescuer, then build the Rescue Bot in three steps: **Move** (animal-inspired part), **Sense** (Echo, Heat, Water or Gas) and **Think** (IF/THEN rules). Then drive it through the mission: drag, tap or use the arrow keys to move, and press the sensor button (or space) to search. The robot follows its own IF/THEN rules, and the parts decide if it can do the job. HELP ME lets the robot drive itself. Collect golden gears to unlock robot trails, take a short quiz, and earn an animal badge.

| Build the bot | Clear the Flood | Burrow Rescue |
| --- | --- | --- |
| ![Choosing fins, an echo sensor and an IF/THEN rule for the robot](docs/images/build.jpg) | ![The robot nudging logs out of a river](docs/images/clear-the-flood.jpg) | ![The worm robot searching a tunnel for a lost beaver](docs/images/burrow-rescue.jpg) |

## Run it
```
npm install
npm run dev
```
Build for the web with `npm run build` (output in `dist/`). `npm run preview` serves the build locally.

## Publish (GitHub Pages)
A workflow in `.github/workflows/pages.yml` runs the tests, then builds and publishes on every push to `main`. If a test fails, the live game stays as it was. In the repository, open Settings → Pages and set Source to **GitHub Actions** once.

## How it works
Vite + plain JavaScript modules. Canvas 2D draws each mission, Web Audio makes the sound effects and soft background music (no audio files), and the browser reads text aloud. Progress is saved in the browser (localStorage). No accounts, no data collected, no outside services: fonts are bundled and pictures are WebP.

```
src/screens   one file per screen (welcome, who, home, missions, build, play, quiz, result, badges, settings)
src/game      one file per mission (rules and scoring), parts and sensors, and the game engine:
              engine.js (moving, scanning, winning), robot.js and paint.js (drawing), network.js (paths)
src/game/levels  the playable part of each mission
src/data      missions, worlds, badges, help text
src/ui        top bar, profile menu, dialogs, sound, music, read aloud
src/styles    tokens, base and screen CSS
public/art    pictures (WebP, plus JPG scenes)
docs          kid test script and README pictures
test          checks for the rules and saved progress, plus a pretend player that plays every robot in every mission (npm test)
```

To add a mission or world, see the RoboRescue Builder Guide.

## Credits and AI disclosure
See [CREDITS.md](CREDITS.md).

## License
The game code is released under the [MIT License](LICENSE). Third-party fonts, icons and tools keep their own licenses, listed in [CREDITS.md](CREDITS.md).
