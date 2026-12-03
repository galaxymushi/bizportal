import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';
import {
  convertInvoiceToSaleForUser,
  createCustomerForUser,
  createInvoiceForUser,
  createSaleForUser,
  createStockItemForUser,
  deleteCustomerForUser,
  deleteInvoiceForUser,
  deleteSaleForUser,
  deleteStockItemForUser,
  listUserInventoryWorkspace,
  seedInitialInventoryIfEmpty,
  updateInvoiceForUser,
  updateStockItemForUser,
} from './src/db/inventory.ts';
import {
  isValidInvoiceStatus,
  isValidPaymentStatus,
  validateCustomerInput,
  validateStockItemInput,
} from './src/utils/inventoryMetrics.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/inventory', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    await seedInitialInventoryIfEmpty(dbUser.id);
    const data = await listUserInventoryWorkspace(dbUser.id);
    res.json({
      user: {
        id: dbUser.id,
        email: dbUser.email,
        displayName: dbUser.displayName,
      },
      stockItems: data.stockItems,
      customers: data.customers,
      invoices: data.invoices,
      sales: data.sales,
    });
  } catch (error) {
    console.error('GET /api/inventory failed:', error);
    res.status(500).json({ error: 'Imeshindwa kupakia taarifa za stoo na mauzo.' });
  }
});

app.post('/api/inventory/stock', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const body = req.body ?? {};
    const sku = typeof body.sku === 'string' ? body.sku.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : 'Bidhaa';
    const unitLabel = typeof body.unitLabel === 'string' && body.unitLabel.trim() ? body.unitLabel.trim() : 'pcs';
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const unitPriceTzs = Number(body.unitPriceTzs ?? 0);
    const costPriceTzs = Number(body.costPriceTzs ?? 0);
    const quantityOnHand = Number(body.quantityOnHand ?? 0);
    const reorderLevel = Number(body.reorderLevel ?? 5);

    const validation = validateStockItemInput({
      sku,
      name,
      category,
      unitPriceTzs: Number.isFinite(unitPriceTzs) ? String(unitPriceTzs) : '',
      costPriceTzs: Number.isFinite(costPriceTzs) ? String(costPriceTzs) : '',
      quantityOnHand: Number.isInteger(quantityOnHand) ? String(quantityOnHand) : '',
      reorderLevel: Number.isInteger(reorderLevel) ? String(reorderLevel) : '',
    });

    if (Object.keys(validation).length > 0) {
      res.status(400).json({ error: 'Taarifa za bidhaa si sahihi.', fields: validation });
      return;
    }

    const created = await createStockItemForUser(dbUser.id, {
      sku,
      name,
      category,
      unitPriceTzs: Math.round(unitPriceTzs),
      costPriceTzs: Math.round(costPriceTzs),
      quantityOnHand,
      reorderLevel,
      unitLabel,
      notes,
    });

    res.status(201).json({ stockItem: created });
  } catch (error) {
    console.error('POST /api/inventory/stock failed:', error);
    res.status(500).json({ error: 'Imeshindwa kuhifadhi bidhaa.' });
  }
});

app.patch('/api/inventory/stock/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const stockId = Number(req.params.id);
    if (!Number.isInteger(stockId) || stockId <= 0) {
      res.status(400).json({ error: 'Kitambulisho cha bidhaa si sahihi.' });
      return;
    }

    const body = req.body ?? {};
    const updates: Partial<{
      quantityOnHand: number;
      unitPriceCents: number;
      reorderLevel: number;
      notes: string;
    }> = {};

    if (body.quantityOnHand !== undefined) {
      const qty = Number(body.quantityOnHand);
      if (!Number.isInteger(qty) || qty < 0) {
        res.status(400).json({ error: 'Idadi lazima iwe namba kamili.' });
        return;
      }
      updates.quantityOnHand = qty;
    }

    if (body.unitPriceTzs !== undefined) {
      const price = Number(body.unitPriceTzs);
      if (!Number.isFinite(price) || price < 0) {
        res.status(400).json({ error: 'Bei si sahihi.' });
        return;
      }
      updates.unitPriceCents = Math.round(price);
    }

    if (body.reorderLevel !== undefined) {
      const reorder = Number(body.reorderLevel);
      if (!Number.isInteger(reorder) || reorder < 0) {
        res.status(400).json({ error: 'Kiwango cha tahadhari si sahihi.' });
        return;
      }
      updates.reorderLevel = reorder;
    }

    if (typeof body.notes === 'string') {
      updates.notes = body.notes.trim();
    }

    const updated = await updateStockItemForUser(dbUser.id, stockId, updates);
    if (!updated) {
      res.status(404).json({ error: 'Bidhaa haikupatikana.' });
      return;
    }

    res.json({ stockItem: updated });
  } catch (error) {
    console.error('PATCH /api/inventory/stock/:id failed:', error);
    res.status(500).json({ error: 'Imeshindwa kusasisha bidhaa.' });
  }
});

