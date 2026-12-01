import { handleRooms } from './rooms.mjs';
export { FlightRoom } from './rooms.mjs';

const ROOM_PREFIX = '/__rooms';
const rewriter = new HTMLRewriter().on('head', {
  element(head) {
    head.prepend(`<meta name="petalwake-room-preview" content="${ROOM_PREFIX}">`, { html: true });
  },
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith(`${ROOM_PREFIX}/`)) {
      const sameOrigin = request.headers.get('Origin') === url.origin;
      url.pathname = url.pathname.slice(ROOM_PREFIX.length);
      return handleRooms(new Request(url, request), env, sameOrigin);
    }

    const response = await env.ASSETS.fetch(request);
    if (request.method !== 'GET' || !response.ok || !response.headers.get('Content-Type')?.startsWith('text/html')) return response;

    const headers = new Headers(response.headers);
    headers.delete('ETag');
    headers.delete('Content-Length');
    headers.set('Cache-Control', 'no-store');
    return rewriter.transform(new Response(response.body, { headers }));
  },
};
