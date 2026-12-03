import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { validateCustomerInput } from '../utils/inventoryMetrics';

interface AddCustomerModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    company: string;
    email: string;
    phone: string;
    address: string;
  }) => Promise<void>;
}

export function AddCustomerModal({
  isOpen,
  isSubmitting,
  onClose,
  onSubmit,
}: AddCustomerModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateCustomerInput({ name, email });
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      if (validation.email) setShowOptional(true);
      return;
    }

    await onSubmit({
      name: name.trim(),
      company: company.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
    });
    setName('');
    setPhone('');
    setCompany('');
    setEmail('');
    setAddress('');
    setShowOptional(false);
    setErrors({});
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#031610]/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-customer-modal-title"
    >
      <div className="w-full max-w-md bg-white/95 backdrop-blur-2xl border border-white/80 rounded-xl shadow-[0_24px_60px_rgba(2,18,12,0.45)] overflow-hidden animate-glass-modal">
        <div className="flex items-center justify-between px-6 py-4 bg-[#07291E] text-white border-b border-white/15">
          <h2 id="add-customer-modal-title" className="text-base font-semibold">
            Sajili Mnunuzi Haraka
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Funga dirisha la kusajili mnunuzi"
            className="p-1.5 text-emerald-100/80 hover:text-white rounded-md hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          <div>
            <label htmlFor="customer-name-input" className="block text-xs font-medium text-emerald-950 mb-1.5">
              Jina la mnunuzi
            </label>
            <input
              id="customer-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="mf. Hassan Bakari"
              className="w-full px-3 py-2 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="customer-phone-input" className="block text-xs font-medium text-emerald-950 mb-1.5">
              Namba ya simu
            </label>
            <input
              id="customer-phone-input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="07XX XXX XXX au +255..."
              className="w-full px-3 py-2 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowOptional((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#093828] hover:underline"
          >
            {showOptional ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{showOptional ? 'Ficha maelezo ya ziada' : 'Maelezo ya ziada (Hiari: duka, anwani)'}</span>
          </button>

          {showOptional && (
            <div className="space-y-3 pt-2 border-t border-emerald-950/10">
              <div>
                <label htmlFor="customer-company-input" className="block text-xs font-medium text-emerald-950 mb-1">
                  Jina la duka / biashara (Hiari)
                </label>
                <input
                  id="customer-company-input"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="mf. Bakari Traders"
                  className="w-full px-3 py-1.5 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                />
              </div>

              <div>
                <label htmlFor="customer-address-input" className="block text-xs font-medium text-emerald-950 mb-1">
                  Mahali / Mtaa (Hiari)
                </label>
                <input
                  id="customer-address-input"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="mf. Kariakoo, Dar es Salaam"
                  className="w-full px-3 py-1.5 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                />
              </div>

              <div>
                <label htmlFor="customer-email-input" className="block text-xs font-medium text-emerald-950 mb-1">
                  Barua pepe (Hiari)
                </label>
                <input
                  id="customer-email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="oda@duka.co.tz"
                  className="w-full px-3 py-1.5 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
                />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
              </div>
            </div>
          )}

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
              {isSubmitting ? 'Inahifadhi...' : 'Hifadhi Mnunuzi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
