import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  customers,
  invoiceItems,
  invoices,
  saleItems,
  sales,
  stockItems,
} from './schema.ts';
import {
  calculateTotalsTzs,
  type InvoiceStatus,
  type PaymentStatus,
} from '../utils/inventoryMetrics.ts';

export interface StockItemCreateInput {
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

export interface CustomerCreateInput {
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
}

export interface OrderLineInput {
  stockItemId: number | null;
  itemName: string;
  sku: string;
  quantity: number;
  unitPriceTzs: number;
}

export interface InvoiceCreateInput {
  customerId: number | null;
  customerName: string;
  customerEmail: string;
  customerAddress: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  taxRateBps: number;
  discountTzs: number;
  amountPaidTzs: number;
  notes: string;
  lines: OrderLineInput[];
}

export interface SaleCreateInput {
  customerId: number | null;
  invoiceId?: number | null;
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
  notes: string;
  lines: OrderLineInput[];
}

function mapStockRow(row: typeof stockItems.$inferSelect) {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    unitPriceTzs: row.unitPriceCents,
    costPriceTzs: row.costPriceCents,
    quantityOnHand: row.quantityOnHand,
    reorderLevel: row.reorderLevel,
    unitLabel: row.unitLabel,
    notes: row.notes,
  };
}

export async function listUserInventoryWorkspace(userId: number) {
  const userStock = await db
    .select()
    .from(stockItems)
    .where(eq(stockItems.userId, userId))
    .orderBy(asc(stockItems.name), desc(stockItems.id));

  const userCustomers = await db
    .select()
    .from(customers)
    .where(eq(customers.userId, userId))
    .orderBy(asc(customers.name), desc(customers.id));

  const userInvoices = await db
    .select()
    .from(invoices)
    .where(eq(invoices.userId, userId))
    .orderBy(desc(invoices.issueDate), desc(invoices.id));

  const userSales = await db
    .select()
    .from(sales)
    .where(eq(sales.userId, userId))
    .orderBy(desc(sales.saleDate), desc(sales.id));

  const invoiceIds = userInvoices.map((i) => i.id);
  const allInvItems =
    invoiceIds.length > 0
      ? await db
          .select()
          .from(invoiceItems)
          .where(inArray(invoiceItems.invoiceId, invoiceIds))
          .orderBy(asc(invoiceItems.id))
      : [];

  const invItemsMap = new Map<number, typeof allInvItems>();
  for (const line of allInvItems) {
    const arr = invItemsMap.get(line.invoiceId) ?? [];
    arr.push(line);
    invItemsMap.set(line.invoiceId, arr);
  }

  const saleIds = userSales.map((s) => s.id);
  const allSaleItems =
    saleIds.length > 0
      ? await db
          .select()
          .from(saleItems)
          .where(inArray(saleItems.saleId, saleIds))
          .orderBy(asc(saleItems.id))
      : [];

  const saleItemsMap = new Map<number, typeof allSaleItems>();
  for (const line of allSaleItems) {
    const arr = saleItemsMap.get(line.saleId) ?? [];
    arr.push(line);
    saleItemsMap.set(line.saleId, arr);
  }

  return {
    stockItems: userStock.map(mapStockRow),
    customers: userCustomers,
    invoices: userInvoices.map((inv) => ({
      id: inv.id,
      customerId: inv.customerId,
      invoiceNumber: inv.invoiceNumber,
      customerName: inv.customerName,
      customerEmail: inv.customerEmail,
      customerAddress: inv.customerAddress,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      status: inv.status as InvoiceStatus,
      taxRateBps: inv.taxRateBps,
      discountTzs: inv.discountCents,
      subtotalTzs: inv.subtotalCents,
      taxTzs: inv.taxCents,
      totalTzs: inv.totalCents,
      amountPaidTzs: inv.amountPaidCents,
      convertedSaleId: inv.convertedSaleId,
      notes: inv.notes,
      items: (invItemsMap.get(inv.id) ?? []).map((line) => ({
        id: line.id,
        stockItemId: line.stockItemId,
        itemName: line.itemName,
        sku: line.sku,
        quantity: line.quantity,
        unitPriceTzs: line.unitPriceCents,
        costPriceTzs: line.costPriceCents,
        lineTotalTzs: line.lineTotalCents,
      })),
    })),
    sales: userSales.map((sale) => ({
      id: sale.id,
      customerId: sale.customerId,
      invoiceId: sale.invoiceId,
      receiptNumber: sale.receiptNumber,
      customerName: sale.customerName,
      customerPhone: sale.customerPhone,
      customerEmail: sale.customerEmail,
      customerAddress: sale.customerAddress,
      saleDate: sale.saleDate,
      paymentMethod: sale.paymentMethod,
      paymentStatus: sale.paymentStatus as PaymentStatus,
      amountPaidTzs: sale.amountPaidCents,
      taxRateBps: sale.taxRateBps,
      discountTzs: sale.discountCents,
      subtotalTzs: sale.subtotalCents,
      taxTzs: sale.taxCents,
      totalTzs: sale.totalCents,
      notes: sale.notes,
      items: (saleItemsMap.get(sale.id) ?? []).map((line) => ({
        id: line.id,
        stockItemId: line.stockItemId,
        itemName: line.itemName,
        sku: line.sku,
        quantity: line.quantity,
        unitPriceTzs: line.unitPriceCents,
        costPriceTzs: line.costPriceCents,
        lineTotalTzs: line.lineTotalCents,
      })),
    })),
  };
}

