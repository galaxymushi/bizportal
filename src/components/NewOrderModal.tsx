import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react';
import {
  calculateTotalsTzs,
  formatTzs,
  validateOrderLinesInput,
  type CustomerRecord,
  type InvoiceStatus,
  type PaymentStatus,
  type StockItemRecord,
} from '../utils/inventoryMetrics';

export type OrderModalMode = 'invoice' | 'sale';

export interface CreateInvoicePayload {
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
  lines: Array<{
    stockItemId: number | null;
    itemName: string;
    sku: string;
    quantity: number;
    unitPriceTzs: number;
  }>;
}

export interface CreateSalePayload {
  customerId: number | null;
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
  lines: Array<{
    stockItemId: number | null;
    itemName: string;
    sku: string;
    quantity: number;
    unitPriceTzs: number;
  }>;
}

interface NewOrderModalProps {
  isOpen: boolean;
  initialMode: OrderModalMode;
  isSubmitting: boolean;
  stockItems: StockItemRecord[];
  customers: CustomerRecord[];
  initialCustomerId?: number | null;
  onClose: () => void;
  onCreateInvoice: (payload: CreateInvoicePayload) => Promise<void>;
  onCreateSale: (payload: CreateSalePayload) => Promise<void>;
}

interface DraftLine {
  key: number;
  stockItemId: number | null;
  itemName: string;
  sku: string;
  quantity: string;
  unitPriceTzs: string;
}

const PAYMENT_METHODS = [
  'Taslimu',
  'M-Pesa',
  'Tigo Pesa',
  'Airtel Money',
  'HaloPesa',
  'Benki (CRDB/NMB)',
  'Mkopo',
];

