import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { MultiplayerServerEngine } from './src/game/multiplayerEngine.ts';
import type { ClientToServerMessage, ServerToClientMessage } from './src/shared/protocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TICK_HZ = 25;
const TICK_DT = 1 / TICK_HZ;

function makeId(): string {
  return `p_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const playerSockets = new Map<string, WebSocket>();
  const socketToPlayer = new Map<WebSocket, string>();

  const sendJson = (ws: WebSocket | undefined, msg: ServerToClientMessage) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(msg));
  };

  const engine = new MultiplayerServerEngine({
    sendToPlayer: (playerId, msg) => {
      sendJson(playerSockets.get(playerId), msg as ServerToClientMessage);
    },
    broadcastLobbyList: (lobbies) => {
      const payload: ServerToClientMessage = { type: 'lobby:list_update', lobbies };
      const encoded = JSON.stringify(payload);
      for (const ws of wss.clients) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(encoded);
        }
      }
    },
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, lobbies: engine.getPublicLobbies().length, clients: wss.clients.size });
  });

  app.get('/api/lobbies', (_req, res) => {
    res.json({ lobbies: engine.getPublicLobbies() });
  });

  wss.on('connection', (ws) => {
    let playerId = makeId();
    socketToPlayer.set(ws, playerId);
    playerSockets.set(playerId, ws);

    sendJson(ws, {
      type: 'auth:welcome',
      playerId,
      reconnected: false,
      lobby: null,
    });
    sendJson(ws, { type: 'lobby:list_update', lobbies: engine.getPublicLobbies() });

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientToServerMessage;
      } catch {
        return;
      }

      const activeId = socketToPlayer.get(ws) ?? playerId;

      switch (msg.type) {
        case 'auth:hello': {
          if (msg.clientId && msg.clientId !== activeId) {
            const oldWs = playerSockets.get(msg.clientId);
            if (oldWs && oldWs !== ws && oldWs.readyState === WebSocket.OPEN) {
              // Replace stale socket on reconnect
              socketToPlayer.delete(oldWs);
            }
            playerSockets.delete(activeId);
            playerId = msg.clientId;
            socketToPlayer.set(ws, playerId);
            playerSockets.set(playerId, ws);
          }
          const restoredLobby = engine.handlePlayerReconnect(playerId, msg.playerName || 'Sorcerer');
          sendJson(ws, {
            type: 'auth:welcome',
            playerId,
            reconnected: Boolean(restoredLobby),
            lobby: restoredLobby,
          });
          sendJson(ws, { type: 'lobby:list_update', lobbies: engine.getPublicLobbies() });
          break;
        }
        case 'lobby:list': {
          sendJson(ws, { type: 'lobby:list_update', lobbies: engine.getPublicLobbies() });
          break;
        }
        case 'lobby:create': {
          const res = engine.createLobby({
            hostId: activeId,
            playerName: msg.playerName,
            lobbyName: msg.name,
            isPublic: msg.isPublic,
            maxPlayers: msg.maxPlayers,
            mode: msg.mode,
            winsRequired: msg.winsRequired,
            characterId: msg.characterId,
          });
          if ('error' in res) {
            sendJson(ws, { type: 'lobby:error', message: res.error });
          }
          break;
        }
        case 'lobby:join': {
          const res = engine.joinLobby({
            playerId: activeId,
            playerName: msg.playerName,
            code: msg.code,
            characterId: msg.characterId,
          });
          if ('error' in res) {
            sendJson(ws, { type: 'lobby:error', message: res.error });
          }
          break;
        }
        case 'lobby:leave': {
          engine.leaveLobby(activeId);
          break;
        }
        case 'lobby:select_character': {
          engine.selectCharacter(activeId, msg.characterId);
          break;
        }
        case 'lobby:toggle_ready': {
          engine.toggleReady(activeId);
          break;
        }
        case 'lobby:start_match': {
          const res = engine.startMatch(activeId);
          if (!res.ok && res.error) {
            sendJson(ws, { type: 'lobby:error', message: res.error });
          }
          break;
        }
        case 'lobby:return_waiting': {
          engine.returnToWaitingRoom(activeId);
          break;
        }
        case 'match:input': {
          engine.handleMatchInput(activeId, msg);
          break;
        }
        case 'match:action': {
          engine.handleCombatAction(activeId, msg.action, msg.yaw, msg.pitch, msg.summonIndex);
          break;
        }
        case 'match:rematch': {
          const res = engine.rematchMatch(activeId);
          if (!res.ok && res.error) {
            sendJson(ws, { type: 'lobby:error', message: res.error });
          }
          break;
        }
        case 'ping': {
          sendJson(ws, { type: 'pong', ts: msg.ts, serverTime: Date.now() });
          break;
        }
      }
    });

    ws.on('close', () => {
      const id = socketToPlayer.get(ws);
      socketToPlayer.delete(ws);
      if (id && playerSockets.get(id) === ws) {
        playerSockets.delete(id);
        engine.handlePlayerDisconnect(id);
      }
    });
  });

  // Authoritative 25Hz simulation tick
  let lastTick = Date.now();
  const simInterval = setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.1, Math.max(0.01, (now - lastTick) / 1000));
    lastTick = now;
    engine.step(dt, now);
  }, 1000 / TICK_HZ);

  // Vite middleware in dev; static dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`JJK: Cursed Legacy server listening on http://0.0.0.0:${PORT} (tick ${1000 / TICK_HZ}ms / ${TICK_DT}s)`);
  });

  const shutdown = () => {
    clearInterval(simInterval);
    wss.close();
    server.close();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
