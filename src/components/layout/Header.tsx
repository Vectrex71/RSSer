import { Search, Settings, Sun, Moon, User, Menu, Play, Pause, FastForward, Rewind, LayoutGrid, LayoutTemplate, List, Tv, LogOut, Rss, Podcast, Radio, Youtube, MessageSquare, Heart, Megaphone, Mail, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext';
import { useTranslation } from '../../hooks/useTranslation';
import { tr } from '../../lib/t';
import { useState, useEffect, useRef } from 'react';
import { auth, db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { ContactModal } from '../dashboard/ContactModal';
import { DonateModal } from '../DonateModal';

function GitHubIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 0.297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385 0.6 0.113 0.82-0.258 0.82-0.577 0-0.285-0.01-1.04-0.015-2.04-3.338 0.724-4.042-1.61-4.042-1.61-0.546-1.385-1.335-1.755-1.335-1.755-1.087-0.744 0.084-0.729 0.084-0.729 1.205 0.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495 0.998 0.108-0.776 0.417-1.305 0.76-1.605-2.665-0.3-5.466-1.332-5.466-5.93 0-1.31 0.465-2.38 1.235-3.22-0.135-0.303-0.54-1.523 0.105-3.176 0 0 1.005-0.322 3.3 1.23 0.96-0.267 1.98-0.399 3-0.405 1.02 0.006 2.04 0.138 3 0.405 2.28-1.552 3.285-1.23 3.285-1.23 0.645 1.653 0.24 2.873 0.12 3.176 0.765 0.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92 0.42 0.36 0.81 1.096 0.81 2.22 0 1.606-0.015 2.896-0.015 3.286 0 0.315 0.21 0.69 0.825 0.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export function Header() {
  const { settings, toggleTheme, setViewMode, toggleSidebar, searchQuery, setSearchQuery, setQuotaExceeded, showHeader1 } = useSettings();
  const [contactModal, setContactModal] = useState<{isOpen: boolean, type: 'support' | 'wishes'}>({ isOpen: false, type: 'support' });
  const [isDonateOpen, setIsDonateOpen] = useState(false);
  const { t } = useTranslation();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isMobileSearchOpen) {
      mobileSearchInputRef.current?.focus();
    }
  }, [isMobileSearchOpen]);

  useEffect(() => {
    setIsMobileSearchOpen(false);
  }, [location.pathname]);

  useKeyboardShortcuts({
    onToggleTheme: toggleTheme,
    onSetViewGrid: () => setViewMode('grid'),
    onSetViewList: () => setViewMode('list'),
    onSetViewMagazine: () => {
      if (location.pathname === '/rss-feeds') {
        setViewMode('magazine');
      }
    },
    onCloseModal: () => {
      setIsDropdownOpen(false);
      setIsMobileSearchOpen(false);
    }
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setIsDropdownOpen(false);
    localStorage.removeItem('rsser_logged_in');
    if (!auth.currentUser) {
      navigate('/login');
      return; 
    }
    try {
      await signOut(auth);
      navigate('/');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const isTimeline = location.pathname === '/rss-feeds' && settings.viewMode === 'screensaver';
  const [autoScroll, setAutoScroll] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(0.5);

  const accumulatedScroll = useRef(0);

  useEffect(() => {
    if (!autoScroll) return;
    
    let animationFrameId: number;

    const scroll = () => {
      const container = document.getElementById('main-scroll-container');
      if (container) {
        accumulatedScroll.current += scrollSpeed;
        if (accumulatedScroll.current >= 1) {
          const amount = Math.floor(accumulatedScroll.current);
          container.scrollTop -= amount;
          accumulatedScroll.current -= amount;
        }
      }
      animationFrameId = requestAnimationFrame(scroll);
    };

    animationFrameId = requestAnimationFrame(scroll);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [autoScroll, scrollSpeed]);

  useEffect(() => {
    if (!isTimeline) {
      setAutoScroll(false);
      setScrollSpeed(0.5);
    }
  }, [isTimeline]);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        localStorage.setItem('rsser_logged_in', 'true');
        const userRef = doc(db, 'users', user.uid);
        const unsubscribeDoc = onSnapshot(userRef, (docSnap) => {
          if (docSnap.exists() && docSnap.data().avatarUrl) {
            setAvatarUrl(docSnap.data().avatarUrl);
          } else if (user.photoURL) {
            setAvatarUrl(user.photoURL);
          } else {
            setAvatarUrl(null);
          }
        }, (error) => {
          handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        });
        return () => unsubscribeDoc();
      } else {
        localStorage.removeItem('rsser_logged_in');
        setAvatarUrl(null);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  let pageTitle = t('discover') || 'Organisieren';
  if (location.pathname === '/settings') pageTitle = t('settings') || 'Einstellungen';
  else if (location.pathname === '/profile') pageTitle = t('profile') || 'Profil';
  else if (location.pathname === '/timeline') pageTitle = t('timeline') || 'Timeline';
  else if (location.pathname.startsWith('/admin')) pageTitle = t('admin') || 'Admin Bereich';
  else if (location.pathname === '/rss-feeds') pageTitle = t('rss-feeds') || 'RSS';
  else if (location.pathname === '/podcasts') pageTitle = t('podcasts') || 'Podcasts';
  else if (location.pathname === '/youtube') pageTitle = t('youtube') || 'YouTube';
  else if (location.pathname === '/radio') pageTitle = t('radio') || 'Radio';
  else if (location.pathname.startsWith('/discover')) pageTitle = t('discover') || 'Organisieren';
  // You can add more paths here if needed
  
  const isArticleView = location.pathname.includes('/article/') || location.pathname.includes('/p/');
  const showViewMode = !['/', '/timeline', '/settings', '/admin', '/youtube', '/podcasts', '/radio'].includes(location.pathname) && !location.pathname.startsWith('/discover') && !location.pathname.startsWith('/admin') && !isArticleView;
  const isDiscover = location.pathname.startsWith('/discover');
  const isAdmin = location.pathname.startsWith('/admin');
  const isSettings = location.pathname.startsWith('/settings');
  const isProfile = location.pathname === '/profile';

  useEffect(() => {
    document.title = ['Organisieren', 'Organize', 'Organiser', 'Organizar', 'Entdecken', 'Discover'].includes(pageTitle) ? 'RSSer News' : `${pageTitle} | RSSer News`;
  }, [pageTitle]);

  const isDiscoverOrAdmin = isDiscover || isAdmin;
  const basePath = isDiscover ? '/discover' : '/admin';

  let searchPlaceholder = t('search') || 'Suchen...';
  let searchColorClassDark = 'bg-white/5 border-white/10 text-white focus:border-orange-500/50';
  let searchColorClassLight = 'bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500/50';

  if (location.pathname.includes('/podcasts')) {
    searchPlaceholder = t('search-podcasts') || 'Podcasts suchen...';
    searchColorClassDark = 'bg-purple-500/5 border-purple-500/20 text-white focus:bg-purple-500/10 focus:border-purple-500/50';
    searchColorClassLight = 'bg-purple-50 border-purple-200 focus:bg-purple-100 text-gray-900 focus:border-purple-500/50';
  } else if (location.pathname.includes('/radio')) {
    searchPlaceholder = t('search-radio') || 'Radio suchen...';
    searchColorClassDark = 'bg-blue-500/5 border-blue-500/20 text-white focus:bg-blue-500/10 focus:border-blue-500/50';
    searchColorClassLight = 'bg-blue-50 border-blue-200 focus:bg-blue-100 text-gray-900 focus:border-blue-500/50';
  } else if (location.pathname.includes('/youtube')) {
    searchPlaceholder = t('search-youtube') || 'YouTube Kanal suchen...';
    searchColorClassDark = 'bg-red-500/5 border-red-500/20 text-white focus:bg-red-500/10 focus:border-red-500/50';
    searchColorClassLight = 'bg-red-50 border-red-200 focus:bg-red-100 text-gray-900 focus:border-red-500/50';
  } else {
    searchPlaceholder = t('search-feeds') || 'Feeds suchen...';
    searchColorClassDark = 'bg-orange-500/5 border-orange-500/20 text-white focus:bg-orange-500/10 focus:border-orange-500/50';
    searchColorClassLight = 'bg-orange-50 border-orange-200 focus:bg-orange-100 text-gray-900 focus:border-orange-500/50';
  }

  return (
    <>
      {settings.isQuotaExceeded && (
        <div className="bg-red-500 text-white text-[10px] py-1 px-4 text-center font-bold uppercase tracking-widest relative z-[101] flex items-center justify-center gap-4">
          <span>
            {tr(settings.language, 'DATABASE QUOTA EXCEEDED - YOUR DATA IS SAFE - SOME FEATURES MAY BE LIMITED UNTIL RESET', 'DATENBANK-QUOTE ÜBERSCHRITTEN - DEINE DATEN SIND SICHER - EINIGE FUNKTIONEN SIND VORÜBERGEHEND EINGESCHRÄNKT')}
          </span>
          <button 
            onClick={() => setQuotaExceeded(false)}
            className="hover:bg-white/20 p-0.5 rounded transition-colors"
            title={tr(settings.language, 'Close', 'Schließen')}
          >
            <Menu className="w-3 h-3 rotate-45" />
          </button>
        </div>
      )}
      <header 
        style={{
          marginTop: showHeader1 ? '0px' : '-64px',
          transition: 'margin-top 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          transitionDelay: showHeader1 ? '0ms' : '150ms'
        }}
        className={`h-16 shrink-0 border-b relative z-[100] ${settings.theme === 'dark' ? 'border-white/10 bg-[#0a0a0a]/80' : 'border-gray-200 bg-white/80'} flex items-center justify-between px-4 md:px-8 backdrop-blur-md`}
      >
        <div className="flex items-center gap-4 md:gap-6 pt-1">
        <button 
          id="sidebar-toggle"
          onClick={toggleSidebar}
          className={`p-1.5 rounded-md ${settings.theme === 'dark' ? 'text-white hover:bg-white/10' : 'text-gray-900 hover:bg-gray-100'}`}
        >
          <Menu className="w-5 h-5 md:w-6 md:h-6" />
        </button>
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-semibold hidden sm:block">{pageTitle}</h2>
          {isTimeline && (
            <div className={`hidden md:flex items-center gap-2 ${settings.theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'} rounded-full p-1 pl-2 ml-2`}>
               <button 
                 onClick={() => setAutoScroll(!autoScroll)}
                 className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${autoScroll ? 'bg-orange-500 text-white' : (settings.theme === 'dark' ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-white text-gray-800 hover:bg-gray-50')}`}
               >
                 {autoScroll ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
               </button>
               
               <div className="flex items-center gap-0.5 px-1 pb-0.5">
                  <button 
                     onClick={() => setScrollSpeed(Math.max(0.1, scrollSpeed - 0.2))}
                     className={`p-1 rounded-full transition-colors ${settings.theme === 'dark' ? 'hover:bg-white/10 text-white/70' : 'hover:bg-white text-gray-600'}`}
                  >
                     <Rewind className="w-3.5 h-3.5" />
                  </button>
                  <div className="w-6 flex items-center justify-center">
                     <span className="text-[10px] font-mono opacity-80 mt-0.5">{(scrollSpeed * 10).toFixed(0)}x</span>
                  </div>
                  <button 
                     onClick={() => setScrollSpeed(Math.min(3, scrollSpeed + 0.2))}
                     className={`p-1 rounded-full transition-colors ${settings.theme === 'dark' ? 'hover:bg-white/10 text-white/70' : 'hover:bg-white text-gray-600'}`}
                  >
                     <FastForward className="w-3.5 h-3.5" />
                  </button>
               </div>
            </div>
          )}
        </div>
        {showViewMode && (
          <div className={`flex ${settings.theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'} rounded-lg p-1`}>
            <button onClick={() => setViewMode('grid')} title={t('grid') || 'Grid'} className={`px-1.5 md:px-2 py-1 transition-colors ${settings.viewMode === 'grid' ? (settings.theme === 'dark' ? 'bg-white/10 text-white' : 'bg-white text-gray-900') : (settings.theme === 'dark' ? 'text-white/40 hover:text-white' : 'text-gray-500 hover:text-gray-900')} rounded`}><LayoutGrid className="w-4 h-4" /></button>
            {location.pathname === '/rss-feeds' && (
              <button onClick={() => setViewMode('magazine')} title={t('magazine') || 'Magazine'} className={`hidden sm:block px-1.5 md:px-2 py-1 transition-colors ${settings.viewMode === 'magazine' ? (settings.theme === 'dark' ? 'bg-white/10 text-white' : 'bg-white text-gray-900') : (settings.theme === 'dark' ? 'text-white/40 hover:text-white' : 'text-gray-500 hover:text-gray-900')} rounded`}><LayoutTemplate className="w-4 h-4" /></button>
            )}
            <button onClick={() => setViewMode('list')} title={t('list') || 'List'} className={`px-1.5 md:px-2 py-1 transition-colors ${settings.viewMode === 'list' ? (settings.theme === 'dark' ? 'bg-white/10 text-white' : 'bg-white text-gray-900') : (settings.theme === 'dark' ? 'text-white/40 hover:text-white' : 'text-gray-500 hover:text-gray-900')} rounded`}><List className="w-4 h-4" /></button>
            {location.pathname === '/rss-feeds' && (
               <button onClick={() => setViewMode('screensaver')} title="Screensaver" className={`px-1.5 md:px-2 py-1 transition-colors ${settings.viewMode === 'screensaver' ? (settings.theme === 'dark' ? 'bg-white/10 text-white' : 'bg-white text-gray-900') : (settings.theme === 'dark' ? 'text-white/40 hover:text-white' : 'text-gray-500 hover:text-gray-900')} rounded`}><Tv className="w-4 h-4" /></button>
            )}
          </div>
        )}
        {isDiscoverOrAdmin && (
          <div className={`flex overflow-x-auto hide-scrollbar ${settings.theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'} rounded-lg p-1 max-w-[50vw] sm:max-w-none`}>
            {(isAdmin ? ['feeds', 'podcasts', 'radio', 'youtube', 'news', 'messages'] : ['feeds', 'podcasts', 'radio', 'youtube']).map((cat) => {
              const isActive = location.pathname === `${basePath}/${cat}` || (location.pathname === basePath && cat === 'feeds');
              
              let activeLight = 'bg-white text-gray-900';
              let activeDark = 'bg-white/10 text-white';
              
              if (isActive) {
                if (cat === 'feeds') {
                  activeLight = 'bg-orange-100 text-orange-700';
                  activeDark = 'bg-orange-500/20 text-orange-400';
                } else if (cat === 'podcasts') {
                  activeLight = 'bg-purple-100 text-purple-700';
                  activeDark = 'bg-purple-500/20 text-purple-400';
                } else if (cat === 'youtube') {
                  activeLight = 'bg-red-100 text-red-700';
                  activeDark = 'bg-red-500/20 text-red-400';
                } else if (cat === 'radio') {
                  activeLight = 'bg-blue-100 text-blue-700';
                  activeDark = 'bg-blue-500/20 text-blue-400';
                } else if (cat === 'news') {
                  activeLight = 'bg-orange-100 text-orange-700';
                  activeDark = 'bg-orange-500/20 text-orange-400';
                } else if (cat === 'messages') {
                  activeLight = 'bg-emerald-100 text-emerald-700';
                  activeDark = 'bg-emerald-500/20 text-emerald-400';
                }
              }
              
              const text = cat === 'feeds'
                ? t('rss-feeds')
                : cat === 'news'
                  ? tr(settings.language, 'Admin News', 'Admin-News')
                  : cat === 'messages'
                    ? tr(settings.language, 'Support & Wishes', 'Support & Wünsche')
                    : t(cat) || cat;
              
              return (
              <button 
                key={cat} 
                onClick={() => navigate(`${basePath}/${cat}`)}
                title={text}
                className={`px-2 lg:px-3 py-1 flex items-center justify-center text-xs font-medium capitalize rounded transition-colors ${
                  isActive 
                  ? (settings.theme === 'dark' ? activeDark : activeLight) 
                  : (settings.theme === 'dark' ? 'text-white/70 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:text-gray-900 hover:bg-white/50')
                }`}
              >
                <span className="hidden sm:inline">{text}</span>
                <span className="sm:hidden">
                  {cat === 'feeds' ? <Rss className="w-4 h-4" /> : 
                   cat === 'podcasts' ? <Podcast className="w-4 h-4" /> : 
                   cat === 'youtube' ? <Youtube className="w-4 h-4" /> : 
                   cat === 'radio' ? <Radio className="w-4 h-4" /> : 
                   cat === 'messages' ? <Mail className="w-4 h-4" /> :
                   <Megaphone className="w-4 h-4" />}
                </span>
              </button>
            )})}
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 md:gap-4 pt-1">
        {!(isAdmin || isSettings || isProfile) && (
          <div id="header-search" className="relative flex items-center">
            <div className="relative hidden md:block">
              <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${settings.theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`} />
              <input 
                type="text" 
                value={searchQuery} 
                onChange={e => setSearchQuery(e.target.value)} 
                placeholder={searchPlaceholder} 
                className={`${settings.theme === 'dark' ? searchColorClassDark : searchColorClassLight} border rounded-full pl-9 pr-8 py-1.5 text-sm w-48 lg:w-64 focus:outline-none transition-colors`} 
              />
              <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none hidden lg:inline-flex items-center text-[10px] font-mono px-1.5 py-0.5 rounded border border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-white/30">
                /
              </kbd>
            </div>
            <button
              type="button"
              onClick={() => setIsMobileSearchOpen(true)}
              aria-label={searchPlaceholder}
              className={`md:hidden p-2 rounded-full transition-colors ${
                searchQuery
                  ? 'text-[var(--brand-orange)] bg-orange-500/10'
                  : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10'
              }`}
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
        )}
        <button 
          id="theme-toggle"
          onClick={toggleTheme}
          className={`w-8 h-8 shrink-0 rounded-full border ${settings.theme === 'dark' ? 'border-white/10 hover:bg-white/5' : 'border-gray-200 hover:bg-gray-100'} flex items-center justify-center`}
        >
          {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
        <div className="relative" ref={dropdownRef}>
          <button 
            id="profile-menu"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className={`w-8 h-8 shrink-0 rounded-full border ${settings.theme === 'dark' ? 'border-white/10 hover:bg-white/5' : 'border-gray-200 hover:bg-gray-100'} flex items-center justify-center overflow-hidden`}
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <User className="w-4 h-4" />
            )}
          </button>
          
          {isDropdownOpen && (
            <div className={`absolute right-0 top-full mt-2 w-56 rounded-2xl border overflow-hidden shadow-2xl z-50 ${settings.theme === 'dark' ? 'bg-[#1a1a1a] border-white/10' : 'bg-white border-gray-200'}`}>
              <div className="py-2">
                <Link to="/settings" onClick={() => setIsDropdownOpen(false)} className={`flex items-center gap-3 px-4 py-2.5 text-sm font-medium ${settings.theme === 'dark' ? 'hover:bg-white/5 text-white' : 'hover:bg-gray-50 text-gray-900'}`}>
                  <Settings className="w-4 h-4 opacity-70" /> {t('settings') || 'Einstellungen'}
                </Link>
                
                <div className={`h-px my-1 ${settings.theme === 'dark' ? 'bg-white/10' : 'bg-gray-100'}`} />
                
                <button 
                  onClick={() => {
                    setIsDropdownOpen(false);
                    setIsDonateOpen(true);
                  }} 
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium ${settings.theme === 'dark' ? 'hover:bg-white/5 text-white' : 'hover:bg-gray-50 text-gray-900'}`}
                >
                  <Heart className="w-4 h-4 text-rose-500" /> {t('donate')}
                </button>

                <button 
                  onClick={() => {
                    setIsDropdownOpen(false);
                    setContactModal({ isOpen: true, type: 'wishes' });
                  }} 
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium ${settings.theme === 'dark' ? 'hover:bg-white/5 text-white' : 'hover:bg-gray-50 text-gray-900'}`}
                >
                  <MessageSquare className="w-4 h-4 opacity-70" /> {t('send-a-message')}
                </button>

                <a
                  href="https://github.com/Vectrex71/RSSer"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsDropdownOpen(false)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium ${settings.theme === 'dark' ? 'hover:bg-white/5 text-white' : 'hover:bg-gray-50 text-gray-900'}`}
                >
                  <GitHubIcon className="w-4 h-4 opacity-70" /> GitHub
                </a>

                <div className={`h-px my-1 ${settings.theme === 'dark' ? 'bg-white/10' : 'bg-gray-100'}`} />

                <button onClick={handleLogout} className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium ${settings.theme === 'dark' ? 'hover:bg-red-500/10 text-red-400' : 'hover:bg-red-50 text-red-600'}`}>
                  <LogOut className="w-4 h-4" /> {auth.currentUser ? (t('logout') || 'Logout') : (t('login') || 'Login')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Search Overlay */}
      {isMobileSearchOpen && !(isAdmin || isSettings || isProfile) && (
        <div
          className={`md:hidden absolute inset-0 z-30 flex items-center gap-2 px-4 ${
            settings.theme === 'dark' ? 'bg-[#0a0a0a]' : 'bg-white'
          }`}
        >
          <div className="relative flex-1">
            <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${settings.theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`} />
            <input
              ref={mobileSearchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setIsMobileSearchOpen(false);
              }}
              placeholder={searchPlaceholder}
              className={`${settings.theme === 'dark' ? searchColorClassDark : searchColorClassLight} border rounded-full pl-9 pr-8 py-2 text-sm w-full focus:outline-none transition-colors`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full ${
                  settings.theme === 'dark' ? 'text-white/50 hover:text-white' : 'text-gray-400 hover:text-gray-700'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsMobileSearchOpen(false)}
            aria-label="Close search"
            className={`p-2 rounded-full transition-colors ${
              settings.theme === 'dark' ? 'text-white/70 hover:bg-white/10' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}
      </header>
      <ContactModal
        isOpen={contactModal.isOpen}
        onClose={() => setContactModal({ ...contactModal, isOpen: false })}
        type={contactModal.type}
      />
      <DonateModal
        isOpen={isDonateOpen}
        onClose={() => setIsDonateOpen(false)}
      />
    </>
  );
}
