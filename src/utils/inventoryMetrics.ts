export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';
export type InvoiceStatus = 'open' | 'pending' | 'partial' | 'paid';
export type PaymentStatus = 'paid' | 'partial' | 'pending';

export interface StockItemRecord {
  id: number;
  sku: string;
  name: string;
  category: string;
  unitPriceTzs: number;
  costPriceTzs: number;
  quantityOnHand: number;
  reorderLevel: number;
  unitLabel: string;
  notes: string;
}

export interface CustomerRecord {
  id: number;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
}

export interface LineItemRecord {
  id?: number;
  stockItemId: number | null;
  itemName: string;
  sku: string;
  quantity: number;
  unitPriceTzs: number;
  costPriceTzs: number;
  lineTotalTzs: number;
}

export interface InvoiceRecord {
  id: number;
  customerId: number | null;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  customerAddress: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  taxRateBps: number;
  discountTzs: number;
  subtotalTzs: number;
  taxTzs: number;
  totalTzs: number;
  amountPaidTzs: number;
  convertedSaleId: number | null;
  notes: string;
  items: LineItemRecord[];
}

export interface SaleRecord {
  id: number;
  customerId: number | null;
  invoiceId: number | null;
  receiptNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress: string;
  saleDate: string;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  amountPaidTzs: number;
  taxRateBps: number;
  discountTzs: number;
  subtotalTzs: number;
  taxTzs: number;
  totalTzs: number;
  notes: string;
  items: LineItemRecord[];
}

export interface BusinessProfile {
  name: string;
  email: string;
  phone: string;
  address: string;
  tin?: string;
}

export interface InventoryKPIs {
  totalSkus: number;
  totalUnitsOnHand: number;
  totalStockValueTzs: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalSalesTzs: number;
  collectedSalesTzs: number;
  salesCount: number;
  openInvoicesCount: number;
  openInvoicesBalanceTzs: number;
}

export interface StockHealthDistribution {
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  inStockPct: number;
  lowStockPct: number;
  outOfStockPct: number;
}

export interface StockSalesDatum {
  stockItemId: number;
  sku: string;
  name: string;
  shortName: string;
  category: string;
  stockValueTzs: number;
  realizedSalesTzs: number;
  unitsSold: number;
  quantityOnHand: number;
  sellThroughPct: number;
}

export interface StockSalesSummary {
  items: StockSalesDatum[];
  totalStockValueTzs: number;
  totalRealizedSalesTzs: number;
  overallSellThroughPct: number;
}

export type StockSortField = 'name' | 'quantity' | 'price' | 'stockValue';
export type SortDirection = 'asc' | 'desc';

export function isValidInvoiceStatus(value: string): value is InvoiceStatus {
  return value === 'open' || value === 'pending' || value === 'partial' || value === 'paid';
}

export function isValidPaymentStatus(value: string): value is PaymentStatus {
  return value === 'paid' || value === 'partial' || value === 'pending';
}

export function getStockStatus(
  item: Pick<StockItemRecord, 'quantityOnHand' | 'reorderLevel'>
): StockStatus {
  if (item.quantityOnHand <= 0) {
    return 'out_of_stock';
  }
  if (item.quantityOnHand <= item.reorderLevel) {
    return 'low_stock';
  }
  return 'in_stock';
}

