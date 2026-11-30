import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { tr } from '../lib/t';
import { Sun, Moon, Menu, X, User, Settings, LogOut, Heart, ChevronDown } from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { getAuth, onAuthStateChanged, signOut } from 'firebase/auth';
import { useTranslation } from '../hooks/useTranslation';
import { DonateModal } from './DonateModal';

const LANGUAGES = [
  { code: 'de' as const, flag: '🇩🇪', label: 'Deutsch' },
  { code: 'en' as const, flag: '🇬🇧', label: 'English' },
  { code: 'fr' as const, flag: '🇫🇷', label: 'Français' },
  { code: 'es' as const, flag: '🇪🇸', label: 'Español' },
];

function GitHubIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 0.297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385 0.6 0.113 0.82-0.258 0.82-0.577 0-0.285-0.01-1.04-0.015-2.04-3.338 0.724-4.042-1.61-4.042-1.61-0.546-1.385-1.335-1.755-1.335-1.755-1.087-0.744 0.084-0.729 0.084-0.729 1.205 0.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495 0.998 0.108-0.776 0.417-1.305 0.76-1.605-2.665-0.3-5.466-1.332-5.466-5.93 0-1.31 0.465-2.38 1.235-3.22-0.135-0.303-0.54-1.523 0.105-3.176 0 0 1.005-0.322 3.3 1.23 0.96-0.267 1.98-0.399 3-0.405 1.02 0.006 2.04 0.138 3 0.405 2.28-1.552 3.285-1.23 3.285-1.23 0.645 1.653 0.24 2.873 0.12 3.176 0.765 0.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92 0.42 0.36 0.81 1.096 0.81 2.22 0 1.606-0.015 2.896-0.015 3.286 0 0.315 0.21 0.69 0.825 0.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export function Header() {
  const { settings, toggleTheme, setLanguage } = useSettings();
  const { t } = useTranslation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDonateOpen, setIsDonateOpen] = useState(false);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const currentLang = LANGUAGES.find((l) => l.code === settings.language) || LANGUAGES[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (langDropdownRef.current && !langDropdownRef.current.contains(event.target as Node)) {
        setIsLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setIsDropdownOpen(false);
    try {
      localStorage.removeItem('rsser_logged_in');
      await signOut(auth);
      navigate('/');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        localStorage.setItem('rsser_logged_in', 'true');
        try {
          const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
          if (userDoc.exists()) {
            setAvatarUrl(userDoc.data().avatarUrl);
          }
        } catch (error) {
          console.error("Failed to load user profile:", error);
        }
      } else {
        localStorage.removeItem('rsser_logged_in');
        setAvatarUrl(null);
      }
    });
    return () => unsubscribe();
  }, []);

  return (
    <>
    <header className="fixed top-0 left-0 w-full z-50 px-4 sm:px-6 py-4 flex items-center justify-between gap-2 bg-black/40 backdrop-blur-md">
      <Link to="/" className="flex items-center gap-2 shrink-0">
        <img src="/RSSerLogo.png" alt="RSSer Logo" className="w-8 h-8 rounded-lg object-contain shrink-0" style={{ imageRendering: '-webkit-optimize-contrast' }} />
        <div className="flex flex-col">
          <span className="text-xl font-bold text-white">RSSer</span>
        </div>
      </Link>
      
      {/* Desktop Navigation */}
      <nav className="hidden md:flex items-center gap-5 text-white font-bold text-sm">
        <div className="flex items-center gap-2 mr-2">
          <button onClick={() => setLanguage('de')} className={`hover:opacity-80 transition-opacity text-xl ${settings.language === 'de' ? '' : 'opacity-50 grayscale'}`}>
            🇩🇪
          </button>
          <button onClick={() => setLanguage('en')} className={`hover:opacity-80 transition-opacity text-xl ${settings.language === 'en' ? '' : 'opacity-50 grayscale'}`}>
            🇬🇧
          </button>
          <button onClick={() => setLanguage('fr')} className={`hover:opacity-80 transition-opacity text-xl ${settings.language === 'fr' ? '' : 'opacity-50 grayscale'}`}>
            🇫🇷
          </button>
          <button onClick={() => setLanguage('es')} className={`hover:opacity-80 transition-opacity text-xl ${settings.language === 'es' ? '' : 'opacity-50 grayscale'}`}>
            🇪🇸
          </button>
        </div>
        <button
          type="button"
          onClick={() => setIsDonateOpen(true)}
          title={t('donate')}
          aria-label={t('donate')}
          className="text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
        >
          <Heart className="w-5 h-5" />
        </button>
        <a
          href="https://github.com/Vectrex71/RSSer"
          target="_blank"
          rel="noopener noreferrer"
          title="GitHub"
          aria-label="GitHub"
          className="text-white hover:text-[var(--brand-orange)] transition-colors"
        >
          <GitHubIcon className="w-5 h-5" />
        </a>
        <button onClick={toggleTheme} className="hover:text-[var(--brand-orange)]">
          {settings.theme === 'light' ? <Moon className="w-5 h-5 text-white" /> : <Sun className="w-5 h-5 text-white" />}
        </button>
        
        {user ? (
          <button 
            onClick={async () => {
              const settingsSnap = await getDoc(doc(db, 'users', user.uid, 'settings', 'userConfig'));
              const startPage = settingsSnap.exists() ? settingsSnap.data().startPage || '/discover' : '/discover';
              navigate(startPage);
            }}
            className="bg-black text-white dark:bg-white dark:text-black px-8 py-3 rounded-full font-black text-sm tracking-widest hover:scale-105 transition-transform"
          >
            DASHBOARD
          </button>
        ) : (
          <button 
            onClick={() => navigate('/login')}
            className="bg-[#f89440] text-white px-8 py-3 rounded-full hover:bg-[#e67e22] transition-all font-black text-xs tracking-[0.2em] hover:scale-105 active:scale-95"
          >
            {tr(settings.language, "START FOR FREE", "STARTE KOSTENLOS")}
          </button>
        )}
      </nav>

      {/* Mobile Menu Button */}
      <div className="md:hidden flex items-center gap-3 shrink-0">
        <div className="relative" ref={langDropdownRef}>
          <button
            type="button"
            onClick={() => setIsLangMenuOpen((prev) => !prev)}
            aria-label={currentLang.label}
            aria-expanded={isLangMenuOpen}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white transition-colors"
          >
            <span className="text-base leading-none">{currentLang.flag}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-white/80 transition-transform ${isLangMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isLangMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-36 rounded-xl bg-neutral-900/95 backdrop-blur-md border border-white/15 shadow-2xl py-1.5 z-50">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    setLanguage(lang.code);
                    setIsLangMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left transition-colors ${
                    settings.language === lang.code
                      ? 'bg-white/15 text-white font-semibold'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="text-base leading-none">{lang.flag}</span>
                  <span>{lang.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setIsDonateOpen(true)}
          title={t('donate')}
          aria-label={t('donate')}
          className="text-rose-400 hover:text-rose-300"
        >
          <Heart className="w-5 h-5" />
        </button>
        <a
          href="https://github.com/Vectrex71/RSSer"
          target="_blank"
          rel="noopener noreferrer"
          title="GitHub"
          aria-label="GitHub"
          className="text-white hover:text-[var(--brand-orange)]"
        >
          <GitHubIcon className="w-5 h-5" />
        </a>
        <button onClick={toggleTheme} className="text-white">
          {settings.theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
        </button>
        <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="text-white">
          {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Navigation */}
      {isMenuOpen && (
        <div className="absolute top-full left-0 w-full bg-black/80 backdrop-blur-md p-6 flex flex-col items-center gap-5 text-white font-bold text-sm md:hidden z-50">
          <button onClick={() => { setIsMenuOpen(false); navigate('/login'); }} className="bg-[var(--brand-orange)] text-white px-4 py-2 rounded-full hover:bg-orange-600 transition-colors">
             {tr(settings.language, "START FOR FREE", "STARTE KOSTENLOS")}
          </button>
        </div>
      )}
    </header>
    <DonateModal isOpen={isDonateOpen} onClose={() => setIsDonateOpen(false)} />
    </>
  );
}
