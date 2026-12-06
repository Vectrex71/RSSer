import * as React from 'react';
import { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  Check,
  X,
  Loader2,
  Radio,
  Mic,
  Video,
  Rss,
  Lightbulb,
  Shield,
} from 'lucide-react';
import { tr } from '../lib/t';
import { useSettings } from '../context/SettingsContext';
import { FaqSection } from './FaqSection';
import { auth, db } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, getCountFromServer } from 'firebase/firestore';
import { useNavigate, useLocation } from 'react-router-dom';

const FALLBACK_SOURCES_COUNT = 2500;
const SOURCES_COUNT_CACHE_KEY = 'rsser_public_sources_count';

export function LandingPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const { settings } = useSettings();
  const location = useLocation();
  const navigate = useNavigate();

  const [isAuthChecking, setIsAuthChecking] = useState(() => {
    if (window.location.hash || location.hash) return false;
    return localStorage.getItem('rsser_logged_in') === 'true';
  });

  const [sourcesCount, setSourcesCount] = useState<number>(() => {
    try {
      const cached = sessionStorage.getItem(SOURCES_COUNT_CACHE_KEY);
      if (cached) {
        const parsed = parseInt(cached, 10);
        if (!Number.isNaN(parsed) && parsed > 0) return parsed;
      }
    } catch {}
    return FALLBACK_SOURCES_COUNT;
  });

  useEffect(() => {
    let cancelled = false;
    const loadRealCount = async () => {
      try {
        if (sessionStorage.getItem(SOURCES_COUNT_CACHE_KEY)) return;
      } catch {}
      try {
        const snap = await getCountFromServer(collection(db, 'publicSources'));
        const count = snap.data().count;
        if (!cancelled && count > 0) {
          setSourcesCount(count);
          try {
            sessionStorage.setItem(SOURCES_COUNT_CACHE_KEY, String(count));
          } catch {}
        }
      } catch {
        // Silently keep trustworthy fallback count
      }
    };
    loadRealCount();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.title = 'RSSer News';
  }, []);

  useEffect(() => {
    if (loading) {
      setProgress(0);
      const interval = setInterval(() => {
        setProgress((prev) => Math.min(prev + 2, 90));
      }, 50);
      return () => clearInterval(interval);
    } else {
      setProgress(100);
      const timer = setTimeout(() => setProgress(0), 300);
      return () => clearTimeout(timer);
    }
  }, [loading]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        localStorage.setItem('rsser_logged_in', 'true');
        if (location.hash || window.location.hash) {
          setIsAuthChecking(false);
          return;
        }

        let startPage = '/discover';
        try {
          const cachedSettings = localStorage.getItem('rsser-settings');
          if (cachedSettings) {
            const parsed = JSON.parse(cachedSettings);
            if (parsed && parsed.startPage) startPage = parsed.startPage;
          }
        } catch {}

        navigate(startPage, { replace: true });
      } else {
        localStorage.removeItem('rsser_logged_in');
        setIsAuthChecking(false);
      }
    });
    return () => unsubscribe();
  }, [navigate, location.hash]);

  useEffect(() => {
    if (location.hash === '#pricing') {
      const element = document.getElementById('pricing');
      if (element) {
        setTimeout(() => element.scrollIntoView({ behavior: 'smooth', block: 'start' }), 500);
      }
    } else if (location.hash === '#warteliste-form') {
      const element = document.getElementById('warteliste-form');
      if (element) {
        setTimeout(() => element.scrollIntoView({ behavior: 'smooth' }), 500);
      }
    }
  }, [location.hash]);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await fetch('/api/waiting-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (response.ok) {
        setMessage(tr(settings.language, 'Thanks for subscribing!', 'Danke für deine Anmeldung!'));
        setEmail('');
        confetti({
          particleCount: 120,
          spread: 70,
          origin: { y: 0.6 },
        });
      } else {
        setMessage(
          tr(
            settings.language,
            'Registration failed. Please try again later.',
            'Fehler bei der Anmeldung. Bitte versuche es später erneut.'
          )
        );
      }
    } catch {
      setMessage(tr(settings.language, 'An error occurred.', 'Ein Fehler ist aufgetreten.'));
    } finally {
      setLoading(false);
    }
  };

  if (isAuthChecking) {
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

  const formattedCount = sourcesCount.toLocaleString(
    settings.language === 'de'
      ? 'de-DE'
      : settings.language === 'fr'
        ? 'fr-FR'
        : settings.language === 'es'
          ? 'es-ES'
          : 'en-US'
  );

  return (
    <div className="flex-1 bg-white dark:bg-[#0a0a0a] text-gray-900 dark:text-white font-sans relative w-full overflow-hidden">
      {/* Hero Section */}
      <section className="relative h-[580px] w-full flex items-center justify-center text-white overflow-hidden">
        <video
          key={settings.language + '-hero-v999'}
          autoPlay
          loop
          muted
          playsInline
          src="/HeroVideo.mp4?v=fresh_999"
          className="absolute inset-0 w-full h-full object-cover blur-[6px]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/45 to-black/65" />

        {/* Mascot */}
        <img
          src="/RSS_Bot_Leer.png"
          alt="RSSer Bot"
          className="absolute top-[20%] left-1/2 -translate-x-1/2 h-auto z-5 hidden md:block opacity-100 pointer-events-none"
        />

        {/* Hero Text */}
        <div className="relative z-10 text-center px-6 max-w-3xl mx-auto">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="inline-flex items-center justify-center gap-3 mb-5 cursor-pointer hover:opacity-90 transition-opacity"
          >
            <img
              src="/RSSerLogo.png"
              alt="RSSer Logo"
              className="w-14 h-14 rounded-xl object-contain"
              style={{ imageRendering: '-webkit-optimize-contrast' }}
            />
            <span className="text-4xl md:text-5xl font-bold tracking-tight">RSSer News</span>
          </button>

          <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-5 text-balance">
            {settings.language === 'de' ? (
              <>
                <span style={{ color: 'var(--brand-orange)' }}>DEIN</span> Feed,{' '}
                <span style={{ color: 'var(--brand-orange)' }}>DEINE</span> Regeln.
              </>
            ) : settings.language === 'fr' ? (
              <>
                <span style={{ color: 'var(--brand-orange)' }}>VOTRE</span> fil,{' '}
                <span style={{ color: 'var(--brand-orange)' }}>VOS</span> règles.
              </>
            ) : settings.language === 'es' ? (
              <>
                <span style={{ color: 'var(--brand-orange)' }}>TU</span> feed,{' '}
                <span style={{ color: 'var(--brand-orange)' }}>TUS</span> reglas.
              </>
            ) : (
              <>
                <span style={{ color: 'var(--brand-orange)' }}>YOUR</span> Feed,{' '}
                <span style={{ color: 'var(--brand-orange)' }}>YOUR</span> Rules.
              </>
            )}
          </h1>

          <p className="text-lg md:text-xl text-white/90 max-w-2xl mx-auto mb-6 leading-relaxed">
            {tr(
              settings.language,
              'The ultimate home for RSS, Podcasts, YouTube and Radio. (Without the noise of the World Wide Web)',
              'Das ultimative Zuhause für RSS, Podcasts, YouTube und Radio. (Ohne den Lärm des World Wide Webs)'
            )}
          </p>

          <p className="text-sm text-white/80 font-medium tabular-nums">
            {settings.language === 'de'
              ? `${formattedCount}+ kuratierte Medienquellen · 100 % kostenlos · tracker-frei`
              : settings.language === 'fr'
                ? `${formattedCount}+ sources de médias · 100 % gratuit · sans suivi`
                : settings.language === 'es'
                  ? `${formattedCount}+ fuentes de medios · 100 % gratis · sin rastreo`
                  : `${formattedCount}+ curated media sources · 100% free · tracker-free`}
          </p>
        </div>
      </section>

      <main className="max-w-6xl mx-auto mt-[-76px] relative z-20 px-6 space-y-16 md:space-y-24 pb-28">
        {/* Core Media Pillars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: Rss,
              title: 'RSS Reader',
              desc: tr(
                settings.language,
                'Never miss an article from your favorite feeds and sources.',
                'Verpasse nie wieder einen Artikel deiner Lieblingsquellen und Feeds.'
              ),
            },
            {
              icon: Mic,
              title: 'Podcasts',
              desc: tr(
                settings.language,
                'Your favorite shows in one place.',
                'Deine Lieblingsshows an einem Ort.'
              ),
            },
            {
              icon: Radio,
              title: 'Live Radio',
              desc: tr(
                settings.language,
                'Your stations, seamless and ad-free.',
                'Deine Sender, nahtlos und werbefrei.'
              ),
            },
            {
              icon: Video,
              title: 'YouTube',
              desc: tr(
                settings.language,
                'Enjoy videos without the noise.',
                'Videos genießen ohne den Lärm.'
              ),
            },
          ].map((feat, i) => (
            <div
              key={i}
              className="p-6 rounded-xl glass-effect border border-gray-200 dark:border-white/10 transition-transform duration-200 hover:-translate-y-1 hover:border-[var(--brand-orange)]/60"
            >
              <feat.icon className="w-8 h-8 text-[var(--brand-orange)] mb-4" />
              <h3 className="text-lg font-bold mb-1.5 text-gray-900 dark:text-white">{feat.title}</h3>
              <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">{feat.desc}</p>
            </div>
          ))}
        </div>

        {/* Manifesto + Explainer Video */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-4 flex flex-col gap-6">
            <div className="p-7 rounded-xl glass-effect border border-gray-200 dark:border-white/10">
              <Lightbulb className="w-8 h-8 text-[var(--brand-orange)] mb-3.5" />
              <h2 className="text-xl font-bold mb-2 text-gray-900 dark:text-white">
                {tr(settings.language, 'Understand RSS', 'RSS verstehen')}
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                {tr(
                  settings.language,
                  'RSS is not a relic, but your liberation from the algorithm. Find out how to use courier services for your sources.',
                  'RSS ist kein Relikt, sondern deine Befreiung vom Algorithmus. Erfahre, wie du Kurier-Dienste für deine Quellen nutzt.'
                )}
              </p>
            </div>

            <div className="p-7 rounded-xl glass-effect border border-gray-200 dark:border-white/10 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--brand-orange)] mb-2">
                  {tr(settings.language, 'Mind Control vs. Freedom', 'Bewusste Kuration')}
                </p>
                <h3 className="text-lg font-bold mb-2.5 text-gray-900 dark:text-white leading-snug">
                  {tr(
                    settings.language,
                    'The Algorithm is NOT your friend.',
                    'Der Algorithmus ist NICHT dein Freund.'
                  )}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                  {tr(
                    settings.language,
                    'Social media feeds are designed to keep you angry, active, and scrolling. RSSer lets you choose exactly what reaches your mind, when it reaches you.',
                    'Social-Media-Feeds sind darauf ausgelegt, dich emotional geladen und endlos am Scrollen zu halten. RSSer überlässt dir die volle Kontrolle darüber, was wann deinen Kopf erreicht.'
                  )}
                </p>
              </div>

              <div className="pt-4 mt-5 border-t border-gray-200/80 dark:border-white/10 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>{tr(settings.language, 'Manifesto 01', 'Manifest 01')}</span>
                <span className="italic font-semibold text-[var(--brand-orange)]">
                  {tr(settings.language, 'Take charge.', 'Nimm das Steuer selbst in die Hand.')}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 flex flex-col overflow-hidden rounded-xl glass-effect border border-gray-200 dark:border-white/10">
            <div className="aspect-video w-full bg-black overflow-hidden flex items-center justify-center">
              <video
                key={settings.language + '-main-v999'}
                className="w-full h-full object-cover"
                controls
                playsInline
                preload="metadata"
                src={
                  settings.language === 'fr'
                    ? '/F.mp4?v=fresh_999'
                    : settings.language === 'en'
                      ? '/E.mp4?v=fresh_999'
                      : settings.language === 'es'
                        ? '/S.mp4?v=fresh_999'
                        : '/D.mp4?v=fresh_999'
                }
              >
                {tr(
                  settings.language,
                  'Your browser does not support the video tag.',
                  'Dein Browser unterstützt dieses Video nicht.'
                )}
              </video>
            </div>
            <div className="p-7">
              <h2 className="text-xl md:text-2xl font-bold mb-2.5 text-gray-900 dark:text-white">
                {tr(
                  settings.language,
                  'Why RSS is key today',
                  'Warum RSS heutzutage der Schlüssel ist'
                )}
              </h2>
              <p className="text-sm md:text-base text-gray-600 dark:text-gray-300 leading-relaxed">
                {tr(
                  settings.language,
                  'In a world full of noise and unsolicited recommendation algorithms, RSSer gives you the opportunity to control your digital content yourself. Find out how you can regain full control and focus with this technology.',
                  'In einer Welt voller Lärm und ungefragter Empfehlungs-Algorithmen bietet RSSer dir die Möglichkeit, deine digitalen Inhalte selbst zu bestimmen. Finde heraus, wie du mit dieser Technologie wieder die volle Kontrolle und Fokus zurückgewinnst.'
                )}
              </p>
            </div>
          </div>
        </section>

        {/* Popular Sources Scroller */}
        <section className="py-8 glass-effect rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
          <h2 className="text-xl md:text-2xl font-bold mb-6 text-center px-4">
            {tr(
              settings.language,
              'Subscribe to your favorite sources',
              'Abonniere deine Lieblingsquellen'
            )}
          </h2>
          <div className="relative flex overflow-hidden">
            <div className="flex gap-8 animate-scroll whitespace-nowrap">
              {[...Array(2)].map((_, setIndex) => (
                <div key={setIndex} className="flex gap-8">
                  {[
                    { name: 'NY Times', domain: 'nytimes.com' },
                    { name: 'Heise', domain: 'heise.de' },
                    { name: 'Spiegel', domain: 'spiegel.de' },
                    { name: 'BBC News', domain: 'bbc.com' },
                    { name: 'The Verge', domain: 'theverge.com' },
                    { name: 'Zeit', domain: 'zeit.de' },
                    { name: 'Guardian', domain: 'theguardian.com' },
                    { name: 'CNN', domain: 'cnn.com' },
                    { name: 'Wired', domain: 'wired.com' },
                    { name: 'NZZ', domain: 'nzz.ch' },
                    { name: 'Golem', domain: 'golem.de' },
                    { name: 'Washington Post', domain: 'washingtonpost.com' },
                    { name: 'TechCrunch', domain: 'techcrunch.com' },
                    { name: 'Bloomberg', domain: 'bloomberg.com' },
                    { name: 'Welt', domain: 'welt.de' },
                    { name: 'FAZ', domain: 'faz.net' },
                    { name: 'Forbes', domain: 'forbes.com' },
                    { name: 'AP News', domain: 'ap.org' },
                    { name: 'HuffPost', domain: 'huffpost.com' },
                  ].map((source, i) => (
                    <div
                      key={`${setIndex}-${i}`}
                      className="inline-flex flex-shrink-0 w-28 h-28 flex-col items-center justify-center p-2 transition-transform duration-200 hover:scale-105"
                    >
                      <img
                        src={`https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=http://${source.domain}&size=128`}
                        alt={source.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 object-contain mb-2 rounded-lg"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="%239ca3af" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>';
                        }}
                      />
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400 truncate w-full text-center">
                        {source.name}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Device Preview */}
        <section className="space-y-4">
          <div className="flex justify-center">
            <img
              src={settings.theme === 'dark' ? '/MainImageDark.webp' : '/MainImage.webp'}
              alt="RSSer Desktop & Mobile Preview"
              loading="lazy"
              className="w-full max-w-5xl h-auto rounded-xl mx-auto"
            />
          </div>
          <p className="text-sm text-center text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            {settings.language === 'de' ? (
              <>
                Läuft auf <span className="font-semibold text-[var(--brand-orange)]">allen</span>{' '}
                deinen Endgeräten, überall aktuell dank{' '}
                <span className="font-semibold text-[var(--brand-orange)]">CloudSync</span> auf
                redundanten{' '}
                <span className="font-medium">
                  <span style={{ color: '#4285F4' }}>G</span>
                  <span style={{ color: '#EA4335' }}>o</span>
                  <span style={{ color: '#FBBC05' }}>o</span>
                  <span style={{ color: '#4285F4' }}>g</span>
                  <span style={{ color: '#34A853' }}>l</span>
                  <span style={{ color: '#EA4335' }}>e</span>
                </span>{' '}
                Servern.
              </>
            ) : settings.language === 'fr' ? (
              <>
                Fonctionne sur{' '}
                <span className="font-semibold text-[var(--brand-orange)]">tous</span> vos
                appareils, toujours à jour partout grâce à{' '}
                <span className="font-semibold text-[var(--brand-orange)]">CloudSync</span> sur des
                serveurs{' '}
                <span className="font-medium">
                  <span style={{ color: '#4285F4' }}>G</span>
                  <span style={{ color: '#EA4335' }}>o</span>
                  <span style={{ color: '#FBBC05' }}>o</span>
                  <span style={{ color: '#4285F4' }}>g</span>
                  <span style={{ color: '#34A853' }}>l</span>
                  <span style={{ color: '#EA4335' }}>e</span>
                </span>{' '}
                redondants.
              </>
            ) : settings.language === 'es' ? (
              <>
                Funciona en{' '}
                <span className="font-semibold text-[var(--brand-orange)]">todos</span> tus
                dispositivos, siempre actualizado gracias a{' '}
                <span className="font-semibold text-[var(--brand-orange)]">CloudSync</span> en
                servidores redundantes de{' '}
                <span className="font-medium">
                  <span style={{ color: '#4285F4' }}>G</span>
                  <span style={{ color: '#EA4335' }}>o</span>
                  <span style={{ color: '#FBBC05' }}>o</span>
                  <span style={{ color: '#4285F4' }}>g</span>
                  <span style={{ color: '#34A853' }}>l</span>
                  <span style={{ color: '#EA4335' }}>e</span>
                </span>
                .
              </>
            ) : (
              <>
                Runs on <span className="font-semibold text-[var(--brand-orange)]">all</span> your
                devices, always up to date everywhere thanks to{' '}
                <span className="font-semibold text-[var(--brand-orange)]">CloudSync</span> on
                redundant{' '}
                <span className="font-medium">
                  <span style={{ color: '#4285F4' }}>G</span>
                  <span style={{ color: '#EA4335' }}>o</span>
                  <span style={{ color: '#FBBC05' }}>o</span>
                  <span style={{ color: '#4285F4' }}>g</span>
                  <span style={{ color: '#34A853' }}>l</span>
                  <span style={{ color: '#EA4335' }}>e</span>
                </span>{' '}
                servers.
              </>
            )}
          </p>
        </section>

        {/* Comparison Section */}
        <section className="pt-8 border-t border-gray-200 dark:border-white/10">
          <h2 className="text-2xl md:text-3xl font-bold mb-3 text-center">
            {tr(
              settings.language,
              'Why RSSer Outperforms Others',
              'Warum RSSer die Nase vorn hat'
            )}
          </h2>
          <p className="text-gray-600 dark:text-gray-300 text-center max-w-2xl mx-auto mb-10 text-sm sm:text-base">
            {tr(
              settings.language,
              'A direct comparison between RSSer and traditional RSS readers like Feedly or Inoreader. See why RSSer is the ultimate modern news experience.',
              'Ein direkter Vergleich zwischen RSSer und traditionellen RSS-Readern wie Feedly oder Inoreader. Erfahre, warum RSSer das ultimative, moderne Nachrichtenerlebnis bietet.'
            )}
          </p>

          <div className="w-full overflow-x-auto rounded-xl glass-effect border border-gray-200 dark:border-white/10">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-gray-200 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02]">
                  <th className="p-4 md:p-5 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wider w-1/4">
                    {tr(settings.language, 'Feature', 'Funktion')}
                  </th>
                  <th className="p-4 md:p-5 font-bold text-[var(--brand-orange)] text-xs uppercase tracking-wider bg-[var(--brand-orange)]/5 w-1/4 text-center border-x border-gray-200/70 dark:border-white/10">
                    RSSer News
                  </th>
                  <th className="p-4 md:p-5 font-semibold text-emerald-600 dark:text-emerald-400 text-xs uppercase tracking-wider w-1/4 text-center">
                    Feedly
                  </th>
                  <th className="p-4 md:p-5 font-semibold text-blue-600 dark:text-blue-400 text-xs uppercase tracking-wider w-1/4 text-center">
                    Inoreader
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200/70 dark:divide-white/10">
                {[
                  {
                    name: tr(
                      settings.language,
                      'Media Diversity (All-in-One)',
                      'Medienvielfalt (Alles-in-Einem)'
                    ),
                    desc: tr(
                      settings.language,
                      'Integrate RSS, Podcasts, Live-Radio and YouTube in a single, beautiful dashboard.',
                      'Integriere RSS, Podcasts, Live-Radio und YouTube in einem einzigen, schönen Dashboard.'
                    ),
                    rsser: {
                      val: tr(
                        settings.language,
                        'All integrated seamlessly',
                        'Alles nahtlos integriert'
                      ),
                      ok: true,
                    },
                    feedly: {
                      val: tr(settings.language, 'RSS & YouTube only', 'Nur RSS & YouTube'),
                      ok: false,
                    },
                    inoreader: {
                      val: tr(
                        settings.language,
                        'RSS, YouTube & simple Podcasts',
                        'RSS, YouTube & einfache Podcasts'
                      ),
                      ok: false,
                      partial: true,
                    },
                  },
                  {
                    name: tr(
                      settings.language,
                      'Integrated Media Player',
                      'Integrierter Mediaplayer'
                    ),
                    desc: tr(
                      settings.language,
                      'Continuous background audio playback for podcasts and live radio with playlist queue.',
                      'Kontinuierliche Hintergrund-Wiedergabe für Podcasts und Radio mit Playlist-Warteschlange.'
                    ),
                    rsser: {
                      val: tr(
                        settings.language,
                        'Yes, with global player bar',
                        'Ja, mit globaler Player-Leiste'
                      ),
                      ok: true,
                    },
                    feedly: {
                      val: tr(
                        settings.language,
                        'No (external links only)',
                        'Nein (nur externe Links)'
                      ),
                      ok: false,
                    },
                    inoreader: {
                      val: tr(
                        settings.language,
                        'Rudimentary player only',
                        'Nur rudimentärer Player'
                      ),
                      ok: false,
                      partial: true,
                    },
                  },
                  {
                    name: tr(
                      settings.language,
                      'Absolute Privacy & Tracker-free',
                      '100% Tracking-Freiheit & Datenschutz'
                    ),
                    desc: tr(
                      settings.language,
                      'No advertising banners, no profiling cookies, and complete protection of your reading habits.',
                      'Keine Werbebanner, keine Profilierungs-Cookies und absoluter Schutz deiner Lesegewohnheiten.'
                    ),
                    rsser: {
                      val: tr(
                        settings.language,
                        'Yes, strictly tracker-free',
                        'Ja, strikt tracker-frei'
                      ),
                      ok: true,
                    },
                    feedly: {
                      val: tr(
                        settings.language,
                        'Ads & trackers in free mode',
                        'Werbung & Tracker im Free-Modus'
                      ),
                      ok: false,
                    },
                    inoreader: {
                      val: tr(
                        settings.language,
                        'Ads & trackers in free mode',
                        'Werbung & Tracker im Free-Modus'
                      ),
                      ok: false,
                    },
                  },
                  {
                    name: tr(
                      settings.language,
                      '100% Free & Unlimited',
                      '100% Kostenlos & Unbegrenzt'
                    ),
                    desc: tr(
                      settings.language,
                      'No subscriptions, no paywalls, unlimited sources and full layout freedom.',
                      'Keine Abos, keine Paywalls, unbegrenzte Quellen und volle Gestaltungsfreiheit.'
                    ),
                    rsser: {
                      val: tr(
                        settings.language,
                        '100% Free for everyone (Forever)',
                        '100% Kostenlos für alle (Für immer)'
                      ),
                      ok: true,
                    },
                    feedly: {
                      val: tr(
                        settings.language,
                        'Expensive plans ($8.25 - $12+/mo)',
                        'Teure Pro-Pläne ($8.25 - $12+/Mo)'
                      ),
                      ok: false,
                    },
                    inoreader: {
                      val: tr(
                        settings.language,
                        'Very complex, high pricing tiers',
                        'Sehr teuer und komplexe Abostufen'
                      ),
                      ok: false,
                    },
                  },
                ].map((row, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-black/[0.015] dark:hover:bg-white/[0.015] transition-colors"
                  >
                    <td className="p-4 md:p-5">
                      <div className="font-semibold text-gray-900 dark:text-white text-xs sm:text-sm">
                        {row.name}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-xs leading-normal">
                        {row.desc}
                      </div>
                    </td>
                    <td className="p-4 md:p-5 bg-[var(--brand-orange)]/5 border-x border-gray-200/70 dark:border-white/10 text-center">
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <Check className="w-5 h-5 text-emerald-500 stroke-[3]" />
                        <span className="text-xs font-semibold text-gray-900 dark:text-white">
                          {row.rsser.val}
                        </span>
                      </div>
                    </td>
                    <td className="p-4 md:p-5 text-center">
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        {row.feedly.ok ? (
                          <Check className="w-5 h-5 text-emerald-500 stroke-[2.5]" />
                        ) : (
                          <X className="w-5 h-5 text-red-400/80 stroke-[2]" />
                        )}
                        <span className="text-xs text-gray-600 dark:text-gray-400 tabular-nums">
                          {row.feedly.val}
                        </span>
                      </div>
                    </td>
                    <td className="p-4 md:p-5 text-center">
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        {row.inoreader.ok ? (
                          <Check className="w-5 h-5 text-emerald-500 stroke-[2.5]" />
                        ) : row.inoreader.partial ? (
                          <Check className="w-5 h-5 text-amber-500 stroke-[2]" />
                        ) : (
                          <X className="w-5 h-5 text-red-400/80 stroke-[2]" />
                        )}
                        <span className="text-xs text-gray-600 dark:text-gray-400">
                          {row.inoreader.val}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* How it works */}
        <section>
          <h2 className="text-2xl md:text-3xl font-bold mb-10 text-center">
            {tr(settings.language, 'How RSSer works', 'So funktioniert RSSer')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: tr(settings.language, 'Subscribe to sources', 'Quellen abonnieren'),
                desc: tr(
                  settings.language,
                  'Link all your feeds, podcasts, and YouTube channels in one central place.',
                  'Verknüpfe all deine Feeds, Podcasts und YouTube-Kanäle an einem zentralen Ort.'
                ),
              },
              {
                title: tr(settings.language, 'Consolidate', 'Konsolidieren'),
                desc: tr(
                  settings.language,
                  'RSSer brings order to the flood of information and creates a clear overview.',
                  'RSSer bringt Ordnung in die Informationsflut und schafft einen klaren Überblick.'
                ),
              },
              {
                title: tr(settings.language, 'Enjoy', 'Genießen'),
                desc: tr(
                  settings.language,
                  'Consume your content without distraction, tracking, or algorithm noise.',
                  'Konsumiere deine Inhalte ohne Ablenkung, Tracking oder Algorithmus-Lärm.'
                ),
              },
            ].map((step, i) => (
              <div
                key={i}
                className="p-7 rounded-xl glass-effect border border-gray-200 dark:border-white/10"
              >
                <div className="text-xs font-mono font-semibold text-[var(--brand-orange)] mb-3 tabular-nums">
                  0{i + 1}.
                </div>
                <h3 className="text-lg font-bold mb-2 text-gray-900 dark:text-white">
                  {step.title}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <div className="grid grid-cols-12">
          <FaqSection />
        </div>

        {/* Newsletter Form */}
        <section
          id="warteliste-form"
          className="p-7 md:p-8 rounded-xl glass-effect border border-gray-200 dark:border-white/10 max-w-3xl mx-auto text-center scroll-mt-[25vh]"
        >
          <h3 className="text-xl md:text-2xl font-bold mb-2 text-[var(--brand-orange)]">
            {tr(settings.language, 'Newsletter', 'Newsletter')}
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
            {tr(
              settings.language,
              'Sign up to receive exclusive insights and updates from RSSer. Always stay up to date.',
              'Melde dich an, um exklusive Einblicke und Updates von RSSer zu erhalten. Bleibe immer auf dem Laufenden.'
            )}
          </p>
          <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-grow">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={tr(settings.language, 'Your email address', 'Deine Email Adresse')}
                className="w-full px-4 py-3 text-sm rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-[#0d1016] text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--brand-orange)]/40 focus:border-[var(--brand-orange)] transition-all"
                disabled={loading}
                required
              />
              <div
                className="absolute bottom-0 left-0 h-0.5 bg-[var(--brand-orange)] transition-all duration-300 rounded-b-lg"
                style={{ width: `${progress}%` }}
              />
            </div>
            <button
              type="submit"
              className="bg-[var(--brand-orange)] text-white px-6 py-3 rounded-lg text-sm font-semibold hover:bg-orange-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              disabled={loading}
            >
              {tr(settings.language, 'Subscribe', 'Anmelden')}
            </button>
          </form>
          {message && <p className="mt-4 text-sm font-medium">{message}</p>}
        </section>

        {/* Final 100% Free CTA */}
        <section id="pricing" className="scroll-mt-24">
          <div className="max-w-3xl mx-auto p-8 sm:p-12 rounded-2xl glass-effect border border-gray-200 dark:border-white/10 text-center">
            <div className="inline-flex items-center gap-2 text-[var(--brand-orange)] font-semibold text-xs mb-4">
              <Shield className="w-4 h-4" />
              <span>{tr(settings.language, '100% Free & Open', '100% Kostenlos & Offen')}</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-bold mb-4 text-gray-900 dark:text-white text-balance">
              {tr(
                settings.language,
                'No Paywalls. No Subscriptions. Just News.',
                'Keine Paywalls. Keine Abos. Nur News.'
              )}
            </h2>
            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 max-w-xl mx-auto mb-8 leading-relaxed">
              {tr(
                settings.language,
                'RSSer is built for readers. Enjoy unlimited RSS feeds, podcasts, radio stations, and YouTube channels completely free of charge, with zero tracking and zero ads.',
                'RSSer wurde für Leser gebaut. Genieße unbegrenzte RSS-Feeds, Podcasts, Radio-Sender und YouTube-Kanäle völlig kostenlos, ohne Tracking und ohne Werbung.'
              )}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mb-8 text-sm text-gray-700 dark:text-gray-300">
              <span>{tr(settings.language, 'Unlimited Feeds', 'Unbegrenzte Feeds')}</span>
              <span aria-hidden="true" className="opacity-30">·</span>
              <span>{tr(settings.language, 'Podcasts & Radio', 'Podcasts & Radio')}</span>
              <span aria-hidden="true" className="opacity-30">·</span>
              <span>CloudSync</span>
              <span aria-hidden="true" className="opacity-30">·</span>
              <span>{tr(settings.language, '100% Tracker-Free', '100% Werbefrei')}</span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="bg-[var(--brand-orange)] hover:bg-orange-600 text-white font-semibold text-sm py-3.5 px-8 rounded-full shadow-lg shadow-orange-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              {tr(settings.language, 'START NOW FOR FREE', 'JETZT KOSTENLOS STARTEN')}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
