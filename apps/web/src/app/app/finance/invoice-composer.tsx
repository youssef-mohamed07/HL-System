'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
  Textarea,
  cn,
} from '@hl/ui';
import { Download, ImagePlus, Plus, QrCode, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { uploadLocalFile } from '@/lib/upload';
import { useAuthStore } from '@/stores/auth-store';

type LineDraft = {
  key: string;
  description: string;
  quantity: string;
  unitPrice: string;
};

type InvoiceDefaults = {
  sellerName: string;
  sellerTaxId: string;
  sellerAddress: string;
  sellerEmail: string;
  sellerPhone: string;
  logoUrl: string;
  bankDetails: string;
  taxRate: number;
  accentColor: string;
  electronic: boolean;
  showQr: boolean;
  invoiceType: 'STANDARD' | 'TAX' | 'SIMPLIFIED' | 'CREDIT';
  paymentMethod: string;
  agencySlug?: string | null;
};

type CreatedInvoice = {
  id: string;
  number: string;
};

type ComposerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accessToken: string;
  clients: Array<{ id: string; name: string }>;
  initialClientId?: string;
  onCreated: () => void;
  onDownloadPdf: (id: string) => void;
  onSend: (id: string) => void;
  downloading?: boolean;
  sending?: boolean;
};

type Tab = 'basics' | 'items' | 'brand' | 'tax' | 'payment';

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

function newLine(partial?: Partial<LineDraft>): LineDraft {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    description: partial?.description ?? 'Monthly retainer',
    quantity: partial?.quantity ?? '1',
    unitPrice: partial?.unitPrice ?? '1500',
  };
}

function buildForm(defaults?: InvoiceDefaults | null, clientId = '') {
  const due = new Date();
  due.setDate(due.getDate() + 14);
  return {
    clientId,
    projectId: '',
    currency: 'USD',
    dueDate: due.toISOString().slice(0, 10),
    notes: 'Payment due within 14 days. Bank transfer preferred.',
    lines: [newLine()] as LineDraft[],
    logoUrl: defaults?.logoUrl ?? '',
    electronic: defaults?.electronic ?? true,
    showQr: defaults?.showQr ?? true,
    invoiceType: defaults?.invoiceType ?? ('TAX' as const),
    poNumber: '',
    taxRate: String(defaults?.taxRate ?? 15),
    discount: '0',
    sellerName: defaults?.sellerName ?? '',
    sellerTaxId: defaults?.sellerTaxId ?? '',
    sellerAddress: defaults?.sellerAddress ?? '',
    sellerEmail: defaults?.sellerEmail ?? '',
    sellerPhone: defaults?.sellerPhone ?? '',
    buyerTaxId: '',
    buyerAddress: '',
    paymentMethod: defaults?.paymentMethod ?? 'BANK_TRANSFER',
    bankDetails: defaults?.bankDetails ?? '',
    accentColor: defaults?.accentColor ?? '#2563EB',
    footerNote: 'This is a computer-generated electronic invoice.',
    saveLogoAsDefault: true,
  };
}

