import { useEffect, useState, type FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  formatTzs,
  getStockStatus,
  type SaleRecord,
  type StockItemRecord,
} from '../utils/inventoryMetrics';
import { StockStatusIndicator } from './StockStatusIndicator';

interface StockDetailDrawerProps {
  item: StockItemRecord | null;
  sales: SaleRecord[];
  onClose: () => void;
  onUpdateStock: (
    stockId: number,
    updates: { quantityOnHand?: number; unitPriceTzs?: number; reorderLevel?: number }
  ) => Promise<void>;
  onDeleteStock: (stockId: number) => Promise<void>;
}

export function StockDetailDrawer({
  item,
  sales,
  onClose,
  onUpdateStock,
  onDeleteStock,
}: StockDetailDrawerProps) {
  const [qtyDraft, setQtyDraft] = useState('0');
  const [priceDraft, setPriceDraft] = useState('0');
  const [reorderDraft, setReorderDraft] = useState('0');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (item) {
      setQtyDraft(String(item.quantityOnHand));
      setPriceDraft(String(item.unitPriceTzs));
      setReorderDraft(String(item.reorderLevel));
      setError(null);
    }
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  const status = getStockStatus(item);
  const relatedSales = sales.filter((sale) =>
    sale.items.some((line) => line.stockItemId === item.id)
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const qty = Number(qtyDraft);
    const price = Number(priceDraft);
    const reorder = Number(reorderDraft);

    if (!Number.isInteger(qty) || qty < 0) {
      setError('Idadi ya stoo lazima iwe namba kamili isiyo hasi.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setError('Bei ya kuuza (TZS) si sahihi.');
      return;
    }
    if (!Number.isInteger(reorder) || reorder < 0) {
      setError('Kiwango cha tahadhari lazima kiwe namba kamili.');
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await onUpdateStock(item.id, {
        quantityOnHand: qty,
        unitPriceTzs: Math.round(price),
        reorderLevel: reorder,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#031610]/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-drawer-title"
    >
      <div className="w-full max-w-lg bg-white/95 backdrop-blur-2xl h-full border-l border-white/80 shadow-[-16px_0_48px_rgba(2,18,12,0.35)] flex flex-col animate-glass-drawer">
        <div className="flex items-start justify-between gap-4 px-6 py-5 bg-[#07291E] text-white border-b border-white/15">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-emerald-100/75 mb-1 font-mono">
              <span>{item.sku}</span>
              <span aria-hidden="true">·</span>
              <span>{item.category}</span>
            </div>
            <h2 id="stock-drawer-title" className="text-lg font-semibold text-white truncate">
              {item.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Funga maelezo ya bidhaa"
            className="p-2 text-emerald-100/80 hover:text-white rounded-md hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <StockStatusIndicator status={status} />
            <span className="text-xs font-mono tabular-nums text-emerald-900/75">
              Thamani Stoo: {formatTzs(item.quantityOnHand * item.unitPriceTzs)}
            </span>
          </div>

          {item.notes && (
            <p className="text-sm text-emerald-950/75 leading-relaxed">{item.notes}</p>
          )}

          <div className="border-t border-emerald-950/10 pt-5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-xs font-semibold text-emerald-950">Ongeza Stoo Haraka</p>
              <div className="flex items-center gap-2">
                {[5, 10, 25].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => onUpdateStock(item.id, { quantityOnHand: item.quantityOnHand + delta })}
                    className="px-2.5 py-1 text-xs font-mono font-medium text-[#093828] bg-emerald-950/8 rounded-md hover:bg-emerald-950/15 transition-colors whitespace-nowrap"
                  >
                    +{delta} {item.unitLabel}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-3 pt-2">
              {error && <p className="text-xs text-red-600">{error}</p>}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="drawer-stock-qty" className="block text-xs font-medium text-emerald-950 mb-1">
                    Zilizopo ({item.unitLabel})
                  </label>
                  <input
                    id="drawer-stock-qty"
                    type="number"
                    min="0"
                    step="1"
                    value={qtyDraft}
                    onChange={(e) => setQtyDraft(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                  />
                </div>
                <div>
                  <label htmlFor="drawer-stock-price" className="block text-xs font-medium text-emerald-950 mb-1">
                    Bei (TZS)
                  </label>
                  <input
                    id="drawer-stock-price"
                    type="number"
                    min="0"
                    step="100"
                    value={priceDraft}
                    onChange={(e) => setPriceDraft(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                  />
                </div>
                <div>
                  <label htmlFor="drawer-stock-reorder" className="block text-xs font-medium text-emerald-950 mb-1">
                    Kiwango cha Tahadhari
                  </label>
                  <input
                    id="drawer-stock-reorder"
                    type="number"
                    min="0"
                    step="1"
                    value={reorderDraft}
                    onChange={(e) => setReorderDraft(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {isSaving ? 'Inasasisha...' : 'Sasisha Taarifa za Stoo'}
              </button>
            </form>
          </div>

          <div className="border-t border-emerald-950/10 pt-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-emerald-950">Mauzo ya Hivi Karibuni ya Bidhaa Hii</h3>
            {relatedSales.length === 0 ? (
              <p className="text-xs text-emerald-900/60">Bado hakuna mauzo yaliyokamilika kwa bidhaa hii.</p>
            ) : (
              <ul className="divide-y divide-emerald-950/10 border border-emerald-950/12 rounded-lg bg-white/75">
                {relatedSales.map((sale) => {
                  const matchedLine = sale.items.find((l) => l.stockItemId === item.id);
                  return (
                    <li key={sale.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-medium text-emerald-950 font-mono">{sale.receiptNumber}</p>
                        <p className="text-emerald-900/65">{sale.customerName}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="text-emerald-950 font-medium">
                          {matchedLine?.quantity ?? 0} {item.unitLabel}
                        </p>
                        <p className="text-emerald-900/65">{sale.saleDate}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-emerald-950/10 flex items-center justify-between bg-white/80">
          <button
            type="button"
            onClick={() => onDeleteStock(item.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Futa Bidhaa</span>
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
