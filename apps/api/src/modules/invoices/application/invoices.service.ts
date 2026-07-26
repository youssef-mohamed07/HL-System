import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '@hl/auth';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';
import { NotificationsService } from '../../notifications/application/notifications.service';
import { tenantIdOf } from '../../agency/agency.helpers';
import {
  isExternalClient,
  resolveExternalClientId,
} from '../../projects/application/client-privacy';
import { buildInvoicePdf, computeInvoiceAmount, type InvoiceDetails } from './invoice-pdf';

function money(v: unknown) {
  return Number(v || 0);
}

function toIso(v: Date | string | null | undefined) {
  return v ? new Date(v).toISOString() : null;
}

@Injectable()
export class InvoicesService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationsService,
  ) {}

  private serialize(inv: any) {
    return {
      ...inv,
      amount: money(inv.amount),
      dueDate: toIso(inv.dueDate),
      issuedAt: toIso(inv.issuedAt),
      paidAt: toIso(inv.paidAt),
      createdAt: toIso(inv.createdAt),
      details: (inv.details ?? {}) as InvoiceDetails,
      lineItems: (inv.lineItems ?? []).map((li: any) => ({
        ...li,
        quantity: money(li.quantity),
        unitPrice: money(li.unitPrice),
        amount: money(li.amount),
      })),
    };
  }

  private async scopeClientId(
    tx: any,
    user: AuthenticatedUser,
    tenantId: string,
    clientId?: string,
  ) {
    if (isExternalClient(user)) {
      return (await resolveExternalClientId(tx, user, tenantId)) ?? '__none__';
    }
    return clientId;
  }

  list(user: AuthenticatedUser, clientId?: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scopeClientId = await this.scopeClientId(tx, user, tenantId, clientId);
      // Soft-mark overdue on read
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      await tx.invoice.updateMany({
        where: {
          tenantId,
          deletedAt: null,
          status: 'SENT',
          dueDate: { lt: today },
          ...(scopeClientId ? { clientId: scopeClientId } : {}),
        },
        data: { status: 'OVERDUE' },
      });

      const rows = await tx.invoice.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(scopeClientId ? { clientId: scopeClientId } : {}),
        },
        include: {
          client: { select: { id: true, name: true } },
          project: { select: { id: true, name: true } },
          lineItems: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      return rows.map((r: any) => this.serialize(r));
    });
  }

  async get(user: AuthenticatedUser, id: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scopeClientId = isExternalClient(user)
        ? await this.scopeClientId(tx, user, tenantId)
        : undefined;
      const inv = await tx.invoice.findFirst({
        where: {
          id,
          tenantId,
          deletedAt: null,
          ...(scopeClientId ? { clientId: scopeClientId } : {}),
        },
        include: {
          client: { select: { id: true, name: true, email: true } },
          project: { select: { id: true, name: true } },
          lineItems: true,
        },
      });
      if (!inv) throw new NotFoundException('Invoice not found');
      return this.serialize(inv);
    });
  }

  async create(user: AuthenticatedUser, dto: any) {
    if (isExternalClient(user)) throw new ForbiddenException();
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const count = await tx.invoice.count({ where: { tenantId } });
      const number = dto.number ?? `INV-${String(count + 1).padStart(5, '0')}`;
      const lineItems = (dto.lineItems ?? []) as Array<{
        description: string;
        quantity?: number;
        unitPrice?: number;
      }>;
      const details = (dto.details ?? {}) as InvoiceDetails;
      const amount = computeInvoiceAmount(lineItems, details);
      const created = await tx.invoice.create({
        data: {
          tenantId,
          clientId: dto.clientId,
          projectId: dto.projectId,
          number,
          currency: dto.currency ?? 'USD',
          dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
          notes: dto.notes,
          details: details as object,
          amount,
          status: 'DRAFT',
          createdById: user.id,
          lineItems: {
            create: lineItems.map((li) => ({
              tenantId,
              description: li.description,
              quantity: li.quantity ?? 1,
              unitPrice: li.unitPrice ?? 0,
              amount: Number(li.quantity ?? 1) * Number(li.unitPrice ?? 0),
            })),
          },
        },
        include: { lineItems: true, client: { select: { id: true, name: true } } },
      });

      if (details.logoUrl && dto.saveLogoAsDefault) {
        const tenant = await tx.tenant.findUnique({ where: { id: tenantId } });
        const branding = {
          ...((tenant?.branding as Record<string, unknown>) ?? {}),
          logoUrl: details.logoUrl,
          taxId: details.sellerTaxId ?? undefined,
          address: details.sellerAddress ?? undefined,
          email: details.sellerEmail ?? undefined,
          phone: details.sellerPhone ?? undefined,
          bankDetails: details.bankDetails ?? undefined,
          defaultTaxRate: details.taxRate ?? undefined,
        };
        await tx.tenant.update({
          where: { id: tenantId },
          data: { branding },
        });
      }

      return this.serialize(created);
    });
  }

  async send(user: AuthenticatedUser, id: string) {
    if (isExternalClient(user)) throw new ForbiddenException();
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { client: { include: { accountManager: true } } },
      });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (invoice.status !== 'DRAFT' && invoice.status !== 'SENT') {
        throw new BadRequestException('Only draft invoices can be sent');
      }
      const updated = await tx.invoice.update({
        where: { id },
        data: { status: 'SENT', issuedAt: invoice.issuedAt ?? new Date(), updatedById: user.id },
        include: { client: { select: { id: true, name: true } }, lineItems: true },
      });
      if (invoice.client.accountManagerId) {
        await this.notifications.notify({
          tenantId,
          userId: invoice.client.accountManagerId,
          type: 'invoice.sent',
          title: `Invoice ${invoice.number} sent`,
          body: `Amount ${invoice.amount} ${invoice.currency}`,
          linkUrl: '/app/finance',
          resource: 'invoice',
          resourceId: invoice.id,
        });
      }
      return this.serialize(updated);
    });
  }

  async markPaid(
    user: AuthenticatedUser,
    id: string,
    dto: { method?: string; reference?: string; note?: string } = {},
  ) {
    if (isExternalClient(user)) throw new ForbiddenException();
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const invoice = await tx.invoice.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (!['SENT', 'OVERDUE'].includes(invoice.status)) {
        throw new BadRequestException('Only sent/overdue invoices can be marked paid');
      }
      const paymentBits = [
        dto.method ? `method=${dto.method}` : null,
        dto.reference ? `ref=${dto.reference}` : null,
        dto.note ? dto.note : null,
      ]
        .filter(Boolean)
        .join(' · ');
      const notes = paymentBits
        ? [invoice.notes, `Paid: ${paymentBits}`].filter(Boolean).join('\n')
        : invoice.notes;

      const updated = await tx.invoice.update({
        where: { id },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          notes,
          updatedById: user.id,
        },
        include: { client: { select: { id: true, name: true } }, lineItems: true },
      });
      return this.serialize(updated);
    });
  }

  async void(user: AuthenticatedUser, id: string, reason?: string) {
    if (isExternalClient(user)) throw new ForbiddenException();
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const invoice = await tx.invoice.findFirst({ where: { id, tenantId, deletedAt: null } });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (invoice.status === 'PAID') {
        throw new BadRequestException('Paid invoices cannot be voided');
      }
      const notes = reason
        ? [invoice.notes, `Voided: ${reason}`].filter(Boolean).join('\n')
        : invoice.notes;
      const updated = await tx.invoice.update({
        where: { id },
        data: { status: 'VOID', notes, updatedById: user.id },
        include: { client: { select: { id: true, name: true } }, lineItems: true },
      });
      return this.serialize(updated);
    });
  }

  async pdf(user: AuthenticatedUser, id: string) {
    const tenantId = tenantIdOf(user);
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const scopeClientId = isExternalClient(user)
        ? await this.scopeClientId(tx, user, tenantId)
        : undefined;
      const inv = await tx.invoice.findFirst({
        where: {
          id,
          tenantId,
          deletedAt: null,
          ...(scopeClientId ? { clientId: scopeClientId } : {}),
        },
        include: {
          client: {
            select: {
              id: true,
              name: true,
              email: true,
              companyName: true,
              address: true,
              taxNumber: true,
            },
          },
          project: { select: { id: true, name: true } },
          lineItems: true,
          tenant: { select: { name: true, slug: true } },
        },
      });
      if (!inv) throw new NotFoundException('Invoice not found');

      const serialized = this.serialize(inv);
      const buffer = await buildInvoicePdf({
        agencyName: inv.tenant.name,
        agencySlug: inv.tenant.slug,
        invoiceNumber: inv.number,
        status: inv.status,
        currency: inv.currency,
        issuedAt: serialized.issuedAt,
        dueDate: serialized.dueDate,
        notes: inv.notes,
        details: serialized.details,
        client: inv.client,
        project: inv.project,
        lineItems: serialized.lineItems,
        amount: serialized.amount,
      });

      return {
        fileName: `${inv.number}.pdf`,
        contentType: 'application/pdf',
        base64: buffer.toString('base64'),
      };
    });
  }
}
