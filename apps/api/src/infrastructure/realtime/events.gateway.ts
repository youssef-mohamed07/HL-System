import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { loadApiEnv } from '@hl/config';
import type { JwtPayload } from '@hl/auth';

type AuthedSocket = Socket & {
  data: {
    userId?: string;
    tenantId?: string | null;
  };
};

/**
 * Socket.IO gateway for live review chat and tenant rooms.
 */
@WebSocketGateway({
  cors: { origin: true, credentials: true },
  namespace: '/realtime',
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(EventsGateway.name);
  private readonly jwt: JwtService;

  @WebSocketServer()
  server!: Server;

  constructor() {
    const env = loadApiEnv();
    this.jwt = new JwtService({ secret: env.JWT_ACCESS_SECRET });
  }

  handleConnection(client: AuthedSocket) {
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ||
        (typeof client.handshake.headers.authorization === 'string'
          ? client.handshake.headers.authorization.replace(/^Bearer\s+/i, '')
          : undefined);
      if (!token) {
        client.disconnect();
        return;
      }
      const payload = this.jwt.verify<JwtPayload>(token);
      client.data.userId = payload.sub;
      client.data.tenantId = payload.tenantId ?? null;
      if (payload.tenantId) {
        void client.join(`tenant:${payload.tenantId}`);
      }
      void client.join(`user:${payload.sub}`);
      this.logger.debug(`Client connected: ${client.id} user=${payload.sub}`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthedSocket) {
    this.logger.debug(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('review:join')
  handleJoin(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { targetType: 'TASK' | 'DELIVERABLE'; targetId: string },
  ) {
    if (!body?.targetType || !body?.targetId || !client.data.tenantId) return { ok: false };
    const room = this.roomName(client.data.tenantId, body.targetType, body.targetId);
    void client.join(room);
    return { ok: true, room };
  }

  @SubscribeMessage('review:leave')
  handleLeave(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { targetType: 'TASK' | 'DELIVERABLE'; targetId: string },
  ) {
    if (!body?.targetType || !body?.targetId || !client.data.tenantId) return { ok: false };
    const room = this.roomName(client.data.tenantId, body.targetType, body.targetId);
    void client.leave(room);
    return { ok: true };
  }

  emitToTenant(tenantId: string, event: string, payload: unknown) {
    this.server.to(`tenant:${tenantId}`).emit(event, payload);
  }

  emitToUser(userId: string, event: string, payload: unknown) {
    this.server.to(`user:${userId}`).emit(event, payload);
  }

  emitReviewMessage(
    tenantId: string,
    targetType: 'TASK' | 'DELIVERABLE',
    targetId: string,
    payload: unknown,
  ) {
    const room = this.roomName(tenantId, targetType, targetId);
    this.server.to(room).emit('review:message', payload);
  }

  private roomName(tenantId: string, targetType: 'TASK' | 'DELIVERABLE', targetId: string) {
    return `review:${tenantId}:${targetType}:${targetId}`;
  }
}
