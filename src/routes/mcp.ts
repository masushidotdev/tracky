import { createFileRoute } from '@tanstack/react-router';
import { proxyMcpRequest } from '../lib/mcp-proxy';

export const Route = createFileRoute('/mcp')({
  server: {
    handlers: {
      GET: ({ request }) => proxyMcpRequest(request),
      POST: ({ request }) => proxyMcpRequest(request),
      DELETE: ({ request }) => proxyMcpRequest(request),
      OPTIONS: ({ request }) => proxyMcpRequest(request),
    },
  },
});
