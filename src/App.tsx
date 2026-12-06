import { BrowserRouter, Routes, Route, useLocation, Navigate, useNavigate } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { tr } from './lib/t';
import { ModalProvider } from './context/ModalContext';
import { MediaProvider } from './context/MediaContext';
import { LandingPage } from './components/LandingPage';
import { AppShell } from './components/layout/AppShell';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { GlobalMediaPlayer } from './components/layout/GlobalMediaPlayer';
import { Loader2 } from 'lucide-react';
import { sendMonitorHit } from './lib/telemetry';

// Lazy-load secondary and heavy dashboard routes for faster initial load
const LoginPage = lazy(() => import('./components/LoginPage').then(m => ({ default: m.LoginPage })));
const AuthActionPage = lazy(() => import('./components/AuthActionPage').then(m => ({ default: m.AuthActionPage })));
const ImpressumPage = lazy(() => import('./components/ImpressumPage').then(m => ({ default: m.ImpressumPage })));
const DatenschutzPage = lazy(() => import('./components/DatenschutzPage').then(m => ({ default: m.DatenschutzPage })));
const SettingsPage = lazy(() => import('./components/SettingsPage').then(m => ({ default: m.SettingsPage })));
const DiscoverPage = lazy(() => import('./components/dashboard/DiscoverPage').then(m => ({ default: m.DiscoverPage })));
const AdminPage = lazy(() => import('./components/dashboard/AdminPage').then(m => ({ default: m.AdminPage })));
const RssPage = lazy(() => import('./components/dashboard/RssPage').then(m => ({ default: m.RssPage })));
const RadioPage = lazy(() => import('./components/dashboard/RadioPage').then(m => ({ default: m.RadioPage })));

function PageLoader() {
  return (
    <div className="flex-1 min-h-[50vh] flex items-center justify-center">
      <Loader2 className="w-7 h-7 animate-spin text-[var(--brand-orange)]" />
    </div>
  );
}

function ScrollToHash() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const element = document.getElementById(location.hash.substring(1));
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 300);
      }
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  return null;
}

function HomeRoute() {
  const { settings } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const [checking, setChecking] = useState(() => {
    if (window.location.hash || location.hash) return false;
    return localStorage.getItem('rsser_logged_in') === 'true';
  });

  useEffect(() => {
    if (window.location.hash || location.hash) {
      setChecking(false);
      return;
    }

    const isLoggedIn = localStorage.getItem('rsser_logged_in') === 'true';
    if (isLoggedIn) {
      let startPage = '/discover';
      try {
        const cachedSettings = localStorage.getItem('rsser-settings');
        if (cachedSettings) {
          const parsed = JSON.parse(cachedSettings);
          if (parsed && parsed.startPage) startPage = parsed.startPage;
        }
      } catch (e) {}

      navigate(startPage, { replace: true });
      return;
    } else {
      setChecking(false);
    }
  }, [navigate, location.hash]);

  if (checking) {
    return (
      <div className="fixed inset-0 z-[9999] bg-white dark:bg-[#0a0a0a] flex flex-col items-center justify-center text-neutral-900 dark:text-white transition-colors duration-150">
        <div className="flex flex-col items-center gap-4 animate-fade-in">
          <img
            src="/RSSerLogo.png"
            alt="RSSer Logo"
            className="w-16 h-16 rounded-2xl object-contain mb-2 shadow-sm drop-shadow-sm"
            style={{ imageRendering: '-webkit-optimize-contrast' }}
          />
          <Loader2 className="w-8 h-8 animate-spin text-[var(--brand-orange)]" />
          <p className="text-xs font-mono tracking-[0.25em] uppercase text-neutral-500 dark:text-white/60">
            {tr(settings.language, 'CONNECTING...', 'VERBINDEN...')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Header />
      <LandingPage />
      <Footer />
    </>
  );
}

export default function App() {
  useEffect(() => {
    document.title = 'RSSer News';
    sendMonitorHit();
  }, []);

  return (
    <BrowserRouter>
      <ScrollToHash />
      <div className="bg-white dark:bg-[#0a0a0a] text-black dark:text-white min-h-screen flex flex-col transition-colors duration-300">
        <SettingsProvider>
          <ModalProvider>
            <MediaProvider>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<HomeRoute />} />
                  <Route path="/impressum" element={<><Header /><ImpressumPage /><Footer /></>} />
                  <Route path="/datenschutz" element={<><Header /><DatenschutzPage /><Footer /></>} />
                  <Route path="/warteliste" element={<Navigate to="/login" replace />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/reset-password" element={<AuthActionPage />} />
                  <Route path="/settings" element={<AppShell><SettingsPage /></AppShell>} />
                  <Route path="/profile" element={<Navigate to="/settings" replace />} />
                  <Route path="/discover" element={<AppShell><DiscoverPage /></AppShell>} />
                  <Route path="/discover/:category" element={<AppShell><DiscoverPage /></AppShell>} />
                  <Route path="/admin" element={<AppShell><AdminPage /></AppShell>} />
                  <Route path="/admin/:category" element={<AppShell><AdminPage /></AppShell>} />
                  <Route path="/rss-feeds" element={<AppShell><RssPage /></AppShell>} />
                  <Route path="/podcasts" element={<AppShell><RssPage type="podcasts" /></AppShell>} />
                  <Route path="/youtube" element={<AppShell><RssPage type="youtube" /></AppShell>} />
                  <Route path="/radio" element={<AppShell><RadioPage /></AppShell>} />
                  <Route path="/webcam" element={<Navigate to="/discover" replace />} />
                  <Route path="/discover/webcam" element={<Navigate to="/discover" replace />} />
                  <Route path="/discover/webcams" element={<Navigate to="/discover" replace />} />
                  <Route path="/discover/blog" element={<Navigate to="/discover" replace />} />
                  <Route path="/discover/blogs" element={<Navigate to="/discover" replace />} />
                  <Route path="/blogs/*" element={<Navigate to="/discover" replace />} />
                  <Route path="/blog/*" element={<Navigate to="/discover" replace />} />
                </Routes>
              </Suspense>
              <GlobalMediaPlayer />
            </MediaProvider>
          </ModalProvider>
        </SettingsProvider>
      </div>
    </BrowserRouter>
  );
}
