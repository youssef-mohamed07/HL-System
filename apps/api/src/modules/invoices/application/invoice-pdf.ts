import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

export type InvoiceDetails = {
  logoUrl?: string | null;
  electronic?: boolean;
  invoiceType?: 'STANDARD' | 'SIMPLIFIED' | 'CREDIT' | 'TAX';
  language?: 'en' | 'ar';
  showQr?: boolean;
  poNumber?: string | null;
  paymentMethod?: string | null;
  bankDetails?: string | null;
  taxRate?: number;
  discount?: number;
  sellerName?: string | null;
  sellerTaxId?: string | null;
  sellerAddress?: string | null;
  sellerEmail?: string | null;
  sellerPhone?: string | null;
  buyerTaxId?: string | null;
  buyerAddress?: string | null;
  accentColor?: string | null;
  footerNote?: string | null;
};

export type InvoicePdfInput = {
  agencyName: string;
  agencySlug?: string | null;
  invoiceNumber: string;
  status: string;
  currency: string;
  issuedAt?: string | null;
  dueDate?: string | null;
  notes?: string | null;
  details?: InvoiceDetails | null;
  client: {
    name: string;
    email?: string | null;
    companyName?: string | null;
    address?: string | null;
    taxNumber?: string | null;
  };
  project?: { name: string } | null;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    amount: number;
  }>;
  /** Grand total (incl. tax, after discount) */
  amount: number;
};

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

function formatDate(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function normalizeHex(color?: string | null) {
  if (!color) return '#2563EB';
  const c = color.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(c)) return c;
  if (/^[0-9A-Fa-f]{6}$/.test(c)) return `#${c}`;
  return '#2563EB';
}

async function fetchImageBuffer(url: string): Promise<Buffer | null> {
  try {
    if (url.startsWith('data:')) {
      const base64 = url.split(',')[1];
      if (!base64) return null;
      return Buffer.from(base64, 'base64');
    }
    const res = await fetch(url);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') ?? '';
    if (contentType.includes('svg')) return null;
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  } catch {
    return null;
  }
}

function totalsFrom(input: InvoicePdfInput) {
  const details = input.details ?? {};
  const subtotal = input.lineItems.reduce((s, li) => s + Number(li.amount || 0), 0);
  const discount = Math.max(0, Number(details.discount ?? 0));
  const taxable = Math.max(0, subtotal - discount);
  const taxRate = Math.max(0, Number(details.taxRate ?? 0));
  const taxAmount = Number(((taxable * taxRate) / 100).toFixed(2));
  const total = Number((taxable + taxAmount).toFixed(2));
  return { subtotal, discount, taxRate, taxAmount, total: total || input.amount };
}

function invoiceTypeLabel(type?: string) {
  switch (type) {
    case 'SIMPLIFIED':
      return 'Simplified tax invoice';
    case 'CREDIT':
      return 'Credit note';
    case 'TAX':
      return 'Tax invoice';
    default:
      return 'Tax invoice';
  }
}

export function computeInvoiceAmount(
  lineItems: Array<{ quantity?: number; unitPrice?: number }>,
  details?: InvoiceDetails | null,
) {
  const subtotal = lineItems.reduce(
    (sum, li) => sum + Number(li.quantity ?? 1) * Number(li.unitPrice ?? 0),
    0,
  );
  const discount = Math.max(0, Number(details?.discount ?? 0));
  const taxable = Math.max(0, subtotal - discount);
  const taxRate = Math.max(0, Number(details?.taxRate ?? 0));
  const taxAmount = Number(((taxable * taxRate) / 100).toFixed(2));
  return Number((taxable + taxAmount).toFixed(2));
}