export async function seedInitialInventoryIfEmpty(userId: number) {
  const existing = await db
    .select({ id: stockItems.id })
    .from(stockItems)
    .where(eq(stockItems.userId, userId))
    .limit(1);

  if (existing.length > 0) {
    return;
  }

  const insertedStock = await db
    .insert(stockItems)
    .values([
      {
        userId,
        sku: 'SKU-1042',
        name: 'Mafuta ya Alizeti Lita 5 (Singida)',
        category: 'Vyakula',
        unitPriceCents: 38000,
        costPriceCents: 30000,
        quantityOnHand: 45,
        reorderLevel: 12,
        unitLabel: 'madumu',
        notes: 'Mafuta safi ya alizeti yasiyo na lehemu, dumu la lita 5.',
      },
      {
        userId,
        sku: 'SKU-1088',
        name: 'Mchele wa Mbeya Super (25kg)',
        category: 'Nafaka',
        unitPriceCents: 68000,
        costPriceCents: 56000,
        quantityOnHand: 7,
        reorderLevel: 10,
        unitLabel: 'magunia',
        notes: 'Mchele mweupe wa Kyela/Mbeya, gunia la kilo 25.',
      },
      {
        userId,
        sku: 'SKU-1104',
        name: 'Kahawa ya Kilimanjaro (500g)',
        category: 'Vinywaji',
        unitPriceCents: 18500,
        costPriceCents: 12000,
        quantityOnHand: 32,
        reorderLevel: 8,
        unitLabel: 'pakiti',
        notes: 'Arabica iliyokaangwa na kusagwa kutoka Moshi.',
      },
      {
        userId,
        sku: 'SKU-1156',
        name: 'Sukari ya Kagera (50kg)',
        category: 'Vyakula',
        unitPriceCents: 135000,
        costPriceCents: 118000,
        quantityOnHand: 14,
        reorderLevel: 5,
        unitLabel: 'magunia',
        notes: 'Gunia kubwa la kilo 50 kwa wateja wa jumla na rejareja.',
      },
    ])
    .returning();

  const insertedCustomers = await db
    .insert(customers)
    .values([
      {
        userId,
        name: 'Amina Mushi',
        company: 'Mama Amina Stores',
        email: 'amina@mamaaminastores.co.tz',
        phone: '+255 754 312 890',
        address: 'Barabara ya Sokoine, Arusha',
      },
      {
        userId,
        name: 'Juma Mwinyi',
        company: 'Mwinyi Mini Market',
        email: 'juma@mwinyimarket.co.tz',
        phone: '+255 713 884 210',
        address: 'Sinza Mori, Kinondoni, Dar es Salaam',
      },
    ])
    .returning();

  const [s1, s2, s3] = insertedStock;
  const [c1, c2] = insertedCustomers;

  const [inv1] = await db
    .insert(invoices)
    .values([
      {
        userId,
        customerId: c1.id,
        invoiceNumber: 'ANK-2026-1001',
        customerName: `${c1.name} — ${c1.company}`,
        customerEmail: c1.email,
        customerAddress: c1.address,
        issueDate: '2026-12-01',
        dueDate: '2026-12-10',
        status: 'open',
        taxRateBps: 0,
        discountCents: 0,
        subtotalCents: 462000,
        taxCents: 0,
        totalCents: 462000,
        amountPaidCents: 150000,
        notes: 'Mnunuzi bado hajamaliza kuongeza bidhaa; ametoa kianzio.',
      },
    ])
    .returning();

  await db.insert(invoiceItems).values([
    {
      invoiceId: inv1.id,
      stockItemId: s2.id,
      itemName: s2.name,
      sku: s2.sku,
      quantity: 4,
      unitPriceCents: s2.unitPriceCents,
      costPriceCents: s2.costPriceCents,
      lineTotalCents: 4 * s2.unitPriceCents,
    },
    {
      invoiceId: inv1.id,
      stockItemId: s1.id,
      itemName: s1.name,
      sku: s1.sku,
      quantity: 5,
      unitPriceCents: s1.unitPriceCents,
      costPriceCents: s1.costPriceCents,
      lineTotalCents: 5 * s1.unitPriceCents,
    },
  ]);

  const [sale1] = await db
    .insert(sales)
    .values({
      userId,
      customerId: c2.id,
      receiptNumber: 'MAU-2026-1001',
      customerName: `${c2.name} — ${c2.company}`,
      customerPhone: c2.phone,
      customerEmail: c2.email,
      customerAddress: c2.address,
      saleDate: '2026-11-29',
      paymentMethod: 'M-Pesa',
      paymentStatus: 'paid',
      amountPaidCents: 565000,
      taxRateBps: 0,
      discountCents: 0,
      subtotalCents: 565000,
      taxCents: 0,
      totalCents: 565000,
      notes: 'Malipo kamili yamepokelewa kwa M-Pesa.',
    })
    .returning();

  await db.insert(saleItems).values([
    {
      saleId: sale1.id,
      stockItemId: s1.id,
      itemName: s1.name,
      sku: s1.sku,
      quantity: 10,
      unitPriceCents: s1.unitPriceCents,
      costPriceCents: s1.costPriceCents,
      lineTotalCents: 10 * s1.unitPriceCents,
    },
    {
      saleId: sale1.id,
      stockItemId: s3.id,
      itemName: s3.name,
      sku: s3.sku,
      quantity: 10,
      unitPriceCents: s3.unitPriceCents,
      costPriceCents: s3.costPriceCents,
      lineTotalCents: 10 * s3.unitPriceCents,
    },
  ]);
}

