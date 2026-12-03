# Thousands of insurance checks against a payer that fails: one shared limit, exactly one result each

**Status:** Built and measured; nothing is left running, since it was brought up on AWS for a demo window, then destroyed · **Code:** https://github.com/djwirz/coverage-check · **Skills proven:** Python, FastAPI, PostgreSQL, FHIR, Kubernetes, Docker, Amazon EKS, AWS CDK, CI/CD, Observability

![Dashboard during a chaos run: the payer's requests a second stay under its limit while checks move from queued to done or exception](https://raw.githubusercontent.com/djwirz/coverage-check/main/docs/images/dashboard.gif)

The recording is from a chaos run on a local Kubernetes cluster in CI.

## The story
**Context.** Asking in bulk whether patients' insurance is active goes wrong in familiar ways when the payer is slow, rate-limited and often fails: more workers push it over the limit, a retry after a timeout sends a check twice, a crash loses part of the batch. Coverage Check sets out to show that the payer never sees more than its limit and every check ends exactly once, as covered, not covered or an exception with a reason, even while its pods are being killed.

**My role and constraints.** Solo project, AI-assisted (Claude Code). Synthetic patients, a mock payer of the project's own whose failure rates I chose, and no real payer or patient data.

**Key decisions.**
1. **One limiter, in Postgres.** A limit each worker enforces on itself holds only if it knows how many others exist, so the token bucket and in-flight cap are shared. ([ADR 0005](https://github.com/djwirz/coverage-check/blob/main/docs/adr/0005-shared-limiter-in-postgres.md))
2. **Postgres is the queue too,** with leased claims, so a dead worker loses nothing and "done" and "result saved" commit together. ([ADR 0004](https://github.com/djwirz/coverage-check/blob/main/docs/adr/0004-postgres-as-the-job-queue.md))
3. **One payer key per check,** so a retry after a timeout isn't billed again. ([ADR 0010](https://github.com/djwirz/coverage-check/blob/main/docs/adr/0010-one-payer-key-per-check.md))
4. **No autoscaling.** The limiter sets the pace, so more pods would not finish sooner. ([ADR 0012](https://github.com/djwirz/coverage-check/blob/main/docs/adr/0012-no-autoscaling.md))
5. **AWS only for a demo window,** created, measured and destroyed in one run. ([ADR 0014](https://github.com/djwirz/coverage-check/blob/main/docs/adr/0014-deploy-as-a-demo-window-on-eks.md))

**What went wrong.** The first design gave each attempt its own payer key, so every retry after a timeout could be billed again. The mock payer broke its own documented behaviour until a worker test caught it. The first AWS window hung on a port-forward that was never stopped.

**Result.** A batch of a few thousand checks takes about four minutes undisturbed and around five under chaos, and all six invariants passed in every full run, on a local cluster in CI and on EKS.

## The evidence
- Chaos runs kill and scale workers, delete the database pod and degrade the payer mid-batch; an invariant report then checks the database against the payer's own request log.
- CI runs lint, types, tests, an end-to-end run on a local cluster, HL7's validator on the FHIR results and a secret scan.
- A dashboard, one trace per check, and alerts each fired on purpose, with a runbook.
- The [case study in the repo](https://github.com/djwirz/coverage-check/blob/main/docs/case-study.md) has the longer account.
- Known limits: the margin under the payer's limit is thin, a handful of runs, and a mock that is only as hostile as its profile.
