import { defineConfig } from 'vite';

function cricketRoomRelayPlugin() {
  const rooms = new Map();

  const attachMiddleware = (server) => {
    server.middlewares.use('/api/rooms', (req, res, next) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }

      const urlPath = (req.url || '/').split('?')[0];
      const parts = urlPath.split('/').filter(Boolean); // [] | [code] | [code, action]

      const readBody = () =>
        new Promise((resolve) => {
          let raw = '';
          req.on('data', (chunk) => (raw += chunk));
          req.on('end', () => {
            try {
              resolve(raw ? JSON.parse(raw) : {});
            } catch {
              resolve({});
            }
          });
        });

      if (req.method === 'POST' && parts.length === 0) {
        readBody().then((body) => {
          const code = (body.code || '').toUpperCase();
          if (!code) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Missing room code' }));
            return;
          }
          const room = {
            ...body,
            code,
            status: 'WAITING',
            seq: 0,
            pendingDelivery: null,
            resultSeq: 0,
            lastResult: null,
            updatedAt: Date.now(),
          };
          rooms.set(code, room);
          res.end(JSON.stringify(room));
        });
        return;
      }

      if (req.method === 'GET' && parts.length === 1) {
        const room = rooms.get(parts[0].toUpperCase());
        if (!room) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'Room not found' }));
          return;
        }
        res.end(JSON.stringify(room));
        return;
      }

      if (req.method === 'POST' && parts.length === 2) {
        const code = parts[0].toUpperCase();
        const action = parts[1];
        const room = rooms.get(code);
        if (!room) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'Room not found' }));
          return;
        }
        readBody().then((body) => {
          if (action === 'join') {
            room.guestName = body.guestName || 'Player 2';
            room.status = 'READY';
          } else if (action === 'update') {
            Object.assign(room, body);
          }
          room.updatedAt = Date.now();
          res.end(JSON.stringify(room));
        });
        return;
      }

      next();
    });
  };

  return {
    name: 'cricket-room-relay',
    configureServer: attachMiddleware,
    configurePreviewServer: attachMiddleware,
  };
}

export default defineConfig({
  base: './',
  plugins: [cricketRoomRelayPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'three';
          }
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'firebase';
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
});
