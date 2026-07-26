import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

type DemoDeliverable = {
  name: string;
  kind: 'DESIGN' | 'IMAGE' | 'COPY' | 'VIDEO' | 'DOCUMENT' | 'CAROUSEL';
  stage: 'INTERNAL_REVIEW' | 'CREATIVE_DIRECTOR_REVIEW' | 'MANAGER_REVIEW' | 'CLIENT_REVIEW';
  note: string;
};

type DemoPost = {
  title: string;
  platform: 'INSTAGRAM' | 'FACEBOOK' | 'TIKTOK' | 'LINKEDIN' | 'X';
  stage: 'INTERNAL_REVIEW' | 'CREATIVE_DIRECTOR_REVIEW' | 'MANAGER_REVIEW' | 'CLIENT_REVIEW';
  caption: string;
};

const DEMO_DELIVERABLES: DemoDeliverable[] = [
  {
    name: 'Approval workflow demo pack',
    kind: 'DESIGN',
    stage: 'CREATIVE_DIRECTOR_REVIEW',
    note: 'Ready for creative director review.',
  },
  {
    name: 'Homepage hero options — A/B',
    kind: 'IMAGE',
    stage: 'INTERNAL_REVIEW',
    note: 'Two hero directions ready for internal pass.',
  },
  {
    name: 'Brand guidelines PDF v2',
    kind: 'DOCUMENT',
    stage: 'MANAGER_REVIEW',
    note: 'CD signed off — needs manager green light.',
  },
  {
    name: 'Launch email sequence copy',
    kind: 'COPY',
    stage: 'CLIENT_REVIEW',
    note: 'Agency approved — waiting on client.',
  },
];

const DEMO_POSTS: DemoPost[] = [
  {
    title: 'Studio — Reel in review',
    platform: 'TIKTOK',
    stage: 'INTERNAL_REVIEW',
    caption: '15s reel cut awaiting internal creative review.',
  },
  {
    title: 'Approval workflow — IG story draft',
    platform: 'INSTAGRAM',
    stage: 'CREATIVE_DIRECTOR_REVIEW',
    caption: 'Story frame awaiting creative director sign-off.',
  },
  {
    title: 'LinkedIn carousel — case study',
    platform: 'LINKEDIN',
    stage: 'MANAGER_REVIEW',
    caption: 'Case study carousel ready for account manager review.',
  },
  {
    title: 'Client preview — Facebook cover',
    platform: 'FACEBOOK',
    stage: 'CLIENT_REVIEW',
    caption: 'Cover refresh sitting with the client.',
  },
];

/**
 * Seeds deliverables + social posts across the approval pipeline (idempotent).
 */
