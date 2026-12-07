# Agenteeq: keyboard skip-link fix

Public reproduction (Chromium): Tab lands on “Přeskočit na obsah”; Enter leaves focus there; next Tab enters the header's home link. The custom anchor handler mistakenly treats the skip link as footer navigation to the very top.

Apply from the repo root: `git apply qa/agenteeq-skip-link.patch`. Base observed: `83719ab5289f03f41a1fa32fc013d8372b2610ab`.
`python3 qa/agenteeq-test-skip-link.py` runs the browser tests with published-equivalent route response overrides, no deploy. Set CHROMIUM when Playwright lacks its default executable. Browser package installation/real native app is not part of this test.
