import { createCsrfMiddleware, createMiddleware, createStart } from '@tanstack/react-start';
import { authkitMiddleware } from '@workos/authkit-tanstack-react-start';
import { isMcpPath } from './lib/mcp-proxy';
import { applySecurityHeaders } from './lib/security-response';

const securityMiddleware = createMiddleware().server(async ({ next }) => {
  const result = await next();
  applySecurityHeaders(result.response);
  return result;
});

const rawAuthkitMiddleware = authkitMiddleware();
const conditionalAuthkitMiddleware = createMiddleware().server(async (ctx) => {
  const pathname = new URL(ctx.request.url).pathname;
  if (isMcpPath(pathname)) {
    return await ctx.next();
  }
  const serverFn = rawAuthkitMiddleware.options.server;
  if (serverFn) {
    return await serverFn(ctx);
  }
  return await ctx.next();
});

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === 'serverFn',
});

export const startInstance = createStart(() => {
  return {
    requestMiddleware: [securityMiddleware, conditionalAuthkitMiddleware, csrfMiddleware],
  };
});
