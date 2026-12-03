import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { validateStockItemInput } from '../utils/inventoryMetrics';

interface AddStockModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    sku: string;
    name: string;
    category: string;
    unitPriceTzs: number;
    costPriceTzs: number;
    quantityOnHand: number;
    reorderLevel: number;
    unitLabel: string;
    notes: string;
  }) => Promise<void>;
}

export function AddStockModal({
  isOpen,
  isSubmitting,
  onClose,
  onSubmit,
}: AddStockModalProps) {
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Vyakula');
  const [unitPriceTzs, setUnitPriceTzs] = useState('35000');
  const [costPriceTzs, setCostPriceTzs] = useState('28000');
  const [quantityOnHand, setQuantityOnHand] = useState('20');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [unitLabel, setUnitLabel] = useState('pakiti');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const fieldErrors = validateStockItemInput({
      sku,
      name,
      category,
      unitPriceTzs,
      costPriceTzs,
      quantityOnHand,
      reorderLevel,
    });
    setErrors(fieldErrors);
    setSubmitError(null);
    if (Object.keys(fieldErrors).length > 0) {
      return;
    }

    try {
      await onSubmit({
        sku: sku.trim(),
        name: name.trim(),
        category: category.trim(),
        unitPriceTzs: Math.round(Number(unitPriceTzs)),
        costPriceTzs: Math.round(Number(costPriceTzs)),
        quantityOnHand: Number(quantityOnHand),
        reorderLevel: Number(reorderLevel),
        unitLabel: unitLabel.trim() || 'pcs',
        notes: notes.trim(),
      });
      setSku('');
      setName('');
      setCategory('Vyakula');
      setUnitPriceTzs('35000');
      setCostPriceTzs('28000');
      setQuantityOnHand('20');
      setReorderLevel('5');
      setUnitLabel('pakiti');
      setNotes('');
      setErrors({});
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Imeshindwa kuhifadhi bidhaa.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#031610]/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-stock-modal-title"
    >
      <div className="w-full max-w-lg bg-white/95 backdrop-blur-2xl border border-white/80 rounded-xl shadow-[0_24px_60px_rgba(2,18,12,0.45)] overflow-hidden animate-glass-modal">
        <div className="flex items-center justify-between px-6 py-4 bg-[#07291E] text-white border-b border-white/15">
          <h2 id="add-stock-modal-title" className="text-base font-semibold">
            Sajili Bidhaa Mpya Stoo
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Funga dirisha la kusajili bidhaa"
            className="p-1.5 text-emerald-100/80 hover:text-white rounded-md hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {submitError && (
            <div role="alert" className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
              {submitError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="stock-sku-input" className="block text-xs font-medium text-emerald-950 mb-1.5">
                Namba ya SKU
              </label>
              <input
                id="stock-sku-input"
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SKU-1305"
                className="w-full px-3 py-2 text-sm font-mono bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 placeholder:text-emerald-900/40 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
              {errors.sku && <p className="mt-1 text-xs text-red-600">{errors.sku}</p>}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="stock-name-input" className="block text-xs font-medium text-emerald-950 mb-1.5">
                Jina la bidhaa
              </label>
              <input
                id="stock-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="mf. Asali ya Tabora (Lita 1)"
                className="w-full px-3 py-2 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 placeholder:text-emerald-900/40 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
              {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="stock-category-input" className="block text-xs font-medium text-emerald-950 mb-1.5">
                Kundi
              </label>
              <input
                id="stock-category-input"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Vyakula, Nafaka, Vinywaji"
                className="w-full px-3 py-2 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
              {errors.category && <p className="mt-1 text-xs text-red-600">{errors.category}</p>}
            </div>

            <div>
              <label htmlFor="stock-unit-label-input" className="block text-xs font-medium text-emerald-950 mb-1.5">
                Kipimo
              </label>
              <input
                id="stock-unit-label-input"
                type="text"
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                placeholder="magunia, madumu, katoni, pakiti"
                className="w-full px-3 py-2 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="stock-price-input" className="block text-xs font-medium text-emerald-950 mb-1.5">
                Bei ya kuuza (TZS)
              </label>
              <input
                id="stock-price-input"
                type="number"
                min="0"
                step="100"
                value={unitPriceTzs}
                onChange={(e) => setUnitPriceTzs(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
              {errors.unitPriceTzs && (
                <p className="mt-1 text-xs text-red-600">{errors.unitPriceTzs}</p>
              )}
            </div>

            <div>
              <label htmlFor="stock-cost-input" className="block text-xs font-medium text-emerald-950 mb-1.5">
                Bei ya kununua (TZS)
              </label>
              <input
                id="stock-cost-input"
                type="number"
                min="0"
                step="100"
                value={costPriceTzs}
                onChange={(e) => setCostPriceTzs(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
              {errors.costPriceTzs && (
                <p className="mt-1 text-xs text-red-600">{errors.costPriceTzs}</p>
              )}
            </div>

            <div>
              <label htmlFor="stock-qty-input" className="block text-xs font-medium text-emerald-950 mb-1.5">
                Idadi ya mwanzo
              </label>
              <input
                id="stock-qty-input"
                type="number"
                min="0"
                step="1"
                value={quantityOnHand}
                onChange={(e) => setQuantityOnHand(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
              {errors.quantityOnHand && (
                <p className="mt-1 text-xs text-red-600">{errors.quantityOnHand}</p>
              )}
            </div>

            <div>
              <label htmlFor="stock-reorder-input" className="block text-xs font-medium text-emerald-950 mb-1.5">
                Tahadhari ya akiba
              </label>
              <input
                id="stock-reorder-input"
                type="number"
                min="0"
                step="1"
                value={reorderLevel}
                onChange={(e) => setReorderLevel(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
              {errors.reorderLevel && (
                <p className="mt-1 text-xs text-red-600">{errors.reorderLevel}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="stock-notes-input" className="block text-xs font-medium text-emerald-950 mb-1.5">
              Maelezo ya bidhaa au rafu
            </label>
            <textarea
              id="stock-notes-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Taarifa za msambazaji, namba ya rafu, au maelezo ya kifungashio..."
              className="w-full px-3 py-2 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 placeholder:text-emerald-900/40 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-emerald-950/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-emerald-900 bg-white border border-emerald-900/20 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap"
            >
              Ghairi
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isSubmitting ? 'Inahifadhi...' : 'Hifadhi Bidhaa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
