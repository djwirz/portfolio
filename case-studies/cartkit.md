# A Nintendo dev loop built from scratch: edit assembly, see the ROM a second later

**Code:** https://github.com/djwirz/cartkit · **Skills proven:** 6502 assembly, Python, Make, pytest, GitHub Actions

There are three ROMs. Each has a page on the project's website, in plain language, with a recording made in a headless emulator. There is nothing to play in the browser.

- **[Spaceship](https://djwirz.github.io/cartkit/):** a small ship flies with the d-pad over a brick floor, past drifting hills and clouds. No goal and no enemies.
- **[Mower](https://djwirz.github.io/cartkit/mower.html):** a golf hole that mows itself, made to be left running and watched. An early version; the controller does nothing.
- **[Backyard](https://djwirz.github.io/cartkit/backyard.html):** a fire whose smoke drifts over the fence to the neighbour. An early version; the controller does nothing.

## The story
**Context.** I have always wanted to make a Nintendo ROM and had no working setup. A dev loop decides whether a later game gets made: if an edit takes a minute to see, nothing gets made. So the first milestone is the loop, not a game. 6502 assembly goes in, a ROM comes out, it opens in an emulator about a second after a file is saved, and a headless test in CI proves that the sprite moves when a button is pressed. That first ROM is the spaceship; the mower and the backyard fire came after it, in the same repo. The story below is mostly about that first milestone.

**My role and constraints.** Solo project, AI-assisted (Claude Code), thin slices with one pull request each, a written spec first. It is a curiosity: it does not show cloud, web, data or healthcare work, and these are small programs that work, not a body of work. It is on the workbench because I wanted it, not as a career move.

**Key decisions.**
1. **Assembly only, no C layer and no framework, on the simplest mapper.** Everything on screen is code I can read in an evening. ([ADR 0002](https://github.com/djwirz/cartkit/blob/main/docs/adr/0002-ca65-assembly-only.md), [ADR 0003](https://github.com/djwirz/cartkit/blob/main/docs/adr/0003-nrom-mapper.md))
2. **Mesen for people, a Python emulator for tests.** Mesen is never run in CI; `cynes` runs the ROM headless and the tests press buttons and look at the frame. ([ADR 0005](https://github.com/djwirz/cartkit/blob/main/docs/adr/0005-mesen-for-humans-cynes-for-ci.md), [ADR 0007](https://github.com/djwirz/cartkit/blob/main/docs/adr/0007-ci-builds-and-runs-the-rom-headless.md))
3. **Art as small PNGs turned into tiles by a Python tool,** with palettes in a TOML file. ([ADR 0006](https://github.com/djwirz/cartkit/blob/main/docs/adr/0006-python-asset-pipeline.md), [ADR 0008](https://github.com/djwirz/cartkit/blob/main/docs/adr/0008-asset-formats.md))
4. **One folder and manifest per ROM,** so the build, the shared tests and the website pick up a new ROM from its folder. ([ADR 0018](https://github.com/djwirz/cartkit/blob/main/docs/adr/0018-one-folder-and-manifest-per-rom.md))

**What went wrong.** The spec linked an archived Mesen instead of the maintained fork. Mesen would not start on macOS until a library was copied into place by hand. The screen filled with noise once real tiles existed, because video memory is not zero at power-on in the emulator and the first ROM only looked clean while every tile was blank. A "stays on screen" test passed for a broken ROM whose sprite had wrapped to a one-pixel sliver; breaking the ROM on purpose found it. A pinned action hash was typed from memory and caught before the commit.

**Result.** `make` builds all three ROMs, `make test` runs them headless, and CI is green. The spaceship is finished as first planned; the mower and the backyard are early. None is a game and there is no sound; the only scrolling is the spaceship's background.

## The evidence
- CI builds the ROMs and runs them headless on every pull request. The tests press buttons and look at the result: the ship moves the way pressed and stays on screen, the mower mows with nothing pressed, and the controller changes nothing in the mower or the backyard.
- Python unit tests for the art, palette and website tools, and checks on the ROM files and symbol files.
- ADRs 0001 to 0021; the repo's own [case study](https://github.com/djwirz/cartkit/blob/main/docs/case-study.md), about the first milestone only, has the timings and the full list of mistakes.
- Known limits: emulators only, never run on real hardware, and nothing checked about cycle timing. Recording colours may differ slightly from other emulators.
