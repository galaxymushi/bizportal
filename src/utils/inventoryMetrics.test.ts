import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSalesCsv,
  buildStockVsSalesComparison,
  calculateInventoryKPIs,
  calculateStockHealthDistribution,
  calculateTotalsTzs,
  filterStockItems,
  formatTzs,
  getStockStatus,
  sortStockItems,
  validateOrderLinesInput,
  validateStockItemInput,
  type InvoiceRecord,
  type SaleRecord,
  type StockItemRecord,
} from './inventoryMetrics';

const sampleStock: StockItemRecord[] = [
  {
    id: 1,
    sku: 'SKU-101',
    name: 'Mafuta ya Alizeti Lita 5',
    category: 'Vyakula',
    unitPriceTzs: 38000,
    costPriceTzs: 29000,
    quantityOnHand: 20,
    reorderLevel: 5,
    unitLabel: 'madumu',
    notes: '',
  },
  {
    id: 2,
    sku: 'SKU-102',
    name: 'Mchele wa Mbeya 25kg',
    category: 'Nafaka',
    unitPriceTzs: 65000,
    costPriceTzs: 54000,
    quantityOnHand: 4,
    reorderLevel: 6,
    unitLabel: 'magunia',
    notes: '',
  },
  {
    id: 3,
    sku: 'SKU-103',
    name: 'Kahawa ya Kilimanjaro 500g',
    category: 'Vinywaji',
    unitPriceTzs: 18000,
    costPriceTzs: 11000,
    quantityOnHand: 0,
    reorderLevel: 4,
    unitLabel: 'pakiti',
    notes: '',
  },
];

const sampleInvoices: InvoiceRecord[] = [
  {
    id: 10,
    customerId: 1,
    invoiceNumber: 'ANK-2026-1001',
    customerName: 'Amina Mushi — Mama Amina Stores',
    customerEmail: 'amina@stores.co.tz',
    customerAddress: 'Arusha',
    issueDate: '2026-12-01',
    dueDate: '2026-12-15',
    status: 'open',
    taxRateBps: 0,
    discountTzs: 0,
    subtotalTzs: 130000,
    taxTzs: 0,
    totalTzs: 130000,
    amountPaidTzs: 50000,
    convertedSaleId: null,
    notes: 'Mnunuzi bado anaendelea kuchagua bidhaa',
    items: [
      {
        stockItemId: 2,
        itemName: 'Mchele wa Mbeya 25kg',
        sku: 'SKU-102',
        quantity: 2,
        unitPriceTzs: 65000,
        costPriceTzs: 54000,
        lineTotalTzs: 130000,
      },
    ],
  },
];

const sampleSales: SaleRecord[] = [
  {
    id: 50,
    customerId: 1,
    invoiceId: null,
    receiptNumber: 'MAU-2026-1001',
    customerName: 'Juma Mwinyi',
    customerPhone: '+255 712 345 678',
    customerEmail: 'juma@mwinyimarket.co.tz',
    customerAddress: 'Kinondoni, Dar es Salaam',
    saleDate: '2026-12-01',
    paymentMethod: 'M-Pesa',
    paymentStatus: 'paid',
    amountPaidTzs: 190000,
    taxRateBps: 0,
    discountTzs: 0,
    subtotalTzs: 190000,
    taxTzs: 0,
    totalTzs: 190000,
    notes: '',
    items: [
      {
        stockItemId: 1,
        itemName: 'Mafuta ya Alizeti Lita 5',
        sku: 'SKU-101',
        quantity: 5,
        unitPriceTzs: 38000,
        costPriceTzs: 29000,
        lineTotalTzs: 190000,
      },
    ],
  },
];

test('getStockStatus distinguishes in_stock, low_stock, and out_of_stock', () => {
  assert.equal(getStockStatus(sampleStock[0]), 'in_stock');
  assert.equal(getStockStatus(sampleStock[1]), 'low_stock');
  assert.equal(getStockStatus(sampleStock[2]), 'out_of_stock');
});

test('calculateInventoryKPIs tracks stock value, separate open invoice balance, and completed sales in TZS', () => {
  const kpis = calculateInventoryKPIs(sampleStock, sampleInvoices, sampleSales);
  assert.equal(kpis.totalSkus, 3);
  assert.equal(kpis.totalUnitsOnHand, 24);
  assert.equal(kpis.totalStockValueTzs, 20 * 38000 + 4 * 65000);
  assert.equal(kpis.openInvoicesCount, 1);
  assert.equal(kpis.openInvoicesBalanceTzs, 80000);
  assert.equal(kpis.totalSalesTzs, 190000);
  assert.equal(kpis.collectedSalesTzs, 190000);
});

test('calculateStockHealthDistribution computes counts and percentages', () => {
  const dist = calculateStockHealthDistribution(sampleStock);
  assert.equal(dist.inStockCount, 1);
  assert.equal(dist.lowStockCount, 1);
  assert.equal(dist.outOfStockCount, 1);
  assert.equal(dist.inStockPct, 33);
});

test('calculateTotalsTzs computes subtotal, discount, tax, and total in TZS', () => {
  const totals = calculateTotalsTzs(
    [
      { quantity: 2, unitPriceTzs: 50000 },
      { quantity: 1, unitPriceTzs: 25000 },
    ],
    1800,
    5000
  );
  assert.equal(totals.subtotalTzs, 125000);
  assert.equal(totals.taxTzs, 21600);
  assert.equal(totals.totalTzs, 141600);
});

test('buildStockVsSalesComparison compares stock value vs realized sales in TZS', () => {
  const active = buildStockVsSalesComparison(sampleStock, sampleSales, true);
  assert.equal(active.items.length, 2);
  assert.equal(active.items[0].stockValueTzs, 760000);
  assert.equal(active.items[0].realizedSalesTzs, 190000);
});

test('validateOrderLinesInput prevents overselling stock on hand when enforced', () => {
  const errors = validateOrderLinesInput({
    customerName: 'Amina Mushi',
    issueDate: '2026-12-02',
    dueDate: '2026-12-16',
    lines: [{ stockItemId: 2, itemName: 'Mchele wa Mbeya 25kg', quantity: 10 }],
    stockItems: sampleStock,
    enforceStockLimit: true,
  });
  assert.match(errors.lines, /zimebaki 4 magunia tu stoo/);
});

test('validateStockItemInput returns Swahili errors for invalid inputs', () => {
  const errors = validateStockItemInput({
    sku: '',
    name: '',
    category: 'Vyakula',
    unitPriceTzs: '-5',
    costPriceTzs: '1000',
    quantityOnHand: '2.5',
    reorderLevel: '5',
  });
  assert.ok(errors.sku);
  assert.ok(errors.name);
  assert.ok(errors.unitPriceTzs);
  assert.ok(errors.quantityOnHand);
});

test('filterStockItems, sortStockItems, formatTzs, and buildSalesCsv format Tanzanian data cleanly', () => {
  assert.equal(filterStockItems(sampleStock, 'SKU-102', 'all').length, 1);
  assert.equal(sortStockItems(sampleStock, 'quantity', 'asc')[0].id, 3);
  assert.equal(formatTzs(190000), 'TZS 190,000');
  const csv = buildSalesCsv(sampleSales);
  assert.match(csv, /MAU-2026-1001/);
  assert.match(csv, /M-Pesa/);
});
