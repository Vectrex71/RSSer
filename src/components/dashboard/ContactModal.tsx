import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Send, Loader2, CheckCircle2 } from 'lucide-react';
import { auth, db } from '../../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { useTranslation } from '../../hooks/useTranslation';
import { useSettings } from '../../context/SettingsContext';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'support' | 'wishes';
}

export function ContactModal({ isOpen, onClose, type }: ContactModalProps) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const isDark = settings.theme === 'dark';

  const [email, setEmail] = useState(auth.currentUser?.email || '');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isOpen && !email && auth.currentUser?.email) {
      setEmail(auth.currentUser.email);
    }
  }, [isOpen, auth.currentUser?.email]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !email.trim()) return;

    setLoading(true);
    try {
      try {
        await addDoc(collection(db, 'messages'), {
          userId: auth.currentUser?.uid || 'anonymous',
          userEmail: email.trim(),
          type,
          message: message.trim(),
          createdAt: serverTimestamp(),
          status: 'new'
        });
      } catch (dbErr) {
        console.warn('Could not save to messages collection:', dbErr);
      }

      try {
        await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: email.trim(),
            type,
            message: message.trim()
          }),
        });
      } catch (apiErr) {
        console.warn('Contact API error:', apiErr);
      }

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setMessage('');
        onClose();
      }, 2000);
    } catch (err) {
      console.error('Error sending message:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[9999] overflow-y-auto bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <div className="min-h-full flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full max-w-lg rounded-xl border shadow-2xl overflow-hidden transition-colors ${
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
                <div className="flex items-center gap-2.5">
                  <Send className="w-4 h-4 text-[var(--brand-orange)]" />
                  <h2 className="text-sm font-bold tracking-tight">
                    {t('send-a-message') || 'Nachricht senden'}
                  </h2>
                </div>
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
              <div className="p-6">
                {success ? (
                  <div className="py-10 flex flex-col items-center text-center">
                    <motion.div
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="w-14 h-14 rounded-full bg-emerald-500/10 flex items-center justify-center mb-4"
                    >
                      <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                    </motion.div>
                    <h3 className="text-lg font-bold mb-1.5">
                      {t('sent-success-title') || 'Gesendet!'}
                    </h3>
                    <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                      {t('sent-success-desc') || 'Vielen Dank für deine Nachricht. Wir melden uns in Kürze.'}
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        {t('your-email') || 'Deine E-Mail'}
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className={`w-full px-3.5 py-2.5 text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-[var(--brand-orange)]/40 focus:border-[var(--brand-orange)] transition-all ${
                          isDark
                            ? 'bg-[#0d1016] border-white/10 text-white placeholder:text-gray-500'
                            : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400'
                        }`}
                        placeholder="name@example.com"
                      />
                    </div>
                    <div>
                      <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        {t('your-message') || 'Deine Nachricht'}
                      </label>
                      <textarea
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        required
                        rows={5}
                        className={`w-full px-3.5 py-2.5 text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-[var(--brand-orange)]/40 focus:border-[var(--brand-orange)] transition-all resize-none ${
                          isDark
                            ? 'bg-[#0d1016] border-white/10 text-white placeholder:text-gray-500'
                            : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400'
                        }`}
                        placeholder={t('placeholder-message') || t('placeholder-support') || 'Schreib uns eine Nachricht...'}
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={onClose}
                        className={`px-4 py-2 text-sm font-medium rounded-lg border transition-colors ${
                          isDark
                            ? 'border-white/10 text-gray-300 hover:bg-white/5'
                            : 'border-gray-200 text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        {t('close') ? t('close').charAt(0) + t('close').slice(1).toLowerCase() : 'Schließen'}
                      </button>
                      <button
                        type="submit"
                        disabled={loading || !message.trim()}
                        className="px-5 py-2 bg-[var(--brand-orange)] hover:bg-orange-600 text-white rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {loading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            <span>{t('send-message') || 'Nachricht senden'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
