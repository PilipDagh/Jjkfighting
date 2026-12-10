import {
  ClientToServerMessage,
  LobbyMode,
  LobbySummary,
  MatchResultsMsg,
  MatchSnapshotMsg,
  MatchVfxPayload,
  NetWorldInstanceInfo,
  ServerToClientMessage,
  WorldDiscoveryMsg,
  WorldInteractionResultMsg,
  WorldSnapshotMsg,
  WorldVfxMsg,
} from '../shared/protocol';
import { OpenWorldCharacterProfile } from '../shared/openWorldTypes';
import { PlayableId } from './rosterData';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface MultiplayerCallbacks {
  onStatusChange?: (status: ConnectionStatus) => void;
  onWelcome?: (playerId: string, reconnected: boolean, lobby: LobbySummary | null) => void;
  onAuthVerified?: (authenticated: boolean, uid: string | null, email: string | null, reason?: string) => void;
  onLobbyList?: (lobbies: LobbySummary[]) => void;
  onLobbyState?: (lobby: LobbySummary) => void;
  onLobbyLeft?: (reason?: string) => void;
  onLobbyError?: (message: string) => void;
  onMatchLoading?: (msg: Extract<ServerToClientMessage, { type: 'match:loading' }>) => void;
  onMatchSnapshot?: (snapshot: MatchSnapshotMsg) => void;
  onMatchVfx?: (event: MatchVfxPayload) => void;
  onMatchResults?: (results: MatchResultsMsg) => void;
  onWorldJoined?: (instance: NetWorldInstanceInfo, profile: OpenWorldCharacterProfile, authenticated: boolean) => void;
  onWorldLeft?: (reason?: string) => void;
  onWorldError?: (code: string, message: string) => void;
  onWorldSnapshot?: (snapshot: WorldSnapshotMsg) => void;
  onWorldInteractionResult?: (result: WorldInteractionResultMsg) => void;
  onWorldVfx?: (vfx: WorldVfxMsg) => void;
  onWorldDiscovery?: (discovery: WorldDiscoveryMsg) => void;
  onLatency?: (rttMs: number) => void;
}

