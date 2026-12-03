import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  formatTzs,
  type BusinessProfile,
  type InvoiceRecord,
  type SaleRecord,
} from './inventoryMetrics';

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function invoiceStatusLabelSw(status: InvoiceRecord['status']): string {
  if (status === 'open') return 'BADO ANANUNUA (WAZI)';
  if (status === 'paid') return 'IMELIPWA KAMILI';
  if (status === 'partial') return 'AMELIPA SEHEMU';
  return 'INASUBIRI MALIPO';
}

function salePaymentLabelSw(status: SaleRecord['paymentStatus']): string {
  if (status === 'paid') return 'IMELIPWA';
  if (status === 'partial') return 'AMELIPA SEHEMU';
  return 'MKOPO / INASUBIRI';
}

export function buildInvoicePdfBlob(
  invoice: InvoiceRecord,
  business: BusinessProfile
): Blob {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(9, 56, 40);
  doc.rect(0, 0, pageWidth, 98, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text(business.name || 'Duka la Cadence', 42, 40);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(209, 250, 229);
  doc.text(
    [business.address, business.phone, business.email, business.tin ? `TIN: ${business.tin}` : '']
      .filter(Boolean)
      .join('  ·  '),
    42,
    60
  );

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(invoice.status === 'open' ? 'ANKARA (PROFORMA)' : 'ANKARA YA MALIPO', pageWidth - 42, 40, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(invoice.invoiceNumber, pageWidth - 42, 60, { align: 'right' });

  doc.setTextColor(15, 38, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('MNUNUZI', 42, 130);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(invoice.customerName, 42, 148);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(65, 92, 81);
  let billY = 164;
  if (invoice.customerEmail) {
    doc.text(invoice.customerEmail, 42, billY);
    billY += 14;
  }
  if (invoice.customerAddress) {
    doc.text(doc.splitTextToSize(invoice.customerAddress, 240), 42, billY);
  }

  doc.setTextColor(15, 38, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('MAELEZO YA ANKARA', pageWidth - 220, 130);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Tarehe ya Kutolewa:', pageWidth - 220, 148);
  doc.text(invoice.issueDate, pageWidth - 42, 148, { align: 'right' });
  doc.text('Mwisho wa Malipo:', pageWidth - 220, 164);
  doc.text(invoice.dueDate, pageWidth - 42, 164, { align: 'right' });
  doc.text('Hali:', pageWidth - 220, 180);
  doc.setFont('helvetica', 'bold');
  doc.text(invoiceStatusLabelSw(invoice.status), pageWidth - 42, 180, { align: 'right' });

  autoTable(doc, {
    startY: 214,
    margin: { left: 42, right: 42 },
    head: [['SKU', 'Bidhaa', 'Idadi', 'Bei ya Kimoja', 'Jumla']],
    body: invoice.items.map((item) => [
      item.sku || '—',
      item.itemName,
      String(item.quantity),
      formatTzs(item.unitPriceTzs),
      formatTzs(item.lineTotalTzs),
    ]),
    headStyles: {
      fillColor: [9, 56, 40],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.5,
    },
    bodyStyles: { textColor: [15, 38, 29], fontSize: 9.5 },
    alternateRowStyles: { fillColor: [244, 249, 246] },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
    },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 320) +
    24;
  const labelX = pageWidth - 215;
  const valX = pageWidth - 42;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(65, 92, 81);
  doc.text('Jumla Ndogo', labelX, finalY);
  doc.text(formatTzs(invoice.subtotalTzs), valX, finalY, { align: 'right' });

  let y = finalY + 18;
  if (invoice.discountTzs > 0) {
    doc.text('Punguzo', labelX, y);
    doc.text(`-${formatTzs(invoice.discountTzs)}`, valX, y, { align: 'right' });
    y += 18;
  }

  const taxPct = (invoice.taxRateBps / 100).toFixed(1).replace(/\.0$/, '');
  doc.text(`Kodi / VAT (${taxPct}%)`, labelX, y);
  doc.text(formatTzs(invoice.taxTzs), valX, y, { align: 'right' });
  y += 14;

  doc.setDrawColor(9, 56, 40);
  doc.line(labelX, y, valX, y);
  y += 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(9, 56, 40);
  doc.text('Jumla ya Ankara', labelX, y);
  doc.text(formatTzs(invoice.totalTzs), valX, y, { align: 'right' });

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(65, 92, 81);
  doc.text('Kilicholipwa', labelX, y);
  doc.text(formatTzs(invoice.amountPaidTzs), valX, y, { align: 'right' });

  const balance = Math.max(0, invoice.totalTzs - invoice.amountPaidTzs);
  y += 18;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 38, 29);
  doc.text('Salio Linalodaiwa', labelX, y);
  doc.text(formatTzs(balance), valX, y, { align: 'right' });

  if (invoice.notes.trim()) {
    const notesY = Math.max(finalY, y + 32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Maelezo na Masharti', 42, notesY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(65, 92, 81);
    doc.text(doc.splitTextToSize(invoice.notes, pageWidth - 84), 42, notesY + 14);
  }

  return doc.output('blob');
}

export async function buildInvoiceDocxBlob(
  invoice: InvoiceRecord,
  business: BusinessProfile
): Promise<Blob> {
  const forestHex = '093828';
  const mintTintHex = 'F2F8F5';
  const borderColor = 'D1DFD8';

  const headerCell = (
    text: string,
    align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.LEFT
  ) =>
    new TableCell({
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: forestHex },
      margins: { top: 100, bottom: 100, left: 120, right: 120 },
      children: [
        new Paragraph({
          alignment: align,
          children: [new TextRun({ text, bold: true, color: 'FFFFFF', size: 19, font: 'Calibri' })],
        }),
      ],
    });

  const bodyCell = (
    text: string,
    align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.LEFT,
    shaded = false
  ) =>
    new TableCell({
      shading: shaded ? { type: ShadingType.CLEAR, color: 'auto', fill: mintTintHex } : undefined,
      margins: { top: 90, bottom: 90, left: 120, right: 120 },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: borderColor },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: borderColor },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
      },
      children: [
        new Paragraph({
          alignment: align,
          children: [new TextRun({ text, color: '0F261D', size: 19, font: 'Calibri' })],
        }),
      ],
    });

  const taxPct = (invoice.taxRateBps / 100).toFixed(1).replace(/\.0$/, '');
  const balance = Math.max(0, invoice.totalTzs - invoice.amountPaidTzs);

  const doc = new Document({
    sections: [
      {
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { type: ShadingType.CLEAR, color: 'auto', fill: forestHex },
                    margins: { top: 200, bottom: 200, left: 220, right: 220 },
                    borders: {
                      top: { style: BorderStyle.NONE },
                      bottom: { style: BorderStyle.NONE },
                      left: { style: BorderStyle.NONE },
                      right: { style: BorderStyle.NONE },
                    },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: business.name || 'Duka la Cadence',
                            bold: true,
                            size: 32,
                            color: 'FFFFFF',
                            font: 'Calibri',
                          }),
                        ],
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: [business.address, business.phone, business.email]
                              .filter(Boolean)
                              .join(' · '),
                            size: 18,
                            color: 'D1FAE5',
                            font: 'Calibri',
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    shading: { type: ShadingType.CLEAR, color: 'auto', fill: forestHex },
                    margins: { top: 200, bottom: 200, left: 220, right: 220 },
                    borders: {
                      top: { style: BorderStyle.NONE },
                      bottom: { style: BorderStyle.NONE },
                      left: { style: BorderStyle.NONE },
                      right: { style: BorderStyle.NONE },
                    },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [
                          new TextRun({
                            text: invoice.status === 'open' ? 'ANKARA (PROFORMA)' : 'ANKARA YA MALIPO',
                            bold: true,
                            size: 28,
                            color: 'FFFFFF',
                            font: 'Calibri',
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [
                          new TextRun({
                            text: invoice.invoiceNumber,
                            size: 20,
                            color: 'D1FAE5',
                            font: 'Calibri',
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),

          new Paragraph({ text: '', spacing: { after: 180 } }),

          new Paragraph({
            children: [
              new TextRun({ text: 'MNUNUZI: ', bold: true, size: 20, color: '355449', font: 'Calibri' }),
              new TextRun({ text: invoice.customerName, bold: true, size: 22, color: '0F261D', font: 'Calibri' }),
            ],
          }),
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: `Tarehe: ${invoice.issueDate} · Mwisho wa Malipo: ${invoice.dueDate} · Hali: ${invoiceStatusLabelSw(invoice.status)}`,
                size: 19,
                color: '355449',
                font: 'Calibri',
              }),
            ],
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  headerCell('SKU'),
                  headerCell('Bidhaa'),
                  headerCell('Idadi', AlignmentType.RIGHT),
                  headerCell('Bei ya Kimoja', AlignmentType.RIGHT),
                  headerCell('Jumla', AlignmentType.RIGHT),
                ],
              }),
              ...invoice.items.map(
                (item, idx) =>
                  new TableRow({
                    children: [
                      bodyCell(item.sku || '—', AlignmentType.LEFT, idx % 2 === 1),
                      bodyCell(item.itemName, AlignmentType.LEFT, idx % 2 === 1),
                      bodyCell(String(item.quantity), AlignmentType.RIGHT, idx % 2 === 1),
                      bodyCell(formatTzs(item.unitPriceTzs), AlignmentType.RIGHT, idx % 2 === 1),
                      bodyCell(formatTzs(item.lineTotalTzs), AlignmentType.RIGHT, idx % 2 === 1),
                    ],
                  })
              ),
            ],
          }),

          new Paragraph({ text: '', spacing: { after: 160 } }),

          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: `Jumla Ndogo: ${formatTzs(invoice.subtotalTzs)}`,
                size: 20,
                color: '355449',
                font: 'Calibri',
              }),
            ],
          }),
          ...(invoice.discountTzs > 0
            ? [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: `Punguzo: -${formatTzs(invoice.discountTzs)}`,
                      size: 20,
                      color: '355449',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ]
            : []),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: `Kodi (${taxPct}%): ${formatTzs(invoice.taxTzs)}`,
                size: 20,
                color: '355449',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: `Jumla ya Ankara: ${formatTzs(invoice.totalTzs)}`,
                bold: true,
                size: 24,
                color: forestHex,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: `Kilicholipwa: ${formatTzs(invoice.amountPaidTzs)}   |   Salio: ${formatTzs(balance)}`,
                bold: true,
                size: 20,
                color: '0F261D',
                font: 'Calibri',
              }),
            ],
          }),
          ...(invoice.notes.trim()
            ? [
                new Paragraph({
                  spacing: { before: 180 },
                  children: [
                    new TextRun({
                      text: `Maelezo: ${invoice.notes}`,
                      size: 19,
                      color: '355449',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ]
            : []),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}

export function buildSaleReceiptPdfBlob(
  sale: SaleRecord,
  business: BusinessProfile
): Blob {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(9, 56, 40);
  doc.rect(0, 0, pageWidth, 94, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text(business.name || 'Duka la Cadence', 42, 40);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(209, 250, 229);
  doc.text(
    [business.address, business.phone, business.tin ? `TIN: ${business.tin}` : '']
      .filter(Boolean)
      .join('  ·  '),
    42,
    60
  );

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('RISITI YA MAUZO', pageWidth - 42, 40, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(sale.receiptNumber, pageWidth - 42, 60, { align: 'right' });

  doc.setTextColor(15, 38, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Mnunuzi: ${sale.customerName}`, 42, 128);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(65, 92, 81);
  doc.text(
    [sale.customerPhone, sale.customerAddress].filter(Boolean).join(' · ') || 'Mnunuzi wa Dukani',
    42,
    144
  );

  doc.setTextColor(15, 38, 29);
  doc.text(`Tarehe: ${sale.saleDate}`, pageWidth - 42, 128, { align: 'right' });
  doc.text(
    `Malipo: ${sale.paymentMethod} (${salePaymentLabelSw(sale.paymentStatus)})`,
    pageWidth - 42,
    144,
    { align: 'right' }
  );

  autoTable(doc, {
    startY: 170,
    margin: { left: 42, right: 42 },
    head: [['SKU', 'Bidhaa', 'Idadi', 'Bei ya Kimoja', 'Jumla']],
    body: sale.items.map((item) => [
      item.sku || '—',
      item.itemName,
      String(item.quantity),
      formatTzs(item.unitPriceTzs),
      formatTzs(item.lineTotalTzs),
    ]),
    headStyles: { fillColor: [9, 56, 40], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [244, 249, 246] },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 280) +
    24;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(9, 56, 40);
  doc.text(`Jumla Kuu: ${formatTzs(sale.totalTzs)}`, pageWidth - 42, finalY, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(65, 92, 81);
  doc.text(
    `Kilicholipwa: ${formatTzs(sale.amountPaidTzs)}   |   Salio: ${formatTzs(
      Math.max(0, sale.totalTzs - sale.amountPaidTzs)
    )}`,
    pageWidth - 42,
    finalY + 18,
    { align: 'right' }
  );

  return doc.output('blob');
}

export async function buildSaleReceiptDocxBlob(
  sale: SaleRecord,
  business: BusinessProfile
): Promise<Blob> {
  const forestHex = '093828';
  const cell = (
    text: string,
    opts?: {
      bold?: boolean;
      fill?: string;
      color?: string;
      align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    }
  ) =>
    new TableCell({
      shading: opts?.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: opts.fill } : undefined,
      margins: { top: 85, bottom: 85, left: 100, right: 100 },
      children: [
        new Paragraph({
          alignment: opts?.align ?? AlignmentType.LEFT,
          children: [
            new TextRun({
              text,
              bold: opts?.bold,
              color: opts?.color ?? '0F261D',
              size: 19,
              font: 'Calibri',
            }),
          ],
        }),
      ],
    });

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: `${business.name || 'Duka la Cadence'} — RISITI YA MAUZO (${sale.receiptNumber})`,
                bold: true,
                size: 28,
                color: forestHex,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: `Mnunuzi: ${sale.customerName} · Tarehe: ${sale.saleDate} · Malipo: ${sale.paymentMethod}`,
                size: 19,
                color: '355449',
                font: 'Calibri',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  cell('SKU', { bold: true, fill: forestHex, color: 'FFFFFF' }),
                  cell('Bidhaa', { bold: true, fill: forestHex, color: 'FFFFFF' }),
                  cell('Idadi', { bold: true, fill: forestHex, color: 'FFFFFF', align: AlignmentType.RIGHT }),
                  cell('Bei', { bold: true, fill: forestHex, color: 'FFFFFF', align: AlignmentType.RIGHT }),
                  cell('Jumla', { bold: true, fill: forestHex, color: 'FFFFFF', align: AlignmentType.RIGHT }),
                ],
              }),
              ...sale.items.map(
                (item, idx) =>
                  new TableRow({
                    children: [
                      cell(item.sku || '—', { fill: idx % 2 === 1 ? 'F2F8F5' : undefined }),
                      cell(item.itemName, { fill: idx % 2 === 1 ? 'F2F8F5' : undefined }),
                      cell(String(item.quantity), {
                        fill: idx % 2 === 1 ? 'F2F8F5' : undefined,
                        align: AlignmentType.RIGHT,
                      }),
                      cell(formatTzs(item.unitPriceTzs), {
                        fill: idx % 2 === 1 ? 'F2F8F5' : undefined,
                        align: AlignmentType.RIGHT,
                      }),
                      cell(formatTzs(item.lineTotalTzs), {
                        fill: idx % 2 === 1 ? 'F2F8F5' : undefined,
                        align: AlignmentType.RIGHT,
                      }),
                    ],
                  })
              ),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 180 },
            children: [
              new TextRun({
                text: `Jumla Kuu: ${formatTzs(sale.totalTzs)}  |  Kilicholipwa: ${formatTzs(sale.amountPaidTzs)}`,
                bold: true,
                size: 22,
                color: forestHex,
                font: 'Calibri',
              }),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}

export function buildSalesReportPdfBlob(
  sales: SaleRecord[],
  business: BusinessProfile
): Blob {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(9, 56, 40);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(`${business.name || 'Duka la Cadence'} — Ripoti ya Mauzo`, 42, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(209, 250, 229);
  doc.text(
    `Imetolewa ${new Date().toISOString().slice(0, 10)} · Mauzo ${sales.length}`,
    42,
    56
  );

  const totalSales = sales.reduce((sum, s) => sum + s.totalTzs, 0);
  const collected = sales.reduce((sum, s) => sum + s.amountPaidTzs, 0);

  autoTable(doc, {
    startY: 102,
    margin: { left: 42, right: 42 },
    head: [['Risiti #', 'Mnunuzi', 'Tarehe', 'Malipo', 'Jumla (TZS)']],
    body: sales.map((sale) => [
      sale.receiptNumber,
      sale.customerName,
      sale.saleDate,
      sale.paymentMethod,
      formatTzs(sale.totalTzs),
    ]),
    headStyles: { fillColor: [9, 56, 40], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9.5 },
    alternateRowStyles: { fillColor: [244, 249, 246] },
    columnStyles: { 4: { halign: 'right' } },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 220) +
    24;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(9, 56, 40);
  doc.text(
    `Jumla ya Mauzo: ${formatTzs(totalSales)}   |   Fedha Iliyokusanywa: ${formatTzs(collected)}`,
    42,
    finalY
  );

  return doc.output('blob');
}

export async function buildSalesReportDocxBlob(
  sales: SaleRecord[],
  business: BusinessProfile
): Promise<Blob> {
  const forestHex = '093828';
  const totalSales = sales.reduce((sum, s) => sum + s.totalTzs, 0);

  const cell = (
    text: string,
    opts?: {
      bold?: boolean;
      fill?: string;
      color?: string;
      align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    }
  ) =>
    new TableCell({
      shading: opts?.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: opts.fill } : undefined,
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
      children: [
        new Paragraph({
          alignment: opts?.align ?? AlignmentType.LEFT,
          children: [
            new TextRun({
              text,
              bold: opts?.bold,
              color: opts?.color ?? '0F261D',
              size: 19,
              font: 'Calibri',
            }),
          ],
        }),
      ],
    });

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: `${business.name || 'Duka la Cadence'} — Ripoti ya Mauzo`,
                bold: true,
                size: 30,
                color: forestHex,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: `Imetolewa ${new Date().toISOString().slice(0, 10)} · Mauzo ${sales.length} · Jumla ${formatTzs(totalSales)}`,
                size: 20,
                color: '355449',
                font: 'Calibri',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  cell('Risiti #', { bold: true, fill: forestHex, color: 'FFFFFF' }),
                  cell('Mnunuzi', { bold: true, fill: forestHex, color: 'FFFFFF' }),
                  cell('Tarehe', { bold: true, fill: forestHex, color: 'FFFFFF' }),
                  cell('Malipo', { bold: true, fill: forestHex, color: 'FFFFFF' }),
                  cell('Jumla (TZS)', {
                    bold: true,
                    fill: forestHex,
                    color: 'FFFFFF',
                    align: AlignmentType.RIGHT,
                  }),
                ],
              }),
              ...sales.map(
                (sale, idx) =>
                  new TableRow({
                    children: [
                      cell(sale.receiptNumber, { fill: idx % 2 === 1 ? 'F2F8F5' : undefined }),
                      cell(sale.customerName, { fill: idx % 2 === 1 ? 'F2F8F5' : undefined }),
                      cell(sale.saleDate, { fill: idx % 2 === 1 ? 'F2F8F5' : undefined }),
                      cell(sale.paymentMethod, { fill: idx % 2 === 1 ? 'F2F8F5' : undefined }),
                      cell(formatTzs(sale.totalTzs), {
                        fill: idx % 2 === 1 ? 'F2F8F5' : undefined,
                        align: AlignmentType.RIGHT,
                      }),
                    ],
                  })
              ),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}

export function downloadInvoicePdf(invoice: InvoiceRecord, business: BusinessProfile) {
  triggerBlobDownload(buildInvoicePdfBlob(invoice, business), `${invoice.invoiceNumber}.pdf`);
}

export async function downloadInvoiceDocx(invoice: InvoiceRecord, business: BusinessProfile) {
  const blob = await buildInvoiceDocxBlob(invoice, business);
  triggerBlobDownload(blob, `${invoice.invoiceNumber}.docx`);
}

export function downloadSaleReceiptPdf(sale: SaleRecord, business: BusinessProfile) {
  triggerBlobDownload(buildSaleReceiptPdfBlob(sale, business), `${sale.receiptNumber}.pdf`);
}

export async function downloadSaleReceiptDocx(sale: SaleRecord, business: BusinessProfile) {
  const blob = await buildSaleReceiptDocxBlob(sale, business);
  triggerBlobDownload(blob, `${sale.receiptNumber}.docx`);
}

export function downloadSalesReportPdf(sales: SaleRecord[], business: BusinessProfile) {
  triggerBlobDownload(
    buildSalesReportPdfBlob(sales, business),
    `ripoti-mauzo-${new Date().toISOString().slice(0, 10)}.pdf`
  );
}

export async function downloadSalesReportDocx(sales: SaleRecord[], business: BusinessProfile) {
  const blob = await buildSalesReportDocxBlob(sales, business);
  triggerBlobDownload(blob, `ripoti-mauzo-${new Date().toISOString().slice(0, 10)}.docx`);
}