export function NewOrderModal({
  isOpen,
  initialMode,
  isSubmitting,
  stockItems,
  customers,
  initialCustomerId = null,
  onClose,
  onCreateInvoice,
  onCreateSale,
}: NewOrderModalProps) {
  const availableStock = useMemo(
    () => stockItems.filter((item) => item.quantityOnHand > 0),
    [stockItems]
  );

  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);

  const [mode, setMode] = useState<OrderModalMode>(initialMode);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('custom');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(nextWeek);
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus>('open');
  const [paymentMethod, setPaymentMethod] = useState('Taslimu');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('paid');
  const [taxRatePct, setTaxRatePct] = useState('0');
  const [discountTzs, setDiscountTzs] = useState('0');
  const [amountPaidInput, setAmountPaidInput] = useState('0');
  const [notes, setNotes] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrors({});
      setSubmitError(null);
      setShowAdvanced(false);
      setInvoiceStatus('open');
      setPaymentStatus('paid');
      setAmountPaidInput('0');
      setTaxRatePct('0');
      setDiscountTzs('0');
      setNotes('');
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;

    if (initialCustomerId) {
      const match = customers.find((c) => c.id === initialCustomerId);
      if (match) {
        setSelectedCustomerId(String(match.id));
        setCustomerName(match.company ? `${match.name} — ${match.company}` : match.name);
        setCustomerPhone(match.phone);
        setCustomerEmail(match.email);
        setCustomerAddress(match.address);
      }
    } else if (customers.length > 0 && !customerName) {
      const first = customers[0];
      setSelectedCustomerId(String(first.id));
      setCustomerName(first.company ? `${first.name} — ${first.company}` : first.name);
      setCustomerPhone(first.phone);
      setCustomerEmail(first.email);
      setCustomerAddress(first.address);
    }

    if (lines.length === 0 && (availableStock.length > 0 || stockItems.length > 0)) {
      const firstItem = availableStock[0] ?? stockItems[0];
      setLines([
        {
          key: Date.now(),
          stockItemId: firstItem.id,
          itemName: firstItem.name,
          sku: firstItem.sku,
          quantity: '1',
          unitPriceTzs: String(firstItem.unitPriceTzs),
        },
      ]);
    }
  }, [isOpen, initialCustomerId, customers, availableStock, stockItems, customerName, lines.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const parsedLines = useMemo(
    () =>
      lines.map((l) => ({
        stockItemId: l.stockItemId,
        itemName: l.itemName,
        sku: l.sku,
        quantity: Number(l.quantity) || 0,
        unitPriceTzs: Math.max(0, Math.round(Number(l.unitPriceTzs) || 0)),
      })),
    [lines]
  );

  const totals = useMemo(() => {
    const bps = Math.round((Number(taxRatePct) || 0) * 100);
    const discount = Math.max(0, Math.round(Number(discountTzs) || 0));
    return calculateTotalsTzs(parsedLines, bps, discount);
  }, [parsedLines, taxRatePct, discountTzs]);

  if (!isOpen) return null;

  const handleSelectCustomer = (value: string) => {
    setSelectedCustomerId(value);
    if (value === 'custom') {
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setCustomerAddress('');
      return;
    }
    const found = customers.find((c) => c.id === Number(value));
    if (found) {
      setCustomerName(found.company ? `${found.name} — ${found.company}` : found.name);
      setCustomerPhone(found.phone);
      setCustomerEmail(found.email);
      setCustomerAddress(found.address);
    }
  };

  const handleAddLine = () => {
    const defaultItem = availableStock[0] ?? stockItems[0];
    setLines((prev) => [
      ...prev,
      {
        key: Date.now() + prev.length + 1,
        stockItemId: defaultItem?.id ?? null,
        itemName: defaultItem?.name ?? '',
        sku: defaultItem?.sku ?? '',
        quantity: '1',
        unitPriceTzs: defaultItem ? String(defaultItem.unitPriceTzs) : '0',
      },
    ]);
  };

  const handleChangeStockLine = (key: number, stockIdStr: string) => {
    const stock = stockItems.find((s) => s.id === Number(stockIdStr));
    if (!stock) return;
    setLines((prev) =>
      prev.map((l) =>
        l.key === key
          ? {
              ...l,
              stockItemId: stock.id,
              itemName: stock.name,
              sku: stock.sku,
              unitPriceTzs: String(stock.unitPriceTzs),
            }
          : l
      )
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = validateOrderLinesInput({
      customerName,
      issueDate,
      dueDate,
      lines: parsedLines,
      stockItems,
      enforceStockLimit: mode === 'sale',
    });
    setErrors(validation);
    setSubmitError(null);

    if (Object.keys(validation).length > 0) {
      return;
    }

    const customerId =
      selectedCustomerId && selectedCustomerId !== 'custom' ? Number(selectedCustomerId) : null;
    const taxRateBps = Math.max(0, Math.round((Number(taxRatePct) || 0) * 100));
    const discount = Math.max(0, Math.round(Number(discountTzs) || 0));
    const enteredPaid = Math.max(0, Math.round(Number(amountPaidInput) || 0));

    try {
      if (mode === 'invoice') {
        const amountPaidTzs =
          invoiceStatus === 'paid' ? totals.totalTzs : Math.min(enteredPaid, totals.totalTzs);
        const resolvedAddress =
          customerAddress.trim() || (customerPhone.trim() ? `Simu: ${customerPhone.trim()}` : '');
        await onCreateInvoice({
          customerId,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerAddress: resolvedAddress,
          issueDate: issueDate.trim(),
          dueDate: dueDate.trim(),
          status: invoiceStatus,
          taxRateBps,
          discountTzs: discount,
          amountPaidTzs,
          notes: notes.trim(),
          lines: parsedLines,
        });
      } else {
        const amountPaidTzs =
          paymentStatus === 'paid'
            ? totals.totalTzs
            : paymentStatus === 'pending'
              ? 0
              : Math.min(enteredPaid, totals.totalTzs);
        await onCreateSale({
          customerId,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          customerAddress: customerAddress.trim(),
          saleDate: issueDate.trim(),
          paymentMethod,
          paymentStatus,
          amountPaidTzs,
          taxRateBps,
          discountTzs: discount,
          notes: notes.trim(),
          lines: parsedLines,
        });
      }

      setLines([]);
      setErrors({});
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : mode === 'invoice'
            ? 'Imeshindwa kuunda ankara.'
            : 'Imeshindwa kurekodi mauzo.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#031610]/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-order-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-white/95 backdrop-blur-2xl border border-white/80 rounded-xl shadow-[0_24px_60px_rgba(2,18,12,0.45)] overflow-hidden animate-glass-modal">
        <div className="flex items-center justify-between px-6 py-4 bg-[#07291E] text-white border-b border-white/15 shrink-0">
          <h2 id="new-order-modal-title" className="text-base font-semibold">
            {mode === 'invoice' ? 'Unda Ankara Haraka' : 'Rekodi Mauzo Haraka'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Funga dirisha"
            className="p-1.5 text-emerald-100/80 hover:text-white rounded-md hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Segmented Mode Switcher: Ankara vs Mauzo */}
          <div
            className="grid grid-cols-2 gap-1 p-1 bg-emerald-950/8 rounded-lg"
            role="group"
            aria-label="Chagua aina ya muamala"
          >
            <button
              type="button"
              onClick={() => setMode('invoice')}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'invoice'
                  ? 'bg-[#093828] text-white shadow-xs'
                  : 'text-emerald-950/75 hover:text-emerald-950'
              }`}
            >
              Ankara (Bado Ananunua)
            </button>
            <button
              type="button"
              onClick={() => setMode('sale')}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'sale'
                  ? 'bg-[#093828] text-white shadow-xs'
                  : 'text-emerald-950/75 hover:text-emerald-950'
              }`}
            >
              Mauzo ya Moja kwa Moja
            </button>
          </div>

          {submitError && (
            <div role="alert" className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
              {submitError}
            </div>
          )}

          {/* Fast Buyer Inputs: Saved picker + Name + Phone only */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="order-customer-select" className="block text-xs font-medium text-emerald-950 mb-1">
                Chagua mnunuzi
              </label>
              <select
                id="order-customer-select"
                value={selectedCustomerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              >
                {customers.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name} {c.phone ? `(${c.phone})` : ''}
                  </option>
                ))}
                <option value="custom">Mteja mpya / wa dukani...</option>
              </select>
            </div>

            <div>
              <label htmlFor="order-customer-name" className="block text-xs font-medium text-emerald-950 mb-1">
                Jina la mnunuzi
              </label>
              <input
                id="order-customer-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Jina la mteja"
                className="w-full px-3 py-2 text-xs bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
              {errors.customerName && (
                <p className="mt-1 text-xs text-red-600">{errors.customerName}</p>
              )}
            </div>

            <div>
              <label htmlFor="order-customer-phone" className="block text-xs font-medium text-emerald-950 mb-1">
                Namba ya simu (Hiari)
              </label>
              <input
                id="order-customer-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="07XX XXX XXX"
                className="w-full px-3 py-2 text-xs bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
            </div>
          </div>

          {/* Product Lines */}
          <div className="border-t border-emerald-950/10 pt-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-emerald-950">
                {mode === 'invoice' ? 'Bidhaa za Ankara' : 'Bidhaa Zinazouzwa'}
              </p>
              <button
                type="button"
                onClick={handleAddLine}
                disabled={stockItems.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#093828] bg-emerald-950/8 rounded-md hover:bg-emerald-950/14 disabled:opacity-50 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ongeza Bidhaa</span>
              </button>
            </div>

            {errors.lines && <p className="text-xs text-red-600">{errors.lines}</p>}

            <div className="space-y-2">
              {lines.map((line) => {
                const matchedStock = stockItems.find((s) => s.id === line.stockItemId);
                return (
                  <div
                    key={line.key}
                    className="grid grid-cols-12 gap-2 items-center bg-emerald-950/4 p-2 rounded-lg"
                  >
                    <div className="col-span-12 sm:col-span-6">
                      <select
                        aria-label="Chagua bidhaa"
                        value={line.stockItemId ?? ''}
                        onChange={(e) => handleChangeStockLine(line.key, e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-900/20 rounded-md text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                      >
                        {stockItems.map((s) => (
                          <option
                            key={s.id}
                            value={s.id}
                            disabled={mode === 'sale' && s.quantityOnHand <= 0}
                          >
                            {s.name} ({s.quantityOnHand} {s.unitLabel})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <input
                        type="number"
                        min="1"
                        max={mode === 'sale' && matchedStock ? Math.max(1, matchedStock.quantityOnHand) : undefined}
                        step="1"
                        aria-label="Idadi"
                        value={line.quantity}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((item) =>
                              item.key === line.key ? { ...item, quantity: e.target.value } : item
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-emerald-900/20 rounded-md text-emerald-950"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <input
                        type="number"
                        min="0"
                        step="100"
                        aria-label="Bei ya kimoja TZS"
                        value={line.unitPriceTzs}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((item) =>
                              item.key === line.key
                                ? { ...item, unitPriceTzs: e.target.value }
                                : item
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-emerald-900/20 rounded-md text-emerald-950"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) => prev.filter((item) => item.key !== line.key))
                        }
                        disabled={lines.length === 1}
                        aria-label="Ondoa bidhaa hii"
                        className="p-1.5 text-emerald-900/50 hover:text-red-600 disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Essential Payment Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-emerald-950/10">
            {mode === 'sale' && (
              <div>
                <label htmlFor="sale-method-select" className="block text-xs font-medium text-emerald-950 mb-1">
                  Njia ya malipo
                </label>
                <select
                  id="sale-method-select"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="order-status-select" className="block text-xs font-medium text-emerald-950 mb-1">
                {mode === 'invoice' ? 'Hali ya ankara' : 'Hali ya malipo'}
              </label>
              {mode === 'invoice' ? (
                <select
                  id="order-status-select"
                  value={invoiceStatus}
                  onChange={(e) => setInvoiceStatus(e.target.value as InvoiceStatus)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                >
                  <option value="open">Bado Ananunua</option>
                  <option value="pending">Inasubiri Malipo</option>
                  <option value="partial">Amelipa Sehemu</option>
                  <option value="paid">Imelipwa Kamili</option>
                </select>
              ) : (
                <select
                  id="order-status-select"
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                >
                  <option value="paid">Imelipwa Kamili</option>
                  <option value="partial">Amelipa Sehemu</option>
                  <option value="pending">Mkopo / Inasubiri</option>
                </select>
              )}
            </div>

            <div className={mode === 'invoice' ? 'sm:col-span-2' : ''}>
              <label htmlFor="order-paid-input" className="block text-xs font-medium text-emerald-950 mb-1">
                Kianzio / Kilicholipwa (TZS)
              </label>
              <input
                id="order-paid-input"
                type="number"
                min="0"
                step="500"
                value={
                  (mode === 'invoice' && invoiceStatus === 'paid') ||
                  (mode === 'sale' && paymentStatus === 'paid')
                    ? String(totals.totalTzs)
                    : amountPaidInput
                }
                disabled={
                  (mode === 'invoice' && invoiceStatus === 'paid') ||
                  (mode === 'sale' && paymentStatus === 'paid')
                }
                onChange={(e) => setAmountPaidInput(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-emerald-900/20 rounded-lg text-emerald-950 disabled:bg-emerald-950/5"
              />
            </div>
          </div>

          {/* Optional Advanced Fields (Tucked away for speed) */}
          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#093828] hover:underline"
            >
              {showAdvanced ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {showAdvanced
                  ? 'Ficha chaguo la ziada'
                  : 'Chaguo la ziada (Punguzo, VAT, Tarehe, Anwani)'}
              </span>
            </button>

            {showAdvanced && (
              <div className="mt-3 p-3.5 bg-emerald-950/4 border border-emerald-950/10 rounded-xl space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label htmlFor="order-issue-date" className="block text-xs font-medium text-emerald-950 mb-1">
                      Tarehe
                    </label>
                    <input
                      id="order-issue-date"
                      type="date"
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                    />
                  </div>
                  {mode === 'invoice' && (
                    <div>
                      <label htmlFor="order-due-date" className="block text-xs font-medium text-emerald-950 mb-1">
                        Mwisho wa Malipo
                      </label>
                      <input
                        id="order-due-date"
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="order-discount-input" className="block text-xs font-medium text-emerald-950 mb-1">
                      Punguzo (TZS)
                    </label>
                    <input
                      id="order-discount-input"
                      type="number"
                      min="0"
                      step="500"
                      value={discountTzs}
                      onChange={(e) => setDiscountTzs(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                    />
                  </div>
                  <div>
                    <label htmlFor="order-tax-input" className="block text-xs font-medium text-emerald-950 mb-1">
                      Kodi / VAT (%)
                    </label>
                    <input
                      id="order-tax-input"
                      type="number"
                      min="0"
                      step="0.5"
                      value={taxRatePct}
                      onChange={(e) => setTaxRatePct(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="order-address-input" className="block text-xs font-medium text-emerald-950 mb-1">
                      Mahali / Anwani (Hiari)
                    </label>
                    <input
                      id="order-address-input"
                      type="text"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="Mtaa, Wilaya"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                    />
                  </div>
                  <div>
                    <label htmlFor="order-notes-input" className="block text-xs font-medium text-emerald-950 mb-1">
                      Maelezo mafupi (Hiari)
                    </label>
                    <input
                      id="order-notes-input"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Maelezo ya ziada..."
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="glass-forest text-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="text-xs font-mono tabular-nums text-emerald-100/80 space-x-3">
              <span>Jumla Ndogo: {formatTzs(totals.subtotalTzs)}</span>
              {totals.taxTzs > 0 && (
                <>
                  <span>·</span>
                  <span>Kodi: {formatTzs(totals.taxTzs)}</span>
                </>
              )}
            </div>
            <div className="text-base font-semibold font-mono tabular-nums">
              Jumla Kuu: {formatTzs(totals.totalTzs)}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-emerald-950/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-emerald-900 bg-white border border-emerald-900/20 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap"
            >
              Ghairi
            </button>
            <button
              type="submit"
              disabled={isSubmitting || stockItems.length === 0}
              className="px-4 py-2 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isSubmitting
                ? 'Inahifadhi...'
                : mode === 'invoice'
                  ? 'Hifadhi Ankara'
                  : 'Kamilisha Mauzo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