const CLIENT_ID_STORAGE_KEY = 'jjk_mp_client_id';

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: ConnectionStatus = 'disconnected';
  private playerId: string | null = null;
  private playerName = 'Sorcerer';
  private callbacks: MultiplayerCallbacks = {};
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private shouldStayConnected = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.playerId = sessionStorage.getItem(CLIENT_ID_STORAGE_KEY);
      } catch {
        this.playerId = null;
      }
    }
  }

  public setCallbacks(cbs: MultiplayerCallbacks): void {
    this.callbacks = cbs;
  }

  public getPlayerId(): string | null {
    return this.playerId;
  }

  public getStatus(): ConnectionStatus {
    return this.status;
  }

  public connect(playerName: string): void {
    this.playerName = playerName.trim() || 'Sorcerer';
    this.shouldStayConnected = true;

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'auth:hello', clientId: this.playerId ?? undefined, playerName: this.playerName });
      }
      return;
    }

    this.setStatus('connecting');
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.setStatus('connected');
      this.send({
        type: 'auth:hello',
        clientId: this.playerId ?? undefined,
        playerName: this.playerName,
      });
      this.startPingLoop();
    };

    ws.onmessage = (ev) => {
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
      } catch {
        return;
      }
      this.handleServerMessage(msg);
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.stopPingLoop();
      this.setStatus('disconnected');
      if (this.shouldStayConnected) {
        this.reconnectTimer = window.setTimeout(() => {
          if (this.shouldStayConnected) {
            this.connect(this.playerName);
          }
        }, 1800);
      }
    };

    ws.onerror = () => {
      // handled cleanly by onclose
    };
  }

  public disconnect(): void {
    this.shouldStayConnected = false;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopPingLoop();
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.close();
    }
    this.setStatus('disconnected');
  }

  public send(msg: ClientToServerMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(msg));
  }

  public requestLobbyList(): void {
    this.send({ type: 'lobby:list' });
  }

  public createLobby(params: {
    name: string;
    isPublic: boolean;
    maxPlayers: number;
    mode: LobbyMode;
    winsRequired?: number;
    characterId: PlayableId;
    playerName: string;
  }): void {
    this.playerName = params.playerName.trim() || 'Sorcerer';
    this.send({ type: 'lobby:create', ...params, playerName: this.playerName });
  }

  public joinLobby(code: string, characterId: PlayableId, playerName: string): void {
    this.playerName = playerName.trim() || 'Sorcerer';
    this.send({ type: 'lobby:join', code: code.trim().toUpperCase(), characterId, playerName: this.playerName });
  }

  public leaveLobby(): void {
    this.send({ type: 'lobby:leave' });
  }

  public selectCharacter(characterId: PlayableId): void {
    this.send({ type: 'lobby:select_character', characterId });
  }

  public toggleReady(): void {
    this.send({ type: 'lobby:toggle_ready' });
  }

  public startMatch(): void {
    this.send({ type: 'lobby:start_match' });
  }

  public requestRematch(): void {
    this.send({ type: 'match:rematch' });
  }

  public returnToLobbyWaiting(): void {
    this.send({ type: 'lobby:return_waiting' });
  }

  public verifyFirebaseToken(idToken: string): void {
    this.send({ type: 'auth:verify_token', idToken });
  }

  public joinOpenWorld(params: {
    playerName: string;
    baseFighterId: PlayableId;
    idToken?: string;
    savedProfile?: Partial<OpenWorldCharacterProfile>;
    preferredInstanceId?: string;
  }): void {
    this.playerName = params.playerName.trim() || 'Sorcerer';
    this.send({
      type: 'world:join',
      playerName: this.playerName,
      baseFighterId: params.baseFighterId,
      idToken: params.idToken,
      savedProfile: params.savedProfile,
      preferredInstanceId: params.preferredInstanceId,
    });
  }

  public leaveOpenWorld(): void {
    this.send({ type: 'world:leave' });
  }

  public sendOpenWorldInput(params: {
    seq: number;
    forward: number;
    right: number;
    yaw: number;
    pitch: number;
    jump: boolean;
    dash: boolean;
    reportedX?: number;
    reportedZ?: number;
  }): void {
    this.send({ type: 'world:input', ...params });
  }

  public sendOpenWorldInteract(interactableId: string): void {
    this.send({ type: 'world:interact', interactableId });
  }

  private handleServerMessage(msg: ServerToClientMessage): void {
    switch (msg.type) {
      case 'auth:welcome':
        this.playerId = msg.playerId;
        try {
          sessionStorage.setItem(CLIENT_ID_STORAGE_KEY, msg.playerId);
        } catch {
          // ignore storage errors
        }
        this.callbacks.onWelcome?.(msg.playerId, msg.reconnected, msg.lobby);
        break;
      case 'auth:verified':
        this.callbacks.onAuthVerified?.(msg.authenticated, msg.uid, msg.email, msg.reason);
        break;
      case 'lobby:list_update':
        this.callbacks.onLobbyList?.(msg.lobbies);
        break;
      case 'lobby:state':
        this.callbacks.onLobbyState?.(msg.lobby);
        break;
      case 'lobby:left':
        this.callbacks.onLobbyLeft?.(msg.reason);
        break;
      case 'lobby:error':
        this.callbacks.onLobbyError?.(msg.message);
        break;
      case 'match:loading':
        this.callbacks.onMatchLoading?.(msg);
        break;
      case 'match:snapshot':
        this.callbacks.onMatchSnapshot?.(msg);
        break;
      case 'match:vfx':
        this.callbacks.onMatchVfx?.(msg.event);
        break;
      case 'match:results':
        this.callbacks.onMatchResults?.(msg);
        break;
      case 'world:joined':
        this.callbacks.onWorldJoined?.(msg.instance, msg.profile, msg.authenticated);
        break;
      case 'world:left':
        this.callbacks.onWorldLeft?.(msg.reason);
        break;
      case 'world:error':
        this.callbacks.onWorldError?.(msg.code, msg.message);
        break;
      case 'world:snapshot':
        this.callbacks.onWorldSnapshot?.(msg);
        break;
      case 'world:interaction_result':
        this.callbacks.onWorldInteractionResult?.(msg);
        break;
      case 'world:vfx':
        this.callbacks.onWorldVfx?.(msg);
        break;
      case 'world:discovery':
        this.callbacks.onWorldDiscovery?.(msg);
        break;
      case 'pong':
        this.callbacks.onLatency?.(Math.max(1, Date.now() - msg.ts));
        break;
    }
  }

  private setStatus(next: ConnectionStatus): void {
    this.status = next;
    this.callbacks.onStatusChange?.(next);
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.send({ type: 'ping', ts: Date.now() });
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'ping', ts: Date.now() });
    }, 3000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}
