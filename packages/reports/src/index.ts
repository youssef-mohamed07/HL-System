import PptxGenJS from 'pptxgenjs';

export interface ClientReportSummary {
  tasksDone?: number;
  tasksOpen?: number;
  deliverablesApproved?: number;
  postsPublished?: number;
  openTickets?: number;
  projectsActive?: number;
  upcomingMilestones?: Array<{
    name: string;
    dueDate?: Date | string | null;
    project?: { name?: string };
  }>;
}

export async function buildClientPptxBase64(input: {
  clientName: string;
  summary: ClientReportSummary;
}): Promise<string> {
  const pptx = new PptxGenJS();
  pptx.author = 'HighLevel';
  pptx.title = `Client report — ${input.clientName}`;

  const cover = pptx.addSlide();
  cover.addText(input.clientName, {
    x: 0.5,
    y: 2.2,
    w: 9,
    h: 0.8,
    fontSize: 32,
    bold: true,
    color: '0F172A',
  });
  cover.addText('Weekly agency performance report', {
    x: 0.5,
    y: 3.0,
    w: 9,
    h: 0.4,
    fontSize: 16,
    color: '475569',
  });

  const metrics = pptx.addSlide();
  metrics.addText('Delivery snapshot', {
    x: 0.5,
    y: 0.4,
    w: 9,
    h: 0.5,
    fontSize: 22,
    bold: true,
    color: '0F172A',
  });

  const cards = [
    ['Tasks completed', String(input.summary.tasksDone ?? 0)],
    ['Tasks open', String(input.summary.tasksOpen ?? 0)],
    ['Deliverables approved', String(input.summary.deliverablesApproved ?? 0)],
    ['Content published', String(input.summary.postsPublished ?? 0)],
    ['Open tickets', String(input.summary.openTickets ?? 0)],
    ['Active projects', String(input.summary.projectsActive ?? 0)],
  ];

  cards.forEach((card, i) => {
    const label = card[0] ?? '';
    const value = card[1] ?? '0';
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.5 + col * 3.1;
    const y = 1.2 + row * 2.0;
    metrics.addShape(pptx.ShapeType.roundRect, {
      x,
      y,
      w: 2.9,
      h: 1.6,
      fill: { color: 'F8FAFC' },
      line: { color: 'E2E8F0' },
    });
    metrics.addText(value, {
      x,
      y: y + 0.35,
      w: 2.9,
      h: 0.5,
      align: 'center',
      fontSize: 28,
      bold: true,
      color: '0F172A',
    });
    metrics.addText(label, {
      x,
      y: y + 0.95,
      w: 2.9,
      h: 0.35,
      align: 'center',
      fontSize: 12,
      color: '64748B',
    });
  });

  const milestones = pptx.addSlide();
  milestones.addText('Upcoming milestones', {
    x: 0.5,
    y: 0.4,
    w: 9,
    h: 0.5,
    fontSize: 22,
    bold: true,
  });
  const rows = (input.summary.upcomingMilestones ?? [])
    .slice(0, 8)
    .map((m) => [
      { text: m.name },
      { text: m.project?.name ?? '—' },
      { text: m.dueDate ? new Date(m.dueDate).toISOString().slice(0, 10) : '—' },
    ]);
  if (rows.length === 0) {
    milestones.addText('No upcoming milestones in this period.', {
      x: 0.5,
      y: 1.2,
      w: 9,
      h: 0.4,
      color: '64748B',
    });
  } else {
    milestones.addTable(
      [
        [
          { text: 'Task', options: { bold: true } },
          { text: 'Project', options: { bold: true } },
          { text: 'Due', options: { bold: true } },
        ],
        ...rows,
      ],
      {
        x: 0.5,
        y: 1.1,
        w: 9,
        colW: [4, 3, 2],
        border: { type: 'solid', pt: 0.5, color: 'E2E8F0' },
      },
    );
  }

  const buffer = (await pptx.write({ outputType: 'nodebuffer' })) as Buffer;
  return buffer.toString('base64');
}
