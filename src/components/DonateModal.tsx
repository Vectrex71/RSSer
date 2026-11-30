import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Heart, Coffee, ExternalLink } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useTranslation } from '../hooks/useTranslation';

interface DonateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DonateModal({ isOpen, onClose }: DonateModalProps) {
  const { settings } = useSettings();
  const { t } = useTranslation();
  const isDark = settings.theme === 'dark';

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[9999] overflow-y-auto bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <div className="min-h-full flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full max-w-xl rounded-xl border shadow-2xl overflow-hidden transition-colors ${
                isDark
                  ? 'bg-[#12161d] border-white/10 text-gray-100'
                  : 'bg-white border-gray-200 text-gray-900'
              }`}
            >
              {/* Header */}
              <div
                className={`flex items-center justify-between px-6 py-4 border-b ${
                  isDark ? 'border-white/10' : 'border-gray-200'
                }`}
              >
                <h2 className="text-sm font-bold uppercase tracking-[0.14em]">
                  {t('donate-modal-title')}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t('close')}
                  className={`p-1.5 rounded-lg transition-colors ${
                    isDark
                      ? 'text-gray-400 hover:text-white hover:bg-white/10'
                      : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 space-y-4">
                {/* Manifesto Card */}
                <div
                  className={`rounded-lg border p-5 space-y-3 ${
                    isDark
                      ? 'bg-[#0d1016] border-white/10'
                      : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Heart className="w-5 h-5 text-rose-500 shrink-0" />
                    <h3 className="text-base font-bold tracking-tight">
                      {t('donate-modal-headline')}
                    </h3>
                  </div>
                  <p
                    className={`text-sm leading-relaxed ${
                      isDark ? 'text-gray-300' : 'text-gray-600'
                    }`}
                  >
                    {t('donate-modal-p1')}
                  </p>
                  <p
                    className={`text-sm leading-relaxed ${
                      isDark ? 'text-gray-400' : 'text-gray-600'
                    }`}
                  >
                    {t('donate-modal-p2')}
                  </p>
                </div>

                {/* Buy Me a Coffee Action Card */}
                <a
                  href="https://buymeacoffee.com/hj_wuethrich"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group flex items-center justify-between gap-4 rounded-lg border p-4 transition-all ${
                    isDark
                      ? 'bg-[#161e2b] border-blue-400/20 hover:border-blue-400/50 hover:bg-[#1a2434]'
                      : 'bg-orange-50/70 border-orange-200 hover:border-orange-400 hover:bg-orange-50'
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 border ${
                        isDark
                          ? 'bg-[#0b0e14] border-white/10 text-amber-400'
                          : 'bg-amber-100 border-amber-200 text-amber-600'
                      }`}
                    >
                      <Coffee className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm tracking-tight">
                        Buy Me a Coffee
                      </div>
                      <div
                        className={`text-xs font-mono truncate mt-0.5 ${
                          isDark ? 'text-sky-400' : 'text-orange-600'
                        }`}
                      >
                        buymeacoffee.com/hj_wuethrich
                      </div>
                    </div>
                  </div>
                  <ExternalLink
                    className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                      isDark ? 'text-sky-400' : 'text-orange-600'
                    }`}
                  />
                </a>
              </div>

              {/* Footer */}
              <div
                className={`flex items-center justify-between gap-4 px-6 py-4 border-t ${
                  isDark ? 'border-white/10' : 'border-gray-200'
                }`}
              >
                <span
                  className={`text-xs ${
                    isDark ? 'text-gray-400' : 'text-gray-500'
                  }`}
                >
                  {t('donate-modal-thanks')}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className={`px-4 py-2 text-xs font-semibold rounded-md border transition-colors ${
                    isDark
                      ? 'bg-[#18202c] border-blue-400/25 text-white hover:bg-[#1f2a3a]'
                      : 'bg-gray-100 border-gray-300 text-gray-900 hover:bg-gray-200'
                  }`}
                >
                  {t('donate-modal-back')}
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
