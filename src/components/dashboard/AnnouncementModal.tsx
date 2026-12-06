import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Bell, Calendar } from 'lucide-react';
import { Announcement } from '../../services/announcementService';
import { useSettings } from '../../context/SettingsContext';
import { tr } from '../../lib/t';

interface AnnouncementModalProps {
  isOpen: boolean;
  onClose: () => void;
  announcements: Announcement[];
}

const LANGUAGES = [
  { code: 'de', flag: '🇩🇪', label: 'DE' },
  { code: 'en', flag: '🇬🇧', label: 'EN' },
  { code: 'fr', flag: '🇫🇷', label: 'FR' },
  { code: 'es', flag: '🇪🇸', label: 'ES' },
];

export function AnnouncementModal({ isOpen, onClose, announcements }: AnnouncementModalProps) {
  const { settings } = useSettings();
  const isDark = settings.theme === 'dark';
  const [activeLang, setActiveLang] = useState<string>(settings.language || 'de');

  useEffect(() => {
    if (isOpen) {
      setActiveLang(settings.language || 'de');
    }
  }, [isOpen, settings.language]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-2xl max-h-[82vh] rounded-xl border flex flex-col shadow-2xl overflow-hidden transition-colors ${
          isDark
            ? 'bg-[#12161d] border-white/10 text-gray-100'
            : 'bg-white border-gray-200 text-gray-900'
        }`}
      >
        {/* Header */}
        <div className={`border-b shrink-0 ${isDark ? 'border-white/10' : 'border-gray-200'}`}>
          <div className="flex justify-between items-center px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[var(--brand-orange)]/10 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4 text-[var(--brand-orange)]" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight">
                  {tr(settings.language, 'News & Updates', 'Neuigkeiten & Updates')}
                </h2>
                <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                  {tr(settings.language, "What's new at RSSer?", "Was gibt's Neues bei RSSer?")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={`p-1.5 rounded-lg transition-colors ${
                isDark
                  ? 'text-gray-400 hover:text-white hover:bg-white/10'
                  : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Language Switcher */}
          <div className="flex items-center gap-1.5 px-6 pb-3.5">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setActiveLang(lang.code)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors border ${
                  activeLang === lang.code
                    ? 'bg-[var(--brand-orange)] border-[var(--brand-orange)] text-white'
                    : isDark
                      ? 'border-white/10 text-gray-400 hover:bg-white/5 hover:text-white'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                <span className="text-sm leading-none">{lang.flag}</span>
                <span>{lang.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Announcements List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {announcements.map((announcement) => (
            <article
              key={announcement.id}
              className={`space-y-2.5 pb-6 border-b last:border-0 last:pb-0 ${
                isDark ? 'border-white/10' : 'border-gray-100'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--brand-orange)] tabular-nums">
                <Calendar className="w-3.5 h-3.5" />
                {announcement.createdAt?.seconds
                  ? new Date(announcement.createdAt.seconds * 1000).toLocaleDateString(
                      activeLang === 'de' ? 'de-DE' : activeLang === 'fr' ? 'fr-FR' : activeLang === 'es' ? 'es-ES' : 'en-US',
                      { day: '2-digit', month: 'long', year: 'numeric' }
                    )
                  : '---'}
              </div>
              <div
                className={`prose prose-sm max-w-none ${isDark ? 'prose-invert' : ''} leading-relaxed announcement-content`}
                dangerouslySetInnerHTML={{
                  __html: (announcement.content as any)[activeLang] || announcement.content.de || ''
                }}
              />
            </article>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}
