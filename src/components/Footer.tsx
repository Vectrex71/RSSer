import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { tr } from '../lib/t';
import { useSettings } from '../context/SettingsContext';
import { useTranslation } from '../hooks/useTranslation';
import { DonateModal } from './DonateModal';

function GitHubIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 0.297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385 0.6 0.113 0.82-0.258 0.82-0.577 0-0.285-0.01-1.04-0.015-2.04-3.338 0.724-4.042-1.61-4.042-1.61-0.546-1.385-1.335-1.755-1.335-1.755-1.087-0.744 0.084-0.729 0.084-0.729 1.205 0.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495 0.998 0.108-0.776 0.417-1.305 0.76-1.605-2.665-0.3-5.466-1.332-5.466-5.93 0-1.31 0.465-2.38 1.235-3.22-0.135-0.303-0.54-1.523 0.105-3.176 0 0 1.005-0.322 3.3 1.23 0.96-0.267 1.98-0.399 3-0.405 1.02 0.006 2.04 0.138 3 0.405 2.28-1.552 3.285-1.23 3.285-1.23 0.645 1.653 0.24 2.873 0.12 3.176 0.765 0.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92 0.42 0.36 0.81 1.096 0.81 2.22 0 1.606-0.015 2.896-0.015 3.286 0 0.315 0.21 0.69 0.825 0.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export function Footer() {
  const { settings } = useSettings();
  const { t } = useTranslation();
  const [isDonateOpen, setIsDonateOpen] = useState(false);

  return (
    <>
      <footer className="py-6 px-6 bg-gray-200 dark:bg-black text-gray-700 dark:text-gray-300 text-sm flex flex-col items-center justify-center gap-3 mt-auto border-t border-gray-300/60 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <Link to="/datenschutz" className="hover:text-[var(--brand-orange)] transition-colors">
            {tr(settings.language, 'Privacy Policy', 'Datenschutz')}
          </Link>
          <Link to="/impressum" className="hover:text-[var(--brand-orange)] transition-colors">
            {tr(settings.language, 'Imprint', 'Impressum')}
          </Link>

          <button
            type="button"
            onClick={() => setIsDonateOpen(true)}
            className="inline-flex items-center gap-1.5 hover:text-rose-500 transition-colors cursor-pointer"
            title={t('donate')}
          >
            <Heart className="w-4 h-4 text-rose-500" />
            <span>{t('donate')}</span>
          </button>

          <a
            href="https://github.com/Vectrex71/RSSer"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-[var(--brand-orange)] transition-colors"
            title="GitHub"
          >
            <GitHubIcon className="w-4 h-4" />
            <span>GitHub</span>
          </a>

          <a
            href="https://hj-wuethrich.cv"
            target="_blank"
            rel="noopener noreferrer"
            title="Syn-Labs — HJ Wuethrich"
            className="inline-flex items-center hover:opacity-80 transition-opacity"
          >
            <img
              src="/assets/aistudio/SynLabsLogo_abed967b.png"
              alt="Syn-Labs"
              className="h-3.5 w-[62px] rounded-[2px] cursor-pointer object-fill"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                if (e.currentTarget.parentElement) {
                  e.currentTarget.parentElement.innerHTML = '<span class="font-bold text-xs">SYN-LABS</span>';
                }
              }}
            />
          </a>
        </div>
      </footer>

      <DonateModal isOpen={isDonateOpen} onClose={() => setIsDonateOpen(false)} />
    </>
  );
}
