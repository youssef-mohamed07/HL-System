import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { NotificationsService } from '../../notifications/application/notifications.service';
import { tenantIdOf, userIdOf } from '../../agency/agency.helpers';
import {
  type ApprovalStage,
  canActOnStage,
  inboxStagesForUser,
  nextStage,
  socialStatusForStage,
  statusForStage,
  STAGE_LABEL,
} from './approval-workflow';
import {
  isExternalClient,
  resolveExternalClientId,
  sanitizeForClient,
} from '../../projects/application/client-privacy';

type Decision =
  | 'APPROVED'
  | 'CHANGES_REQUESTED'
  | 'REJECTED'
  | 'SUBMITTED'
  | 'ADVANCED'
  | 'PUBLISHED'
  | 'ARCHIVED';

@Injectable()
export class ApprovalsService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationsService,
  ) {}

  private async writeAudit(
    tx: any,
    input: {
      tenantId: string;
      actorId: string;
      action: string;
      resource: string;
      resourceId: string;
      metadata?: object;
    },
  ) {
    await tx.auditLog.create({
      data: {
        tenantId: input.tenantId,
        actorType: 'TENANT_USER',
        actorUserId: input.actorId,
        action: input.action,
        resource: input.resource,
        resourceId: input.resourceId,
        metadata: input.metadata ?? {},
      },
    });
  }

  private async recordEvent(
    tx: any,
    input: {
      tenantId: string;
      actorId: string;
      decision: Decision;
      note?: string;
      fromStage: ApprovalStage;
      toStage: ApprovalStage;
      fromStatus: string;
      toStatus: string;
      deliverableId?: string;
      socialPostId?: string;
    },
  ) {
    return tx.approvalEvent.create({
      data: {
        tenantId: input.tenantId,
        actorId: input.actorId,
        decision: input.decision,
        note: input.note,
        fromStage: input.fromStage,
        toStage: input.toStage,
        fromStatus: input.fromStatus,
        toStatus: input.toStatus,
        deliverableId: input.deliverableId,
        socialPostId: input.socialPostId,
      },
      include: {
        actor: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
  }

  workflowMeta() {
    return {
      stages: Object.entries(STAGE_LABEL).map(([key, label]) => ({ key, label })),
      flow: [
        'DRAFT',
        'INTERNAL_REVIEW',
        'CREATIVE_DIRECTOR_REVIEW',
        'MANAGER_REVIEW',
        'CLIENT_REVIEW',
        'APPROVED',
        'PUBLISHED',
        'ARCHIVED',
      ],
    };
  }

  inbox(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    const stages = inboxStagesForUser(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const clientId = isExternalClient(user)
        ? await resolveExternalClientId(tx, user, tenantId)
        : null;
      const clientScope = clientId ? { project: { clientId } } : {};
      const deliverables = await tx.deliverable.findMany({
        where: {
          tenantId,
          deletedAt: null,
          approvalStage: { in: stages.length ? stages : ['INTERNAL_REVIEW'] },
          ...clientScope,
        },
        include: {
          project: {
            select: { id: true, name: true, client: { select: { id: true, name: true } } },
          },
          assignee: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { submittedAt: 'desc' },
        take: 80,
      });
      const posts = await tx.socialPost.findMany({
        where: {
          tenantId,
          deletedAt: null,
          approvalStage: { in: stages.length ? stages : ['INTERNAL_REVIEW'] },
          ...clientScope,
        },
        include: {
          project: {
            select: { id: true, name: true, client: { select: { id: true, name: true } } },
          },
          assignee: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 80,
      });
      const payload = {
        stages,
        deliverables: deliverables.map((d) => ({
          ...d,
          stageLabel: STAGE_LABEL[d.approvalStage as ApprovalStage] ?? d.approvalStage,
          canAct: canActOnStage(user, d.approvalStage as ApprovalStage),
        })),
        posts: posts.map((p) => ({
          ...p,
          stageLabel: STAGE_LABEL[p.approvalStage as ApprovalStage] ?? p.approvalStage,
          canAct: canActOnStage(user, p.approvalStage as ApprovalStage),
        })),
      };
      return sanitizeForClient(user, payload);
    });
  }

  history(user: AuthenticatedUser, opts: { deliverableId?: string; socialPostId?: string }) {
    const tenantId = tenantIdOf(user);
    if (!opts.deliverableId && !opts.socialPostId) {
      throw new BadRequestException('deliverableId or socialPostId required');
    }
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, (tx) =>
      tx.approvalEvent.findMany({
        where: {
          tenantId,
          ...(opts.deliverableId ? { deliverableId: opts.deliverableId } : {}),
          ...(opts.socialPostId ? { socialPostId: opts.socialPostId } : {}),
        },
        include: {
          actor: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        orderBy: { createdAt: 'asc' },
        take: 200,
      }),
    );
  }

  async submitDeliverable(user: AuthenticatedUser, id: string, note?: string) {
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const d = await tx.deliverable.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!d) throw new NotFoundException('Deliverable not found');
      const fromStage = (d.approvalStage as ApprovalStage) || 'DRAFT';
      if (!['DRAFT', 'APPROVED'].includes(fromStage) && d.status !== 'CHANGES_REQUESTED') {
        // allow resubmit from changes requested (stage may still be DRAFT after reject)
      }
      const toStage: ApprovalStage = 'INTERNAL_REVIEW';
      const toStatus = statusForStage(toStage);
      const updated = await tx.deliverable.update({
        where: { id },
        data: {
          status: 'SUBMITTED',
          approvalStage: toStage,
          submittedAt: new Date(),
          submissionNote: note,
          reviewNote: null,
          updatedById: actorId,
        },
      });
      const event = await this.recordEvent(tx, {
        tenantId,
        actorId,
        decision: 'SUBMITTED',
        note,
        fromStage,
        toStage,
        fromStatus: d.status,
        toStatus: 'SUBMITTED',
        deliverableId: id,
      });
      await this.writeAudit(tx, {
        tenantId,
        actorId,
        action: 'approval.submit',
        resource: 'deliverable',
        resourceId: id,
        metadata: { fromStage, toStage, toStatus },
      });
      return { ...updated, event, stageLabel: STAGE_LABEL[toStage] };
    });
  }

  async decideDeliverable(user: AuthenticatedUser, id: string, decision: Decision, note?: string) {
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const d = await tx.deliverable.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!d) throw new NotFoundException('Deliverable not found');
      const fromStage = (d.approvalStage as ApprovalStage) || 'DRAFT';

      if (!canActOnStage(user, fromStage) && decision !== 'SUBMITTED') {
        throw new ForbiddenException(`Not allowed to act on stage ${fromStage}`);
      }

      let toStage: ApprovalStage = fromStage;
      let toStatus: string = d.status;
      let eventDecision: Decision = decision;

      if (decision === 'CHANGES_REQUESTED' || decision === 'REJECTED') {
        toStage = 'DRAFT';
        toStatus = 'CHANGES_REQUESTED';
      } else if (
        decision === 'PUBLISHED' ||
        (decision === 'APPROVED' && fromStage === 'APPROVED')
      ) {
        toStage = 'PUBLISHED';
        toStatus = 'PUBLISHED';
        eventDecision = 'PUBLISHED';
      } else if (
        decision === 'ARCHIVED' ||
        (decision === 'APPROVED' && fromStage === 'PUBLISHED')
      ) {
        toStage = 'ARCHIVED';
        toStatus = 'ARCHIVED';
        eventDecision = 'ARCHIVED';
      } else if (decision === 'APPROVED' || decision === 'ADVANCED') {
        const nxt = nextStage(fromStage);
        if (!nxt) throw new BadRequestException('No further stage');
        toStage = nxt;
        toStatus = statusForStage(nxt);
        eventDecision =
          nxt === 'APPROVED' || nxt === 'PUBLISHED' || nxt === 'ARCHIVED' ? decision : 'ADVANCED';
        if (nxt === 'APPROVED') eventDecision = 'APPROVED';
      } else {
        throw new BadRequestException('Unsupported decision');
      }

      const updated = await tx.deliverable.update({
        where: { id },
        data: {
          status: toStatus as any,
          approvalStage: toStage,
          reviewNote: note,
          updatedById: actorId,
          ...(toStage === 'PUBLISHED' ? { publishedAt: new Date() } : {}),
          ...(toStage === 'ARCHIVED' ? { archivedAt: new Date() } : {}),
        },
      });

      const event = await this.recordEvent(tx, {
        tenantId,
        actorId,
        decision: eventDecision,
        note,
        fromStage,
        toStage,
        fromStatus: d.status,
        toStatus,
        deliverableId: id,
      });

      await this.writeAudit(tx, {
        tenantId,
        actorId,
        action: 'approval.decide',
        resource: 'deliverable',
        resourceId: id,
        metadata: { decision: eventDecision, fromStage, toStage, toStatus, note },
      });

      if (d.assigneeId) {
        await this.notifications.notify({
          tenantId,
          userId: d.assigneeId,
          type: 'approval.deliverable',
          title: `Deliverable → ${STAGE_LABEL[toStage]}`,
          body: note || d.name,
          linkUrl: '/app/approvals',
          resource: 'deliverable',
          resourceId: id,
        });
      }

      return {
        ...updated,
        event,
        stageLabel: STAGE_LABEL[toStage],
        nextStage: nextStage(toStage),
      };
    });
  }

  async decidePost(user: AuthenticatedUser, id: string, decision: Decision, note?: string) {
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const post = await tx.socialPost.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!post) throw new NotFoundException('Post not found');
      const fromStage = (post.approvalStage as ApprovalStage) || 'DRAFT';

      if (!canActOnStage(user, fromStage) && decision !== 'SUBMITTED') {
        throw new ForbiddenException(`Not allowed to act on stage ${fromStage}`);
      }

      let toStage: ApprovalStage = fromStage;
      let toStatus: string = post.status;
      let eventDecision: Decision = decision;

      if (decision === 'CHANGES_REQUESTED' || decision === 'REJECTED') {
        toStage = 'DRAFT';
        toStatus = 'DRAFT';
      } else if (
        decision === 'PUBLISHED' ||
        (decision === 'APPROVED' && fromStage === 'APPROVED')
      ) {
        toStage = 'PUBLISHED';
        toStatus = 'PUBLISHED';
        eventDecision = 'PUBLISHED';
      } else if (
        decision === 'ARCHIVED' ||
        (decision === 'APPROVED' && fromStage === 'PUBLISHED')
      ) {
        toStage = 'ARCHIVED';
        toStatus = 'ARCHIVED';
        eventDecision = 'ARCHIVED';
      } else if (decision === 'SUBMITTED') {
        toStage = 'INTERNAL_REVIEW';
        toStatus = 'IN_REVIEW';
        eventDecision = 'SUBMITTED';
      } else if (decision === 'APPROVED' || decision === 'ADVANCED') {
        const nxt = nextStage(fromStage);
        if (!nxt) throw new BadRequestException('No further stage');
        toStage = nxt;
        toStatus = socialStatusForStage(nxt);
        eventDecision = nxt === 'APPROVED' ? 'APPROVED' : 'ADVANCED';
      } else {
        throw new BadRequestException('Unsupported decision');
      }

      const updated = await tx.socialPost.update({
        where: { id },
        data: {
          status: toStatus as any,
          approvalStage: toStage,
          updatedById: actorId,
          ...(toStage === 'PUBLISHED' ? { publishedAt: new Date() } : {}),
          ...(toStage === 'ARCHIVED' ? { archivedAt: new Date() } : {}),
        },
      });

      const event = await this.recordEvent(tx, {
        tenantId,
        actorId,
        decision: eventDecision,
        note,
        fromStage,
        toStage,
        fromStatus: post.status,
        toStatus,
        socialPostId: id,
      });

      await this.writeAudit(tx, {
        tenantId,
        actorId,
        action: 'approval.decide',
        resource: 'social_post',
        resourceId: id,
        metadata: { decision: eventDecision, fromStage, toStage, toStatus, note },
      });

      if (post.assigneeId) {
        await this.notifications.notify({
          tenantId,
          userId: post.assigneeId,
          type: 'approval.content',
          title: `Content → ${STAGE_LABEL[toStage]}`,
          body: note || post.title,
          linkUrl: '/app/approvals',
          resource: 'social_post',
          resourceId: id,
        });
      }

      return {
        ...updated,
        event,
        stageLabel: STAGE_LABEL[toStage],
        nextStage: nextStage(toStage),
      };
    });
  }

  async addVersion(
    user: AuthenticatedUser,
    deliverableId: string,
    assetUrl: string,
    changeNotes?: string,
  ) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const d = await tx.deliverable.findFirst({
        where: { id: deliverableId, tenantId, deletedAt: null },
      });
      if (!d) throw new NotFoundException('Deliverable not found');
      const last = await tx.deliverableVersion.findFirst({
        where: { tenantId, deliverableId },
        orderBy: { version: 'desc' },
      });
      const version = (last?.version ?? 0) + 1;
      const row = await tx.deliverableVersion.create({
        data: {
          tenantId,
          deliverableId,
          version,
          assetUrl,
          changeNotes,
          createdById: user.id,
        },
      });
      await tx.deliverable.update({
        where: { id: deliverableId },
        data: { assetUrl, updatedById: user.id },
      });
      await this.writeAudit(tx, {
        tenantId,
        actorId: user.id!,
        action: 'approval.version',
        resource: 'deliverable',
        resourceId: deliverableId,
        metadata: { version, assetUrl, changeNotes },
      });
      return row;
    });
  }

  listVersions(user: AuthenticatedUser, deliverableId: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const d = await tx.deliverable.findFirst({
        where: { id: deliverableId, tenantId, deletedAt: null },
      });
      if (!d) throw new NotFoundException('Deliverable not found');
      const versions = await tx.deliverableVersion.findMany({
        where: { tenantId, deliverableId },
        orderBy: { version: 'asc' },
        include: {
          _count: { select: { annotations: true } },
        },
      });
      return versions;
    });
  }

  compareVersions(user: AuthenticatedUser, deliverableId: string, leftId: string, rightId: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const d = await tx.deliverable.findFirst({
        where: { id: deliverableId, tenantId, deletedAt: null },
      });
      if (!d) throw new NotFoundException('Deliverable not found');
      const versions = await tx.deliverableVersion.findMany({
        where: { tenantId, deliverableId, id: { in: [leftId, rightId] } },
        include: {
          annotations: {
            where: { deletedAt: null },
            include: {
              author: { select: { id: true, firstName: true, lastName: true, email: true } },
            },
            orderBy: { createdAt: 'asc' },
          },
        },
      });
      if (versions.length < 2 && leftId !== rightId) {
        throw new BadRequestException('Both versions must belong to this deliverable');
      }
      const left = versions.find((v) => v.id === leftId) ?? versions[0];
      const right = versions.find((v) => v.id === rightId) ?? versions[1] ?? versions[0];
      if (!left || !right) throw new NotFoundException('Version not found');
      return {
        deliverableId,
        left,
        right,
        summary: {
          leftAnnotations: left.annotations.length,
          rightAnnotations: right.annotations.length,
          leftOpen: left.annotations.filter((a) => !a.resolvedAt).length,
          rightOpen: right.annotations.filter((a) => !a.resolvedAt).length,
        },
      };
    });
  }

  listAnnotations(user: AuthenticatedUser, deliverableId: string, versionId?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const d = await tx.deliverable.findFirst({
        where: { id: deliverableId, tenantId, deletedAt: null },
      });
      if (!d) throw new NotFoundException('Deliverable not found');
      return tx.annotation.findMany({
        where: {
          tenantId,
          deliverableId,
          deletedAt: null,
          ...(versionId ? { versionId } : {}),
        },
        include: {
          author: { select: { id: true, firstName: true, lastName: true, email: true } },
          version: { select: { id: true, version: true, assetUrl: true } },
        },
        orderBy: { createdAt: 'asc' },
        take: 500,
      });
    });
  }

  async addAnnotation(
    user: AuthenticatedUser,
    dto: {
      deliverableId: string;
      body: string;
      kind?: 'PIN' | 'DRAW' | 'TIMESTAMP' | 'PAGE';
      x?: number;
      y?: number;
      pathJson?: Array<{ x: number; y: number }> | object;
      pageNumber?: number;
      timestampSec?: number;
      versionId?: string;
      color?: string;
    },
  ) {
    const tenantId = tenantIdOf(user);
    const authorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const d = await tx.deliverable.findFirst({
        where: { id: dto.deliverableId, tenantId, deletedAt: null },
      });
      if (!d) throw new NotFoundException('Deliverable not found');

      let kind = dto.kind;
      if (!kind) {
        if (dto.pathJson) kind = 'DRAW';
        else if (dto.timestampSec != null) kind = 'TIMESTAMP';
        else if (dto.pageNumber != null) kind = 'PAGE';
        else kind = 'PIN';
      }

      if (kind === 'PIN' && (dto.x == null || dto.y == null)) {
        throw new BadRequestException('PIN annotations require x and y (0–1)');
      }
      if (kind === 'DRAW' && !dto.pathJson) {
        throw new BadRequestException('DRAW annotations require pathJson');
      }
      if (kind === 'TIMESTAMP' && dto.timestampSec == null) {
        throw new BadRequestException('TIMESTAMP annotations require timestampSec');
      }
      if (kind === 'PAGE' && dto.pageNumber == null) {
        throw new BadRequestException('PAGE annotations require pageNumber');
      }

      const row = await tx.annotation.create({
        data: {
          tenantId,
          authorId,
          deliverableId: dto.deliverableId,
          body: dto.body,
          kind,
          x: dto.x,
          y: dto.y,
          pathJson: dto.pathJson as any,
          pageNumber: dto.pageNumber,
          timestampSec: dto.timestampSec,
          versionId: dto.versionId,
          color: dto.color || '#E11D48',
        },
        include: {
          author: { select: { id: true, firstName: true, lastName: true, email: true } },
          version: { select: { id: true, version: true, assetUrl: true } },
        },
      });

      await this.writeAudit(tx, {
        tenantId,
        actorId: authorId,
        action: 'annotation.create',
        resource: 'deliverable',
        resourceId: dto.deliverableId,
        metadata: { annotationId: row.id, kind },
      });

      return row;
    });
  }

  async updateAnnotation(
    user: AuthenticatedUser,
    id: string,
    dto: { body?: string; resolved?: boolean; color?: string },
  ) {
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const row = await tx.annotation.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!row) throw new NotFoundException('Annotation not found');
      const updated = await tx.annotation.update({
        where: { id },
        data: {
          ...(dto.body !== undefined ? { body: dto.body } : {}),
          ...(dto.color !== undefined ? { color: dto.color } : {}),
          ...(dto.resolved === true ? { resolvedAt: new Date() } : {}),
          ...(dto.resolved === false ? { resolvedAt: null } : {}),
        },
        include: {
          author: { select: { id: true, firstName: true, lastName: true, email: true } },
          version: { select: { id: true, version: true, assetUrl: true } },
        },
      });
      await this.writeAudit(tx, {
        tenantId,
        actorId,
        action: 'annotation.update',
        resource: 'deliverable',
        resourceId: row.deliverableId,
        metadata: { annotationId: id, ...dto },
      });
      return updated;
    });
  }

  async deleteAnnotation(user: AuthenticatedUser, id: string) {
    const tenantId = tenantIdOf(user);
    const actorId = userIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const row = await tx.annotation.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!row) throw new NotFoundException('Annotation not found');
      await tx.annotation.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      await this.writeAudit(tx, {
        tenantId,
        actorId,
        action: 'annotation.delete',
        resource: 'deliverable',
        resourceId: row.deliverableId,
        metadata: { annotationId: id },
      });
      return { id, deleted: true };
    });
  }
}
