// A single, two-seat room for the local prototype.
import { WebSocket, WebSocketServer } from 'ws';

const origins = new Set(['http://127.0.0.1:6280', 'http://localhost:6280']);
const hosts = new Set(['127.0.0.1:6281', 'localhost:6281']);
const peers = new Set();
const relay = new WebSocketServer({
  host: '127.0.0.1', port: 6281, path: '/duo', maxPayload: 1024,
  verifyClient: ({ origin, req }) => origins.has(origin) && hosts.has(req.headers.host),
});

relay.on('listening', () => console.log('Petalwake local relay: ws://127.0.0.1:6281/duo'));
relay.on('connection', (socket) => {
  socket.on('error', () => socket.terminate());
  if (peers.size === 2) {
    socket.close(1008, 'Room full');
    return;
  }
  peers.add(socket);
  announce();

  socket.on('message', (data, binary) => {
    if (binary) return;
    const text = data.toString();
    try { if (JSON.parse(text)?.type !== 'pose') return; } catch { return; }
    for (const peer of peers) {
      if (peer !== socket && peer.readyState === WebSocket.OPEN && peer.bufferedAmount < 1024) peer.send(text);
    }
  });
  socket.on('close', () => {
    peers.delete(socket);
    announce();
  });
});

function announce() {
  const message = JSON.stringify({ type: 'presence', count: peers.size });
  for (const peer of peers) if (peer.readyState === WebSocket.OPEN) peer.send(message);
}
