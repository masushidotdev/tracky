# Reconnecting an MCP assistant after revocation

Status: implemented and verified locally. The original connection incident was resolved through WorkOS.

## Assumptions and diagnosis

The browser returning from OAuth only confirms that the redirect worked. Tracky must also accept the consent on the assistant's first MCP request. A ChatGPT reinstall can keep the same OAuth client identity. WorkOS reused the consent that Tracky had already blocked.

## Phases

1. Compare metadata discovery, Worker responses and Convex authorization calls before and after the failed reconnect. Check the original consent through the WorkOS authorized applications API without inspecting token values.
2. With the owner's approval, revoke the one matching authorization in WorkOS. Keep the local block intact. Verify a fresh connection from the assistant.
3. Schedule the same scoped cleanup from the owner-only revoke mutation. Offer a retry for older local-only revocations and provider failures. Keep active connections visible ahead of revoked history.

## Current Verification Evidence

- Both protected resource documents and WorkOS discovery and signing keys returned HTTP 200. At the time of this incident, the 2026-07-28 discovery probe returned 400 on both successful and failed connections. The client retried with 2025-11-25. [Protocol support](mcp-protocol-2026.md) addresses that separate issue.
- On the affected connection, signed requests reached the Convex grant check and received 401 after the local revocation. WorkOS still listed the matching consent. Deleting that authorization returned 204. A second list confirmed its removal.
- Reconnecting in ChatGPT then produced 200, 202 and 200 on fallback. The same user and client had a new active consent, and the previous grant remained revoked. The user confirmed success. This exercise used the WorkOS API directly before releasing the scheduled action.
- The regression test initially observed zero WorkOS calls. With the fix, signed synthetic tokens exercise immediate denial, refreshed-token denial, a new read-only grant and tool discovery. Mocked WorkOS responses cover pagination, a transient failure, retry and mismatched or replaced authorizations. UI tests cover the Italian and English recovery controls.
- Local verification on Node 22.23.4 passed all 1,582 tests across 190 files, TypeScript, ESLint, the Convex runtime check, the staging build and the dependency audit.

## Release checks

After CI, verify the production build and the active Worker revision. Check the public metadata and unauthenticated challenge again. Preserve the restored connection. No grant backfill or bulk deletion is required.
