# Supporting MCP 2026-07-28 alongside the 2025 handshakes

Status: implemented locally, pending release checks.

## Assumptions and diagnosis

The same authenticated endpoint must serve both generations of clients. The
restored ChatGPT connection still sent a 2026-07-28 `server/discover` request
that returned 400 before falling back to 2025-11-25. The version check in
Convex rejected it before parsing the method. The Worker also discarded
`Mcp-Method` and `Mcp-Name`. No OAuth changes or grant migration are needed.

## Phases

1. Reproduce the response with a signed test token and check the headers at each proxy.
2. Forward MCP headers, validate modern requests before grant creation, and support discovery and direct tools. Keep handshake negotiation limited to 2025 versions.
3. Check both response formats, unchanged authorization and the final serialized size limit. Verify the public challenge and a read-only assistant call after deployment.

## Current Verification Evidence

The initial tests showed six failures covering the Worker and Convex while
the original 2025 handshake tests passed. The focused suite now covers the
Docker proxy, Worker, discovery, tool listing, direct calls, mismatched headers,
revoked grants, unknown versions and the 65,536-byte tool response cap.

All three versions returned the same profile through the Worker and Convex
using a signed synthetic token. All 37 focused tests and all 1,590 tests
across 190 files passed on Node 22.23.4. TypeScript, ESLint, the Convex
runtime check, the staging build and the dependency audit passed.
