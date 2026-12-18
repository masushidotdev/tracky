import { MINUTE, RateLimiter } from '@convex-dev/rate-limiter';
import { components } from '../_generated/api';

// Availability and abuse protection only — never a business or plan cap (decision 0028).
export const mcpRateLimiter = new RateLimiter(components.rateLimiter, {
  mcpReadPerGrant: { kind: 'token bucket', rate: 60, period: MINUTE, capacity: 60 },
  mcpReadPerUser: { kind: 'token bucket', rate: 120, period: MINUTE, capacity: 120 },
});
