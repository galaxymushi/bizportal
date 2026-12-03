import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { BusinessProfile } from '../utils/inventoryMetrics';

interface BusinessProfileModalProps {
  isOpen: boolean;
  profile: BusinessProfile;
  onClose: () => void;
  onSave: (profile: BusinessProfile) => void;
}

export function BusinessProfileModal({
  isOpen,
  profile,
  onClose,
  onSave,
}: BusinessProfileModalProps) {
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [address, setAddress] = useState(profile.address);
  const [tin, setTin] = useState(profile.tin ?? '');

  useEffect(() => {
    if (isOpen) {
      setName(profile.name);
      setEmail(profile.email);
      setPhone(profile.phone);
      setAddress(profile.address);
      setTin(profile.tin ?? '');
    }
  }, [isOpen, profile]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      name: name.trim() || 'Duka la Cadence',
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      tin: tin.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#031610]/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="business-profile-title"
    >
      <div className="w-full max-w-md bg-white/95 backdrop-blur-2xl border border-white/80 rounded-xl shadow-[0_24px_60px_rgba(2,18,12,0.45)] overflow-hidden animate-glass-modal">
        <div className="flex items-center justify-between px-6 py-4 bg-[#07291E] text-white border-b border-white/15">
          <h2 id="business-profile-title" className="text-base font-semibold">
            Taarifa za Muuzaji (Kichwa cha PDF & DOCX)
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Funga dirisha la taarifa za duka"
            className="p-1.5 text-emerald-100/80 hover:text-white rounded-md hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="biz-name" className="block text-xs font-medium text-emerald-950 mb-1.5">
              Jina la biashara / duka
            </label>
            <input
              id="biz-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="biz-phone" className="block text-xs font-medium text-emerald-950 mb-1.5">
                Simu ya biashara
              </label>
              <input
                id="biz-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+255 7XX XXX XXX"
                className="w-full px-3 py-2 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
            </div>
            <div>
              <label htmlFor="biz-tin" className="block text-xs font-medium text-emerald-950 mb-1.5">
                Namba ya TIN (TRA)
              </label>
              <input
                id="biz-tin"
                type="text"
                value={tin}
                onChange={(e) => setTin(e.target.value)}
                placeholder="104-882-319"
                className="w-full px-3 py-2 text-sm font-mono bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
              />
            </div>
          </div>
          <div>
            <label htmlFor="biz-email" className="block text-xs font-medium text-emerald-950 mb-1.5">
              Barua pepe ya biashara
            </label>
            <input
              id="biz-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
            />
          </div>
          <div>
            <label htmlFor="biz-address" className="block text-xs font-medium text-emerald-950 mb-1.5">
              Mahali / Anwani ya duka
            </label>
            <input
              id="biz-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white/85 border border-emerald-900/20 rounded-lg text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#0F5132]"
            />
          </div>
          <div className="flex justify-end gap-3 pt-3 border-t border-emerald-950/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-emerald-900 bg-white border border-emerald-900/20 rounded-lg hover:bg-emerald-50 whitespace-nowrap"
            >
              Ghairi
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-[#093828] rounded-lg hover:bg-[#0D4B36] whitespace-nowrap"
            >
              Hifadhi Taarifa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
