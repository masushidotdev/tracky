import { createFileRoute } from '@tanstack/react-router';
import { proxyMcpRequest } from '../lib/mcp-proxy';

export const Route = createFileRoute('/.well-known/oauth-protected-resource/mcp')({
  server: {
    handlers: {
      GET: ({ request }) => proxyMcpRequest(request),
    },
  },
});