export async function buildInvoicePdf(input: InvoicePdfInput): Promise<Buffer> {
  const details = input.details ?? {};
  const accent = normalizeHex(details.accentColor).replace('#', '');
  const ink = '0F172A';
  const muted = '64748B';
  const line = 'E2E8F0';
  const soft = 'F8FAFC';
  const { subtotal, discount, taxRate, taxAmount, total } = totalsFrom(input);

  const sellerName = details.sellerName || input.agencyName;
  const buyerTax = details.buyerTaxId || input.client.taxNumber || '';
  const buyerAddress = details.buyerAddress || input.client.address || '';

  const qrPayload = [
    `INV:${input.invoiceNumber}`,
    `SELLER:${sellerName}`,
    details.sellerTaxId ? `VAT:${details.sellerTaxId}` : null,
    `TOTAL:${total.toFixed(2)} ${input.currency}`,
    taxAmount > 0 ? `TAX:${taxAmount.toFixed(2)}` : null,
    `DATE:${formatDate(input.issuedAt ?? new Date().toISOString())}`,
    buyerTax ? `BUYER_VAT:${buyerTax}` : null,
  ]
    .filter(Boolean)
    .join('|');

  const [logoBuf, qrBuf] = await Promise.all([
    details.logoUrl ? fetchImageBuffer(details.logoUrl) : Promise.resolve(null),
    details.electronic !== false && details.showQr !== false
      ? QRCode.toBuffer(qrPayload, {
          type: 'png',
          width: 140,
          margin: 1,
          errorCorrectionLevel: 'M',
        }).catch(() => null)
      : Promise.resolve(null),
  ]);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: `Invoice ${input.invoiceNumber}`,
        Author: sellerName,
        Subject: `Invoice for ${input.client.name}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const left = 48;
    const right = pageWidth - 48;
    const contentWidth = right - left;

    doc.rect(0, 0, pageWidth, 8).fill(`#${accent}`);

    let headerY = 28;
    if (logoBuf) {
      try {
        doc.image(logoBuf, left, headerY, { fit: [110, 48] });
      } catch {
        // ignore bad image
      }
    }

    const titleX = left + (logoBuf ? 120 : 0);
    doc
      .fillColor(`#${ink}`)
      .font('Helvetica-Bold')
      .fontSize(18)
      .text(sellerName, titleX, headerY + (logoBuf ? 6 : 0), {
        width: contentWidth * 0.45,
      });

    doc
      .fillColor(`#${muted}`)
      .font('Helvetica')
      .fontSize(8)
      .text(
        [
          details.sellerTaxId ? `Tax ID: ${details.sellerTaxId}` : null,
          details.sellerEmail,
          details.sellerPhone,
        ]
          .filter(Boolean)
          .join(' · ') || 'Professional services invoice',
        titleX,
        doc.y + 2,
        { width: contentWidth * 0.45 },
      );

    if (details.sellerAddress) {
      doc.text(details.sellerAddress, titleX, doc.y + 2, { width: contentWidth * 0.45 });
    }

    const headerRightX = left + contentWidth * 0.52;
    doc
      .fillColor(`#${accent}`)
      .font('Helvetica-Bold')
      .fontSize(24)
      .text('INVOICE', headerRightX, 28, { width: contentWidth * 0.48, align: 'right' });

    if (details.electronic) {
      doc
        .fillColor(`#${accent}`)
        .font('Helvetica-Bold')
        .fontSize(8)
        .text('ELECTRONIC TAX INVOICE', headerRightX, 56, {
          width: contentWidth * 0.48,
          align: 'right',
        });
    }

    doc
      .fillColor(`#${ink}`)
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(input.invoiceNumber, headerRightX, details.electronic ? 70 : 58, {
        width: contentWidth * 0.48,
        align: 'right',
      });

    doc
      .fillColor(`#${muted}`)
      .font('Helvetica')
      .fontSize(8)
      .text(`${invoiceTypeLabel(details.invoiceType)} · ${input.status}`, headerRightX, doc.y + 2, {
        width: contentWidth * 0.48,
        align: 'right',
      });

    if (details.poNumber) {
      doc.text(`PO: ${details.poNumber}`, headerRightX, doc.y + 2, {
        width: contentWidth * 0.48,
        align: 'right',
      });
    }

    const metaY = 118;
    doc.roundedRect(left, metaY, contentWidth, 54, 8).fill(`#${soft}`);
    const metaCols = [
      ['Issue date', formatDate(input.issuedAt ?? new Date().toISOString())],
      ['Due date', formatDate(input.dueDate)],
      ['Currency', input.currency],
      ['Amount due', money(total, input.currency)],
    ];
    metaCols.forEach((col, i) => {
      const colW = contentWidth / 4;
      const x = left + i * colW + 14;
      doc
        .fillColor(`#${muted}`)
        .font('Helvetica')
        .fontSize(8)
        .text(col[0]!, x, metaY + 12, { width: colW - 20 });
      doc
        .fillColor(`#${ink}`)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(col[1]!, x, metaY + 28, { width: colW - 20 });
    });

    let y = metaY + 74;
    const colW = contentWidth * 0.48;

    doc.fillColor(`#${muted}`).font('Helvetica').fontSize(8).text('FROM', left, y);
    doc.text('BILL TO', left + contentWidth * 0.52, y);
    y += 12;

    doc
      .fillColor(`#${ink}`)
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(sellerName, left, y, { width: colW });
    doc.text(input.client.companyName || input.client.name, left + contentWidth * 0.52, y, {
      width: colW,
    });
    y = Math.max(doc.y, y) + 4;

    doc.fillColor(`#${muted}`).font('Helvetica').fontSize(8);
    const leftBits = [
      details.sellerTaxId ? `VAT: ${details.sellerTaxId}` : null,
      details.sellerEmail,
      details.sellerPhone,
      details.sellerAddress,
    ].filter(Boolean) as string[];
    const rightBits = [
      input.client.companyName && input.client.companyName !== input.client.name
        ? input.client.name
        : null,
      input.client.email,
      buyerTax ? `VAT: ${buyerTax}` : null,
      buyerAddress,
      input.project?.name ? `Project: ${input.project.name}` : null,
    ].filter(Boolean) as string[];

    const leftStart = y;
    leftBits.forEach((t) => {
      doc.text(t, left, y, { width: colW });
      y = doc.y + 1;
    });
    let ry = leftStart;
    rightBits.forEach((t) => {
      doc.text(t, left + contentWidth * 0.52, ry, { width: colW });
      ry = doc.y + 1;
    });
    y = Math.max(y, ry) + 16;

    const tableTop = Math.max(y, 250);
    const cols = {
      desc: { x: left, w: contentWidth * 0.46 },
      qty: { x: left + contentWidth * 0.46, w: contentWidth * 0.12 },
      unit: { x: left + contentWidth * 0.58, w: contentWidth * 0.2 },
      total: { x: left + contentWidth * 0.78, w: contentWidth * 0.22 },
    };

    doc.rect(left, tableTop, contentWidth, 26).fill(`#${ink}`);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8);
    doc.text('DESCRIPTION', cols.desc.x + 10, tableTop + 9, { width: cols.desc.w - 14 });
    doc.text('QTY', cols.qty.x, tableTop + 9, { width: cols.qty.w - 8, align: 'right' });
    doc.text('UNIT', cols.unit.x, tableTop + 9, { width: cols.unit.w - 8, align: 'right' });
    doc.text('AMOUNT', cols.total.x, tableTop + 9, { width: cols.total.w - 10, align: 'right' });

    y = tableTop + 26;
    input.lineItems.forEach((item, index) => {
      const rowH = 34;
      if (index % 2 === 0) doc.rect(left, y, contentWidth, rowH).fill(`#${soft}`);
      doc
        .fillColor(`#${ink}`)
        .font('Helvetica')
        .fontSize(9)
        .text(item.description, cols.desc.x + 10, y + 11, { width: cols.desc.w - 14 });
      doc.text(String(item.quantity), cols.qty.x, y + 11, {
        width: cols.qty.w - 8,
        align: 'right',
      });
      doc.text(money(item.unitPrice, input.currency), cols.unit.x, y + 11, {
        width: cols.unit.w - 8,
        align: 'right',
      });
      doc.font('Helvetica-Bold').text(money(item.amount, input.currency), cols.total.x, y + 11, {
        width: cols.total.w - 10,
        align: 'right',
      });
      y += rowH;
    });

    doc.moveTo(left, y).lineTo(right, y).strokeColor(`#${line}`).lineWidth(1).stroke();
    y += 14;

    const totalsX = left + contentWidth * 0.52;
    const totalsW = contentWidth * 0.48;
    const rows: Array<[string, string, boolean?]> = [
      ['Subtotal', money(subtotal, input.currency)],
      ...(discount > 0
        ? [['Discount', `− ${money(discount, input.currency)}`] as [string, string]]
        : []),
      ...(taxRate > 0
        ? [[`VAT (${taxRate}%)`, money(taxAmount, input.currency)] as [string, string]]
        : []),
    ];

    rows.forEach(([label, value]) => {
      doc
        .fillColor(`#${muted}`)
        .font('Helvetica')
        .fontSize(9)
        .text(label, totalsX, y, {
          width: totalsW * 0.45,
        });
      doc
        .fillColor(`#${ink}`)
        .text(value, totalsX + totalsW * 0.45, y, { width: totalsW * 0.55, align: 'right' });
      y += 16;
    });

    doc.roundedRect(totalsX, y, totalsW, 38, 8).fill(`#${accent}`);
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text('Amount due', totalsX + 14, y + 12);
    doc.fontSize(12).text(money(total, input.currency), totalsX + 14, y + 12, {
      width: totalsW - 28,
      align: 'right',
    });

    let notesY = y + 54;
    if (qrBuf) {
      try {
        doc.image(qrBuf, left, notesY, { width: 72, height: 72 });
        doc
          .fillColor(`#${muted}`)
          .font('Helvetica')
          .fontSize(7)
          .text('Scan for e-invoice verification', left, notesY + 76, { width: 90 });
      } catch {
        // ignore
      }
    }

    const notesX = qrBuf ? left + 100 : left;
    const notesW = qrBuf ? contentWidth - 100 : contentWidth;

    if (details.bankDetails || details.paymentMethod) {
      doc.fillColor(`#${muted}`).font('Helvetica').fontSize(8).text('PAYMENT', notesX, notesY);
      doc
        .fillColor(`#${ink}`)
        .font('Helvetica')
        .fontSize(9)
        .text(
          [
            details.paymentMethod ? `Method: ${details.paymentMethod.replaceAll('_', ' ')}` : null,
            details.bankDetails,
          ]
            .filter(Boolean)
            .join('\n'),
          notesX,
          notesY + 12,
          { width: notesW, lineGap: 2 },
        );
      notesY = doc.y + 10;
    }

    if (input.notes?.trim()) {
      doc
        .fillColor(`#${muted}`)
        .font('Helvetica')
        .fontSize(8)
        .text('NOTES & TERMS', notesX, notesY);
      doc
        .fillColor(`#${ink}`)
        .font('Helvetica')
        .fontSize(9)
        .text(input.notes.trim(), notesX, notesY + 12, { width: notesW, lineGap: 2 });
      notesY = doc.y + 8;
    }

    if (details.footerNote?.trim()) {
      doc
        .fillColor(`#${muted}`)
        .font('Helvetica')
        .fontSize(8)
        .text(details.footerNote.trim(), notesX, notesY, { width: notesW });
    }

    const footerY = doc.page.height - 52;
    doc.moveTo(left, footerY).lineTo(right, footerY).strokeColor(`#${line}`).lineWidth(1).stroke();
    doc
      .fillColor(`#${muted}`)
      .font('Helvetica')
      .fontSize(8)
      .text(
        [
          details.electronic ? 'Electronic tax invoice' : null,
          sellerName,
          input.invoiceNumber,
          details.sellerTaxId ? `VAT ${details.sellerTaxId}` : null,
        ]
          .filter(Boolean)
          .join(' · '),
        left,
        footerY + 12,
        { width: contentWidth, align: 'center' },
      );

    doc.end();
  });
}
