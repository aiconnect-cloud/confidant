# Changelog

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

[1.6.1]: https://github.com/aiconnect-cloud/confidant/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/aiconnect-cloud/confidant/compare/v1.5.3...v1.6.0
