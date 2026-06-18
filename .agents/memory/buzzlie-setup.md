---
name: Buzzlie project setup
description: Key non-obvious decisions and quirks for the Buzzlie real-time chat app
---

## Auth
- Custom JWT (bcryptjs + jsonwebtoken), NO Clerk / Replit Auth
- Token stored in localStorage as `buzzlie_token`
- Admin auto-grant: login or username "underfeed" → is_admin=true on register

## Frontend API
- Does NOT use Orval-generated @workspace/api-client-react hooks
- Uses its own `artifacts/web/src/lib/api.ts` with custom fetch

## WebSocket
- Path: `/ws/:topicId?token=<JWT>`
- The `/ws` path must be listed in api-server's artifact.toml paths array
- WS auth via query param, not header (browsers can't set WS headers)

## Lib rebuild gotcha
- After changing lib/db schema, run `pnpm run typecheck:libs` before checking api-server
- The DrizzleTypeError "schema generic missing" happens when lib declarations are stale

**Why:** The pnpm monorepo requires explicit lib rebuild steps before leaf packages see updated exports.
**How to apply:** Any time lib/db/src/schema/* changes, rebuild libs first.
