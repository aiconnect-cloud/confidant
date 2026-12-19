# Changelog

## [1.6.3] - 2026-12-19

### Secret requests

- With `--save` or `--service`, `request` and `serve-request` report success after the file is written. A failed save stops the command and explains whether the value has already been retrieved.
- The CLI checks overwrite permission before creating or polling a request. Unattended requests that need confirmation fail promptly. Interactive replacement and the existing `serve-request --quiet` behavior are preserved.
- Interruptions return a nonzero exit status. If a save was interrupted, check the destination before requesting another submission.
- The skill uses Confidant 1.6.3 even if an older CLI is installed. It checks for destination conflicts before sharing a link and connects to its own IPv4 server consistently on Node 18.

## [1.6.2] - 2026-12-15

### ClawHub skill

- Documented how to keep credentials out of chat and when to ask for approval before using a public tunnel. The guide explains that a tunnel provider may be able to read submissions.
- Kept installed commands first. Setup and on-demand downloads now use `@aiconnect/confidant@1.6.1` and `localtunnel@2.0.2`.
- Added port validation, exact tunnel port matching and stricter permissions for new temporary files. Local curl requests bypass proxy settings and user curl configuration.
- Added an offline CI test for the skill. The CLI, web form and API behavior are unchanged.

## [1.6.1] - 2026-12-15

### Maintenance

- Updated Hono to 4.13.27, its Node.js adapter to 1.19.20 and Zod to 4.6.7.
- Kept invalid submissions on HTTP 400 when moving to Zod 4. An empty submission leaves the request available for a retry.
- Updated Vitest and its UI to 4.1.12. CI runs tests and builds on Node.js 20, then checks a full CLI handoff on Node.js 18 with production dependencies only.

## [1.6.0] - 2026-12-15

### Secret requests

- Secrets start hidden, including multiline values. Use **Show** to review a value and **Hide** to mask it again.
- The form blocks repeat submissions while sending. Once delivery is confirmed, it clears the field and replaces the form and countdown with **Secret sent**.
- A temporary error keeps the value masked so you can retry. Expired, invalid and already used links show a final message.
- The countdown uses the time left on the server. An incorrect clock on the sender’s device can no longer expire a fresh link.
- The page adapts to small screens and short windows. It uses compressed HTML, inline artwork and locally hosted fonts.

### ClawHub skill

- Added a setup script, dependency checks and clearer startup errors. The request script uses the installed CLI when available and falls back to `npx`.
- Documented how to keep a request running while waiting for the sender.

[1.6.2]: https://github.com/aiconnect-cloud/confidant/compare/v1.6.1...v1.6.2
[1.6.1]: https://github.com/aiconnect-cloud/confidant/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/aiconnect-cloud/confidant/compare/v1.5.3...v1.6.0
