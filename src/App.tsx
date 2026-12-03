import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  Check,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Package,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { auth, googleAuthProvider } from './lib/firebase';
import {
  DEMO_BUSINESS_PROFILE,
  DEMO_CUSTOMERS,
  DEMO_INVOICES,
  DEMO_SALES,
  DEMO_STOCK_ITEMS,
} from './data/demoInventory';
import {
  buildSalesCsv,
  calculateInventoryKPIs,
  calculateStockHealthDistribution,
  calculateTotalsTzs,
  filterInvoices,
  filterSales,
  filterStockItems,
  formatTzs,
  getStockStatus,
  sortStockItems,
  type BusinessProfile,
  type CustomerRecord,
  type InvoiceRecord,
  type InvoiceStatus,
  type PaymentStatus,
  type SaleRecord,
  type SortDirection,
  type StockItemRecord,
  type StockSortField,
  type StockStatus,
} from './utils/inventoryMetrics';
import {
  downloadInvoiceDocx,
  downloadInvoicePdf,
  downloadSaleReceiptDocx,
  downloadSaleReceiptPdf,
  downloadSalesReportDocx,
  downloadSalesReportPdf,
} from './utils/invoiceDocuments';
import {
  InvoiceStatusIndicator,
  SalePaymentIndicator,
  StockStatusIndicator,
} from './components/StockStatusIndicator';
import { StockSalesChart } from './components/StockSalesChart';
import { AddStockModal } from './components/AddStockModal';
import { StockDetailDrawer } from './components/StockDetailDrawer';
import {
  NewOrderModal,
  type CreateInvoicePayload,
  type CreateSalePayload,
  type OrderModalMode,
} from './components/NewOrderModal';
import { InvoiceDetailDrawer } from './components/InvoiceDetailDrawer';
import { SaleDetailDrawer } from './components/SaleDetailDrawer';
import { AddCustomerModal } from './components/AddCustomerModal';
import { BusinessProfileModal } from './components/BusinessProfileModal';

type ActiveView = 'overview' | 'inventory' | 'invoices' | 'sales' | 'customers';