export function calculateInventoryKPIs(
  stockItems: StockItemRecord[],
  invoices: InvoiceRecord[],
  sales: SaleRecord[]
): InventoryKPIs {
  let totalUnitsOnHand = 0;
  let totalStockValueTzs = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const item of stockItems) {
    const qty = Math.max(0, item.quantityOnHand);
    totalUnitsOnHand += qty;
    totalStockValueTzs += qty * item.unitPriceTzs;
    const status = getStockStatus(item);
    if (status === 'low_stock') lowStockCount += 1;
    if (status === 'out_of_stock') outOfStockCount += 1;
  }

  let totalSalesTzs = 0;
  let collectedSalesTzs = 0;
  for (const sale of sales) {
    totalSalesTzs += sale.totalTzs;
    collectedSalesTzs += sale.amountPaidTzs;
  }

  let openInvoicesCount = 0;
  let openInvoicesBalanceTzs = 0;
  for (const inv of invoices) {
    if (!inv.convertedSaleId && inv.status !== 'paid') {
      openInvoicesCount += 1;
      openInvoicesBalanceTzs += Math.max(0, inv.totalTzs - inv.amountPaidTzs);
    }
  }

  return {
    totalSkus: stockItems.length,
    totalUnitsOnHand,
    totalStockValueTzs,
    lowStockCount,
    outOfStockCount,
    totalSalesTzs,
    collectedSalesTzs,
    salesCount: sales.length,
    openInvoicesCount,
    openInvoicesBalanceTzs,
  };
}

export function calculateStockHealthDistribution(
  stockItems: StockItemRecord[]
): StockHealthDistribution {
  const total = stockItems.length;
  if (total === 0) {
    return {
      inStockCount: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
      inStockPct: 0,
      lowStockPct: 0,
      outOfStockPct: 0,
    };
  }

  let inStockCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const item of stockItems) {
    const status = getStockStatus(item);
    if (status === 'in_stock') inStockCount += 1;
    else if (status === 'low_stock') lowStockCount += 1;
    else outOfStockCount += 1;
  }

  return {
    inStockCount,
    lowStockCount,
    outOfStockCount,
    inStockPct: Math.round((inStockCount / total) * 100),
    lowStockPct: Math.round((lowStockCount / total) * 100),
    outOfStockPct: Math.round((outOfStockCount / total) * 100),
  };
}

export function calculateTotalsTzs(
  lines: Array<{ quantity: number; unitPriceTzs: number }>,
  taxRateBps: number,
  discountTzs: number
): { subtotalTzs: number; taxTzs: number; totalTzs: number } {
  const subtotalTzs = lines.reduce((sum, line) => {
    const qty = Math.max(0, Math.round(line.quantity));
    const price = Math.max(0, Math.round(line.unitPriceTzs));
    return sum + qty * price;
  }, 0);

  const clampedDiscount = Math.min(Math.max(0, Math.round(discountTzs)), subtotalTzs);
  const taxableTzs = Math.max(0, subtotalTzs - clampedDiscount);
  const safeTaxBps = Math.max(0, Math.round(taxRateBps));
  const taxTzs = Math.round((taxableTzs * safeTaxBps) / 10000);
  const totalTzs = taxableTzs + taxTzs;

  return {
    subtotalTzs,
    taxTzs,
    totalTzs,
  };
}

export function buildStockVsSalesComparison(
  stockItems: StockItemRecord[],
  sales: SaleRecord[],
  inStockOnly: boolean
): StockSalesSummary {
  const salesByItemId = new Map<number, { revenueTzs: number; unitsSold: number }>();

  for (const sale of sales) {
    for (const line of sale.items) {
      if (!line.stockItemId) continue;
      const existing = salesByItemId.get(line.stockItemId) ?? {
        revenueTzs: 0,
        unitsSold: 0,
      };
      existing.revenueTzs += line.lineTotalTzs;
      existing.unitsSold += line.quantity;
      salesByItemId.set(line.stockItemId, existing);
    }
  }

  const scoped = inStockOnly
    ? stockItems.filter((item) => item.quantityOnHand > 0)
    : stockItems;

  const items: StockSalesDatum[] = scoped.map((item) => {
    const realized = salesByItemId.get(item.id) ?? {
      revenueTzs: 0,
      unitsSold: 0,
    };
    const stockValueTzs = Math.max(0, item.quantityOnHand) * item.unitPriceTzs;
    const totalPool = stockValueTzs + realized.revenueTzs;
    const sellThroughPct =
      totalPool > 0 ? Math.round((realized.revenueTzs / totalPool) * 100) : 0;

    return {
      stockItemId: item.id,
      sku: item.sku,
      name: item.name,
      shortName: item.name.length > 18 ? `${item.name.slice(0, 17)}…` : item.name,
      category: item.category,
      stockValueTzs,
      realizedSalesTzs: realized.revenueTzs,
      unitsSold: realized.unitsSold,
      quantityOnHand: item.quantityOnHand,
      sellThroughPct,
    };
  });

  const totalStockValueTzs = items.reduce((sum, i) => sum + i.stockValueTzs, 0);
  const totalRealizedSalesTzs = items.reduce((sum, i) => sum + i.realizedSalesTzs, 0);
  const totalPool = totalStockValueTzs + totalRealizedSalesTzs;
  const overallSellThroughPct =
    totalPool > 0 ? Math.round((totalRealizedSalesTzs / totalPool) * 100) : 0;

  return {
    items,
    totalStockValueTzs,
    totalRealizedSalesTzs,
    overallSellThroughPct,
  };
}

