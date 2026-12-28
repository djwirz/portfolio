# A Nintendo dev loop built from scratch: edit assembly, see the ROM a second later

**Code:** https://github.com/djwirz/cartkit · **Skills proven:** 6502 assembly, Python, Make, GitHub Actions

The repo's README plays a short recording of the ship over the floor, made in a headless emulator. There is also a [plain-language page](https://djwirz.github.io/cartkit/) with the same recording and notes on pixel art and real cartridges.

## The story
**Context.** I have always wanted to make a Nintendo ROM and had no working setup. A dev loop decides whether a later game gets made: if an edit takes a minute to see, nothing gets made. So the first milestone is the loop, not a game. 6502 assembly goes in, a ROM comes out, it opens in an emulator about a second after a file is saved, and a headless test in CI proves that the sprite moves when a button is pressed. The ROM boots, draws a brick floor and moves one ship with the d-pad.

**My role and constraints.** Solo project, AI-assisted (Claude Code), five slices with one pull request each, a written spec first. It is a curiosity: it does not show cloud, web, data or healthcare work, it is not deployed, and under 300 lines of assembly is a toy that works, not a body of work. It is on the workbench because I wanted it, not as a career move.

**Key decisions.**
1. **Assembly only, no C layer and no framework, on the simplest mapper.** Everything on screen is code I can read in an evening. ([ADR 0002](https://github.com/djwirz/cartkit/blob/main/docs/adr/0002-ca65-assembly-only.md), [ADR 0003](https://github.com/djwirz/cartkit/blob/main/docs/adr/0003-nrom-mapper.md))
2. **Mesen for people, a Python emulator for tests.** Mesen is never run in CI; `cynes` runs the ROM headless and the tests press buttons and look at the frame. ([ADR 0005](https://github.com/djwirz/cartkit/blob/main/docs/adr/0005-mesen-for-humans-cynes-for-ci.md), [ADR 0007](https://github.com/djwirz/cartkit/blob/main/docs/adr/0007-ci-builds-and-runs-the-rom-headless.md))
3. **Art as small PNGs turned into tiles by a Python tool,** with palettes in a TOML file. ([ADR 0006](https://github.com/djwirz/cartkit/blob/main/docs/adr/0006-python-asset-pipeline.md), [ADR 0008](https://github.com/djwirz/cartkit/blob/main/docs/adr/0008-asset-formats.md))

**What went wrong.** The spec linked an archived Mesen instead of the maintained fork. Mesen would not start on macOS until a library was copied into place by hand. The screen filled with noise once real tiles existed, because video memory is not zero at power-on in the emulator and the first ROM only looked clean while every tile was blank. A "stays on screen" test passed for a broken ROM whose sprite had wrapped to a one-pixel sliver; breaking the ROM on purpose found it. A pinned action hash was typed from memory and caught before the commit.

**Result.** Finished as planned: `make` builds a ROM that boots, draws the floor and moves the sprite, `make test` runs it headless, and CI is green. It is not a game and has no sound or scrolling.

## The evidence
- CI builds the ROM and runs it headless on every pull request. The tests assert behaviour (a sprite exists, each direction moves it that way, it stops on release, it stays whole and on screen), never exact pixels or cycle timing.
- Python unit tests for the PNG-to-tile and palette tools, and checks on the ROM's header, size and symbol file.
- ADRs 0001 to 0010; the repo's own [case study](https://github.com/djwirz/cartkit/blob/main/docs/case-study.md) has the timings and the full list of mistakes.
- Known limits: not checked on real hardware, nothing about cycle timing, and hardware facts written from memory were treated as unverified until an emulator run confirmed them.