export async function createStockItemForUser(userId: number, input: StockItemCreateInput) {
  const [created] = await db
    .insert(stockItems)
    .values({
      userId,
      sku: input.sku,
      name: input.name,
      category: input.category,
      unitPriceCents: input.unitPriceTzs,
      costPriceCents: input.costPriceTzs,
      quantityOnHand: input.quantityOnHand,
      reorderLevel: input.reorderLevel,
      unitLabel: input.unitLabel,
      notes: input.notes,
    })
    .returning();
  return mapStockRow(created);
}

export async function updateStockItemForUser(
  userId: number,
  stockItemId: number,
  updates: Partial<{
    quantityOnHand: number;
    unitPriceCents: number;
    costPriceCents: number;
    reorderLevel: number;
    notes: string;
  }>
) {
  const [updated] = await db
    .update(stockItems)
    .set(updates)
    .where(and(eq(stockItems.id, stockItemId), eq(stockItems.userId, userId)))
    .returning();
  return updated ? mapStockRow(updated) : null;
}

export async function deleteStockItemForUser(userId: number, stockItemId: number) {
  const [deleted] = await db
    .delete(stockItems)
    .where(and(eq(stockItems.id, stockItemId), eq(stockItems.userId, userId)))
    .returning();
  return deleted ?? null;
}

