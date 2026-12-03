import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInvoiceDocxBlob,
  buildInvoicePdfBlob,
  buildSaleReceiptDocxBlob,
  buildSaleReceiptPdfBlob,
  buildSalesReportDocxBlob,
  buildSalesReportPdfBlob,
} from './invoiceDocuments';
import {
  DEMO_BUSINESS_PROFILE,
  DEMO_INVOICES,
  DEMO_SALES,
} from '../data/demoInventory';

test('buildInvoicePdfBlob and buildInvoiceDocxBlob generate valid PDF and DOCX files', async () => {
  const pdfBlob = buildInvoicePdfBlob(DEMO_INVOICES[0], DEMO_BUSINESS_PROFILE);
  const pdfHeader = new TextDecoder().decode(new Uint8Array(await pdfBlob.arrayBuffer()).slice(0, 5));
  assert.equal(pdfHeader, '%PDF-');

  const docxBlob = await buildInvoiceDocxBlob(DEMO_INVOICES[0], DEMO_BUSINESS_PROFILE);
  const docxBytes = new Uint8Array(await docxBlob.arrayBuffer());
  assert.equal(docxBytes[0], 0x50);
  assert.equal(docxBytes[1], 0x4b);
});

test('buildSaleReceiptPdfBlob and buildSaleReceiptDocxBlob generate valid sale receipts', async () => {
  const pdfBlob = buildSaleReceiptPdfBlob(DEMO_SALES[0], DEMO_BUSINESS_PROFILE);
  const pdfHeader = new TextDecoder().decode(new Uint8Array(await pdfBlob.arrayBuffer()).slice(0, 5));
  assert.equal(pdfHeader, '%PDF-');

  const docxBlob = await buildSaleReceiptDocxBlob(DEMO_SALES[0], DEMO_BUSINESS_PROFILE);
  const docxBytes = new Uint8Array(await docxBlob.arrayBuffer());
  assert.equal(docxBytes[0], 0x50);
  assert.equal(docxBytes[1], 0x4b);
});

test('buildSalesReportPdfBlob and buildSalesReportDocxBlob generate multi-sale reports', async () => {
  const pdfBlob = buildSalesReportPdfBlob(DEMO_SALES, DEMO_BUSINESS_PROFILE);
  const pdfHeader = new TextDecoder().decode(new Uint8Array(await pdfBlob.arrayBuffer()).slice(0, 5));
  assert.equal(pdfHeader, '%PDF-');

  const docxBlob = await buildSalesReportDocxBlob(DEMO_SALES, DEMO_BUSINESS_PROFILE);
  const docxBytes = new Uint8Array(await docxBlob.arrayBuffer());
  assert.equal(docxBytes[0], 0x50);
  assert.equal(docxBytes[1], 0x4b);
});
