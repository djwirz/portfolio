# An AI agent's view of a patient record: read-only, cited, and measured

**Live:** no public demo; the server is deployed on AWS Lambda and answers only with a token · **Code:** https://github.com/djwirz/fhir-over-mcp · **Skills proven:** Python, MCP, FHIR, Evals, LLM APIs, AWS Lambda, OpenTelemetry, CI/CD, Observability

![A question about a patient's lung-function readings, the tool calls that follow, and an answer that gives a record reference for each reading](https://raw.githubusercontent.com/djwirz/fhir-over-mcp/main/docs/demo/answer.gif)

A script drew these terminal frames from a saved Claude Sonnet run on a synthetic patient. It is not a screen recording.

## The story
**Context.** A language model asked about a patient's record can invent a reading, quote an old one, say "none" when a lookup failed, or pull in someone else's data. FHIR over MCP gives an agent a view of a record that is read-only, limited to one patient when asked to be, and cites where each item came from, then measures how often the agent still gets things wrong.

**My role and constraints.** Solo project, AI-assisted (Claude Code). Synthetic patients only, from Synthea and a public sandbox, and no real health data.

**Key decisions.**
1. **Five read-only tools that return references.** Every item names the record entry it came from, and "nothing matched" is a different result from "couldn't get the data". ([ADR 0002](https://github.com/djwirz/fhir-over-mcp/blob/main/docs/adr/0002-read-only-task-shaped-grounded-tools.md))
2. **Patient-context mode.** Bound to one patient, the server refuses requests for others and withholds anything it can't confirm is theirs. ([ADR 0009](https://github.com/djwirz/fhir-over-mcp/blob/main/docs/adr/0009-patient-context-mode.md))
3. **The answer key is computed by code** from the source files, never through the server and never by a model, so a bug in a tool can't also be a bug in the key. ([ADR 0005](https://github.com/djwirz/fhir-over-mcp/blob/main/docs/adr/0005-eval-design.md))
4. **Claims must cite and match.** Each claim in an agent's structured answer has to point at something the tools returned and agree with it. ([ADR 0011](https://github.com/djwirz/fhir-over-mcp/blob/main/docs/adr/0011-answer-format-and-scoring-rules.md))
5. **A small deployment.** The same server over HTTP behind a bearer token, on AWS Lambda, deployed from `main`. ([ADR 0014](https://github.com/djwirz/fhir-over-mcp/blob/main/docs/adr/0014-deploying-the-server.md))

**What went wrong.** Reproducibility was claimed before it was checked, and the patient data turned out to differ between runs. Four questions gave away their answer, which a person checking a sample by hand caught. A library sent more telemetry than intended, including account ids, until the first real trace was read. The first deploy failed on permissions.

**Result.** On 55 questions, three attempts each, Claude Haiku passed about nineteen attempts in twenty and Claude Sonnet about nine in ten. Neither returned another patient's data or obeyed an instruction planted in a record. Sonnet's shortfall was mostly not finishing, often when the honest answer was "the record doesn't show that", and the cause isn't known.

## The evidence
![Bar chart of attempts passed by kind of question for Claude Haiku and Claude Sonnet; Sonnet falls furthest behind on questions whose answer is not in the record](https://raw.githubusercontent.com/djwirz/fhir-over-mcp/main/docs/eval-chart.svg)

- The [results table](https://github.com/djwirz/fhir-over-mcp#results) and [run notes](https://github.com/djwirz/fhir-over-mcp/blob/main/docs/evals/2026-11-30-first-runs.md), including the wrong answers.
- Two scripted agents, one that knows the answers and one that always says "not recorded", check the eval itself on every pull request, with no model.
- CI runs lint, types, unit tests, integration tests against a FHIR server and a secret scan, then deploys from `main` and smoke tests it.
- One question traced from the model's calls through each tool call to the FHIR request, and Grafana alerts fired on purpose in drills, with a [runbook](https://github.com/djwirz/fhir-over-mcp/blob/main/docs/runbook.md).
- The [case study in the repo](https://github.com/djwirz/fhir-over-mcp/blob/main/docs/case-study.md) has the longer account.
- Known limits: only the structured claims are checked, not the prose beside them; the model that judges prose was never calibrated, so nothing from it is published; the eval ran on local synthetic data and says nothing about the public sandbox the deployed server reads; and the questions don't separate the two models on most kinds.