function triggerCelebrationConfetti() {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    confetti({
      particleCount: 45,
      spread: 55,
      origin: { y: 0.72 },
      colors: ['#064e3b', '#10b981', '#ffffff', '#d1fae5'],
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore confetti failures in headless environments
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(DEMO_BUSINESS_PROFILE);
  const [stockItems, setStockItems] = useState<StockItemRecord[]>(DEMO_STOCK_ITEMS);
  const [customers, setCustomers] = useState<CustomerRecord[]>(DEMO_CUSTOMERS);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>(DEMO_INVOICES);
  const [sales, setSales] = useState<SaleRecord[]>(DEMO_SALES);

  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [stockSearch, setStockSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | StockStatus>('all');
  const [stockSortField, setStockSortField] = useState<StockSortField>('name');
  const [stockSortDir, setStockSortDir] = useState<SortDirection>('asc');

  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [invoiceFilter, setInvoiceFilter] = useState<'all' | InvoiceStatus>('all');

  const [saleSearch, setSaleSearch] = useState('');
  const [saleFilter, setSaleFilter] = useState<'all' | PaymentStatus>('all');

  const [customerSearch, setCustomerSearch] = useState('');

  const [isAddStockOpen, setIsAddStockOpen] = useState(false);
  const [isSavingStock, setIsSavingStock] = useState(false);
  const [selectedStockId, setSelectedStockId] = useState<number | null>(null);

  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderModalMode, setOrderModalMode] = useState<OrderModalMode>('invoice');
  const [orderCustomerPresetId, setOrderCustomerPresetId] = useState<number | null>(null);
  const [isSavingOrder, setIsSavingOrder] = useState(false);

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);
  const [selectedSaleId, setSelectedSaleId] = useState<number | null>(null);

  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);
  const [isBusinessModalOpen, setIsBusinessModalOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const stockSearchRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const handleGlobalKey = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        event.preventDefault();
        stockSearchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  const loadAuthenticatedInventory = useCallback(async (user: User) => {
    setIsLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const token = await user.getIdToken();
      const response = await fetch('/api/inventory', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'Imeshindwa kupakia taarifa kutoka Cloud SQL.');
      }
      const data = await response.json();
      setStockItems(data.stockItems ?? []);
      setCustomers(data.customers ?? []);
      setInvoices(data.invoices ?? []);
      setSales(data.sales ?? []);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Imeshindwa kuunganisha na PostgreSQL.');
    } finally {
      setIsLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        loadAuthenticatedInventory(user);
      } else {
        setStockItems(DEMO_STOCK_ITEMS);
        setCustomers(DEMO_CUSTOMERS);
        setInvoices(DEMO_INVOICES);
        setSales(DEMO_SALES);
        setWorkspaceError(null);
      }
    });
    return () => unsubscribe();
  }, [loadAuthenticatedInventory]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      showToast('Umeingia kwa Google');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Kuingia kumeghairiwa au kumezuiwa.');
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
    setSelectedStockId(null);
    setSelectedInvoiceId(null);
    setSelectedSaleId(null);
    showToast('Umetoka kwenye akaunti');
  };

  const handleAddStockItem = async (payload: {
    sku: string;
    name: string;
    category: string;
    unitPriceTzs: number;
    costPriceTzs: number;
    quantityOnHand: number;
    reorderLevel: number;
    unitLabel: string;
    notes: string;
  }) => {
    setIsSavingStock(true);
    try {
      if (firebaseUser) {
        const token = await firebaseUser.getIdToken();
        const response = await fetch('/api/inventory/stock', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const body = await response.json();
        if (!response.ok) {
          throw new Error(body.error || 'Imeshindwa kusajili bidhaa.');
        }
        setStockItems((prev) => [body.stockItem, ...prev]);
      } else {
        const nextId = stockItems.reduce((max, item) => Math.max(max, item.id), 10) + 1;
        const created: StockItemRecord = {
          id: nextId,
          sku: payload.sku,
          name: payload.name,
          category: payload.category,
          unitPriceTzs: payload.unitPriceTzs,
          costPriceTzs: payload.costPriceTzs,
          quantityOnHand: payload.quantityOnHand,
          reorderLevel: payload.reorderLevel,
          unitLabel: payload.unitLabel,
          notes: payload.notes,
        };
        setStockItems((prev) => [created, ...prev]);
      }
      showToast(`"${payload.name}" imesajiliwa stoo`);
    } finally {
      setIsSavingStock(false);
    }
  };

  const handleUpdateStockItem = async (
    stockId: number,
    updates: { quantityOnHand?: number; unitPriceTzs?: number; reorderLevel?: number }
  ) => {
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`/api/inventory/stock/${stockId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updates),
      });
      if (!response.ok) {
        setWorkspaceError('Imeshindwa kusasisha bidhaa.');
        return;
      }
      const body = await response.json();
      setStockItems((prev) => prev.map((item) => (item.id === stockId ? body.stockItem : item)));
    } else {
      setStockItems((prev) =>
        prev.map((item) =>
          item.id === stockId
            ? {
                ...item,
                quantityOnHand:
                  updates.quantityOnHand !== undefined
                    ? updates.quantityOnHand
                    : item.quantityOnHand,
                unitPriceTzs:
                  updates.unitPriceTzs !== undefined ? updates.unitPriceTzs : item.unitPriceTzs,
                reorderLevel:
                  updates.reorderLevel !== undefined ? updates.reorderLevel : item.reorderLevel,
              }
            : item
        )
      );
    }
    showToast('Taarifa za stoo zimesasishwa');
  };

  const handleDeleteStockItem = async (stockId: number) => {
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`/api/inventory/stock/${stockId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        setWorkspaceError('Imeshindwa kufuta bidhaa.');
        return;
      }
    }
    setStockItems((prev) => prev.filter((item) => item.id !== stockId));
    if (selectedStockId === stockId) setSelectedStockId(null);
    showToast('Bidhaa imeondolewa stoo');
  };

  const handleAddCustomer = async (payload: {
    name: string;
    company: string;
    email: string;
    phone: string;
    address: string;
  }) => {
    setIsSavingCustomer(true);
    try {
      if (firebaseUser) {
        const token = await firebaseUser.getIdToken();
        const response = await fetch('/api/inventory/customers', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const body = await response.json();
        if (!response.ok) {
          throw new Error(body.error || 'Imeshindwa kuhifadhi mnunuzi.');
        }
        setCustomers((prev) => [body.customer, ...prev]);
      } else {
        const nextId = customers.reduce((max, c) => Math.max(max, c.id), 10) + 1;
        setCustomers((prev) => [{ id: nextId, ...payload }, ...prev]);
      }
      showToast(`Mnunuzi "${payload.name}" amesajiliwa`);
    } finally {
      setIsSavingCustomer(false);
    }
  };

  const handleDeleteCustomer = async (customerId: number) => {
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`/api/inventory/customers/${customerId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        setWorkspaceError('Imeshindwa kumwondoa mnunuzi.');
        return;
      }
    }
    setCustomers((prev) => prev.filter((c) => c.id !== customerId));
    showToast('Mnunuzi ameondolewa');
  };

  const handleCreateInvoice = async (payload: CreateInvoicePayload) => {
    setIsSavingOrder(true);
    try {
      if (firebaseUser) {
        const token = await firebaseUser.getIdToken();
        const response = await fetch('/api/inventory/invoices', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const body = await response.json();
        if (!response.ok) {
          throw new Error(body.error || 'Imeshindwa kuunda ankara.');
        }
        setInvoices((prev) => [body.invoice, ...prev]);
        setSelectedInvoiceId(body.invoice.id);
        setActiveView('invoices');
        showToast(`Ankara ${body.invoice.invoiceNumber} imeundwa`);
      } else {
        const nextId = invoices.reduce((max, inv) => Math.max(max, inv.id), 200) + 1;
        const invoiceNumber = `ANK-${new Date().getFullYear()}-${1001 + invoices.length}`;
        const itemsWithCost = payload.lines.map((line, index) => {
          const matchedStock = stockItems.find((s) => s.id === line.stockItemId);
          return {
            id: Date.now() + index,
            stockItemId: line.stockItemId,
            itemName: line.itemName,
            sku: line.sku,
            quantity: line.quantity,
            unitPriceTzs: line.unitPriceTzs,
            costPriceTzs: matchedStock?.costPriceTzs ?? 0,
            lineTotalTzs: line.quantity * line.unitPriceTzs,
          };
        });
        const totals = calculateTotalsTzs(itemsWithCost, payload.taxRateBps, payload.discountTzs);
        const created: InvoiceRecord = {
          id: nextId,
          customerId: payload.customerId,
          invoiceNumber,
          customerName: payload.customerName,
          customerEmail: payload.customerEmail,
          customerAddress: payload.customerAddress,
          issueDate: payload.issueDate,
          dueDate: payload.dueDate,
          status: payload.status,
          taxRateBps: payload.taxRateBps,
          discountTzs: payload.discountTzs,
          subtotalTzs: totals.subtotalTzs,
          taxTzs: totals.taxTzs,
          totalTzs: totals.totalTzs,
          amountPaidTzs: Math.min(payload.amountPaidTzs, totals.totalTzs),
          convertedSaleId: null,
          notes: payload.notes,
          items: itemsWithCost,
        };
        setInvoices((prev) => [created, ...prev]);
        setSelectedInvoiceId(created.id);
        setActiveView('invoices');
        showToast(`Ankara ${invoiceNumber} imeundwa`);
      }
    } finally {
      setIsSavingOrder(false);
    }
  };

  const handleCreateSale = async (payload: CreateSalePayload) => {
    setIsSavingOrder(true);
    try {
      if (firebaseUser) {
        const token = await firebaseUser.getIdToken();
        const response = await fetch('/api/inventory/sales', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const body = await response.json();
        if (!response.ok) {
          throw new Error(body.error || 'Imeshindwa kurekodi mauzo.');
        }
        setSales((prev) => [body.sale, ...prev]);
        if (Array.isArray(body.updatedStock) && body.updatedStock.length > 0) {
          setStockItems((prev) =>
            prev.map((item) => {
              const updated = body.updatedStock.find((u: StockItemRecord) => u.id === item.id);
              return updated ?? item;
            })
          );
        }
        setSelectedSaleId(body.sale.id);
        setActiveView('sales');
        showToast(`Mauzo ${body.sale.receiptNumber} yamerekodiwa`);
      } else {
        for (const line of payload.lines) {
          if (line.stockItemId !== null) {
            const stock = stockItems.find((s) => s.id === line.stockItemId);
            if (!stock || stock.quantityOnHand < line.quantity) {
              throw new Error(
                `Akiba haitoshi kwa ${stock?.name ?? line.itemName}: zimebaki ${stock?.quantityOnHand ?? 0}.`
              );
            }
          }
        }
        const nextId = sales.reduce((max, s) => Math.max(max, s.id), 300) + 1;
        const receiptNumber = `MAU-${new Date().getFullYear()}-${1001 + sales.length}`;
        const itemsWithCost = payload.lines.map((line, index) => {
          const matchedStock = stockItems.find((s) => s.id === line.stockItemId);
          return {
            id: Date.now() + index,
            stockItemId: line.stockItemId,
            itemName: line.itemName,
            sku: line.sku,
            quantity: line.quantity,
            unitPriceTzs: line.unitPriceTzs,
            costPriceTzs: matchedStock?.costPriceTzs ?? 0,
            lineTotalTzs: line.quantity * line.unitPriceTzs,
          };
        });
        const totals = calculateTotalsTzs(itemsWithCost, payload.taxRateBps, payload.discountTzs);
        const created: SaleRecord = {
          id: nextId,
          customerId: payload.customerId,
          invoiceId: null,
          receiptNumber,
          customerName: payload.customerName,
          customerPhone: payload.customerPhone,
          customerEmail: payload.customerEmail,
          customerAddress: payload.customerAddress,
          saleDate: payload.saleDate,
          paymentMethod: payload.paymentMethod,
          paymentStatus: payload.paymentStatus,
          amountPaidTzs: Math.min(payload.amountPaidTzs, totals.totalTzs),
          taxRateBps: payload.taxRateBps,
          discountTzs: payload.discountTzs,
          subtotalTzs: totals.subtotalTzs,
          taxTzs: totals.taxTzs,
          totalTzs: totals.totalTzs,
          notes: payload.notes,
          items: itemsWithCost,
        };
        setStockItems((prev) =>
          prev.map((item) => {
            const soldQty = payload.lines
              .filter((l) => l.stockItemId === item.id)
              .reduce((sum, l) => sum + l.quantity, 0);
            if (soldQty === 0) return item;
            return { ...item, quantityOnHand: Math.max(0, item.quantityOnHand - soldQty) };
          })
        );
        setSales((prev) => [created, ...prev]);
        setSelectedSaleId(created.id);
        setActiveView('sales');
        showToast(`Mauzo ${receiptNumber} yamerekodiwa`);
      }
      if (payload.paymentStatus === 'paid') {
        triggerCelebrationConfetti();
      }
    } finally {
      setIsSavingOrder(false);
    }
  };

  const handleUpdateInvoice = async (
    invoiceId: number,
    updates: {
      status?: InvoiceStatus;
      amountPaidTzs?: number;
      lines?: Array<{
        stockItemId: number | null;
        itemName: string;
        sku: string;
        quantity: number;
        unitPriceTzs: number;
      }>;
    }
  ) => {
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`/api/inventory/invoices/${invoiceId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updates),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error || 'Imeshindwa kusasisha ankara.');
      }
      setInvoices((prev) => prev.map((inv) => (inv.id === invoiceId ? body.invoice : inv)));
    } else {
      setInvoices((prev) =>
        prev.map((inv) => {
          if (inv.id !== invoiceId) return inv;
          const nextLines = updates.lines
            ? updates.lines.map((l, idx) => {
                const stock = stockItems.find((s) => s.id === l.stockItemId);
                return {
                  id: Date.now() + idx,
                  stockItemId: l.stockItemId,
                  itemName: l.itemName,
                  sku: l.sku,
                  quantity: l.quantity,
                  unitPriceTzs: l.unitPriceTzs,
                  costPriceTzs: stock?.costPriceTzs ?? 0,
                  lineTotalTzs: l.quantity * l.unitPriceTzs,
                };
              })
            : inv.items;

          const totals = calculateTotalsTzs(nextLines, inv.taxRateBps, inv.discountTzs);
          const nextPaid =
            updates.amountPaidTzs !== undefined
              ? Math.min(Math.max(0, updates.amountPaidTzs), totals.totalTzs)
              : Math.min(inv.amountPaidTzs, totals.totalTzs);

          let nextStatus = updates.status ?? inv.status;
          if (updates.amountPaidTzs !== undefined && updates.status === undefined) {
            if (nextPaid >= totals.totalTzs && totals.totalTzs > 0) nextStatus = 'paid';
            else if (nextPaid > 0 && inv.status !== 'open') nextStatus = 'partial';
          }

          return {
            ...inv,
            items: nextLines,
            subtotalTzs: totals.subtotalTzs,
            taxTzs: totals.taxTzs,
            totalTzs: totals.totalTzs,
            amountPaidTzs: nextPaid,
            status: nextStatus,
          };
        })
      );
    }
    showToast('Ankara imesasishwa');
  };

  const handleCompleteInvoiceToSale = async (invoiceId: number, paymentMethod: string) => {
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`/api/inventory/invoices/${invoiceId}/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ paymentMethod }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error || 'Imeshindwa kukamilisha ankara kuwa mauzo.');
      }
      setSales((prev) => [body.sale, ...prev]);
      if (Array.isArray(body.updatedStock)) {
        setStockItems((prev) =>
          prev.map((item) => {
            const updated = body.updatedStock.find((u: StockItemRecord) => u.id === item.id);
            return updated ?? item;
          })
        );
      }
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoiceId
            ? {
                ...inv,
                status: body.invoice?.status ?? inv.status,
                convertedSaleId: body.invoice?.convertedSaleId ?? body.sale.id,
              }
            : inv
        )
      );
      setSelectedInvoiceId(null);
      setSelectedSaleId(body.sale.id);
      setActiveView('sales');
      triggerCelebrationConfetti();
      showToast(`Ankara imekamilishwa kuwa Mauzo ${body.sale.receiptNumber}`);
    } else {
      const target = invoices.find((inv) => inv.id === invoiceId);
      if (!target) return;
      for (const line of target.items) {
        if (line.stockItemId !== null) {
          const stock = stockItems.find((s) => s.id === line.stockItemId);
          if (!stock || stock.quantityOnHand < line.quantity) {
            throw new Error(
              `Akiba haitoshi kwa ${stock?.name ?? line.itemName}: zimebaki ${stock?.quantityOnHand ?? 0}.`
            );
          }
        }
      }
      const nextSaleId = sales.reduce((max, s) => Math.max(max, s.id), 300) + 1;
      const receiptNumber = `MAU-${new Date().getFullYear()}-${1001 + sales.length}`;
      const payStatus: PaymentStatus =
        target.amountPaidTzs >= target.totalTzs
          ? 'paid'
          : target.amountPaidTzs > 0
            ? 'partial'
            : 'pending';

      const newSale: SaleRecord = {
        id: nextSaleId,
        customerId: target.customerId,
        invoiceId: target.id,
        receiptNumber,
        customerName: target.customerName,
        customerPhone: '',
        customerEmail: target.customerEmail,
        customerAddress: target.customerAddress,
        saleDate: new Date().toISOString().slice(0, 10),
        paymentMethod,
        paymentStatus: payStatus,
        amountPaidTzs: target.amountPaidTzs,
        taxRateBps: target.taxRateBps,
        discountTzs: target.discountTzs,
        subtotalTzs: target.subtotalTzs,
        taxTzs: target.taxTzs,
        totalTzs: target.totalTzs,
        notes: target.notes,
        items: target.items,
      };

      setStockItems((prev) =>
        prev.map((item) => {
          const soldQty = target.items
            .filter((l) => l.stockItemId === item.id)
            .reduce((sum, l) => sum + l.quantity, 0);
          if (soldQty === 0) return item;
          return { ...item, quantityOnHand: Math.max(0, item.quantityOnHand - soldQty) };
        })
      );
      setSales((prev) => [newSale, ...prev]);
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoiceId
            ? {
                ...inv,
                convertedSaleId: nextSaleId,
                status: payStatus === 'paid' ? 'paid' : payStatus,
              }
            : inv
        )
      );
      setSelectedInvoiceId(null);
      setSelectedSaleId(nextSaleId);
      setActiveView('sales');
      triggerCelebrationConfetti();
      showToast(`Ankara imekamilishwa kuwa Mauzo ${receiptNumber}`);
    }
  };

  const handleDeleteInvoice = async (invoiceId: number) => {
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`/api/inventory/invoices/${invoiceId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        setWorkspaceError('Imeshindwa kufuta ankara.');
        return;
      }
    }
    setInvoices((prev) => prev.filter((inv) => inv.id !== invoiceId));
    if (selectedInvoiceId === invoiceId) setSelectedInvoiceId(null);
    showToast('Ankara imefutwa');
  };

  const handleDeleteSale = async (saleId: number) => {
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`/api/inventory/sales/${saleId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        setWorkspaceError('Imeshindwa kufuta mauzo.');
        return;
      }
    }
    setSales((prev) => prev.filter((s) => s.id !== saleId));
    if (selectedSaleId === saleId) setSelectedSaleId(null);
    showToast('Rekodi ya mauzo imefutwa');
  };

  const handleDownloadInvoicePdf = (invoice: InvoiceRecord) => {
    downloadInvoicePdf(invoice, businessProfile);
    showToast(`Umepakua ${invoice.invoiceNumber}.pdf`);
  };

  const handleDownloadInvoiceDocx = async (invoice: InvoiceRecord) => {
    await downloadInvoiceDocx(invoice, businessProfile);
    showToast(`Umepakua ${invoice.invoiceNumber}.docx`);
  };

  const handleDownloadSaleReceiptPdf = (sale: SaleRecord) => {
    downloadSaleReceiptPdf(sale, businessProfile);
    showToast(`Umepakua risiti ${sale.receiptNumber}.pdf`);
  };

  const handleDownloadSaleReceiptDocx = async (sale: SaleRecord) => {
    await downloadSaleReceiptDocx(sale, businessProfile);
    showToast(`Umepakua risiti ${sale.receiptNumber}.docx`);
  };

  const handleExportSalesPdf = () => {
    downloadSalesReportPdf(filteredSales, businessProfile);
    showToast('Umepakua Ripoti ya Mauzo (PDF)');
  };

  const handleExportSalesDocx = async () => {
    await downloadSalesReportDocx(filteredSales, businessProfile);
    showToast('Umepakua Ripoti ya Mauzo (DOCX)');
  };

  const handleExportSalesCsv = () => {
    const csv = buildSalesCsv(filteredSales);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `daftari-mauzo-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Umepakua CSV ya Mauzo');
  };

  const handleSortStockColumn = (field: StockSortField) => {
    if (stockSortField === field) {
      setStockSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setStockSortField(field);
      setStockSortDir(field === 'name' ? 'asc' : 'desc');
    }
  };

  const kpis = useMemo(
    () => calculateInventoryKPIs(stockItems, invoices, sales),
    [stockItems, invoices, sales]
  );

  const stockHealth = useMemo(
    () => calculateStockHealthDistribution(stockItems),
    [stockItems]
  );

  const filteredAndSortedStock = useMemo(() => {
    const filtered = filterStockItems(stockItems, stockSearch, stockFilter);
    return sortStockItems(filtered, stockSortField, stockSortDir);
  }, [stockItems, stockSearch, stockFilter, stockSortField, stockSortDir]);

  const filteredInvoices = useMemo(
    () => filterInvoices(invoices, invoiceSearch, invoiceFilter),
    [invoices, invoiceSearch, invoiceFilter]
  );

  const filteredSales = useMemo(
    () => filterSales(sales, saleSearch, saleFilter),
    [sales, saleSearch, saleFilter]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const selectedStockItem = useMemo(
    () => stockItems.find((item) => item.id === selectedStockId) ?? null,
    [stockItems, selectedStockId]
  );

  const selectedInvoice = useMemo(
    () => invoices.find((inv) => inv.id === selectedInvoiceId) ?? null,
    [invoices, selectedInvoiceId]
  );

  const selectedSale = useMemo(
    () => sales.find((s) => s.id === selectedSaleId) ?? null,
    [sales, selectedSaleId]
  );

  const openUnfinishedInvoices = useMemo(
    () => invoices.filter((inv) => !inv.convertedSaleId),
    [invoices]
  );

  const restockAlertItems = useMemo(
    () => stockItems.filter((item) => getStockStatus(item) !== 'in_stock'),
    [stockItems]
  );

  const navItems: Array<{ id: ActiveView; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Muhtasari', icon: LayoutDashboard },
    { id: 'inventory', label: 'Stoo / Bidhaa', icon: Package },
    { id: 'invoices', label: 'Ankara', icon: FileText },
    { id: 'sales', label: 'Mauzo', icon: ReceiptText },
    { id: 'customers', label: 'Wanunuzi', icon: Users },
  ];

  const currentBreadcrumb = navItems.find((item) => item.id === activeView)?.label ?? 'Muhtasari';

  const renderSortIcon = (field: StockSortField) => {
    if (stockSortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-emerald-900/40" aria-hidden="true" />;
    }
    return stockSortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#093828]" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#093828]" aria-hidden="true" />
    );
  };

  const openOrderModal = (mode: OrderModalMode, customerId: number | null = null) => {
    setOrderCustomerPresetId(customerId);
    setOrderModalMode(mode);
    setOrderModalOpen(true);
  };

  return (
    <div className="min-h-screen flex forest-glass-canvas text-emerald-950 relative">
      <div className="fixed inset-0 pointer-events-none forest-grid-overlay" aria-hidden="true" />

      {/* Desktop Dark Green Glass Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-40 glass-forest text-white">
        <div className="h-16 flex items-center px-6 border-b border-white/12">
          <span className="text-lg font-bold tracking-tight text-white font-display whitespace-nowrap">
            Cadence
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Urambazaji mkuu">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#06231A] shadow-sm'
                    : 'text-emerald-100/80 hover:text-white hover:bg-white/10'
                }`}
              >
                <span className="inline-flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'invoices' && openUnfinishedInvoices.length > 0 && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isActive ? 'text-[#093828]' : 'text-emerald-200/80'
                    }`}
                  >
                    {openUnfinishedInvoices.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => setIsBusinessModalOpen(true)}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-emerald-100/85 hover:text-white bg-white/8 hover:bg-white/14 border border-white/12 rounded-lg transition-colors whitespace-nowrap"
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{businessProfile.name}</span>
          </button>
        </div>

        <div className="p-4 border-t border-white/12 space-y-2.5">
          {firebaseUser ? (
            <>
              <div className="text-xs">
                <p className="font-medium text-white truncate">
                  {firebaseUser.displayName || firebaseUser.email}
                </p>
                <p className="text-emerald-100/65 truncate">{firebaseUser.email}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-white/10 border border-white/20 rounded-lg hover:bg-white/18 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ondoka</span>
              </button>
            </>
          ) : (
            <>
              <p className="text-xs text-emerald-100/75 leading-relaxed">
                Hali ya majaribio. Ingia kwa Google ili kuhifadhi stoo, ankara na mauzo kwenye Cloud SQL.
              </p>
              <button
                type="button"
                onClick={handleSignIn}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#06231A] bg-white rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ingia kwa Google</span>
              </button>
            </>
          )}
          {authError && <p className="text-xs text-amber-200 leading-snug">{authError}</p>}
        </div>
      </aside>

      {/* Mobile Dark Green Glass Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#03150F]/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-64 max-w-[80vw] glass-forest text-white h-full flex flex-col">
            <div className="h-16 flex items-center justify-between px-5 border-b border-white/12">
              <span className="text-lg font-bold text-white font-display">Cadence</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Funga menyu"
                className="p-1.5 text-emerald-100/80 hover:text-white rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Menyu ya simu">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-white text-[#06231A]'
                        : 'text-emerald-100/80 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/12 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsBusinessModalOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-white/10 border border-white/20 rounded-lg hover:bg-white/18 whitespace-nowrap"
              >
                <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Taarifa za Duka</span>
              </button>
              {firebaseUser ? (
                <button
                  type="button"
                  onClick={() => {
                    handleSignOut();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#06231A] bg-white rounded-lg hover:bg-emerald-50 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ondoka</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleSignIn();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#06231A] bg-white rounded-lg hover:bg-emerald-50 whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ingia kwa Google</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="relative z-10 flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/88 backdrop-blur-xl border-b border-white/60 shadow-[0_4px_24px_rgba(2,18,12,0.12)] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Fungua menyu"
              className="lg:hidden p-2 -ml-2 text-emerald-950 hover:bg-emerald-950/8 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-emerald-900/60 whitespace-nowrap">Biashara</span>
              <span className="text-emerald-900/40" aria-hidden="true">/</span>
              <h1 className="font-semibold text-emerald-950 truncate">{currentBreadcrumb}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openOrderModal('invoice')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#093828] bg-white border border-[#093828]/25 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unda Ankara</span>
            </button>
            <button
              type="button"
              onClick={() => openOrderModal('sale')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0E4D37] transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <ReceiptText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rekodi Mauzo</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-7xl w-full mx-auto space-y-6">
          {workspaceError && (
            <div
              role="alert"
              className="px-4 py-3 text-sm text-red-900 bg-red-50/95 backdrop-blur-md border border-red-200 rounded-xl flex items-center justify-between gap-4"
            >
              <span>{workspaceError}</span>
              <button
                type="button"
                onClick={() => setWorkspaceError(null)}
                className="text-xs font-medium underline shrink-0"
              >
                Funga
              </button>
            </div>
          )}

          {/* MUHTASARI (OVERVIEW) */}
          {activeView === 'overview' && (
            <>
              <section
                aria-label="Muhtasari wa stoo, ankara na mauzo"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
              >
                <div className="glass-white rounded-xl p-5 transition-transform duration-150 hover:-translate-y-0.5">
                  <p className="text-xs font-medium text-emerald-900/70">Thamani ya Stoo</p>
                  <p className="mt-2 text-xl font-semibold text-emerald-950 font-mono tabular-nums">
                    {formatTzs(kpis.totalStockValueTzs)}
                  </p>
                  <p className="mt-1 text-xs text-emerald-900/60 tabular-nums">
                    Bidhaa {kpis.totalUnitsOnHand} (aina {kpis.totalSkus})
                  </p>
                </div>
                <div className="glass-white rounded-xl p-5 transition-transform duration-150 hover:-translate-y-0.5">
                  <p className="text-xs font-medium text-emerald-900/70">Mauzo Yaliyokamilika</p>
                  <p className="mt-2 text-xl font-semibold text-emerald-950 font-mono tabular-nums">
                    {formatTzs(kpis.totalSalesTzs)}
                  </p>
                  <p className="mt-1 text-xs text-emerald-900/60 tabular-nums">
                    Risiti {kpis.salesCount} · Imekusanywa {formatTzs(kpis.collectedSalesTzs)}
                  </p>
                </div>
                <div className="glass-white rounded-xl p-5 transition-transform duration-150 hover:-translate-y-0.5">
                  <p className="text-xs font-medium text-emerald-900/70">Ankara Wazi / Zinazosubiri</p>
                  <p className="mt-2 text-xl font-semibold text-emerald-950 font-mono tabular-nums">
                    {formatTzs(kpis.openInvoicesBalanceTzs)}
                  </p>
                  <p className="mt-1 text-xs text-emerald-900/60 tabular-nums">
                    Ankara {kpis.openInvoicesCount} hazijakamilishwa
                  </p>
                </div>
                <div className="glass-forest text-white rounded-xl p-5 transition-transform duration-150 hover:-translate-y-0.5">
                  <p className="text-xs font-medium text-emerald-100/80">Tahadhari za Stoo</p>
                  <p className="mt-2 text-2xl font-semibold text-white font-mono tabular-nums">
                    {kpis.lowStockCount + kpis.outOfStockCount}
                  </p>
                  <p className="mt-1 text-xs text-emerald-100/75 tabular-nums">
                    {kpis.lowStockCount} zinapungua · {kpis.outOfStockCount} zimeisha
                  </p>
                </div>
              </section>

              <StockSalesChart
                stockItems={stockItems}
                sales={sales}
                onSelectStockItem={(id) => setSelectedStockId(id)}
                onAddStockItem={() => setIsAddStockOpen(true)}
              />

              {/* Dedicated PDF & DOCX Documents Hub */}
              <section
                aria-label="Sehemu ya kupakua nyaraka za PDF na DOCX"
                className="glass-white rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-emerald-950">
                    Nyaraka na Ripoti (PDF & DOCX)
                  </h2>
                  <p className="text-xs text-emerald-900/65">
                    Pakua Ripoti kamili ya Mauzo (PDF au Word DOCX). Ankara na risiti binafsi zinapakuliwa moja kwa moja kwenye orodha zake hapo chini.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportSalesPdf}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ripoti ya Mauzo (PDF)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportSalesDocx}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#093828] bg-white border border-emerald-900/25 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ripoti ya Mauzo (DOCX)</span>
                  </button>
                </div>
              </section>

              {/* Quick Split Preview: Open Invoices (Unfinished Purchases) + Recent Sales */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="glass-white rounded-xl overflow-hidden" aria-label="Ankara zilizo wazi">
                  <div className="px-5 py-4 border-b border-emerald-950/10 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-emerald-950">
                        Ankara Wazi (Wanunuzi Ambao Hawajamaliza)
                      </h2>
                      <p className="text-xs text-emerald-900/60">
                        Bonyeza ankara kuongeza bidhaa, kupokea kianzio, au kukamilisha mauzo.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveView('invoices')}
                      className="text-xs font-medium text-[#093828] hover:underline whitespace-nowrap shrink-0"
                    >
                      Zote ({invoices.length})
                    </button>
                  </div>
                  {openUnfinishedInvoices.length === 0 ? (
                    <div className="p-6 text-center text-xs text-emerald-900/65">
                      Hakuna ankara iliyo wazi kwa sasa.
                    </div>
                  ) : (
                    <ul className="divide-y divide-emerald-950/10">
                      {openUnfinishedInvoices.slice(0, 4).map((inv) => (
                        <li key={inv.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-emerald-950/4">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceId(inv.id)}
                            className="text-left min-w-0 flex-1"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono font-semibold text-[#093828]">
                                {inv.invoiceNumber}
                              </span>
                              <InvoiceStatusIndicator status={inv.status} />
                            </div>
                            <p className="text-sm font-medium text-emerald-950 truncate mt-0.5">
                              {inv.customerName}
                            </p>
                          </button>
                          <div className="text-right shrink-0">
                            <p className="text-xs font-mono tabular-nums font-semibold text-emerald-950">
                              {formatTzs(inv.totalTzs)}
                            </p>
                            <div className="flex items-center justify-end gap-2 mt-1">
                              <button
                                type="button"
                                onClick={() => handleDownloadInvoicePdf(inv)}
                                className="text-[11px] font-medium text-[#093828] hover:underline"
                              >
                                PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadInvoiceDocx(inv)}
                                className="text-[11px] font-medium text-[#093828] hover:underline"
                              >
                                DOCX
                              </button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="glass-white rounded-xl overflow-hidden" aria-label="Mauzo ya hivi karibuni">
                  <div className="px-5 py-4 border-b border-emerald-950/10 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-emerald-950">Mauzo ya Hivi Karibuni</h2>
                      <p className="text-xs text-emerald-900/60">
                        Mauzo yaliyothibitishwa na kukata stoo pamoja na risiti zake.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveView('sales')}
                      className="text-xs font-medium text-[#093828] hover:underline whitespace-nowrap shrink-0"
                    >
                      Zote ({sales.length})
                    </button>
                  </div>
                  {sales.length === 0 ? (
                    <div className="p-6 text-center text-xs text-emerald-900/65">
                      Bado hakuna mauzo yaliyokamilika.
                    </div>
                  ) : (
                    <ul className="divide-y divide-emerald-950/10">
                      {sales.slice(0, 4).map((sale) => (
                        <li key={sale.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-emerald-950/4">
                          <button
                            type="button"
                            onClick={() => setSelectedSaleId(sale.id)}
                            className="text-left min-w-0 flex-1"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono font-semibold text-[#093828]">
                                {sale.receiptNumber}
                              </span>
                              <SalePaymentIndicator status={sale.paymentStatus} />
                            </div>
                            <p className="text-sm font-medium text-emerald-950 truncate mt-0.5">
                              {sale.customerName}
                            </p>
                          </button>
                          <div className="text-right shrink-0">
                            <p className="text-xs font-mono tabular-nums font-semibold text-emerald-950">
                              {formatTzs(sale.totalTzs)}
                            </p>
                            <div className="flex items-center justify-end gap-2 mt-1">
                              <button
                                type="button"
                                onClick={() => handleDownloadSaleReceiptPdf(sale)}
                                className="text-[11px] font-medium text-[#093828] hover:underline"
                              >
                                Risiti PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadSaleReceiptDocx(sale)}
                                className="text-[11px] font-medium text-[#093828] hover:underline"
                              >
                                DOCX
                              </button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              {/* Actionable Restock Alerts Card (replaces heavy full inventory table on Overview) */}
              <section
                className="glass-white rounded-xl overflow-hidden"
                aria-label="Bidhaa zinazohitaji kuagizwa"
              >
                <div className="px-5 py-4 border-b border-emerald-950/10 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-emerald-950">
                      Bidhaa Zinazohitaji Kuagizwa
                    </h2>
                    <p className="text-xs text-emerald-900/60">
                      Bidhaa zilizokaribia kuisha au zilizokwisha stoo kwa sasa.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveView('inventory')}
                    className="text-xs font-medium text-[#093828] hover:underline whitespace-nowrap shrink-0"
                  >
                    Stoo Zote ({stockItems.length})
                  </button>
                </div>
                {restockAlertItems.length === 0 ? (
                  <div className="p-6 text-center text-xs text-emerald-900/70">
                    Bidhaa zote zipo stoo kwa wingi wa kutosha.
                  </div>
                ) : (
                  <ul className="divide-y divide-emerald-950/10">
                    {restockAlertItems.slice(0, 5).map((item) => (
                      <li
                        key={item.id}
                        className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-emerald-950/4"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-emerald-950 truncate">
                              {item.name}
                            </span>
                            <StockStatusIndicator status={getStockStatus(item)} />
                          </div>
                          <p className="text-xs font-mono text-emerald-900/60 mt-0.5 tabular-nums">
                            {item.sku} · Zimebaki {item.quantityOnHand} {item.unitLabel} (tahadhari {item.reorderLevel})
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedStockId(item.id)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] transition-colors whitespace-nowrap shrink-0"
                        >
                          Ongeza Stoo
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}

          {/* STOO / BIDHAA TAB (Afya ya Stoo + Full Table) */}
          {activeView === 'inventory' && (
            <div className="space-y-6">
              {stockItems.length > 0 && (
                <section
                  aria-label="Hali ya akiba stoo"
                  className="glass-forest text-white rounded-xl p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <h2 className="text-xs font-semibold text-emerald-100/90">
                      Afya ya Stoo
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-emerald-100/75">
                      <button
                        type="button"
                        onClick={() =>
                          setStockFilter(stockFilter === 'in_stock' ? 'all' : 'in_stock')
                        }
                        className="hover:text-white transition-colors tabular-nums"
                      >
                        Ipo Stoo: {stockHealth.inStockCount} ({stockHealth.inStockPct}%)
                      </button>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() =>
                          setStockFilter(stockFilter === 'low_stock' ? 'all' : 'low_stock')
                        }
                        className="hover:text-white transition-colors tabular-nums"
                      >
                        Inakaribia Kuisha: {stockHealth.lowStockCount} ({stockHealth.lowStockPct}%)
                      </button>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() =>
                          setStockFilter(stockFilter === 'out_of_stock' ? 'all' : 'out_of_stock')
                        }
                        className="hover:text-white transition-colors tabular-nums"
                      >
                        Imeisha: {stockHealth.outOfStockCount} ({stockHealth.outOfStockPct}%)
                      </button>
                    </div>
                  </div>

                  <div
                    className="w-full md:w-72 h-2.5 bg-white/12 rounded-full overflow-hidden flex shrink-0"
                    role="group"
                    aria-label="Mwambaa wa hali ya stoo"
                  >
                    {stockHealth.inStockCount > 0 && (
                      <button
                        type="button"
                        aria-label="Chuja zilizopo stoo"
                        onClick={() =>
                          setStockFilter(stockFilter === 'in_stock' ? 'all' : 'in_stock')
                        }
                        style={{ width: `${stockHealth.inStockPct}%` }}
                        className="h-full bg-white hover:bg-emerald-100 transition-colors"
                      />
                    )}
                    {stockHealth.lowStockCount > 0 && (
                      <button
                        type="button"
                        aria-label="Chuja zinazokaribia kuisha"
                        onClick={() =>
                          setStockFilter(stockFilter === 'low_stock' ? 'all' : 'low_stock')
                        }
                        style={{ width: `${stockHealth.lowStockPct}%` }}
                        className="h-full bg-amber-400 hover:bg-amber-300 transition-colors"
                      />
                    )}
                    {stockHealth.outOfStockCount > 0 && (
                      <button
                        type="button"
                        aria-label="Chuja zilizokwisha"
                        onClick={() =>
                          setStockFilter(stockFilter === 'out_of_stock' ? 'all' : 'out_of_stock')
                        }
                        style={{ width: `${stockHealth.outOfStockPct}%` }}
                        className="h-full bg-red-400 hover:bg-red-300 transition-colors"
                      />
                    )}
                  </div>
                </section>
              )}

              <section className="glass-white rounded-xl overflow-hidden" aria-label="Orodha ya stoo na bidhaa">
              <div className="px-5 py-4 border-b border-emerald-950/10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                  <div className="relative w-full sm:max-w-xs">
                    <Search
                      className="w-4 h-4 text-emerald-900/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      ref={stockSearchRef}
                      type="search"
                      aria-label="Tafuta bidhaa stoo"
                      value={stockSearch}
                      onChange={(e) => setStockSearch(e.target.value)}
                      placeholder="Tafuta bidhaa, SKU, kundi... (/)"
                      className="w-full pl-9 pr-3 py-1.5 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 placeholder:text-emerald-900/40 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                    />
                  </div>

                  <div
                    className="flex items-center gap-1 p-1 bg-emerald-950/8 rounded-lg overflow-x-auto"
                    role="group"
                    aria-label="Chuja stoo kwa hali"
                  >
                    {(
                      [
                        { id: 'all', label: 'Zote' },
                        { id: 'in_stock', label: 'Ipo Stoo' },
                        { id: 'low_stock', label: 'Inakaribia Kuisha' },
                        { id: 'out_of_stock', label: 'Imeisha' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStockFilter(tab.id)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          stockFilter === tab.id
                            ? 'bg-[#093828] text-white shadow-xs'
                            : 'text-emerald-950/75 hover:text-emerald-950'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {activeView === 'inventory' && (
                  <button
                    type="button"
                    onClick={() => setIsAddStockOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] transition-colors whitespace-nowrap self-start lg:self-auto"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ongeza Bidhaa</span>
                  </button>
                )}
              </div>

              {isLoadingWorkspace ? (
                <div className="p-6 space-y-3" aria-label="Inapakia stoo">
                  <div className="h-10 bg-emerald-950/8 rounded animate-pulse" />
                  <div className="h-10 bg-emerald-950/8 rounded animate-pulse" />
                  <div className="h-10 bg-emerald-950/8 rounded animate-pulse" />
                </div>
              ) : filteredAndSortedStock.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm font-medium text-emerald-950">
                    {stockItems.length === 0
                      ? 'Hakuna bidhaa iliyosajiliwa stoo bado'
                      : 'Hakuna bidhaa inayolingana na kichujio hiki'}
                  </p>
                  <p className="text-xs text-emerald-900/65">
                    {stockItems.length === 0
                      ? 'Sajili bidhaa yako ya kwanza kuanza kufuatilia akiba na mauzo.'
                      : 'Ondoa kichujio ili kuona bidhaa zote stoo.'}
                  </p>
                  {stockItems.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => setIsAddStockOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36]"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ongeza Bidhaa</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setStockSearch('');
                        setStockFilter('all');
                      }}
                      className="px-3.5 py-1.5 text-xs font-medium text-emerald-950 bg-emerald-950/10 rounded-lg hover:bg-emerald-950/15"
                    >
                      Onyesha Zote
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Mobile Stock List */}
                  <ul className="divide-y divide-emerald-950/10 md:hidden">
                    {filteredAndSortedStock.map((item) => (
                      <li key={item.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedStockId(item.id)}
                            className="text-left min-w-0"
                          >
                            <span className="block text-sm font-medium text-emerald-950">
                              {item.name}
                            </span>
                            <span className="block text-xs text-emerald-900/65 font-mono">
                              {item.sku} · {item.category}
                            </span>
                          </button>
                          <StockStatusIndicator status={getStockStatus(item)} />
                        </div>
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums text-emerald-900/80">
                          <span>
                            {item.quantityOnHand} {item.unitLabel} · {formatTzs(item.unitPriceTzs)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedStockId(item.id)}
                            className="px-2.5 py-1 text-xs font-sans font-medium text-emerald-950 bg-white border border-emerald-900/20 rounded-md hover:bg-emerald-50"
                          >
                            Simamia
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Desktop Stock Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-emerald-950/10 bg-emerald-950/4 text-xs font-medium text-emerald-900/75">
                          <th className="py-3 px-5">
                            <button
                              type="button"
                              onClick={() => handleSortStockColumn('name')}
                              className="inline-flex items-center gap-1 hover:text-emerald-950"
                            >
                              <span>Bidhaa & SKU</span>
                              {renderSortIcon('name')}
                            </button>
                          </th>
                          <th className="py-3 px-4">Kundi</th>
                          <th className="py-3 px-4">Hali</th>
                          <th className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleSortStockColumn('quantity')}
                              className="inline-flex items-center gap-1 hover:text-emerald-950 ml-auto"
                            >
                              <span>Zilizopo Stoo</span>
                              {renderSortIcon('quantity')}
                            </button>
                          </th>
                          <th className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleSortStockColumn('price')}
                              className="inline-flex items-center gap-1 hover:text-emerald-950 ml-auto"
                            >
                              <span>Bei (TZS)</span>
                              {renderSortIcon('price')}
                            </button>
                          </th>
                          <th className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleSortStockColumn('stockValue')}
                              className="inline-flex items-center gap-1 hover:text-emerald-950 ml-auto"
                            >
                              <span>Thamani Stoo</span>
                              {renderSortIcon('stockValue')}
                            </button>
                          </th>
                          <th className="py-3 px-5 text-right">Hatua</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-950/8 text-sm">
                        {filteredAndSortedStock.map((item) => {
                          const stockValue = item.quantityOnHand * item.unitPriceTzs;
                          return (
                            <tr
                              key={item.id}
                              onClick={() => setSelectedStockId(item.id)}
                              className="cursor-pointer hover:bg-emerald-950/4 transition-colors"
                            >
                              <td className="py-3.5 px-5">
                                <p className="font-medium text-emerald-950">{item.name}</p>
                                <p className="text-xs font-mono text-emerald-900/60">{item.sku}</p>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-emerald-900/75">
                                {item.category}
                              </td>
                              <td className="py-3.5 px-4">
                                <StockStatusIndicator status={getStockStatus(item)} />
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-950">
                                {item.quantityOnHand} {item.unitLabel}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-900/80">
                                {formatTzs(item.unitPriceTzs)}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-emerald-950">
                                {formatTzs(stockValue)}
                              </td>
                              <td
                                className="py-3.5 px-5 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => setSelectedStockId(item.id)}
                                  className="px-3 py-1 text-xs font-medium text-[#093828] bg-white border border-emerald-900/20 rounded-md hover:bg-emerald-50 transition-colors whitespace-nowrap"
                                >
                                  Simamia
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              </section>
            </div>
          )}

          {/* ANKARA (INVOICES — SEPARATE FROM SALES, SUPPORTS UNFINISHED BUYERS) */}
          {activeView === 'invoices' && (
            <section className="space-y-4" aria-label="Ankara za wateja">
              <div className="glass-forest text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-white">
                    Ankara za Malipo na Proforma (Wanunuzi Wanaoendelea)
                  </h2>
                  <p className="text-xs text-emerald-100/80">
                    Kama mnunuzi bado hajamaliza kununua au kulipa, muandalie Ankara hapa. Unaweza kuongeza bidhaa zaidi, kupokea kianzio, kupakua PDF/DOCX, na kuikamilisha kuwa Mauzo akishamaliza.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openOrderModal('invoice')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#06231A] bg-white rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unda Ankara Mpya</span>
                </button>
              </div>

              <div className="glass-white rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-emerald-950/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                    <div className="relative w-full sm:max-w-xs">
                      <Search
                        className="w-4 h-4 text-emerald-900/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        aria-label="Tafuta ankara"
                        value={invoiceSearch}
                        onChange={(e) => setInvoiceSearch(e.target.value)}
                        placeholder="Tafuta namba ya ankara au mnunuzi..."
                        className="w-full pl-9 pr-3 py-1.5 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                      />
                    </div>

                    <div
                      className="flex items-center gap-1 p-1 bg-emerald-950/8 rounded-lg overflow-x-auto"
                      role="group"
                      aria-label="Chuja ankara kwa hali"
                    >
                      {(
                        [
                          { id: 'all', label: 'Zote' },
                          { id: 'open', label: 'Bado Ananunua' },
                          { id: 'pending', label: 'Inasubiri Malipo' },
                          { id: 'partial', label: 'Amelipa Sehemu' },
                          { id: 'paid', label: 'Imelipwa' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setInvoiceFilter(tab.id)}
                          className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                            invoiceFilter === tab.id
                              ? 'bg-[#093828] text-white shadow-xs'
                              : 'text-emerald-950/75 hover:text-emerald-950'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {filteredInvoices.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <p className="text-sm font-medium text-emerald-950">
                      Hakuna ankara zilizopatikana
                    </p>
                    <p className="text-xs text-emerald-900/65">
                      Unda ankara mpya kwa mnunuzi anayeendelea kuchagua bidhaa au anayesubiri malipo.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-emerald-950/10 bg-emerald-950/4 text-xs font-medium text-emerald-900/75">
                          <th className="py-3 px-5">Ankara #</th>
                          <th className="py-3 px-4">Mnunuzi</th>
                          <th className="py-3 px-4">Hali</th>
                          <th className="py-3 px-4">Tarehe</th>
                          <th className="py-3 px-4 text-right">Jumla (TZS)</th>
                          <th className="py-3 px-4 text-right">Salio (TZS)</th>
                          <th className="py-3 px-5 text-right">Nyaraka & Hatua</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-950/8 text-sm">
                        {filteredInvoices.map((inv) => {
                          const balance = Math.max(0, inv.totalTzs - inv.amountPaidTzs);
                          return (
                            <tr
                              key={inv.id}
                              onClick={() => setSelectedInvoiceId(inv.id)}
                              className="cursor-pointer hover:bg-emerald-950/4 transition-colors"
                            >
                              <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#093828]">
                                {inv.invoiceNumber}
                              </td>
                              <td className="py-3.5 px-4">
                                <p className="font-medium text-emerald-950">{inv.customerName}</p>
                                <p className="text-xs text-emerald-900/60">
                                  Bidhaa {inv.items.length}
                                  {inv.convertedSaleId ? ' · Imekamilishwa Mauzo' : ''}
                                </p>
                              </td>
                              <td className="py-3.5 px-4">
                                <InvoiceStatusIndicator status={inv.status} />
                              </td>
                              <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-emerald-900/75">
                                {inv.issueDate}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-emerald-950">
                                {formatTzs(inv.totalTzs)}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-900/80">
                                {formatTzs(balance)}
                              </td>
                              <td
                                className="py-3.5 px-5 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedInvoiceId(inv.id)}
                                    className="px-2.5 py-1 text-xs font-medium text-white bg-[#093828] rounded-md hover:bg-[#0D4B36] whitespace-nowrap"
                                  >
                                    {inv.convertedSaleId ? 'Tazama' : 'Ongeza / Kamilisha'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadInvoicePdf(inv)}
                                    className="px-2.5 py-1 text-xs font-medium text-[#093828] bg-white border border-emerald-900/20 rounded-md hover:bg-emerald-50 whitespace-nowrap"
                                  >
                                    PDF
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadInvoiceDocx(inv)}
                                    className="px-2.5 py-1 text-xs font-medium text-[#093828] bg-white border border-emerald-900/20 rounded-md hover:bg-emerald-50 whitespace-nowrap"
                                  >
                                    DOCX
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* MAUZO (CONFIRMED SALES + RECEIPTS + REPORTS) */}
          {activeView === 'sales' && (
            <section className="space-y-4" aria-label="Daftari la mauzo na risiti">
              <div className="glass-white rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-emerald-950/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                    <div className="relative w-full sm:max-w-xs">
                      <Search
                        className="w-4 h-4 text-emerald-900/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        aria-label="Tafuta mauzo"
                        value={saleSearch}
                        onChange={(e) => setSaleSearch(e.target.value)}
                        placeholder="Tafuta risiti, mnunuzi, M-Pesa..."
                        className="w-full pl-9 pr-3 py-1.5 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                      />
                    </div>

                    <div
                      className="flex items-center gap-1 p-1 bg-emerald-950/8 rounded-lg overflow-x-auto"
                      role="group"
                      aria-label="Chuja mauzo kwa hali ya malipo"
                    >
                      {(
                        [
                          { id: 'all', label: 'Yote' },
                          { id: 'paid', label: 'Imelipwa' },
                          { id: 'partial', label: 'Amelipa Sehemu' },
                          { id: 'pending', label: 'Mkopo' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setSaleFilter(tab.id)}
                          className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                            saleFilter === tab.id
                              ? 'bg-[#093828] text-white shadow-xs'
                              : 'text-emerald-950/75 hover:text-emerald-950'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleExportSalesPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] transition-colors whitespace-nowrap shrink-0"
                    >
                      <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pakua Ripoti PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportSalesDocx}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#093828] bg-white border border-emerald-900/25 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pakua Ripoti DOCX</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportSalesCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-950 bg-white border border-emerald-900/20 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>CSV</span>
                    </button>
                  </div>
                </div>

                {filteredSales.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <p className="text-sm font-medium text-emerald-950">
                      Hakuna mauzo yaliyorekodiwa kwa kichujio hiki
                    </p>
                    <button
                      type="button"
                      onClick={() => openOrderModal('sale')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36]"
                    >
                      <ReceiptText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Rekodi Mauzo Mapya</span>
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-emerald-950/10 bg-emerald-950/4 text-xs font-medium text-emerald-900/75">
                          <th className="py-3 px-5">Risiti #</th>
                          <th className="py-3 px-4">Mnunuzi</th>
                          <th className="py-3 px-4">Malipo</th>
                          <th className="py-3 px-4">Hali</th>
                          <th className="py-3 px-4">Tarehe</th>
                          <th className="py-3 px-4 text-right">Jumla (TZS)</th>
                          <th className="py-3 px-5 text-right">Pakua Risiti</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-950/8 text-sm">
                        {filteredSales.map((sale) => (
                          <tr
                            key={sale.id}
                            onClick={() => setSelectedSaleId(sale.id)}
                            className="cursor-pointer hover:bg-emerald-950/4 transition-colors"
                          >
                            <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#093828]">
                              {sale.receiptNumber}
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-emerald-950">{sale.customerName}</p>
                              <p className="text-xs text-emerald-900/60">
                                Bidhaa {sale.items.length}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-xs font-mono text-emerald-900/80">
                              {sale.paymentMethod}
                            </td>
                            <td className="py-3.5 px-4">
                              <SalePaymentIndicator status={sale.paymentStatus} />
                            </td>
                            <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-emerald-900/75">
                              {sale.saleDate}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-emerald-950">
                              {formatTzs(sale.totalTzs)}
                            </td>
                            <td
                              className="py-3.5 px-5 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDownloadSaleReceiptPdf(sale)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#093828] bg-white border border-emerald-900/20 rounded-md hover:bg-emerald-50 whitespace-nowrap"
                                >
                                  <Download className="w-3 h-3" aria-hidden="true" />
                                  <span>PDF</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadSaleReceiptDocx(sale)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#093828] bg-white border border-emerald-900/20 rounded-md hover:bg-emerald-50 whitespace-nowrap"
                                >
                                  <FileText className="w-3 h-3" aria-hidden="true" />
                                  <span>DOCX</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* WANUNUZI (CUSTOMERS) */}
          {activeView === 'customers' && (
            <section className="glass-white rounded-xl overflow-hidden" aria-label="Orodha ya wanunuzi">
              <div className="px-5 py-4 border-b border-emerald-950/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative w-full sm:max-w-xs">
                  <Search
                    className="w-4 h-4 text-emerald-900/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Tafuta mnunuzi"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Tafuta mnunuzi, duka, simu..."
                    className="w-full pl-9 pr-3 py-1.5 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddCustomerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sajili Mnunuzi</span>
                </button>
              </div>

              {filteredCustomers.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm font-medium text-emerald-950">Hakuna wanunuzi waliosajiliwa</p>
                  <p className="text-xs text-emerald-900/65">
                    Sajili wateja wako wa kudumu ili kuwapa ankara na risiti kwa haraka.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
                  {filteredCustomers.map((customer) => (
                    <div
                      key={customer.id}
                      className="border border-emerald-950/12 bg-white/80 rounded-xl p-4 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-emerald-950 truncate">{customer.name}</p>
                            {customer.phone && (
                              <p className="text-xs font-medium text-[#093828] font-mono mt-0.5">
                                {customer.phone}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomer(customer.id)}
                            aria-label={`Futa ${customer.name}`}
                            className="p-1 text-emerald-900/40 hover:text-red-600 rounded shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {(customer.company || customer.address || customer.email) && (
                          <p className="text-xs text-emerald-900/65 truncate pt-1">
                            {[customer.company, customer.address, customer.email]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-3 border-t border-emerald-950/10">
                        <button
                          type="button"
                          onClick={() => openOrderModal('invoice', customer.id)}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#093828] bg-white border border-emerald-900/20 rounded-lg hover:bg-emerald-50 whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Unda Ankara</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openOrderModal('sale', customer.id)}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] whitespace-nowrap"
                        >
                          <ReceiptText className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Uza Moja kwa Moja</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <AddStockModal
        isOpen={isAddStockOpen}
        isSubmitting={isSavingStock}
        onClose={() => setIsAddStockOpen(false)}
        onSubmit={handleAddStockItem}
      />

      <StockDetailDrawer
        item={selectedStockItem}
        sales={sales}
        onClose={() => setSelectedStockId(null)}
        onUpdateStock={handleUpdateStockItem}
        onDeleteStock={handleDeleteStockItem}
      />

      <NewOrderModal
        isOpen={orderModalOpen}
        initialMode={orderModalMode}
        isSubmitting={isSavingOrder}
        stockItems={stockItems}
        customers={customers}
        initialCustomerId={orderCustomerPresetId}
        onClose={() => setOrderModalOpen(false)}
        onCreateInvoice={handleCreateInvoice}
        onCreateSale={handleCreateSale}
      />

      <InvoiceDetailDrawer
        invoice={selectedInvoice}
        stockItems={stockItems}
        businessProfile={businessProfile}
        onClose={() => setSelectedInvoiceId(null)}
        onUpdateInvoice={handleUpdateInvoice}
        onCompleteToSale={handleCompleteInvoiceToSale}
        onDownloadPdf={handleDownloadInvoicePdf}
        onDownloadDocx={handleDownloadInvoiceDocx}
        onDeleteInvoice={handleDeleteInvoice}
      />

      <SaleDetailDrawer
        sale={selectedSale}
        businessProfile={businessProfile}
        onClose={() => setSelectedSaleId(null)}
        onDownloadReceiptPdf={handleDownloadSaleReceiptPdf}
        onDownloadReceiptDocx={handleDownloadSaleReceiptDocx}
        onDeleteSale={handleDeleteSale}
      />

      <AddCustomerModal
        isOpen={isAddCustomerOpen}
        isSubmitting={isSavingCustomer}
        onClose={() => setIsAddCustomerOpen(false)}
        onSubmit={handleAddCustomer}
      />

      <BusinessProfileModal
        isOpen={isBusinessModalOpen}
        profile={businessProfile}
        onClose={() => setIsBusinessModalOpen(false)}
        onSave={(updated) => {
          setBusinessProfile(updated);
          showToast('Taarifa za duka zimesasishwa');
        }}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 glass-forest text-white text-xs font-medium px-4 py-2.5 rounded-lg flex items-center gap-2 animate-glass-toast"
        >
          <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
