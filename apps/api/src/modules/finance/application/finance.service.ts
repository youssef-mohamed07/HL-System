import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { tenantIdOf } from '../../agency/agency.helpers';
import {
  isExternalClient,
  resolveExternalClientId,
  sanitizeForClient,
} from '../../projects/application/client-privacy';

function money(v: unknown) {
  return Number(v || 0);
}

function toIso(v: Date | string | null | undefined) {
  return v ? new Date(v).toISOString() : null;
}

@Injectable()
export class FinanceService {
  constructor(private readonly tenantContext: TenantContextService) {}

  meta() {
    return {
      statuses: ['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'VOID'],
      agingBuckets: [
        { key: 'current', label: 'Current (not due)' },
        { key: '1_30', label: '1–30 days' },
        { key: '31_60', label: '31–60 days' },
        { key: '61_90', label: '61–90 days' },
        { key: '90_plus', label: '90+ days' },
      ],
      stubs: [
        { key: 'retainers', label: 'Retainers', status: 'planned' },
        { key: 'quotes', label: 'Quotes / estimates', status: 'planned' },
        { key: 'expenses', label: 'Expenses', status: 'planned' },
        { key: 'quickbooks', label: 'QuickBooks sync', status: 'stub' },
        { key: 'pennylane', label: 'Pennylane sync', status: 'stub' },
      ],
      paymentMethods: ['BANK_TRANSFER', 'CARD', 'CASH', 'OTHER'],
      invoiceTypes: ['STANDARD', 'TAX', 'SIMPLIFIED', 'CREDIT'],
      taxPresets: [0, 5, 10, 14, 15, 20],
    };
  }

  async invoiceDefaults(user: AuthenticatedUser) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true, slug: true, branding: true },
      });
      const branding = (tenant?.branding ?? {}) as Record<string, unknown>;
      return {
        sellerName: (branding.sellerName as string) || tenant?.name || 'Agency',
        sellerTaxId: (branding.taxId as string) || (branding.vatNumber as string) || '',
        sellerAddress: (branding.address as string) || '',
        sellerEmail: (branding.email as string) || '',
        sellerPhone: (branding.phone as string) || '',
        logoUrl: (branding.logoUrl as string) || '',
        bankDetails: (branding.bankDetails as string) || '',
        taxRate: Number(branding.defaultTaxRate ?? 15),
        accentColor: (branding.primaryColor as string) || '#2563EB',
        electronic: true,
        showQr: true,
        invoiceType: 'TAX' as const,
        paymentMethod: 'BANK_TRANSFER',
        agencySlug: tenant?.slug ?? null,
      };
    });
  }

  private async scopedClientId(
    tx: any,
    user: AuthenticatedUser,
    tenantId: string,
    clientId?: string,
  ) {
    if (isExternalClient(user)) {
      const resolved = await resolveExternalClientId(tx, user, tenantId);
      if (clientId && resolved && clientId !== resolved) {
        throw new ForbiddenException('Cannot access another client');
      }
      return resolved ?? '__none__';
    }
    return clientId;
  }

  private serializeInvoice(inv: any) {
    return {
      id: inv.id,
      number: inv.number,
      status: inv.status,
      amount: money(inv.amount),
      currency: inv.currency,
      dueDate: toIso(inv.dueDate),
      issuedAt: toIso(inv.issuedAt),
      paidAt: toIso(inv.paidAt),
      notes: inv.notes,
      client: inv.client,
      project: inv.project,
      lineItems: (inv.lineItems ?? []).map((li: any) => ({
        id: li.id,
        description: li.description,
        quantity: money(li.quantity),
        unitPrice: money(li.unitPrice),
        amount: money(li.amount),
      })),
    };
  }

  async summary(user: AuthenticatedUser, clientId?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      await this.syncOverdueInternal(tx, tenantId);

      const scoped = await this.scopedClientId(tx, user, tenantId, clientId);
      const where = {
        tenantId,
        deletedAt: null,
        ...(scoped ? { clientId: scoped } : {}),
      };

      const invoices = await tx.invoice.findMany({
        where,
        include: {
          client: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 500,
      });

      const open = invoices.filter((i: any) => i.status === 'SENT' || i.status === 'OVERDUE');
      const overdue = invoices.filter((i: any) => i.status === 'OVERDUE');
      const paid = invoices.filter((i: any) => i.status === 'PAID');
      const drafts = invoices.filter((i: any) => i.status === 'DRAFT');
      const currency = invoices[0]?.currency ?? 'USD';

      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const paidMtd = paid.filter((i: any) => i.paidAt && new Date(i.paidAt) >= monthStart);

      const aging = {
        current: 0,
        '1_30': 0,
        '31_60': 0,
        '61_90': 0,
        '90_plus': 0,
      };
      for (const inv of open) {
        const amt = money(inv.amount);
        if (!inv.dueDate || new Date(inv.dueDate) >= now) {
          aging.current += amt;
          continue;
        }
        const days = Math.floor(
          (now.getTime() - new Date(inv.dueDate).getTime()) / (1000 * 60 * 60 * 24),
        );
        if (days <= 30) aging['1_30'] += amt;
        else if (days <= 60) aging['31_60'] += amt;
        else if (days <= 90) aging['61_90'] += amt;
        else aging['90_plus'] += amt;
      }

      const byClientMap = new Map<
        string,
        {
          clientId: string;
          clientName: string;
          openAmount: number;
          overdueAmount: number;
          count: number;
        }
      >();
      for (const inv of open) {
        const key = inv.clientId as string;
        const row = byClientMap.get(key) ?? {
          clientId: key,
          clientName: inv.client?.name ?? 'Client',
          openAmount: 0,
          overdueAmount: 0,
          count: 0,
        };
        row.openAmount += money(inv.amount);
        if (inv.status === 'OVERDUE') row.overdueAmount += money(inv.amount);
        row.count += 1;
        byClientMap.set(key, row);
      }

      const payload = {
        currency,
        counts: {
          drafts: drafts.length,
          open: open.length,
          overdue: overdue.length,
          paid: paid.length,
          total: invoices.length,
        },
        amounts: {
          open: open.reduce((s: number, i: any) => s + money(i.amount), 0),
          overdue: overdue.reduce((s: number, i: any) => s + money(i.amount), 0),
          paid: paid.reduce((s: number, i: any) => s + money(i.amount), 0),
          paidMtd: paidMtd.reduce((s: number, i: any) => s + money(i.amount), 0),
        },
        aging,
        topClients: [...byClientMap.values()]
          .sort((a, b) => b.openAmount - a.openAmount)
          .slice(0, 8),
        recentOpen: open.slice(0, 8).map((i: any) => this.serializeInvoice(i)),
        integrations: {
          quickbooks: { status: 'DISCONNECTED', note: 'Connect from Settings → Integrations' },
          pennylane: { status: 'DISCONNECTED', note: 'Connect from Settings → Integrations' },
        },
      };
      return sanitizeForClient(user, payload);
    });
  }

  private async syncOverdueInternal(tx: any, tenantId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const result = await tx.invoice.updateMany({
      where: {
        tenantId,
        deletedAt: null,
        status: 'SENT',
        dueDate: { lt: today },
      },
      data: { status: 'OVERDUE' },
    });
    return result.count as number;
  }

  async syncOverdue(user: AuthenticatedUser) {
    if (isExternalClient(user)) throw new ForbiddenException();
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const updated = await this.syncOverdueInternal(tx, tenantId);
      return { updated };
    });
  }

  async statement(user: AuthenticatedUser, clientId: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scoped = await this.scopedClientId(tx, user, tenantId, clientId);
      if (!scoped || scoped === '__none__') throw new NotFoundException('Client not found');
      if (isExternalClient(user) && scoped !== clientId) {
        throw new ForbiddenException();
      }

      const client = await tx.crmClient.findFirst({
        where: { id: scoped, tenantId, deletedAt: null },
        select: { id: true, name: true, email: true },
      });
      if (!client) throw new NotFoundException('Client not found');

      await this.syncOverdueInternal(tx, tenantId);

      const invoices = await tx.invoice.findMany({
        where: {
          tenantId,
          clientId: scoped,
          deletedAt: null,
          status: { not: 'VOID' },
        },
        include: {
          lineItems: true,
          project: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'asc' },
        take: 200,
      });

      const open = invoices.filter((i: any) => i.status === 'SENT' || i.status === 'OVERDUE');
      const paid = invoices.filter((i: any) => i.status === 'PAID');
      const currency = invoices[0]?.currency ?? 'USD';

      const payload = {
        client,
        currency,
        generatedAt: new Date().toISOString(),
        balanceDue: open.reduce((s: number, i: any) => s + money(i.amount), 0),
        totalPaid: paid.reduce((s: number, i: any) => s + money(i.amount), 0),
        invoices: invoices.map((i: any) => this.serializeInvoice({ ...i, client })),
      };
      return sanitizeForClient(user, payload);
    });
  }
}
