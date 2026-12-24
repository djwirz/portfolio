# A scoreboard for 8-ball that props on the pool rail, and the small system that grew around it

**Live:** https://djwirz.github.io/rack-clock/ · **Code:** https://github.com/djwirz/rack-clock · **Skills proven:** TypeScript, Lit, PWA, Playwright, Accessibility, Property testing

## The story
**Context.** At a pool table the score lives in someone's head, and the line for the next game is a shouted argument. rack-clock is a phone laid in landscape on the rail and laid out like a chess clock: a half for each player, a queue of initials along the bottom for who plays next, a game clock, an optional shot-clock ring, and a quick match mode (first to N racks). It is for me and my friends at a table, with no accounts and nothing to install. It grew into the front end of a small set of repos: [pool-match](https://github.com/djwirz/pool-match) (the match rules, an npm package), [bracket-engine](https://github.com/djwirz/bracket-engine) (brackets worked out from results, an npm package) and [rack-tournaments](https://github.com/djwirz/rack-tournaments) (a tournament app, still being built).

**My role and constraints.** Solo project, AI-assisted (Claude Code), in small slices with one pull request each. It has to work at a table with no signal, so it is a static page that installs to the Home Screen and keeps everything on the phone.

**Key decisions.**
1. **A static app with no backend.** One less thing to run, and a sleeping server can never sit under a casual game. ([ADR 0002](https://github.com/djwirz/rack-clock/blob/main/docs/adr/0002-static-phone-local-app.md))
2. **A pure core, tested at the core.** The rules of the queue, winner stays on, undo and circling a player are plain functions with property tests, and the screens only draw them. ([ADR 0004](https://github.com/djwirz/rack-clock/blob/main/docs/adr/0004-pure-core-tested-at-the-core.md))
3. **A session moves to another phone inside a link,** so no server is needed to hand the table over. ([ADR 0007](https://github.com/djwirz/rack-clock/blob/main/docs/adr/0007-move-a-session-in-a-link-fragment.md))
4. **Match mode is separate from casual play, and the clock never learns about tournaments.** The match rules live in a small versioned package, pool-match, and a tournament system would be its own set of repos. ([ADR 0010](https://github.com/djwirz/rack-clock/blob/main/docs/adr/0010-match-mode-and-the-tournament-backend.md), [ADR 0011](https://github.com/djwirz/rack-clock/blob/main/docs/adr/0011-match-sessions-and-the-pinned-contract.md))
5. **Demo pictures are made by a script from the real app,** so they cannot drift from it. ([ADR 0006](https://github.com/djwirz/rack-clock/blob/main/docs/adr/0006-demo-media-generated-by-script.md))

**What went wrong.** The first property tests passed without running: the assertion was asynchronous and was not awaited, and only breaking the code on purpose and seeing nothing fail showed it. The accessibility scan found two real faults on the queue strip (wrong list structure and low contrast), and later a contrast failure on the match buttons. A keyboard bug re-clicked the Add button when a sheet closed with Enter, and only the end-to-end test caught it. The first link format for moving a session dropped a field the state check needs, found by its own round-trip test. The first demo recordings differed from run to run because the fake clock in the test browser kept running.

**Result.** Live and playable. It installs, opens with no signal and keeps tonight's session on the phone. A plain-words guide at /guide/ tells friends what works today, what is next and what is later.

## The evidence
- End-to-end tests drive the built app at phone sizes in landscape and portrait: offline use, updating, moving a session, a whole match, and axe accessibility scans.
- Unit and property tests on the core, the store and the session-transfer code.
- CI on every pull request and a Pages deploy from main. ADRs 0001 to 0012.
- Match scoring comes from the published pool-match package (pinned to 0.1.1); its [demo](https://djwirz.github.io/pool-match/) runs the real package in the browser.
- Known limits: the checks run on emulated phone screens, and I have no record yet of a full evening used at a real table. Match mode scores a match but sends nothing anywhere; confirming a result is meant to be the tournament app's job, and that part is not built. 8-ball only.
