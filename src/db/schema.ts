import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const stockItems = pgTable('stock_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  sku: text('sku').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull().default('Bidhaa'),
  unitPriceCents: integer('unit_price_cents').notNull().default(0),
  costPriceCents: integer('cost_price_cents').notNull().default(0),
  quantityOnHand: integer('quantity_on_hand').notNull().default(0),
  reorderLevel: integer('reorder_level').notNull().default(5),
  unitLabel: text('unit_label').notNull().default('pcs'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  company: text('company').notNull().default(''),
  email: text('email').notNull().default(''),
  phone: text('phone').notNull().default(''),
  address: text('address').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const invoices = pgTable('invoices', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  customerId: integer('customer_id').references(() => customers.id, { onDelete: 'set null' }),
  invoiceNumber: text('invoice_number').notNull(),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull().default(''),
  customerAddress: text('customer_address').notNull().default(''),
  issueDate: text('issue_date').notNull(),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('open'),
  taxRateBps: integer('tax_rate_bps').notNull().default(0),
  discountCents: integer('discount_cents').notNull().default(0),
  subtotalCents: integer('subtotal_cents').notNull().default(0),
  taxCents: integer('tax_cents').notNull().default(0),
  totalCents: integer('total_cents').notNull().default(0),
  amountPaidCents: integer('amount_paid_cents').notNull().default(0),
  convertedSaleId: integer('converted_sale_id'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const invoiceItems = pgTable('invoice_items', {
  id: serial('id').primaryKey(),
  invoiceId: integer('invoice_id')
    .references(() => invoices.id, { onDelete: 'cascade' })
    .notNull(),
  stockItemId: integer('stock_item_id').references(() => stockItems.id, { onDelete: 'set null' }),
  itemName: text('item_name').notNull(),
  sku: text('sku').notNull().default(''),
  quantity: integer('quantity').notNull(),
  unitPriceCents: integer('unit_price_cents').notNull(),
  costPriceCents: integer('cost_price_cents').notNull().default(0),
  lineTotalCents: integer('line_total_cents').notNull(),
});

export const sales = pgTable('sales', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  customerId: integer('customer_id').references(() => customers.id, { onDelete: 'set null' }),
  invoiceId: integer('invoice_id').references(() => invoices.id, { onDelete: 'set null' }),
  receiptNumber: text('receipt_number').notNull(),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull().default(''),
  customerEmail: text('customer_email').notNull().default(''),
  customerAddress: text('customer_address').notNull().default(''),
  saleDate: text('sale_date').notNull(),
  paymentMethod: text('payment_method').notNull().default('Taslimu'),
  paymentStatus: text('payment_status').notNull().default('paid'),
  amountPaidCents: integer('amount_paid_cents').notNull().default(0),
  taxRateBps: integer('tax_rate_bps').notNull().default(0),
  discountCents: integer('discount_cents').notNull().default(0),
  subtotalCents: integer('subtotal_cents').notNull().default(0),
  taxCents: integer('tax_cents').notNull().default(0),
  totalCents: integer('total_cents').notNull().default(0),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const saleItems = pgTable('sale_items', {
  id: serial('id').primaryKey(),
  saleId: integer('sale_id')
    .references(() => sales.id, { onDelete: 'cascade' })
    .notNull(),
  stockItemId: integer('stock_item_id').references(() => stockItems.id, { onDelete: 'set null' }),
  itemName: text('item_name').notNull(),
  sku: text('sku').notNull().default(''),
  quantity: integer('quantity').notNull(),
  unitPriceCents: integer('unit_price_cents').notNull(),
  costPriceCents: integer('cost_price_cents').notNull().default(0),
  lineTotalCents: integer('line_total_cents').notNull(),
});

// Retained legacy tables so schema push remains non-interactive without dropping existing tables
export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  client: text('client').notNull(),
  status: text('status').notNull().default('on_track'),
  budgetCents: integer('budget_cents').notNull().default(0),
  spentCents: integer('spent_cents').notNull().default(0),
  dueDate: text('due_date').notNull(),
  summary: text('summary').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const milestones = pgTable('milestones', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  owner: text('owner').notNull(),
  dueDate: text('due_date').notNull(),
  completed: boolean('completed').notNull().default(false),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  stockItems: many(stockItems),
  customers: many(customers),
  invoices: many(invoices),
  sales: many(sales),
}));

export const stockItemsRelations = relations(stockItems, ({ one, many }) => ({
  owner: one(users, {
    fields: [stockItems.userId],
    references: [users.id],
  }),
  invoiceItems: many(invoiceItems),
  saleItems: many(saleItems),
}));

export const customersRelations = relations(customers, ({ one, many }) => ({
  owner: one(users, {
    fields: [customers.userId],
    references: [users.id],
  }),
  invoices: many(invoices),
  sales: many(sales),
}));

export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  owner: one(users, {
    fields: [invoices.userId],
    references: [users.id],
  }),
  customer: one(customers, {
    fields: [invoices.customerId],
    references: [customers.id],
  }),
  items: many(invoiceItems),
}));

export const invoiceItemsRelations = relations(invoiceItems, ({ one }) => ({
  invoice: one(invoices, {
    fields: [invoiceItems.invoiceId],
    references: [invoices.id],
  }),
  stockItem: one(stockItems, {
    fields: [invoiceItems.stockItemId],
    references: [stockItems.id],
  }),
}));

export const salesRelations = relations(sales, ({ one, many }) => ({
  owner: one(users, {
    fields: [sales.userId],
    references: [users.id],
  }),
  customer: one(customers, {
    fields: [sales.customerId],
    references: [customers.id],
  }),
  items: many(saleItems),
}));

export const saleItemsRelations = relations(saleItems, ({ one }) => ({
  sale: one(sales, {
    fields: [saleItems.saleId],
    references: [sales.id],
  }),
  stockItem: one(stockItems, {
    fields: [saleItems.stockItemId],
    references: [stockItems.id],
  }),
}));