export function filterStockItems(
  items: StockItemRecord[],
  searchQuery: string,
  statusFilter: 'all' | StockStatus
): StockItemRecord[] {
  const q = searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    if (statusFilter !== 'all' && getStockStatus(item) !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });
}

export function sortStockItems(
  items: StockItemRecord[],
  sortField: StockSortField,
  direction: SortDirection
): StockItemRecord[] {
  const copy = [...items];
  const factor = direction === 'asc' ? 1 : -1;
  copy.sort((a, b) => {
    if (sortField === 'name') {
      return a.name.localeCompare(b.name) * factor;
    }
    if (sortField === 'quantity') {
      return (a.quantityOnHand - b.quantityOnHand) * factor;
    }
    if (sortField === 'price') {
      return (a.unitPriceTzs - b.unitPriceTzs) * factor;
    }
    const aVal = a.quantityOnHand * a.unitPriceTzs;
    const bVal = b.quantityOnHand * b.unitPriceTzs;
    return (aVal - bVal) * factor;
  });
  return copy;
}

export function filterInvoices(
  invoices: InvoiceRecord[],
  searchQuery: string,
  statusFilter: 'all' | InvoiceStatus
): InvoiceRecord[] {
  const q = searchQuery.trim().toLowerCase();
  return invoices.filter((inv) => {
    if (statusFilter !== 'all' && inv.status !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return (
      inv.invoiceNumber.toLowerCase().includes(q) ||
      inv.customerName.toLowerCase().includes(q) ||
      inv.customerEmail.toLowerCase().includes(q)
    );
  });
}

export function filterSales(
  sales: SaleRecord[],
  searchQuery: string,
  statusFilter: 'all' | PaymentStatus
): SaleRecord[] {
  const q = searchQuery.trim().toLowerCase();
  return sales.filter((sale) => {
    if (statusFilter !== 'all' && sale.paymentStatus !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return (
      sale.receiptNumber.toLowerCase().includes(q) ||
      sale.customerName.toLowerCase().includes(q) ||
      sale.paymentMethod.toLowerCase().includes(q)
    );
  });
}

export function validateStockItemInput(input: {
  sku: string;
  name: string;
  category: string;
  unitPriceTzs: string;
  costPriceTzs: string;
  quantityOnHand: string;
  reorderLevel: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.sku.trim()) errors.sku = 'Namba ya SKU inahitajika.';
  if (!input.name.trim()) errors.name = 'Jina la bidhaa linahitajika.';
  if (!input.category.trim()) errors.category = 'Kundi la bidhaa linahitajika.';

  const unitPrice = Number(input.unitPriceTzs);
  if (input.unitPriceTzs.trim() === '' || !Number.isFinite(unitPrice) || unitPrice < 0) {
    errors.unitPriceTzs = 'Weka bei halali ya kuuza (TZS).';
  }

  const costPrice = Number(input.costPriceTzs);
  if (input.costPriceTzs.trim() === '' || !Number.isFinite(costPrice) || costPrice < 0) {
    errors.costPriceTzs = 'Weka gharama halali ya kununua (TZS).';
  }

  const qty = Number(input.quantityOnHand);
  if (input.quantityOnHand.trim() === '' || !Number.isInteger(qty) || qty < 0) {
    errors.quantityOnHand = 'Idadi lazima iwe namba kamili isiyo hasi.';
  }

  const reorder = Number(input.reorderLevel);
  if (input.reorderLevel.trim() === '' || !Number.isInteger(reorder) || reorder < 0) {
    errors.reorderLevel = 'Kiwango cha tahadhari lazima kiwe namba kamili.';
  }

  return errors;
}

export function validateCustomerInput(input: {
  name: string;
  email: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.name.trim()) {
    errors.name = 'Jina la mnunuzi linahitajika.';
  }
  if (input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Weka anwani sahihi ya barua pepe.';
  }
  return errors;
}

export function validateOrderLinesInput(input: {
  customerName: string;
  issueDate: string;
  dueDate: string;
  lines: Array<{ stockItemId: number | null; itemName: string; quantity: number }>;
  stockItems: StockItemRecord[];
  enforceStockLimit: boolean;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.customerName.trim()) {
    errors.customerName = 'Chagua au andika jina la mnunuzi.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.issueDate.trim())) {
    errors.issueDate = 'Tumia muundo wa tarehe YYYY-MM-DD.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate.trim())) {
    errors.dueDate = 'Tumia muundo wa tarehe YYYY-MM-DD.';
  }
  if (input.lines.length === 0) {
    errors.lines = 'Ongeza angalau bidhaa moja.';
    return errors;
  }

  const requestedByStockId = new Map<number, number>();
  for (const line of input.lines) {
    if (!line.itemName.trim() || !Number.isInteger(line.quantity) || line.quantity <= 0) {
      errors.lines = 'Kila bidhaa lazima iwe na idadi ya angalau 1.';
      return errors;
    }
    if (line.stockItemId !== null) {
      requestedByStockId.set(
        line.stockItemId,
        (requestedByStockId.get(line.stockItemId) ?? 0) + line.quantity
      );
    }
  }

  if (input.enforceStockLimit) {
    for (const [stockId, totalQty] of requestedByStockId.entries()) {
      const stock = input.stockItems.find((s) => s.id === stockId);
      if (!stock) {
        errors.lines = 'Moja ya bidhaa zilizochaguliwa haipo tena stoo.';
        return errors;
      }
      if (totalQty > stock.quantityOnHand) {
        errors.lines = `Umeomba ${totalQty} za "${stock.name}", lakini zimebaki ${stock.quantityOnHand} ${stock.unitLabel} tu stoo.`;
        return errors;
      }
    }
  }

  return errors;
}

export function formatTzs(amount: number): string {
  const rounded = Math.round(amount);
  return `TZS ${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(rounded)}`;
}

export function formatCompactTzs(amount: number): string {
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return String(Math.round(amount));
}

export function buildSalesCsv(sales: SaleRecord[]): string {
  const headers = [
    'Namba ya Risiti',
    'Mnunuzi',
    'Njia ya Malipo',
    'Hali ya Malipo',
    'Tarehe',
    'Idadi ya Bidhaa',
    'Jumla Ndogo (TZS)',
    'Kodi (TZS)',
    'Punguzo (TZS)',
    'Jumla Kuu (TZS)',
    'Kilicholipwa (TZS)',
  ];

  const escapeCsv = (value: string | number) => {
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = sales.map((sale) => {
    const totalUnits = sale.items.reduce((sum, item) => sum + item.quantity, 0);
    return [
      sale.receiptNumber,
      sale.customerName,
      sale.paymentMethod,
      sale.paymentStatus,
      sale.saleDate,
      totalUnits,
      sale.subtotalTzs,
      sale.taxTzs,
      sale.discountTzs,
      sale.totalTzs,
      sale.amountPaidTzs,
    ]
      .map(escapeCsv)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
