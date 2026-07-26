import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * Seeds a demo website workspace for the primary client (idempotent).
 */
export async function seedTenantWebsites(
  tx: Tx,
  tenantId: string,
  ownerId?: string,
): Promise<void> {
  if (!ownerId) return;

  const client = await tx.crmClient.findFirst({
    where: { tenantId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  if (!client) return;

  const project = await tx.project.findFirst({
    where: {
      tenantId,
      clientId: client.id,
      deletedAt: null,
      OR: [
        { name: { contains: 'web', mode: 'insensitive' } },
        { name: { contains: 'site', mode: 'insensitive' } },
        { name: { contains: 'website', mode: 'insensitive' } },
      ],
    },
    orderBy: { createdAt: 'asc' },
  });

  const name = 'Primary website';
  const existing = await tx.websiteWorkspace.findFirst({
    where: { tenantId, clientId: client.id, name, deletedAt: null },
  });
  if (existing) return;

  await tx.websiteWorkspace.create({
    data: {
      tenantId,
      clientId: client.id,
      projectId: project?.id ?? null,
      name,
      status: 'DEVELOPMENT',
      pages: [
        { id: 'home', title: 'Home', path: '/', status: 'ready' },
        { id: 'about', title: 'About', path: '/about', status: 'ready' },
        { id: 'services', title: 'Services', path: '/services', status: 'in_progress' },
        { id: 'contact', title: 'Contact', path: '/contact', status: 'wireframe' },
      ],
      sitemap: [
        { id: 'home', label: 'Home', children: ['about', 'services', 'contact'] },
        { id: 'about', label: 'About', children: [] },
        { id: 'services', label: 'Services', children: [] },
        { id: 'contact', label: 'Contact', children: [] },
      ],
      wireframes: [
        { id: 'wf-home', title: 'Home desktop', url: null, status: 'approved' },
        { id: 'wf-mobile', title: 'Home mobile', url: null, status: 'review' },
      ],
      ui: {
        designSystem: 'Northwind UI kit',
        figmaUrl: null,
        components: ['Hero', 'LogoCloud', 'ServiceCards', 'ContactForm'],
      },
      development: {
        stack: 'Next.js + Nest API',
        repo: null,
        environments: ['staging', 'production'],
        progress: 62,
      },
      qa: {
        checklist: [
          { id: 'responsive', label: 'Responsive breakpoints', done: true },
          { id: 'a11y', label: 'Accessibility smoke', done: false },
          { id: 'forms', label: 'Contact form delivery', done: false },
        ],
      },
      deployment: {
        provider: 'Vercel',
        lastDeployAt: null,
        pipeline: 'CI → Preview → Prod',
      },
      hosting: { provider: 'Vercel', plan: 'Pro', region: 'iad1' },
      domain: {
        primary: client.website || 'www.northwind.example',
        dnsStatus: 'pending',
        ssl: true,
      },
      cms: { provider: 'Headless (API)', collections: ['Pages', 'Posts', 'Team'] },
      seo: {
        titleTemplate: '%s · Northwind',
        sitemap: true,
        robots: 'index,follow',
        schema: ['Organization', 'WebSite'],
      },
      notes: 'Seeded Website Studio workspace.',
      createdById: ownerId,
      updatedById: ownerId,
    },
  });
}
