# Session activity

## What the detail panel can say

- Direct and nested helpers are linked using observed parent IDs and show independent status. The active numerator counts observed working, non-stale, unfinished helpers only. Automatic reviews remain in their own count. On the dashboard, urgent states from nested helpers reach the visible root without replacing the root’s own urgent status.
- Codex CLI terminal tasks use correlated `exec_command` / `write_stdin` responses. A launch response with a PTY session ID opens a task; a newer matching response updates it. Unknown providers and unmatched responses do not create tasks. “Last reported running” is a historical observation, not a process probe. No background terminal stdout, commands, filesystem reads, cross-device synchronization, or task control are added by this panel.
- Command explanations pop up on hover, focus or touch. Known actions get a short explanation; unknowns do not get an invented purpose. The first implementation uses local rules and sends nothing to an AI model.
- A recurring scheduled run, a plan item, a terminal task and a subagent are distinct concepts. A provider’s missing telemetry is not evidence that no activity exists.

## Next release candidates

1. Claude Code background tasks: record sanitized, versioned real lifecycle fixtures from the [official hooks](https://code.claude.com/docs/en/hooks) before mapping them. Distinguish general plan events from actual running tasks. Add launch, clean finish, failure, interrupt and reconnect tests. Codex App/Cloud support likewise needs a reliable provider event, not title matching.
2. Contextual “why” using an optional local model: check whether the configured runner and selected model are local, send only the minimal relevant, redacted inputs after explicit opt-in, give the model no tools, present output as a suggestion, and preserve the rules-only fallback. Never assume a reason merely from a command name.
3. Once the candidate CI is green, test the actual Mac Preview with both provider sessions on physical hardware, then build reviewable packages. Keep Chrome Web Store publishing and public website deployments separate from the desktop binary. A source version number is not proof of a release.

## Regression coverage

- Run `node --test test/session-activity.test.mjs test/agent-selection-nested.test.mjs test/codex-terminal-tasks.test.mjs test/codex-background-local.test.mjs test/i18n.test.mjs`.
- Check hover on the full command, keyboard and Escape, tap to open and dismiss, CZ/EN, long helper names, dark mode and scroll. Fixture browser checks do not replace a real provider run or signed Mac installer verification.
