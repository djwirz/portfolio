# Holdfast again in Elixir/OTP: one process per auction, a log that rebuilds it, and a hold behind every bid

**Live:** https://holdfast-web-production-aa99a8ad.up.railway.app · **Code:** https://github.com/djwirz/holdfast-ex · **Skills proven:** Elixir, OTP, Event sourcing, PostgreSQL, Stripe, OpenTelemetry, CI/CD

![Two people bid against each other in two browsers. Each page updates live, the loser is told they were outbid, a bid under the minimum is refused, and the auction ends on the server's clock.](https://raw.githubusercontent.com/djwirz/holdfast-ex/main/docs/img/demo.gif)

## The story
**Context.** [Holdfast](https://github.com/djwirz/holdfast) solves auctions where a bid counts only once a Stripe test-mode hold covers it, in TypeScript with one Postgres row lock ordering the bids. holdfast-ex solves the same problem a second way, in a language and runtime that were new to me: each auction is one supervised process that decides its bids and rebuilds itself from an append-only event log, so a crash is a restart, not a repair. Holdfast's page and load test run against it unchanged; the page is its own service, [holdfast-web](https://github.com/djwirz/holdfast-web), in front of either API.

**My role and constraints.** Solo project, AI-assisted (Claude Code): each slice was planned and approved before any code, one pull request per slice. Stripe test mode and synthetic data only, one Railway node with a hard spending limit, and Grafana Cloud shared with another project.

**Key decisions.**
1. **One process per auction, with a pure core.** The rules are plain functions over an event list, so property tests can run them over random interleavings and crash points. ([ADR 0002](https://github.com/djwirz/holdfast-ex/blob/main/docs/adr/0002-one-process-per-auction.md), [ADR 0004](https://github.com/djwirz/holdfast-ex/blob/main/docs/adr/0004-pure-core-and-property-tests.md))
2. **Log first.** A bid is written to the log before anything replies, publishes or changes memory, and a sequence constraint lets only one writer win. ([ADR 0003](https://github.com/djwirz/holdfast-ex/blob/main/docs/adr/0003-append-only-event-log.md), [ADR 0005](https://github.com/djwirz/holdfast-ex/blob/main/docs/adr/0005-single-writer-by-sequence-constraint.md))
3. **Holds follow from the state.** Holds that stop mattering are released by one loop, rather than by code at each place a bid changes. ([ADR 0006](https://github.com/djwirz/holdfast-ex/blob/main/docs/adr/0006-declarative-holds.md), [ADR 0017](https://github.com/djwirz/holdfast-ex/blob/main/docs/adr/0017-hold-keeper-rules.md))
4. **Stripe's rate limit is part of the design.** Every provider call takes a turn at one gate. ([ADR 0008](https://github.com/djwirz/holdfast-ex/blob/main/docs/adr/0008-stripe-gate.md))
5. **Built for several nodes, two clustered, one deployed.** ([ADR 0012](https://github.com/djwirz/holdfast-ex/blob/main/docs/adr/0012-design-for-n-nodes-deploy-one.md), [ADR 0019](https://github.com/djwirz/holdfast-ex/blob/main/docs/adr/0019-global-names-and-replicated-snapshots.md))

**What went wrong.** A property test ran a tenth of the runs it claimed, because the library read its options as a filter; everything passed until low coverage counts gave it away. Payments checked against stubs let through a parameter Stripe refuses, which only a run in test mode showed. From its first deploy, every metric export was rejected by Grafana, because the SDK sends deltas and Grafana Cloud takes only cumulative, and the unit tests' exporter accepts anything.

**Result.** The demo is live on Railway, with deploys from CI after CI passes, traces and metrics in Grafana Cloud, and four alerts, each fired once on purpose. Holdfast's load test runs against two clustered nodes, and a checker then applies the invariants to the log: every accepted bid covered by a hold, nothing accepted after the end, no retry making a second bid or hold, and no hold left over.

## The evidence
- Property tests over random commands, times around the end of an auction, repeated keys and log truncation, shown to catch a deliberately broken rule.
- Storms run with a node killed or the two nodes split, and the invariants checked from the log afterwards.
- A trace of one bid across two nodes, an alert runbook, and ADRs 0001 to 0023.
- The [case study in the repo](https://github.com/djwirz/holdfast-ex/blob/main/docs/case-study.md) has the longer account.
- Known limits: a correctness exercise, not a throughput measurement or a comparison with Holdfast (the [recorded comparison of the two](https://bid-storm.pages.dev/comparison) claims no winner); Railway's budget alert was not drilled; one node deployed.