app.delete('/api/inventory/stock/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const stockId = Number(req.params.id);
    if (!Number.isInteger(stockId) || stockId <= 0) {
      res.status(400).json({ error: 'Kitambulisho si sahihi.' });
      return;
    }
    const deleted = await deleteStockItemForUser(dbUser.id, stockId);
    if (!deleted) {
      res.status(404).json({ error: 'Bidhaa haikupatikana.' });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('DELETE /api/inventory/stock/:id failed:', error);
    res.status(500).json({ error: 'Imeshindwa kufuta bidhaa.' });
  }
});

app.post('/api/inventory/customers', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const company = typeof body.company === 'string' ? body.company.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const address = typeof body.address === 'string' ? body.address.trim() : '';

    const validation = validateCustomerInput({ name, email });
    if (Object.keys(validation).length > 0) {
      res.status(400).json({ error: 'Taarifa za mnunuzi si sahihi.', fields: validation });
      return;
    }

    const created = await createCustomerForUser(dbUser.id, {
      name,
      company,
      email,
      phone,
      address,
    });
    res.status(201).json({ customer: created });
  } catch (error) {
    console.error('POST /api/inventory/customers failed:', error);
    res.status(500).json({ error: 'Imeshindwa kuhifadhi mnunuzi.' });
  }
});

app.delete('/api/inventory/customers/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const customerId = Number(req.params.id);
    if (!Number.isInteger(customerId) || customerId <= 0) {
      res.status(400).json({ error: 'Kitambulisho si sahihi.' });
      return;
    }
    const deleted = await deleteCustomerForUser(dbUser.id, customerId);
    if (!deleted) {
      res.status(404).json({ error: 'Mnunuzi hakupatikana.' });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('DELETE /api/inventory/customers/:id failed:', error);
    res.status(500).json({ error: 'Imeshindwa kufuta mnunuzi.' });
  }
});