export async function seedTenantApprovals(
  tx: Tx,
  tenantId: string,
  ownerId?: string,
  workerId?: string,
): Promise<void> {
  if (!ownerId) return;
  const actorId = workerId || ownerId;

  const project = await tx.project.findFirst({
    where: { tenantId, deletedAt: null, status: 'ACTIVE' },
    orderBy: { createdAt: 'asc' },
  });
  if (!project) return;

  for (const demo of DEMO_DELIVERABLES) {
    let deliverable = await tx.deliverable.findFirst({
      where: { tenantId, name: demo.name, deletedAt: null },
    });

    if (!deliverable) {
      deliverable = await tx.deliverable.create({
        data: {
          tenantId,
          projectId: project.id,
          assigneeId: actorId,
          name: demo.name,
          description: demo.note,
          kind: demo.kind,
          canvaUrl: `https://www.canva.com/design/demo-${demo.stage.toLowerCase()}`,
          status: 'IN_REVIEW',
          approvalStage: demo.stage,
          submittedAt: new Date(),
          submissionNote: demo.note,
          createdById: ownerId,
          updatedById: ownerId,
        },
      });
    } else {
      deliverable = await tx.deliverable.update({
        where: { id: deliverable.id },
        data: {
          status: 'IN_REVIEW',
          approvalStage: demo.stage,
          submittedAt: deliverable.submittedAt ?? new Date(),
          submissionNote: deliverable.submissionNote ?? demo.note,
          assigneeId: deliverable.assigneeId ?? actorId,
        },
      });
    }

    const existingEvents = await tx.approvalEvent.count({
      where: { tenantId, deliverableId: deliverable.id },
    });
    if (existingEvents === 0) {
      const events: Prisma.ApprovalEventCreateManyInput[] = [
        {
          tenantId,
          actorId,
          decision: 'SUBMITTED',
          note: 'Submitted for internal review',
          fromStage: 'DRAFT',
          toStage: 'INTERNAL_REVIEW',
          fromStatus: 'DRAFT',
          toStatus: 'IN_REVIEW',
          deliverableId: deliverable.id,
        },
      ];
      if (demo.stage !== 'INTERNAL_REVIEW') {
        events.push({
          tenantId,
          actorId: ownerId,
          decision: 'ADVANCED',
          note: 'Internal OK — advancing',
          fromStage: 'INTERNAL_REVIEW',
          toStage: 'CREATIVE_DIRECTOR_REVIEW',
          fromStatus: 'IN_REVIEW',
          toStatus: 'IN_REVIEW',
          deliverableId: deliverable.id,
        });
      }
      if (demo.stage === 'MANAGER_REVIEW' || demo.stage === 'CLIENT_REVIEW') {
        events.push({
          tenantId,
          actorId: ownerId,
          decision: 'ADVANCED',
          note: 'CD approved — to manager',
          fromStage: 'CREATIVE_DIRECTOR_REVIEW',
          toStage: 'MANAGER_REVIEW',
          fromStatus: 'IN_REVIEW',
          toStatus: 'IN_REVIEW',
          deliverableId: deliverable.id,
        });
      }
      if (demo.stage === 'CLIENT_REVIEW') {
        events.push({
          tenantId,
          actorId: ownerId,
          decision: 'ADVANCED',
          note: 'Manager OK — send to client',
          fromStage: 'MANAGER_REVIEW',
          toStage: 'CLIENT_REVIEW',
          fromStatus: 'IN_REVIEW',
          toStatus: 'IN_REVIEW',
          deliverableId: deliverable.id,
        });
      }
      await tx.approvalEvent.createMany({ data: events });
    }
  }

  for (const demo of DEMO_POSTS) {
    let post = await tx.socialPost.findFirst({
      where: { tenantId, title: demo.title, deletedAt: null },
    });

    if (!post) {
      post = await tx.socialPost.create({
        data: {
          tenantId,
          projectId: project.id,
          assigneeId: actorId,
          platform: demo.platform,
          title: demo.title,
          caption: demo.caption,
          status: 'IN_REVIEW',
          approvalStage: demo.stage,
          canvaUrl: `https://www.canva.com/design/demo-post-${demo.platform.toLowerCase()}`,
          createdById: ownerId,
          updatedById: ownerId,
        },
      });
    } else {
      post = await tx.socialPost.update({
        where: { id: post.id },
        data: {
          status: 'IN_REVIEW',
          approvalStage: demo.stage,
          caption: post.caption || demo.caption,
          assigneeId: post.assigneeId ?? actorId,
        },
      });
    }

    const postEvents = await tx.approvalEvent.count({
      where: { tenantId, socialPostId: post.id },
    });
    if (postEvents === 0) {
      const events: Prisma.ApprovalEventCreateManyInput[] = [
        {
          tenantId,
          actorId,
          decision: 'SUBMITTED',
          note: 'Posted into review',
          fromStage: 'DRAFT',
          toStage: 'INTERNAL_REVIEW',
          fromStatus: 'DRAFT',
          toStatus: 'IN_REVIEW',
          socialPostId: post.id,
        },
        ...(demo.stage !== 'INTERNAL_REVIEW'
          ? [
              {
                tenantId,
                actorId: ownerId,
                decision: 'ADVANCED' as const,
                note: 'Internal looks good — escalate',
                fromStage: 'INTERNAL_REVIEW' as const,
                toStage: 'CREATIVE_DIRECTOR_REVIEW' as const,
                fromStatus: 'IN_REVIEW' as const,
                toStatus: 'IN_REVIEW' as const,
                socialPostId: post.id,
              },
            ]
          : []),
      ];
      await tx.approvalEvent.createMany({
        data: events,
      });
    }
  }
}
