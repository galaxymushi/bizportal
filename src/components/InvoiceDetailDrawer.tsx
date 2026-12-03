import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileDown,
  FileText,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatTzs,
  type BusinessProfile,
  type InvoiceRecord,
  type InvoiceStatus,
  type StockItemRecord,
} from '../utils/inventoryMetrics';
import { InvoiceStatusIndicator } from './StockStatusIndicator';

interface InvoiceDetailDrawerProps {
  invoice: InvoiceRecord | null;
  stockItems: StockItemRecord[];
  businessProfile: BusinessProfile;
  onClose: () => void;
  onUpdateInvoice: (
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
  ) => Promise<void>;
  onCompleteToSale: (invoiceId: number, paymentMethod: string) => Promise<void>;
  onDownloadPdf: (invoice: InvoiceRecord) => void;
  onDownloadDocx: (invoice: InvoiceRecord) => Promise<void>;
  onDeleteInvoice: (invoiceId: number) => Promise<void>;
}

const PAYMENT_METHODS = ['Taslimu', 'M-Pesa', 'Tigo Pesa', 'Airtel Money', 'Benki (CRDB/NMB)'];

export function InvoiceDetailDrawer({
  invoice,
  stockItems,
  businessProfile,
  onClose,
  onUpdateInvoice,
  onCompleteToSale,
  onDownloadPdf,
  onDownloadDocx,
  onDeleteInvoice,
}: InvoiceDetailDrawerProps) {
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [addStockId, setAddStockId] = useState<string>('');
  const [addQty, setAddQty] = useState('1');
  const [paymentDraft, setPaymentDraft] = useState('');
  const [completeMethod, setCompleteMethod] = useState('M-Pesa');
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!invoice) return;
    setActionError(null);
    setPaymentDraft('');
    if (stockItems.length > 0 && !addStockId) {
      setAddStockId(String(stockItems[0].id));
    }
  }, [invoice, stockItems, addStockId]);

  useEffect(() => {
    if (!invoice) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const isEditable = !invoice.convertedSaleId;
  const taxPct = (invoice.taxRateBps / 100).toFixed(1).replace(/\.0$/, '');
  const balanceTzs = Math.max(0, invoice.totalTzs - invoice.amountPaidTzs);

  const mapCurrentLines = () =>
    invoice.items.map((l) => ({
      stockItemId: l.stockItemId,
      itemName: l.itemName,
      sku: l.sku,
      quantity: l.quantity,
      unitPriceTzs: l.unitPriceTzs,
    }));

  const handleAddProductToInvoice = async () => {
    const stock = stockItems.find((s) => s.id === Number(addStockId));
    const qty = Math.max(1, Math.round(Number(addQty) || 1));
    if (!stock) return;

    setIsBusy(true);
    setActionError(null);
    try {
      const currentLines = mapCurrentLines();
      const existingIdx = currentLines.findIndex((l) => l.stockItemId === stock.id);
      if (existingIdx >= 0) {
        currentLines[existingIdx] = {
          ...currentLines[existingIdx],
          quantity: currentLines[existingIdx].quantity + qty,
        };
      } else {
        currentLines.push({
          stockItemId: stock.id,
          itemName: stock.name,
          sku: stock.sku,
          quantity: qty,
          unitPriceTzs: stock.unitPriceTzs,
        });
      }
      await onUpdateInvoice(invoice.id, { lines: currentLines });
      setAddQty('1');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Imeshindwa kuongeza bidhaa.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAdjustLineQty = async (index: number, delta: number) => {
    const currentLines = mapCurrentLines();
    const target = currentLines[index];
    if (!target) return;

    const nextQty = target.quantity + delta;
    if (nextQty <= 0 && currentLines.length <= 1) {
      setActionError('Ankara lazima iwe na angalau bidhaa moja.');
      return;
    }

    const updatedLines =
      nextQty <= 0
        ? currentLines.filter((_, i) => i !== index)
        : currentLines.map((l, i) => (i === index ? { ...l, quantity: nextQty } : l));

    setIsBusy(true);
    setActionError(null);
    try {
      await onUpdateInvoice(invoice.id, { lines: updatedLines });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Imeshindwa kubadili idadi.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRecordPayment = async () => {
    const addAmount = Math.round(Number(paymentDraft) || 0);
    if (addAmount <= 0) {
      setActionError('Weka kiasi halali cha malipo (TZS).');
      return;
    }
    setIsBusy(true);
    setActionError(null);
    try {
      const nextPaid = Math.min(invoice.totalTzs, invoice.amountPaidTzs + addAmount);
      await onUpdateInvoice(invoice.id, { amountPaidTzs: nextPaid });
      setPaymentDraft('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Imeshindwa kurekodi malipo.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleFinalizeSale = async () => {
    setIsBusy(true);
    setActionError(null);
    try {
      await onCompleteToSale(invoice.id, completeMethod);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Imeshindwa kukamilisha ankara kuwa mauzo.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#031610]/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-drawer-title"
    >
      <div className="w-full max-w-2xl bg-white/96 backdrop-blur-2xl h-full border-l border-white/80 shadow-[-16px_0_48px_rgba(2,18,12,0.35)] flex flex-col animate-glass-drawer">
        <div className="flex items-start justify-between gap-4 px-6 py-5 bg-[#07291E] text-white border-b border-white/15">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-emerald-100/75 mb-1 font-mono">
              <span>{invoice.invoiceNumber}</span>
              <span aria-hidden="true">·</span>
              <span>Imetolewa {invoice.issueDate}</span>
            </div>
            <h2 id="invoice-drawer-title" className="text-lg font-semibold text-white truncate">
              {invoice.customerName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Funga muonekano wa ankara"
            className="p-2 text-emerald-100/80 hover:text-white rounded-md hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {actionError && (
            <div role="alert" className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {actionError}
            </div>
          )}

          {/* Action bar: status + PDF / DOCX downloads */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-emerald-950/10">
            <div className="flex items-center gap-3">
              <InvoiceStatusIndicator status={invoice.status} />
              {isEditable && (
                <select
                  aria-label="Badili hali ya ankara"
                  value={invoice.status}
                  disabled={isBusy}
                  onChange={(e) =>
                    onUpdateInvoice(invoice.id, { status: e.target.value as InvoiceStatus })
                  }
                  className="px-2.5 py-1 text-xs font-medium bg-white border border-emerald-900/20 rounded-md text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                >
                  <option value="open">Bado Ananunua</option>
                  <option value="pending">Inasubiri Malipo</option>
                  <option value="partial">Amelipa Sehemu</option>
                  <option value="paid">Imelipwa</option>
                </select>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDownloadPdf(invoice)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] transition-colors whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pakua Ankara PDF</span>
              </button>
              <button
                type="button"
                disabled={isExportingDocx}
                onClick={async () => {
                  setIsExportingDocx(true);
                  try {
                    await onDownloadDocx(invoice);
                  } finally {
                    setIsExportingDocx(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#093828] bg-white border border-emerald-900/25 rounded-lg hover:bg-emerald-50 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isExportingDocx ? 'Inatengeneza...' : 'Pakua Ankara DOCX'}</span>
              </button>
            </div>
          </div>

          {/* Unfinished-purchase editor: add more items + record partial payments */}
          {isEditable ? (
            <div className="space-y-3">
              <div className="border border-emerald-950/15 bg-emerald-950/4 rounded-xl p-3.5 space-y-2">
                <p className="text-xs font-semibold text-emerald-950">
                  Ongeza Bidhaa Kwenye Ankara
                </p>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <select
                    aria-label="Chagua bidhaa ya kuongeza"
                    value={addStockId}
                    onChange={(e) => setAddStockId(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                  >
                    {stockItems.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} — {formatTzs(s.unitPriceTzs)}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      aria-label="Idadi ya kuongeza"
                      value={addQty}
                      onChange={(e) => setAddQty(e.target.value)}
                      className="w-20 px-2.5 py-2 text-xs font-mono tabular-nums bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                    />
                    <button
                      type="button"
                      disabled={isBusy || stockItems.length === 0}
                      onClick={handleAddProductToInvoice}
                      className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] disabled:opacity-50 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ongeza</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="border border-emerald-950/15 bg-emerald-950/4 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-xs font-semibold text-emerald-950">
                  Pokea Malipo / Kianzio (Salio: {formatTzs(balanceTzs)})
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="Kiasi cha TZS..."
                    aria-label="Kiasi cha malipo TZS"
                    value={paymentDraft}
                    onChange={(e) => setPaymentDraft(e.target.value)}
                    className="w-40 px-3 py-2 text-xs font-mono tabular-nums bg-white border border-emerald-900/20 rounded-lg text-emerald-950"
                  />
                  <button
                    type="button"
                    disabled={isBusy || balanceTzs === 0}
                    onClick={handleRecordPayment}
                    className="px-3.5 py-2 text-xs font-medium text-[#093828] bg-white border border-emerald-900/25 rounded-lg hover:bg-emerald-50 disabled:opacity-50 whitespace-nowrap"
                  >
                    Pokea Malipo
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="px-4 py-3 text-xs text-[#0B4F37] bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ankara hii tayari imekamilishwa kuwa Mauzo rasmi na bidhaa zimekatwa stoo.</span>
            </div>
          )}

          {/* Printable Ankara Preview */}
          <div className="border border-emerald-950/12 rounded-xl bg-white p-5 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:justify-between gap-4 pb-4 border-b border-emerald-950/10">
              <div>
                <p className="text-xs font-semibold text-emerald-900/60">Muuzaji</p>
                <p className="text-sm font-semibold text-emerald-950 mt-0.5">{businessProfile.name}</p>
                {businessProfile.address && (
                  <p className="text-xs text-emerald-900/70">{businessProfile.address}</p>
                )}
                <p className="text-xs text-emerald-900/70">
                  {[businessProfile.phone, businessProfile.tin ? `TIN: ${businessProfile.tin}` : '']
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-semibold text-emerald-900/60">Mnunuzi</p>
                <p className="text-sm font-semibold text-emerald-950 mt-0.5">{invoice.customerName}</p>
                {invoice.customerEmail && (
                  <p className="text-xs text-emerald-900/70">{invoice.customerEmail}</p>
                )}
                {invoice.customerAddress && (
                  <p className="text-xs text-emerald-900/70">{invoice.customerAddress}</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-emerald-900/70 font-mono tabular-nums">
              <span>Namba: {invoice.invoiceNumber}</span>
              <span>Mwisho wa Malipo: {invoice.dueDate}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-emerald-950/15 text-emerald-900/70">
                    <th className="py-2 pr-2 font-medium">Bidhaa</th>
                    <th className="py-2 px-2 text-right font-medium">Idadi</th>
                    <th className="py-2 px-2 text-right font-medium">Bei</th>
                    <th className="py-2 pl-2 text-right font-medium">Jumla</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/8">
                  {invoice.items.map((line, index) => (
                    <tr key={line.id ?? `${line.itemName}-${index}`}>
                      <td className="py-2.5 pr-2">
                        <p className="font-medium text-emerald-950">{line.itemName}</p>
                        {line.sku && (
                          <p className="text-[11px] font-mono text-emerald-900/55">{line.sku}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-950">
                        {isEditable ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              aria-label={`Punguza idadi ya ${line.itemName}`}
                              onClick={() => handleAdjustLineQty(index, -1)}
                              className="p-0.5 rounded border border-emerald-900/20 hover:bg-emerald-50"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="min-w-[20px] text-center">{line.quantity}</span>
                            <button
                              type="button"
                              disabled={isBusy}
                              aria-label={`Ongeza idadi ya ${line.itemName}`}
                              onClick={() => handleAdjustLineQty(index, 1)}
                              className="p-0.5 rounded border border-emerald-900/20 hover:bg-emerald-50"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          line.quantity
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-900/75">
                        {formatTzs(line.unitPriceTzs)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono tabular-nums font-medium text-emerald-950">
                        {formatTzs(line.lineTotalTzs)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-emerald-950/10 space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between text-emerald-900/75">
                <span>Jumla Ndogo</span>
                <span>{formatTzs(invoice.subtotalTzs)}</span>
              </div>
              {invoice.discountTzs > 0 && (
                <div className="flex justify-between text-emerald-900/75">
                  <span>Punguzo</span>
                  <span>-{formatTzs(invoice.discountTzs)}</span>
                </div>
              )}
              <div className="flex justify-between text-emerald-900/75">
                <span>Kodi ({taxPct}%)</span>
                <span>{formatTzs(invoice.taxTzs)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-emerald-950/15 text-sm font-semibold text-[#093828]">
                <span>Jumla ya Ankara</span>
                <span>{formatTzs(invoice.totalTzs)}</span>
              </div>
              <div className="flex justify-between text-emerald-900/80">
                <span>Kilicholipwa</span>
                <span>{formatTzs(invoice.amountPaidTzs)}</span>
              </div>
              <div className="flex justify-between font-semibold text-emerald-950">
                <span>Salio Linalodaiwa</span>
                <span>{formatTzs(balanceTzs)}</span>
              </div>
            </div>

            {invoice.notes && (
              <div className="pt-3 border-t border-emerald-950/10 text-xs text-emerald-900/75">
                <p className="font-semibold text-emerald-950 mb-0.5">Maelezo</p>
                <p>{invoice.notes}</p>
              </div>
            )}
          </div>

          {/* Convert open/pending invoice into a finalized Sale */}
          {isEditable && (
            <div className="glass-forest text-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-white">Mnunuzi Amemaliza Kununua?</p>
                <p className="text-[11px] text-emerald-100/75 mt-0.5">
                  Hatua hii itakata bidhaa stoo na kuhamishia oda hii kwenye orodha ya Mauzo.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label="Chagua njia ya malipo kukamilisha"
                  value={completeMethod}
                  onChange={(e) => setCompleteMethod(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-white text-emerald-950 rounded-lg"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleFinalizeSale}
                  className="px-3.5 py-1.5 text-xs font-semibold text-[#06231A] bg-white rounded-lg hover:bg-emerald-50 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {isBusy ? 'Inakamilisha...' : 'Kamilisha Kuwa Mauzo'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-emerald-950/10 flex items-center justify-between bg-white/80">
          <button
            type="button"
            onClick={() => onDeleteInvoice(invoice.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Futa Ankara</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-emerald-950 bg-emerald-950/10 rounded-lg hover:bg-emerald-950/15 transition-colors whitespace-nowrap"
          >
            Funga
          </button>
        </div>
      </div>
    </div>
  );
}