app.post('/api/inventory/invoices', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const body = req.body ?? {};
    const customerId =
      typeof body.customerId === 'number' && Number.isInteger(body.customerId)
        ? body.customerId
        : null;
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim() : '';
    const customerAddress =
      typeof body.customerAddress === 'string' ? body.customerAddress.trim() : '';
    const issueDate = typeof body.issueDate === 'string' ? body.issueDate.trim() : '';
    const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : '';
    const status =
      typeof body.status === 'string' && isValidInvoiceStatus(body.status) ? body.status : 'open';
    const taxRateBps = Number(body.taxRateBps ?? 0);
    const discountTzs = Number(body.discountTzs ?? 0);
    const amountPaidTzs = Number(body.amountPaidTzs ?? 0);
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const rawLines = Array.isArray(body.lines) ? body.lines : [];

    if (!customerName || !/^\d{4}-\d{2}-\d{2}$/.test(issueDate) || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      res.status(400).json({ error: 'Jina la mnunuzi na tarehe zinahitajika.' });
      return;
    }
    if (rawLines.length === 0) {
      res.status(400).json({ error: 'Ongeza angalau bidhaa moja kwenye ankara.' });
      return;
    }

    const parsedLines = rawLines.map(
      (l: {
        stockItemId?: unknown;
        itemName?: unknown;
        sku?: unknown;
        quantity?: unknown;
        unitPriceTzs?: unknown;
      }) => ({
        stockItemId:
          typeof l.stockItemId === 'number' && Number.isInteger(l.stockItemId)
            ? l.stockItemId
            : null,
        itemName: typeof l.itemName === 'string' ? l.itemName.trim() : '',
        sku: typeof l.sku === 'string' ? l.sku.trim() : '',
        quantity: Number(l.quantity ?? 0),
        unitPriceTzs: Number(l.unitPriceTzs ?? 0),
      })
    );

    const created = await createInvoiceForUser(dbUser.id, {
      customerId,
      customerName,
      customerEmail,
      customerAddress,
      issueDate,
      dueDate,
      status,
      taxRateBps: Number.isFinite(taxRateBps) && taxRateBps >= 0 ? Math.round(taxRateBps) : 0,
      discountTzs: Number.isFinite(discountTzs) && discountTzs >= 0 ? Math.round(discountTzs) : 0,
      amountPaidTzs:
        Number.isFinite(amountPaidTzs) && amountPaidTzs >= 0 ? Math.round(amountPaidTzs) : 0,
      notes,
      lines: parsedLines,
    });

    res.status(201).json({ invoice: created });
  } catch (error) {
    console.error('POST /api/inventory/invoices failed:', error);
    res.status(400).json({
      error: error instanceof Error ? error.message : 'Imeshindwa kuunda ankara.',
    });
  }
});

app.patch('/api/inventory/invoices/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const invoiceId = Number(req.params.id);
    if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
      res.status(400).json({ error: 'Kitambulisho cha ankara si sahihi.' });
      return;
    }

    const body = req.body ?? {};
    const status =
      typeof body.status === 'string' && isValidInvoiceStatus(body.status)
        ? body.status
        : undefined;
    const amountPaidTzs =
      body.amountPaidTzs !== undefined && Number.isFinite(Number(body.amountPaidTzs))
        ? Math.max(0, Math.round(Number(body.amountPaidTzs)))
        : undefined;
    const notes = typeof body.notes === 'string' ? body.notes.trim() : undefined;
    const lines = Array.isArray(body.lines)
      ? body.lines.map(
          (l: {
            stockItemId?: unknown;
            itemName?: unknown;
            sku?: unknown;
            quantity?: unknown;
            unitPriceTzs?: unknown;
          }) => ({
            stockItemId:
              typeof l.stockItemId === 'number' && Number.isInteger(l.stockItemId)
                ? l.stockItemId
                : null,
            itemName: typeof l.itemName === 'string' ? l.itemName.trim() : '',
            sku: typeof l.sku === 'string' ? l.sku.trim() : '',
            quantity: Number(l.quantity ?? 0),
            unitPriceTzs: Number(l.unitPriceTzs ?? 0),
          })
        )
      : undefined;

    const updated = await updateInvoiceForUser(dbUser.id, invoiceId, {
      status,
      amountPaidTzs,
      notes,
      lines,
    });
    if (!updated) {
      res.status(404).json({ error: 'Ankara haikupatikana.' });
      return;
    }
    res.json({ invoice: updated });
  } catch (error) {
    console.error('PATCH /api/inventory/invoices/:id failed:', error);
    res.status(500).json({ error: 'Imeshindwa kusasisha ankara.' });
  }
});

app.post('/api/inventory/invoices/:id/complete', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const invoiceId = Number(req.params.id);
    const paymentMethod =
      typeof req.body?.paymentMethod === 'string' && req.body.paymentMethod.trim()
        ? req.body.paymentMethod.trim()
        : 'Taslimu';

    if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
      res.status(400).json({ error: 'Kitambulisho cha ankara si sahihi.' });
      return;
    }

    const result = await convertInvoiceToSaleForUser(dbUser.id, invoiceId, paymentMethod);
    if (!result) {
      res.status(404).json({ error: 'Ankara haikupatikana.' });
      return;
    }
    res.status(201).json(result);
  } catch (error) {
    console.error('POST /api/inventory/invoices/:id/complete failed:', error);
    res.status(400).json({
      error: error instanceof Error ? error.message : 'Imeshindwa kukamilisha ankara kuwa mauzo.',
    });
  }
});