export async function createCustomerForUser(userId: number, input: CustomerCreateInput) {
  const [created] = await db
    .insert(customers)
    .values({
      userId,
      name: input.name,
      company: input.company,
      email: input.email,
      phone: input.phone,
      address: input.address,
    })
    .returning();
  return created;
}

export async function deleteCustomerForUser(userId: number, customerId: number) {
  const [deleted] = await db
    .delete(customers)
    .where(and(eq(customers.id, customerId), eq(customers.userId, userId)))
    .returning();
  return deleted ?? null;
}

export async function createInvoiceForUser(userId: number, input: InvoiceCreateInput) {
  return db.transaction(async (tx) => {
    const resolvedLines: Array<{
      stockItemId: number | null;
      itemName: string;
      sku: string;
      quantity: number;
      unitPriceTzs: number;
      costPriceTzs: number;
      lineTotalTzs: number;
    }> = [];

    for (const line of input.lines) {
      let costPriceTzs = 0;
      let resolvedName = line.itemName;
      let resolvedSku = line.sku;
      const unitPriceTzs = line.unitPriceTzs;

      if (line.stockItemId !== null) {
        const [stock] = await tx
          .select()
          .from(stockItems)
          .where(and(eq(stockItems.id, line.stockItemId), eq(stockItems.userId, userId)))
          .limit(1);
        if (stock) {
          costPriceTzs = stock.costPriceCents;
          resolvedName = stock.name;
          resolvedSku = stock.sku;
        }
      }

      resolvedLines.push({
        stockItemId: line.stockItemId,
        itemName: resolvedName,
        sku: resolvedSku,
        quantity: line.quantity,
        unitPriceTzs,
        costPriceTzs,
        lineTotalTzs: line.quantity * unitPriceTzs,
      });
    }

    const totals = calculateTotalsTzs(resolvedLines, input.taxRateBps, input.discountTzs);
    const existingInvoices = await tx
      .select({ id: invoices.id })
      .from(invoices)
      .where(eq(invoices.userId, userId));

    const invoiceNumber = `ANK-${new Date().getFullYear()}-${1001 + existingInvoices.length}`;
    const amountPaid = Math.min(Math.max(0, input.amountPaidTzs), totals.totalTzs);

    const [created] = await tx
      .insert(invoices)
      .values({
        userId,
        customerId: input.customerId,
        invoiceNumber,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerAddress: input.customerAddress,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        status: input.status,
        taxRateBps: input.taxRateBps,
        discountCents: input.discountTzs,
        subtotalCents: totals.subtotalTzs,
        taxCents: totals.taxTzs,
        totalCents: totals.totalTzs,
        amountPaidCents: amountPaid,
        notes: input.notes,
      })
      .returning();

    const createdItems = await tx
      .insert(invoiceItems)
      .values(
        resolvedLines.map((line) => ({
          invoiceId: created.id,
          stockItemId: line.stockItemId,
          itemName: line.itemName,
          sku: line.sku,
          quantity: line.quantity,
          unitPriceCents: line.unitPriceTzs,
          costPriceCents: line.costPriceTzs,
          lineTotalCents: line.lineTotalTzs,
        }))
      )
      .returning();

    return {
      id: created.id,
      customerId: created.customerId,
      invoiceNumber: created.invoiceNumber,
      customerName: created.customerName,
      customerEmail: created.customerEmail,
      customerAddress: created.customerAddress,
      issueDate: created.issueDate,
      dueDate: created.dueDate,
      status: created.status as InvoiceStatus,
      taxRateBps: created.taxRateBps,
      discountTzs: created.discountCents,
      subtotalTzs: created.subtotalCents,
      taxTzs: created.taxCents,
      totalTzs: created.totalCents,
      amountPaidTzs: created.amountPaidCents,
      convertedSaleId: created.convertedSaleId,
      notes: created.notes,
      items: createdItems.map((line) => ({
        id: line.id,
        stockItemId: line.stockItemId,
        itemName: line.itemName,
        sku: line.sku,
        quantity: line.quantity,
        unitPriceTzs: line.unitPriceCents,
        costPriceTzs: line.costPriceCents,
        lineTotalTzs: line.lineTotalCents,
      })),
    };
  });
}

