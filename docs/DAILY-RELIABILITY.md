# Daily reliability: release gates

The desktop and Chrome extension must agree on what was observed, identify what can be done from each surface, and keep a missing or stale value distinct from zero or a completed task. These are release gates rather than claims about untested environments.

| Flow | Evidence required before a stable release |
| --- | --- |
| New and active sessions | A clean-install and upgrade smoke test on real macOS and Chrome. Capture Claude Code, Codex and supported web sessions; check rerenders, tab swaps, temporary-to-stable IDs, worker restart, offline recovery and no duplicates. Compare source event → extension → desktop separately. Show unknown when observation is unavailable. |
| An agent needs attention | A supported local Claude Code permission request reaches the right session, acts at most once, and disappears when answered or expired. For unsupported providers or an absent hook, show the supported route to the source rather than a nonfunctional reply button. A paired phone can see generic state, not the action payload or the ability to approve it. Verify native notification delivery/return to the right session on physical macOS; an HTTP or browser fixture proves neither. |
| Spend and accounts | Reconcile mock provider-cost totals, usage, manual entries and estimates independently. Missing model usage is not zero; explicit measured zero stays zero. Subscriptions are not provider invoices. Check freshness and the provider account identity with multiple accounts; never turn unresolved mapping into an assumed plan or billing total. |
| Responsiveness | Trace cold start and an incoming update burst with populated lists on the packaged app, and test the actual worker after suspend/resume. A repeated identical state should not rewrite unchanged DOM. Collect fresh startup and long-task timings before calling any performance target met. |
| Visual and release QA | CZ/EN, dark/light, keyboard, touch and narrow/wide layouts; run hosted tests on exact commit. A Vercel web deployment, a Mac package/Preview, and a Chrome Web Store update are separate results. Only claim the one verified. |

### Local checks in this candidate

- Chromium with synthetic source-page fixtures: attribute-only streaming changes in Claude and stop-control changes in ChatGPT are picked up by the content script’s ~400 ms coalescing interval rather than relying on its 5 s poll. This timing is not measurement of a signed-in provider or end-to-end notification delivery.
- A local host/phone HTTP and SSE fixture checks state-only remote scope and that local permission responses are acted on exactly once.
- Billing fixtures cover separate daily/model rows, provider errors, missing usage and measured zero. Published installer, production accounts, notification latency and store review require separate evidence.