app.delete('/api/inventory/invoices/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const invoiceId = Number(req.params.id);
    if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
      res.status(400).json({ error: 'Kitambulisho si sahihi.' });
      return;
    }
    const deleted = await deleteInvoiceForUser(dbUser.id, invoiceId);
    if (!deleted) {
      res.status(404).json({ error: 'Ankara haikupatikana.' });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('DELETE /api/inventory/invoices/:id failed:', error);
    res.status(500).json({ error: 'Imeshindwa kufuta ankara.' });
  }
});

app.post('/api/inventory/sales', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const body = req.body ?? {};
    const customerId =
      typeof body.customerId === 'number' && Number.isInteger(body.customerId)
        ? body.customerId
        : null;
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim() : '';
    const customerAddress =
      typeof body.customerAddress === 'string' ? body.customerAddress.trim() : '';
    const saleDate = typeof body.saleDate === 'string' ? body.saleDate.trim() : '';
    const paymentMethod =
      typeof body.paymentMethod === 'string' && body.paymentMethod.trim()
        ? body.paymentMethod.trim()
        : 'Taslimu';
    const paymentStatus =
      typeof body.paymentStatus === 'string' && isValidPaymentStatus(body.paymentStatus)
        ? body.paymentStatus
        : 'paid';
    const taxRateBps = Number(body.taxRateBps ?? 0);
    const discountTzs = Number(body.discountTzs ?? 0);
    const amountPaidTzs = Number(body.amountPaidTzs ?? 0);
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const rawLines = Array.isArray(body.lines) ? body.lines : [];

    if (!customerName || !/^\d{4}-\d{2}-\d{2}$/.test(saleDate) || rawLines.length === 0) {
      res.status(400).json({ error: 'Taarifa za mauzo au bidhaa hazijakamilika.' });
      return;
    }

    const parsedLines = rawLines.map(
      (l: {
        stockItemId?: unknown;
        itemName?: unknown;
        sku?: unknown;
        quantity?: unknown;
        unitPriceTzs?: unknown;
      }) => ({
        stockItemId:
          typeof l.stockItemId === 'number' && Number.isInteger(l.stockItemId)
            ? l.stockItemId
            : null,
        itemName: typeof l.itemName === 'string' ? l.itemName.trim() : '',
        sku: typeof l.sku === 'string' ? l.sku.trim() : '',
        quantity: Number(l.quantity ?? 0),
        unitPriceTzs: Number(l.unitPriceTzs ?? 0),
      })
    );

    const result = await createSaleForUser(dbUser.id, {
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      saleDate,
      paymentMethod,
      paymentStatus,
      amountPaidTzs:
        Number.isFinite(amountPaidTzs) && amountPaidTzs >= 0 ? Math.round(amountPaidTzs) : 0,
      taxRateBps: Number.isFinite(taxRateBps) && taxRateBps >= 0 ? Math.round(taxRateBps) : 0,
      discountTzs: Number.isFinite(discountTzs) && discountTzs >= 0 ? Math.round(discountTzs) : 0,
      notes,
      lines: parsedLines,
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('POST /api/inventory/sales failed:', error);
    res.status(400).json({
      error: error instanceof Error ? error.message : 'Imeshindwa kurekodi mauzo.',
    });
  }
});

app.delete('/api/inventory/sales/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const saleId = Number(req.params.id);
    if (!Number.isInteger(saleId) || saleId <= 0) {
      res.status(400).json({ error: 'Kitambulisho si sahihi.' });
      return;
    }
    const deleted = await deleteSaleForUser(dbUser.id, saleId);
    if (!deleted) {
      res.status(404).json({ error: 'Mauzo hayakupatikana.' });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('DELETE /api/inventory/sales/:id failed:', error);
    res.status(500).json({ error: 'Imeshindwa kufuta mauzo.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.warn(`Cadence server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
