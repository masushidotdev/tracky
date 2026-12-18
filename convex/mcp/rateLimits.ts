import { MINUTE, RateLimiter } from '@convex-dev/rate-limiter';
import { components } from '../_generated/api';

// Availability and abuse protection only — never a business or plan cap (decision 0028).
export const mcpRateLimiter = new RateLimiter(components.rateLimiter, {
  mcpRequestPerGrant: { kind: 'token bucket', rate: 120, period: MINUTE, capacity: 120 },
  mcpRequestPerUser: { kind: 'token bucket', rate: 240, period: MINUTE, capacity: 240 },
  mcpReadPerGrant: { kind: 'token bucket', rate: 60, period: MINUTE, capacity: 60 },
  mcpReadPerUser: { kind: 'token bucket', rate: 120, period: MINUTE, capacity: 120 },
  mcpProposalPerGrant: { kind: 'token bucket', rate: 15, period: MINUTE, capacity: 15 },
  mcpProposalPerUser: { kind: 'token bucket', rate: 30, period: MINUTE, capacity: 30 },
});