export function InvoiceComposer({
  open,
  onOpenChange,
  accessToken,
  clients,
  initialClientId = '',
  onCreated,
  onDownloadPdf,
  onSend,
  downloading,
  sending,
}: ComposerProps) {
  const canWrite = useAuthStore((s) => s.can('invoice:write') || s.can('finance:write'));
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>('basics');
  const [form, setForm] = useState(() => buildForm(null, initialClientId));
  const [created, setCreated] = useState<CreatedInvoice | null>(null);
  const [uploading, setUploading] = useState(false);

  const defaults = useQuery({
    queryKey: ['finance-invoice-defaults', accessToken],
    enabled: Boolean(accessToken) && open,
    queryFn: () => apiFetch<InvoiceDefaults>('/finance/invoice-defaults', { accessToken }),
  });

  const projects = useQuery({
    queryKey: ['finance-projects', form.clientId, accessToken],
    enabled: Boolean(accessToken) && open && Boolean(form.clientId),
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; name: string }> }>(
        `/projects?limit=100&clientId=${form.clientId}`,
        { accessToken },
      ),
  });

  useEffect(() => {
    if (!open) return;
    setCreated(null);
    setTab('basics');
    setForm(buildForm(defaults.data, initialClientId));
  }, [open, defaults.data, initialClientId]);

  const lineTotals = useMemo(() => {
    return form.lines.map((line) => {
      const quantity = Number(line.quantity) || 0;
      const unitPrice = Number(line.unitPrice) || 0;
      return { ...line, quantity, unitPrice, amount: quantity * unitPrice };
    });
  }, [form.lines]);

  const subtotal = useMemo(
    () => lineTotals.reduce((sum, line) => sum + line.amount, 0),
    [lineTotals],
  );
  const discount = Math.max(0, Number(form.discount) || 0);
  const taxRate = Math.max(0, Number(form.taxRate) || 0);
  const taxable = Math.max(0, subtotal - discount);
  const taxAmount = Number(((taxable * taxRate) / 100).toFixed(2));
  const grandTotal = Number((taxable + taxAmount).toFixed(2));

  const selectedClientName = clients.find((c) => c.id === form.clientId)?.name ?? 'Select a client';
  const selectedProjectName =
    projects.data?.items.find((p) => p.id === form.projectId)?.name ?? null;

  const create = useMutation({
    mutationFn: () =>
      apiFetch<CreatedInvoice>('/invoices', {
        method: 'POST',
        accessToken,
        body: JSON.stringify({
          clientId: form.clientId,
          projectId: form.projectId || undefined,
          currency: form.currency,
          dueDate: form.dueDate || undefined,
          notes: form.notes.trim() || undefined,
          saveLogoAsDefault: form.saveLogoAsDefault,
          details: {
            logoUrl: form.logoUrl || null,
            electronic: form.electronic,
            showQr: form.showQr,
            invoiceType: form.invoiceType,
            poNumber: form.poNumber.trim() || null,
            taxRate,
            discount,
            sellerName: form.sellerName.trim() || null,
            sellerTaxId: form.sellerTaxId.trim() || null,
            sellerAddress: form.sellerAddress.trim() || null,
            sellerEmail: form.sellerEmail.trim() || null,
            sellerPhone: form.sellerPhone.trim() || null,
            buyerTaxId: form.buyerTaxId.trim() || null,
            buyerAddress: form.buyerAddress.trim() || null,
            paymentMethod: form.paymentMethod,
            bankDetails: form.bankDetails.trim() || null,
            accentColor: form.accentColor,
            footerNote: form.footerNote.trim() || null,
          },
          lineItems: lineTotals
            .filter((l) => l.description.trim())
            .map((l) => ({
              description: l.description.trim(),
              quantity: l.quantity,
              unitPrice: l.unitPrice,
            })),
        }),
      }),
    onSuccess: (inv) => {
      setCreated(inv);
      onCreated();
    },
  });

  const updateLine = (key: string, patch: Partial<LineDraft>) => {
    setForm((f) => ({
      ...f,
      lines: f.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    }));
  };

  const onLogoFile = async (file: File | null) => {
    if (!file || !accessToken) return;
    setUploading(true);
    try {
      const uploaded = await uploadLocalFile(file, accessToken);
      setForm((f) => ({ ...f, logoUrl: uploaded.publicUrl }));
    } finally {
      setUploading(false);
    }
  };

  const canSubmit =
    canWrite &&
    Boolean(form.clientId) &&
    lineTotals.some((l) => l.description.trim() && l.amount > 0) &&
    !create.isPending;

  const tabs: Array<{ key: Tab; label: string }> = [
    { key: 'basics', label: 'Basics' },
    { key: 'items', label: 'Items' },
    { key: 'brand', label: 'Logo & brand' },
    { key: 'tax', label: 'E-invoice & tax' },
    { key: 'payment', label: 'Payment' },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94vh] max-w-6xl overflow-y-auto p-0">
        <div className="border-b border-border/70 px-6 py-5">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {created ? `Draft ${created.number} ready` : 'New invoice'}
            </DialogTitle>
          </DialogHeader>
          <p className="mt-1 text-sm text-muted-foreground">
            {created
              ? 'Download the electronic PDF, send it, or close and manage it from the table.'
              : 'Full controls: logo, VAT, e-invoice QR, seller/buyer tax IDs, and payment details.'}
          </p>
        </div>

        {created ? (
          <div className="space-y-5 px-6 py-8">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4">
              <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
                Draft saved{form.electronic ? ' as electronic tax invoice' : ''}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                PDF includes logo, VAT breakdown{form.showQr ? ', and verification QR' : ''}.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => onDownloadPdf(created.id)} disabled={downloading}>
                <Download className="mr-1.5 h-4 w-4" />
                {downloading ? 'Preparing PDF…' : 'Download PDF'}
              </Button>
              <Button variant="outline" onClick={() => onSend(created.id)} disabled={sending}>
                Send to client
              </Button>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5 border-b border-border/60 px-6 py-3">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs font-medium transition',
                    tab === t.key
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="grid gap-0 lg:grid-cols-2">
              <div className="space-y-4 border-b border-border/70 px-6 py-5 lg:border-b-0 lg:border-r">
                {tab === 'basics' ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>Client</Label>
                      <NativeSelect
                        value={form.clientId}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, clientId: e.target.value, projectId: '' }))
                        }
                      >
                        <option value="">Select client</option>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Project</Label>
                      <NativeSelect
                        value={form.projectId}
                        onChange={(e) => setForm((f) => ({ ...f, projectId: e.target.value }))}
                        disabled={!form.clientId}
                      >
                        <option value="">No project</option>
                        {(projects.data?.items ?? []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Currency</Label>
                      <NativeSelect
                        value={form.currency}
                        onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                      >
                        {['USD', 'EUR', 'GBP', 'AED', 'SAR', 'EGP'].map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Due date</Label>
                      <Input
                        type="date"
                        value={form.dueDate}
                        onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>PO / reference</Label>
                      <Input
                        value={form.poNumber}
                        onChange={(e) => setForm((f) => ({ ...f, poNumber: e.target.value }))}
                        placeholder="PO-1042"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>Notes & terms</Label>
                      <Textarea
                        value={form.notes}
                        onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                        rows={3}
                      />
                    </div>
                  </div>
                ) : null}

                {tab === 'items' ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Line items</Label>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            lines: [...f.lines, newLine({ description: '', unitPrice: '0' })],
                          }))
                        }
                      >
                        <Plus className="mr-1 h-3.5 w-3.5" />
                        Add line
                      </Button>
                    </div>
                    {form.lines.map((line, index) => (
                      <div
                        key={line.key}
                        className="rounded-xl border border-border/70 bg-muted/20 p-3"
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-medium text-muted-foreground">
                            Line {index + 1}
                          </span>
                          {form.lines.length > 1 ? (
                            <button
                              type="button"
                              className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                              onClick={() =>
                                setForm((f) => ({
                                  ...f,
                                  lines: f.lines.filter((l) => l.key !== line.key),
                                }))
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                        <Input
                          value={line.description}
                          onChange={(e) => updateLine(line.key, { description: e.target.value })}
                          placeholder="Description"
                          className="mb-2"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <Label className="text-xs">Qty</Label>
                            <Input
                              type="number"
                              min={0}
                              step="0.01"
                              value={line.quantity}
                              onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Unit price</Label>
                            <Input
                              type="number"
                              min={0}
                              step="0.01"
                              value={line.unitPrice}
                              onChange={(e) => updateLine(line.key, { unitPrice: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="space-y-1">
                        <Label>Discount</Label>
                        <Input
                          type="number"
                          min={0}
                          value={form.discount}
                          onChange={(e) => setForm((f) => ({ ...f, discount: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>VAT / tax %</Label>
                        <Input
                          type="number"
                          min={0}
                          value={form.taxRate}
                          onChange={(e) => setForm((f) => ({ ...f, taxRate: e.target.value }))}
                        />
                      </div>
                    </div>
                  </div>
                ) : null}

                {tab === 'brand' ? (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Logo</Label>
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex h-16 w-28 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-muted/30">
                          {form.logoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={form.logoUrl}
                              alt="Invoice logo"
                              className="max-h-14 max-w-[6.5rem] object-contain"
                            />
                          ) : (
                            <ImagePlus className="h-5 w-5 text-muted-foreground" />
                          )}
                        </div>
                        <div className="space-y-2">
                          <input
                            ref={fileRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => void onLogoFile(e.target.files?.[0] ?? null)}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={uploading}
                            onClick={() => fileRef.current?.click()}
                          >
                            <Upload className="mr-1.5 h-3.5 w-3.5" />
                            {uploading ? 'Uploading…' : 'Upload logo'}
                          </Button>
                          {form.logoUrl ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setForm((f) => ({ ...f, logoUrl: '' }))}
                            >
                              Remove
                            </Button>
                          ) : null}
                        </div>
                      </div>
                      <Input
                        value={form.logoUrl}
                        onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
                        placeholder="Or paste logo URL (PNG/JPG)"
                      />
                      <label className="flex items-center gap-2 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={form.saveLogoAsDefault}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, saveLogoAsDefault: e.target.checked }))
                          }
                        />
                        Save logo & seller info as agency defaults
                      </label>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label>Seller / agency name</Label>
                        <Input
                          value={form.sellerName}
                          onChange={(e) => setForm((f) => ({ ...f, sellerName: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Seller email</Label>
                        <Input
                          value={form.sellerEmail}
                          onChange={(e) => setForm((f) => ({ ...f, sellerEmail: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Seller phone</Label>
                        <Input
                          value={form.sellerPhone}
                          onChange={(e) => setForm((f) => ({ ...f, sellerPhone: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label>Seller address</Label>
                        <Textarea
                          value={form.sellerAddress}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, sellerAddress: e.target.value }))
                          }
                          rows={2}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Accent color</Label>
                        <div className="flex gap-2">
                          <Input
                            type="color"
                            className="h-9 w-12 p-1"
                            value={form.accentColor}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, accentColor: e.target.value }))
                            }
                          />
                          <Input
                            value={form.accentColor}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, accentColor: e.target.value }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}

                {tab === 'tax' ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, electronic: !f.electronic }))}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium',
                          form.electronic
                            ? 'border-primary/40 bg-primary/10 text-primary'
                            : 'border-border text-muted-foreground',
                        )}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Electronic invoice {form.electronic ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, showQr: !f.showQr }))}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium',
                          form.showQr
                            ? 'border-primary/40 bg-primary/10 text-primary'
                            : 'border-border text-muted-foreground',
                        )}
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        QR code {form.showQr ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Invoice type</Label>
                        <NativeSelect
                          value={form.invoiceType}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              invoiceType: e.target.value as typeof form.invoiceType,
                            }))
                          }
                        >
                          <option value="TAX">Tax invoice</option>
                          <option value="STANDARD">Standard</option>
                          <option value="SIMPLIFIED">Simplified</option>
                          <option value="CREDIT">Credit note</option>
                        </NativeSelect>
                      </div>
                      <div className="space-y-1.5">
                        <Label>VAT / tax %</Label>
                        <NativeSelect
                          value={form.taxRate}
                          onChange={(e) => setForm((f) => ({ ...f, taxRate: e.target.value }))}
                        >
                          {['0', '5', '10', '14', '15', '20'].map((r) => (
                            <option key={r} value={r}>
                              {r}%
                            </option>
                          ))}
                        </NativeSelect>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Seller VAT / tax ID</Label>
                        <Input
                          value={form.sellerTaxId}
                          onChange={(e) => setForm((f) => ({ ...f, sellerTaxId: e.target.value }))}
                          placeholder="300XXXXXXXXX003"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Buyer VAT / tax ID</Label>
                        <Input
                          value={form.buyerTaxId}
                          onChange={(e) => setForm((f) => ({ ...f, buyerTaxId: e.target.value }))}
                          placeholder="Client tax number"
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label>Buyer billing address</Label>
                        <Textarea
                          value={form.buyerAddress}
                          onChange={(e) => setForm((f) => ({ ...f, buyerAddress: e.target.value }))}
                          rows={2}
                          placeholder="Overrides client address on PDF if set"
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label>Footer note</Label>
                        <Input
                          value={form.footerNote}
                          onChange={(e) => setForm((f) => ({ ...f, footerNote: e.target.value }))}
                        />
                      </div>
                    </div>
                  </div>
                ) : null}

                {tab === 'payment' ? (
                  <div className="grid gap-3">
                    <div className="space-y-1.5">
                      <Label>Payment method</Label>
                      <NativeSelect
                        value={form.paymentMethod}
                        onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                      >
                        <option value="BANK_TRANSFER">Bank transfer</option>
                        <option value="CARD">Card</option>
                        <option value="CASH">Cash</option>
                        <option value="OTHER">Other</option>
                      </NativeSelect>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Bank / payment details</Label>
                      <Textarea
                        value={form.bankDetails}
                        onChange={(e) => setForm((f) => ({ ...f, bankDetails: e.target.value }))}
                        rows={4}
                        placeholder={'Bank name\nIBAN / account\nSwift'}
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="bg-gradient-to-b from-slate-50 to-white px-6 py-5 dark:from-slate-950 dark:to-background">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Live preview
                  </p>
                  {form.electronic ? (
                    <Badge variant="outline" className="border-primary/30 text-primary">
                      E-invoice
                    </Badge>
                  ) : null}
                </div>
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
                  <div className="h-1.5" style={{ backgroundColor: form.accentColor }} />
                  <div className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {form.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={form.logoUrl} alt="" className="h-10 w-16 object-contain" />
                        ) : null}
                        <div>
                          <p className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                            {form.sellerName || 'Your agency'}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {form.sellerTaxId ? `VAT ${form.sellerTaxId}` : 'Professional services'}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p
                          className="text-xl font-bold tracking-tight"
                          style={{ color: form.accentColor }}
                        >
                          INVOICE
                        </p>
                        {form.electronic ? (
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Electronic tax invoice
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-900/60">
                      <div>
                        <p className="text-slate-500">Bill to</p>
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {selectedClientName}
                        </p>
                        {form.buyerTaxId ? (
                          <p className="text-slate-500">VAT {form.buyerTaxId}</p>
                        ) : null}
                        {selectedProjectName ? (
                          <p className="text-slate-500">{selectedProjectName}</p>
                        ) : null}
                      </div>
                      <div className="text-right">
                        <p className="text-slate-500">Due</p>
                        <p className="font-medium">
                          {form.dueDate
                            ? new Date(form.dueDate).toLocaleDateString(undefined, {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </p>
                        {form.poNumber ? (
                          <p className="text-slate-500">PO {form.poNumber}</p>
                        ) : null}
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                      <div className="grid grid-cols-[1fr_48px_80px] bg-slate-900 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-white">
                        <span>Description</span>
                        <span className="text-right">Qty</span>
                        <span className="text-right">Amount</span>
                      </div>
                      {lineTotals.map((line) => (
                        <div
                          key={line.key}
                          className="grid grid-cols-[1fr_48px_80px] border-t border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                        >
                          <span className="truncate">{line.description.trim() || '—'}</span>
                          <span className="text-right tabular-nums text-slate-500">
                            {line.quantity}
                          </span>
                          <span className="text-right font-medium tabular-nums">
                            {money(line.amount, form.currency)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between text-slate-500">
                        <span>Subtotal</span>
                        <span className="tabular-nums">{money(subtotal, form.currency)}</span>
                      </div>
                      {discount > 0 ? (
                        <div className="flex justify-between text-slate-500">
                          <span>Discount</span>
                          <span className="tabular-nums">−{money(discount, form.currency)}</span>
                        </div>
                      ) : null}
                      {taxRate > 0 ? (
                        <div className="flex justify-between text-slate-500">
                          <span>VAT ({taxRate}%)</span>
                          <span className="tabular-nums">{money(taxAmount, form.currency)}</span>
                        </div>
                      ) : null}
                    </div>

                    <div
                      className="flex items-center justify-between rounded-xl px-4 py-3 text-white"
                      style={{ backgroundColor: form.accentColor }}
                    >
                      <span className="text-sm font-medium">Amount due</span>
                      <span className="text-lg font-bold tabular-nums">
                        {money(grandTotal, form.currency)}
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-3">
                      <div className="min-w-0 flex-1 text-[11px] text-slate-500">
                        {form.bankDetails ? (
                          <p className="whitespace-pre-wrap line-clamp-3">{form.bankDetails}</p>
                        ) : null}
                        {form.showQr && form.electronic ? (
                          <p className="mt-2 inline-flex items-center gap-1">
                            <QrCode className="h-3.5 w-3.5" /> QR on PDF
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border/70 px-6 py-4">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button disabled={!canSubmit} onClick={() => create.mutate()}>
                {create.isPending ? 'Creating…' : 'Create draft'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