export async function updateInvoiceForUser(
  userId: number,
  invoiceId: number,
  updates: {
    status?: InvoiceStatus;
    amountPaidTzs?: number;
    lines?: OrderLineInput[];
    notes?: string;
  }
) {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, invoiceId), eq(invoices.userId, userId)))
      .limit(1);

    if (!existing) return null;

    let nextSubtotal = existing.subtotalCents;
    let nextTax = existing.taxCents;
    let nextTotal = existing.totalCents;

    if (updates.lines) {
      const resolvedLines: Array<{
        stockItemId: number | null;
        itemName: string;
        sku: string;
        quantity: number;
        unitPriceTzs: number;
        costPriceTzs: number;
        lineTotalTzs: number;
      }> = [];

      for (const line of updates.lines) {
        let costPriceTzs = 0;
        let resolvedName = line.itemName;
        let resolvedSku = line.sku;
        if (line.stockItemId !== null) {
          const [stock] = await tx
            .select()
            .from(stockItems)
            .where(and(eq(stockItems.id, line.stockItemId), eq(stockItems.userId, userId)))
            .limit(1);
          if (stock) {
            costPriceTzs = stock.costPriceCents;
            resolvedName = stock.name;
            resolvedSku = stock.sku;
          }
        }
        resolvedLines.push({
          stockItemId: line.stockItemId,
          itemName: resolvedName,
          sku: resolvedSku,
          quantity: line.quantity,
          unitPriceTzs: line.unitPriceTzs,
          costPriceTzs,
          lineTotalTzs: line.quantity * line.unitPriceTzs,
        });
      }

      const totals = calculateTotalsTzs(
        resolvedLines,
        existing.taxRateBps,
        existing.discountCents
      );
      nextSubtotal = totals.subtotalTzs;
      nextTax = totals.taxTzs;
      nextTotal = totals.totalTzs;

      await tx.delete(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
      await tx.insert(invoiceItems).values(
        resolvedLines.map((line) => ({
          invoiceId,
          stockItemId: line.stockItemId,
          itemName: line.itemName,
          sku: line.sku,
          quantity: line.quantity,
          unitPriceCents: line.unitPriceTzs,
          costPriceCents: line.costPriceTzs,
          lineTotalCents: line.lineTotalTzs,
        }))
      );
    }

    const nextAmountPaid =
      updates.amountPaidTzs !== undefined
        ? Math.min(Math.max(0, updates.amountPaidTzs), nextTotal)
        : existing.amountPaidCents;

    let nextStatus = updates.status ?? (existing.status as InvoiceStatus);
    if (updates.amountPaidTzs !== undefined && updates.status === undefined) {
      if (nextAmountPaid >= nextTotal && nextTotal > 0) nextStatus = 'paid';
      else if (nextAmountPaid > 0 && existing.status !== 'open') nextStatus = 'partial';
    }

    const [updated] = await tx
      .update(invoices)
      .set({
        status: nextStatus,
        subtotalCents: nextSubtotal,
        taxCents: nextTax,
        totalCents: nextTotal,
        amountPaidCents: nextAmountPaid,
        notes: updates.notes !== undefined ? updates.notes : existing.notes,
      })
      .where(and(eq(invoices.id, invoiceId), eq(invoices.userId, userId)))
      .returning();

    const lines = await tx
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, invoiceId))
      .orderBy(asc(invoiceItems.id));

    return {
      id: updated.id,
      customerId: updated.customerId,
      invoiceNumber: updated.invoiceNumber,
      customerName: updated.customerName,
      customerEmail: updated.customerEmail,
      customerAddress: updated.customerAddress,
      issueDate: updated.issueDate,
      dueDate: updated.dueDate,
      status: updated.status as InvoiceStatus,
      taxRateBps: updated.taxRateBps,
      discountTzs: updated.discountCents,
      subtotalTzs: updated.subtotalCents,
      taxTzs: updated.taxCents,
      totalTzs: updated.totalCents,
      amountPaidTzs: updated.amountPaidCents,
      convertedSaleId: updated.convertedSaleId,
      notes: updated.notes,
      items: lines.map((line) => ({
        id: line.id,
        stockItemId: line.stockItemId,
        itemName: line.itemName,
        sku: line.sku,
        quantity: line.quantity,
        unitPriceTzs: line.unitPriceCents,
        costPriceTzs: line.costPriceCents,
        lineTotalTzs: line.lineTotalCents,
      })),
    };
  });
}

