import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * Seeds demo projects, members, tasks, and deliverables (idempotent).
 */
export async function seedTenantProjects(
  tx: Tx,
  tenantId: string,
  ownerId?: string,
  workerId?: string,
): Promise<void> {
  if (!ownerId) return;
  const assigneeId = workerId || ownerId;

  const clients = await tx.crmClient.findMany({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    take: 4,
  });
  if (!clients.length) return;

  const team = await tx.team.findFirst({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });

  const demos = [
    {
      name: 'Brand system refresh',
      description: 'Logo, guidelines, and social templates for the account.',
      status: 'ACTIVE' as const,
      tasks: [
        {
          name: 'Audit current brand assets',
          status: 'DONE' as const,
          priority: 'HIGH' as const,
          estimatedHours: 4,
        },
        {
          name: 'Draft logo directions',
          status: 'IN_PROGRESS' as const,
          priority: 'HIGH' as const,
          estimatedHours: 8,
        },
        {
          name: 'Prepare guidelines PDF',
          status: 'TODO' as const,
          priority: 'MEDIUM' as const,
          estimatedHours: 6,
        },
        {
          name: 'Color system tokens',
          status: 'IN_REVIEW' as const,
          priority: 'MEDIUM' as const,
          estimatedHours: 3,
        },
        {
          name: 'Icon set cleanup',
          status: 'TODO' as const,
          priority: 'LOW' as const,
          estimatedHours: 5,
        },
      ],
      deliverable: 'Brand guidelines v1',
    },
    {
      name: 'Launch campaign production',
      description: 'Motion + static creatives for the Q3 launch.',
      status: 'ACTIVE' as const,
      tasks: [
        {
          name: 'Storyboard teaser cut',
          status: 'IN_REVIEW' as const,
          priority: 'URGENT' as const,
          estimatedHours: 6,
        },
        {
          name: 'Export social cutdowns',
          status: 'IN_PROGRESS' as const,
          priority: 'HIGH' as const,
          estimatedHours: 4,
        },
        {
          name: 'Motion polish pass',
          status: 'TODO' as const,
          priority: 'HIGH' as const,
          estimatedHours: 8,
        },
        {
          name: 'Client feedback round 1',
          status: 'BLOCKED' as const,
          priority: 'URGENT' as const,
          estimatedHours: 2,
        },
        {
          name: 'Final masters delivery',
          status: 'TODO' as const,
          priority: 'MEDIUM' as const,
          estimatedHours: 3,
        },
      ],
      deliverable: 'Launch teaser master',
    },
    {
      name: 'Website redesign',
      description: 'Marketing site IA, UI kit, and homepage build.',
      status: 'ACTIVE' as const,
      tasks: [
        {
          name: 'Homepage wireframes',
          status: 'BLOCKED' as const,
          priority: 'MEDIUM' as const,
          estimatedHours: 10,
        },
        {
          name: 'Component inventory',
          status: 'TODO' as const,
          priority: 'LOW' as const,
          estimatedHours: 4,
        },
        {
          name: 'UI kit in Figma',
          status: 'IN_PROGRESS' as const,
          priority: 'HIGH' as const,
          estimatedHours: 12,
        },
        {
          name: 'Hero section variants',
          status: 'IN_REVIEW' as const,
          priority: 'HIGH' as const,
          estimatedHours: 5,
        },
        {
          name: 'Dev handoff checklist',
          status: 'DONE' as const,
          priority: 'MEDIUM' as const,
          estimatedHours: 2,
        },
      ],
      deliverable: 'Homepage design handoff',
    },
  ];

  for (const [index, demo] of demos.entries()) {
    const client = clients[index % clients.length]!;
    let project = await tx.project.findFirst({
      where: { tenantId, clientId: client.id, name: demo.name, deletedAt: null },
    });

    if (!project) {
      project = await tx.project.create({
        data: {
          tenantId,
          clientId: client.id,
          teamId: team?.id,
          ownerId,
          name: demo.name,
          description: demo.description,
          status: demo.status,
          startDate: new Date(),
          dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * (21 + index * 7)),
          createdById: ownerId,
          updatedById: ownerId,
        },
      });
    } else {
      project = await tx.project.update({
        where: { id: project.id },
        data: {
          status: demo.status,
          description: demo.description,
          deletedAt: null,
        },
      });
    }

    const craft = index === 0 ? 'DESIGN' : index === 1 ? 'SOCIAL' : 'COPYWRITING';
    for (const [userId, role] of [
      [ownerId, 'LEAD'] as const,
      ...(workerId && workerId !== ownerId ? [[workerId, 'MEMBER'] as const] : []),
    ]) {
      const member = await tx.projectMember.findFirst({
        where: { tenantId, projectId: project.id, userId, deletedAt: null },
      });
      if (!member) {
        await tx.projectMember.create({
          data: {
            tenantId,
            projectId: project.id,
            userId,
            role,
            craft,
          },
        });
      } else if (!member.craft || member.craft === 'OTHER') {
        await tx.projectMember.update({
          where: { id: member.id },
          data: { craft },
        });
      }
    }

    const canvaTitle = `${demo.name} — Canva board`;
    const existingLink = await tx.projectLink.findFirst({
      where: { tenantId, projectId: project.id, title: canvaTitle, deletedAt: null },
    });
    if (!existingLink) {
      await tx.projectLink.create({
        data: {
          tenantId,
          projectId: project.id,
          type: 'CANVA',
          title: canvaTitle,
          url: `https://www.canva.com/design/demo-${index + 1}`,
          notes: 'Shared working file for design + social creatives',
          createdById: ownerId,
          updatedById: ownerId,
        },
      });
      await tx.projectLink.create({
        data: {
          tenantId,
          projectId: project.id,
          type: 'CANVA',
          title: `${demo.name} — Stories pack`,
          url: `https://www.canva.com/design/demo-stories-${index + 1}`,
          notes: 'Stories / reels templates',
          createdById: ownerId,
          updatedById: ownerId,
        },
      });
    }

    for (const [taskIndex, taskDemo] of demo.tasks.entries()) {
      const existingTask: { id: string; assigneeId: string | null } | null =
        await tx.task.findFirst({
          where: { tenantId, projectId: project.id, name: taskDemo.name, deletedAt: null },
          select: { id: true, assigneeId: true },
        });
      // Alternate assignees so both owner "All/My" boards look alive.
      const taskAssignee = taskIndex % 2 === 0 ? ownerId : assigneeId;
      if (!existingTask) {
        const kind =
          taskIndex === 0
            ? 'DESIGN'
            : taskIndex === 1
              ? 'COPY'
              : index === 1
                ? 'SOCIAL'
                : 'GENERAL';
        const task = await tx.task.create({
          data: {
            tenantId,
            projectId: project.id,
            assigneeId: taskAssignee,
            name: taskDemo.name,
            description: `Assigned on ${demo.name}`,
            kind,
            status: taskDemo.status,
            priority: taskDemo.priority,
            estimatedHours: taskDemo.estimatedHours ?? 4,
            dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * (2 + taskIndex * 2)),
            submittedAt: taskDemo.status === 'IN_REVIEW' ? new Date() : undefined,
            submissionNote:
              taskDemo.status === 'IN_REVIEW' ? 'Ready for creative review' : undefined,
            createdById: ownerId,
            updatedById: ownerId,
          },
        });

        await tx.taskChecklistItem.createMany({
          data: [
            {
              tenantId,
              taskId: task.id,
              title: 'Brief reviewed',
              done: taskDemo.status !== 'TODO',
              sortOrder: 0,
            },
            {
              tenantId,
              taskId: task.id,
              title: 'Assets attached',
              done: taskDemo.status === 'DONE' || taskDemo.status === 'IN_REVIEW',
              sortOrder: 1,
            },
            {
              tenantId,
              taskId: task.id,
              title: 'Ready for handoff',
              done: taskDemo.status === 'DONE',
              sortOrder: 2,
            },
          ],
        });

        if (taskDemo.status === 'IN_PROGRESS' || taskDemo.status === 'DONE') {
          await tx.timeEntry.create({
            data: {
              tenantId,
              taskId: task.id,
              userId: taskAssignee,
              minutes: taskDemo.status === 'DONE' ? 120 : 45,
              note: 'Seeded demo time',
              workedAt: new Date(),
            },
          });
        }

        if (taskIndex === 0) {
          const existingDel = await tx.deliverable.findFirst({
            where: {
              tenantId,
              projectId: project.id,
              name: demo.deliverable,
              deletedAt: null,
            },
          });
          if (!existingDel) {
            await tx.deliverable.create({
              data: {
                tenantId,
                projectId: project.id,
                taskId: task.id,
                assigneeId: taskAssignee,
                name: demo.deliverable,
                description: `Primary delivery for ${demo.name}`,
                kind: index === 2 ? 'COPY' : 'DESIGN',
                canvaUrl: `https://www.canva.com/design/demo-del-${index + 1}`,
                copyText:
                  index === 2
                    ? 'Headline options + CTA variants for the homepage hero.'
                    : undefined,
                status: taskDemo.status === 'DONE' ? 'APPROVED' : 'IN_PROGRESS',
                createdById: ownerId,
                updatedById: ownerId,
              },
            });
          }
        }
      } else {
        await tx.task.update({
          where: { id: existingTask.id },
          data: {
            status: taskDemo.status,
            priority: taskDemo.priority,
            estimatedHours: taskDemo.estimatedHours ?? 4,
            assigneeId: taskAssignee,
            archivedAt: null,
            deletedAt: null,
          },
        });
      }
    }

    if (workerId) {
      await tx.deliverable.updateMany({
        where: {
          tenantId,
          projectId: project.id,
          deletedAt: null,
          assigneeId: ownerId,
          status: { not: 'APPROVED' },
        },
        data: { assigneeId: workerId },
      });
    }

    const postTitle = `${client.name} — Launch carousel`;
    const existingPost = await tx.socialPost.findFirst({
      where: { tenantId, projectId: project.id, title: postTitle, deletedAt: null },
    });
    if (!existingPost) {
      await tx.socialPost.create({
        data: {
          tenantId,
          projectId: project.id,
          assigneeId: ownerId,
          platform: index % 2 === 0 ? 'INSTAGRAM' : 'FACEBOOK',
          title: postTitle,
          caption: 'Behind the scenes of the new campaign ✨',
          copyText: 'Primary caption + hashtags ready for scheduling.',
          canvaUrl: `https://www.canva.com/design/demo-post-${index + 1}`,
          status: 'SCHEDULED',
          scheduledAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * (index + 1)),
          createdById: ownerId,
          updatedById: ownerId,
        },
      });
      await tx.socialPost.create({
        data: {
          tenantId,
          projectId: project.id,
          assigneeId: ownerId,
          platform: 'TIKTOK',
          title: `${client.name} — Teaser reel`,
          caption: 'Quick cut for the feed',
          copyText: 'Hook in first 2 seconds. Soft CTA at end.',
          status: 'DRAFT',
          createdById: ownerId,
          updatedById: ownerId,
        },
      });
    }

    const adName = `${client.name} — Awareness boost`;
    const existingAd = await tx.projectAd.findFirst({
      where: { tenantId, projectId: project.id, name: adName, deletedAt: null },
    });
    if (!existingAd) {
      await tx.projectAd.create({
        data: {
          tenantId,
          projectId: project.id,
          assigneeId: ownerId,
          name: adName,
          platform: 'INSTAGRAM',
          objective: 'Traffic',
          budget: 500 + index * 250,
          currency: 'USD',
          status: index === 0 ? 'ACTIVE' : 'SCHEDULED',
          startAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
          endAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14),
          canvaUrl: `https://www.canva.com/design/demo-ad-${index + 1}`,
          copyText: 'Short ad copy + CTA for paid boost.',
          createdById: ownerId,
          updatedById: ownerId,
        },
      });
    }
  }
}
