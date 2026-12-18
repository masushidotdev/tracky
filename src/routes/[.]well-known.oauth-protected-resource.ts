import { createFileRoute } from '@tanstack/react-router';
import { proxyMcpRequest } from '../lib/mcp-proxy';

export const Route = createFileRoute('/.well-known/oauth-protected-resource')({
  server: {
    handlers: {
      GET: ({ request }) => proxyMcpRequest(request),
    },
  },
});