export async function createSaleForUser(userId: number, input: SaleCreateInput) {
  return db.transaction(async (tx) => {
    const resolvedLines: Array<{
      stockItemId: number | null;
      itemName: string;
      sku: string;
      quantity: number;
      unitPriceTzs: number;
      costPriceTzs: number;
      lineTotalTzs: number;
    }> = [];

    const updatedStock: ReturnType<typeof mapStockRow>[] = [];

    for (const line of input.lines) {
      let costPriceTzs = 0;
      let resolvedName = line.itemName;
      let resolvedSku = line.sku;
      const unitPriceTzs = line.unitPriceTzs;

      if (line.stockItemId !== null) {
        const [stock] = await tx
          .select()
          .from(stockItems)
          .where(and(eq(stockItems.id, line.stockItemId), eq(stockItems.userId, userId)))
          .limit(1);

        if (!stock) {
          throw new Error('Bidhaa iliyochaguliwa haipo stoo.');
        }
        if (stock.quantityOnHand < line.quantity) {
          throw new Error(
            `Akiba haitoshi kwa ${stock.name}: zimebaki ${stock.quantityOnHand} ${stock.unitLabel}.`
          );
        }

        const [afterDeduct] = await tx
          .update(stockItems)
          .set({ quantityOnHand: stock.quantityOnHand - line.quantity })
          .where(and(eq(stockItems.id, stock.id), eq(stockItems.userId, userId)))
          .returning();

        if (afterDeduct) {
          updatedStock.push(mapStockRow(afterDeduct));
        }

        costPriceTzs = stock.costPriceCents;
        resolvedName = stock.name;
        resolvedSku = stock.sku;
      }

      resolvedLines.push({
        stockItemId: line.stockItemId,
        itemName: resolvedName,
        sku: resolvedSku,
        quantity: line.quantity,
        unitPriceTzs,
        costPriceTzs,
        lineTotalTzs: line.quantity * unitPriceTzs,
      });
    }

    const totals = calculateTotalsTzs(resolvedLines, input.taxRateBps, input.discountTzs);
    const existingSales = await tx
      .select({ id: sales.id })
      .from(sales)
      .where(eq(sales.userId, userId));

    const receiptNumber = `MAU-${new Date().getFullYear()}-${1001 + existingSales.length}`;
    const amountPaidTzs = Math.min(Math.max(0, input.amountPaidTzs), totals.totalTzs);

    const [createdSale] = await tx
      .insert(sales)
      .values({
        userId,
        customerId: input.customerId,
        invoiceId: input.invoiceId ?? null,
        receiptNumber,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerEmail: input.customerEmail,
        customerAddress: input.customerAddress,
        saleDate: input.saleDate,
        paymentMethod: input.paymentMethod,
        paymentStatus: input.paymentStatus,
        amountPaidCents: amountPaidTzs,
        taxRateBps: input.taxRateBps,
        discountCents: input.discountTzs,
        subtotalCents: totals.subtotalTzs,
        taxCents: totals.taxTzs,
        totalCents: totals.totalTzs,
        notes: input.notes,
      })
      .returning();

    const createdItems = await tx
      .insert(saleItems)
      .values(
        resolvedLines.map((line) => ({
          saleId: createdSale.id,
          stockItemId: line.stockItemId,
          itemName: line.itemName,
          sku: line.sku,
          quantity: line.quantity,
          unitPriceCents: line.unitPriceTzs,
          costPriceCents: line.costPriceTzs,
          lineTotalCents: line.lineTotalTzs,
        }))
      )
      .returning();

    return {
      sale: {
        id: createdSale.id,
        customerId: createdSale.customerId,
        invoiceId: createdSale.invoiceId,
        receiptNumber: createdSale.receiptNumber,
        customerName: createdSale.customerName,
        customerPhone: createdSale.customerPhone,
        customerEmail: createdSale.customerEmail,
        customerAddress: createdSale.customerAddress,
        saleDate: createdSale.saleDate,
        paymentMethod: createdSale.paymentMethod,
        paymentStatus: createdSale.paymentStatus as PaymentStatus,
        amountPaidTzs: createdSale.amountPaidCents,
        taxRateBps: createdSale.taxRateBps,
        discountTzs: createdSale.discountCents,
        subtotalTzs: createdSale.subtotalCents,
        taxTzs: createdSale.taxCents,
        totalTzs: createdSale.totalCents,
        notes: createdSale.notes,
        items: createdItems.map((line) => ({
          id: line.id,
          stockItemId: line.stockItemId,
          itemName: line.itemName,
          sku: line.sku,
          quantity: line.quantity,
          unitPriceTzs: line.unitPriceCents,
          costPriceTzs: line.costPriceCents,
          lineTotalTzs: line.lineTotalCents,
        })),
      },
      updatedStock,
    };
  });
}

export async function convertInvoiceToSaleForUser(
  userId: number,
  invoiceId: number,
  paymentMethod: string
) {
  const [invoice] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.userId, userId)))
    .limit(1);

  if (!invoice) {
    return null;
  }
  if (invoice.convertedSaleId) {
    throw new Error('Ankara hii tayari imekamilishwa kuwa mauzo.');
  }

  const lines = await db
    .select()
    .from(invoiceItems)
    .where(eq(invoiceItems.invoiceId, invoiceId));

  const saleResult = await createSaleForUser(userId, {
    customerId: invoice.customerId,
    invoiceId: invoice.id,
    customerName: invoice.customerName,
    customerPhone: '',
    customerEmail: invoice.customerEmail,
    customerAddress: invoice.customerAddress,
    saleDate: new Date().toISOString().slice(0, 10),
    paymentMethod,
    paymentStatus: invoice.amountPaidCents >= invoice.totalCents ? 'paid' : invoice.amountPaidCents > 0 ? 'partial' : 'pending',
    amountPaidTzs: invoice.amountPaidCents,
    taxRateBps: invoice.taxRateBps,
    discountTzs: invoice.discountCents,
    notes: invoice.notes,
    lines: lines.map((l) => ({
      stockItemId: l.stockItemId,
      itemName: l.itemName,
      sku: l.sku,
      quantity: l.quantity,
      unitPriceTzs: l.unitPriceCents,
    })),
  });

  const [updatedInvoice] = await db
    .update(invoices)
    .set({
      convertedSaleId: saleResult.sale.id,
      status: saleResult.sale.paymentStatus === 'paid' ? 'paid' : saleResult.sale.paymentStatus,
    })
    .where(and(eq(invoices.id, invoiceId), eq(invoices.userId, userId)))
    .returning();

  return {
    sale: saleResult.sale,
    updatedStock: saleResult.updatedStock,
    invoice: {
      id: updatedInvoice.id,
      status: updatedInvoice.status as InvoiceStatus,
      convertedSaleId: updatedInvoice.convertedSaleId,
    },
  };
}

export async function deleteInvoiceForUser(userId: number, invoiceId: number) {
  const [deleted] = await db
    .delete(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.userId, userId)))
    .returning();
  return deleted ?? null;
}

export async function deleteSaleForUser(userId: number, saleId: number) {
  const [deleted] = await db
    .delete(sales)
    .where(and(eq(sales.id, saleId), eq(sales.userId, userId)))
    .returning();
  return deleted ?? null;
}
