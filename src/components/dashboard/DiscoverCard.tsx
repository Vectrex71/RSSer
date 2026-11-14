import React from 'react';
import { Play, Plus, Trash2, Edit3, Loader2, Check, User, ExternalLink, Radio as RadioIcon, Podcast as PodcastIcon, Youtube as YoutubeIcon, Camera as CameraIcon, Rss as RssIcon, FileText } from 'lucide-react';
import { tr } from '../../lib/t';
import { useSettings } from '../../context/SettingsContext';
import { useTranslation } from '../../hooks/useTranslation';
import { getRootDomain } from '../../lib/utils';

export interface DiscoverCardProps {
  item: any;
  category: string;
  isAlreadyAdded: boolean;
  matchingItem?: any;
  isAdding?: boolean;
  isPreviewing?: boolean;
  isAdmin?: boolean;
  onAdd: (item: any, fallbackImage: string | null) => void;
  onDeleteUserSource: (id: string, isRadio: boolean) => void;
  onCardClick: (e: React.MouseEvent, item: any, isAlreadyAdded: boolean) => void;
  onEdit?: (item: any) => void;
  onEditUser?: (item: any, matchingItem: any) => void;
  onDeletePublic?: (id: string) => void;
  onPreviewPodcast?: (url: string, title: string, img: string | null) => void;
  onPreviewRadio?: (url: string, title: string, img: string | null) => void;
  onAuthorClick?: (authorId: string) => void;
}

const getFlagEmoji = (lang: string | undefined): string => {
  if (!lang) return '🇩🇪';
  const l = lang.toLowerCase();
  switch (l) {
    case 'de': return '🇩🇪';
    case 'en': return '🇬🇧';
    case 'fr': return '🇫🇷';
    case 'es': return '🇪🇸';
    case 'it': return '🇮🇹';
    case 'pt': return '🇵🇹';
    default: return '🌐';
  }
};

export const DiscoverCard: React.FC<DiscoverCardProps> = ({
  item,
  category,
  isAlreadyAdded,
  matchingItem,
  isAdding = false,
  isPreviewing = false,
  isAdmin = false,
  onAdd,
  onDeleteUserSource,
  onCardClick,
  onEdit,
  onEditUser,
  onDeletePublic,
  onPreviewPodcast,
  onPreviewRadio,
  onAuthorClick,
}) => {
  const { settings } = useSettings();
  const { t } = useTranslation();
  const isDark = settings.theme === 'dark';

  const isPodcast = category === 'podcasts' || item.type === 'podcasts' || item.isPodcast;

  // Compute domain & fallbacks using best host
  const bestHost = React.useMemo(() => {
    const genericHosts = new Set([
      'feeds.feedburner.com', 'feedburner.com', 'anchor.fm', 'feed.podbean.com',
      'podbean.com', 'buzzsprout.com', 'feeds.buzzsprout.com', 'transistor.fm',
      'feeds.transistor.fm', 'simplecast.com', 'feeds.simplecast.com',
      'megaphone.fm', 'feeds.megaphone.fm', 'rss.com', 'media.rss.com',
      'spreaker.com', 'omnycontent.com', 'libsyn.com', 'feeds.libsyn.com',
      'rss.app', 'feedproxy.google.com', 'podcaster.de', 'letscast.fm'
    ]);
    for (const rawUrl of [item.htmlUrl, item.url]) {
      if (!rawUrl) continue;
      try {
        const hostname = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
        if (hostname && !genericHosts.has(hostname)) return hostname;
      } catch (_) {}
    }
    for (const rawUrl of [item.htmlUrl, item.url]) {
      if (!rawUrl) continue;
      try {
        const hostname = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
        if (hostname) return hostname;
      } catch (_) {}
    }
    return null;
  }, [item.htmlUrl, item.url]);

  const domain = bestHost || (item.url ? getRootDomain(item.url) : null);

  const getInitialImage = React.useCallback((): string | null => {
    let raw = item.customImageUrl || item.imageUrl || item.faviconUrl || null;
    if (isPodcast) {
      const lowerTitle = (item.title || '').toLowerCase();
      const lowerUrl = (item.url || '').toLowerCase();
      if (raw && typeof raw === 'string' && raw.includes('mza_11977799580453303866')) {
        raw = null;
      }
      if (!raw && (lowerTitle.includes('bits und so') || lowerTitle.includes('bitsundso') || lowerUrl.includes('bitsundso') || lowerUrl.includes('bits-und-so'))) {
        raw = "https://is1-ssl.mzstatic.com/image/thumb/Podcasts221/v4/bf/16/da/bf16da2d-abfa-ee92-a16f-cb9629b35b67/mza_18047970425501861730.png/600x600bb.jpg";
      }
    }
    if (raw) return raw;
    if (bestHost) {
      return `https://www.google.com/s2/favicons?domain=${bestHost}&sz=128`;
    }
    return null;
  }, [item.imageUrl, item.faviconUrl, item.title, item.url, isPodcast, bestHost]);

  const [currentImg, setCurrentImg] = React.useState<string | null>(getInitialImage);
  const [imgErrorStage, setImgErrorStage] = React.useState<number>(0);

  React.useEffect(() => {
    setCurrentImg(getInitialImage());
    setImgErrorStage(0);
  }, [getInitialImage]);

  // For podcasts without cover, look up iTunes cover automatically
  React.useEffect(() => {
    if (isPodcast && !item.imageUrl && item.title) {
      let active = true;
      fetch(`/api/podcast-cover?title=${encodeURIComponent(item.title)}`)
        .then(res => res.json())
        .then(data => {
          if (active && data?.coverUrl) {
            setCurrentImg(data.coverUrl);
          }
        })
        .catch(() => {});
      return () => { active = false; };
    }
  }, [isPodcast, item.imageUrl, item.title]);

  const handleImageError = () => {
    if (imgErrorStage === 0 && bestHost) {
      // Step 1 fallback: DuckDuckGo favicon
      setImgErrorStage(1);
      setCurrentImg(`https://icons.duckduckgo.com/ip3/${bestHost}.ico`);
    } else if (imgErrorStage === 1 && bestHost) {
      // Step 2 fallback: Root domain Google Favicon
      setImgErrorStage(2);
      const root = getRootDomain(bestHost);
      setCurrentImg(`https://www.google.com/s2/favicons?domain=${root || bestHost}&sz=128`);
    } else {
      // Step 3: No valid image found, show styled icon
      setImgErrorStage(3);
      setCurrentImg(null);
    }
  };

  // Accent color themes
  const accentTheme = {
    feeds: {
      text: 'text-orange-600 dark:text-orange-400',
      bgSubtle: 'bg-orange-50 dark:bg-orange-950/30',
      borderSubtle: 'border-orange-200/60 dark:border-orange-900/40',
      pill: 'bg-orange-500/10 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300',
      button: 'bg-orange-600 hover:bg-orange-700 text-white',
      hoverGlow: 'hover:border-orange-500/40 dark:hover:border-orange-400/30'
    },
    podcasts: {
      text: 'text-purple-600 dark:text-purple-400',
      bgSubtle: 'bg-purple-50 dark:bg-purple-950/30',
      borderSubtle: 'border-purple-200/60 dark:border-purple-900/40',
      pill: 'bg-purple-500/10 text-purple-600 dark:bg-purple-500/20 dark:text-purple-300',
      button: 'bg-purple-600 hover:bg-purple-700 text-white',
      hoverGlow: 'hover:border-purple-500/40 dark:hover:border-purple-400/30'
    },
    youtube: {
      text: 'text-red-600 dark:text-red-400',
      bgSubtle: 'bg-red-50 dark:bg-red-950/30',
      borderSubtle: 'border-red-200/60 dark:border-red-900/40',
      pill: 'bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-300',
      button: 'bg-red-600 hover:bg-red-700 text-white',
      hoverGlow: 'hover:border-red-500/40 dark:hover:border-red-400/30'
    },
    radio: {
      text: 'text-blue-600 dark:text-blue-400',
      bgSubtle: 'bg-blue-50 dark:bg-blue-950/30',
      borderSubtle: 'border-blue-200/60 dark:border-blue-900/40',
      pill: 'bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300',
      button: 'bg-blue-600 hover:bg-blue-700 text-white',
      hoverGlow: 'hover:border-blue-500/40 dark:hover:border-blue-400/30'
    }
  }[category] || {
    text: 'text-orange-600 dark:text-orange-400',
    bgSubtle: 'bg-orange-50 dark:bg-orange-950/30',
    borderSubtle: 'border-orange-200/60 dark:border-orange-900/40',
    pill: 'bg-orange-500/10 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300',
    button: 'bg-orange-600 hover:bg-orange-700 text-white',
    hoverGlow: 'hover:border-orange-500/40 dark:hover:border-orange-400/30'
  };

  // Standard Clean Editorial Card Layout for Feeds, Podcasts, YouTube, Radio
  const categoryLabel = item.category ? t('cat-' + item.category, item.category) : t('cat-' + category, category);
  const displayTitle = item.title || tr(settings.language, 'Untitled', 'Ohne Titel');
  const displaySubtitle = category === 'podcasts'
    ? (item.author || item.authorName || domain || 'Podcast')
    : (domain || (category === 'youtube' ? tr(settings.language, 'YouTube Channel', 'YouTube Kanal') : ''));

  const cleanDescription = React.useMemo(() => {
    const raw = (item.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!raw || raw.toLowerCase() === displayTitle.toLowerCase()) return '';
    return raw;
  }, [item.description, displayTitle]);

  const urlContext = React.useMemo(() => {
    const candidate = item.htmlUrl || item.url || '';
    if (!candidate) return '';
    try {
      const parsed = new URL(candidate);
      const host = parsed.hostname.replace(/^www\./, '');
      const path = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname.replace(/\/$/, '') : '';
      return path ? `${host}${path}` : host;
    } catch {
      return candidate;
    }
  }, [item.htmlUrl, item.url]);

  return (
    <div 
      onClick={(e) => onCardClick(e, item, isAlreadyAdded)}
      className={`group relative flex flex-col justify-between rounded-2xl border transition-all duration-200 p-4 sm:p-5 h-full ${
        isDark 
          ? 'border-white/10 bg-neutral-900/65 hover:bg-neutral-850 hover:border-white/25' 
          : 'border-gray-200/90 bg-white hover:bg-neutral-50/90 shadow-xs hover:shadow-md'
      } ${accentTheme.hoverGlow} ${isAlreadyAdded ? 'cursor-pointer' : ''}`}
    >
      {/* Top Row: Artwork + Title/Meta + Actions */}
      <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
        {/* Larger Source Artwork (56x56px) */}
        <div className="relative shrink-0">
          <div className="w-14 h-14 rounded-xl border border-neutral-200/80 dark:border-neutral-700/80 bg-white dark:bg-neutral-800 flex items-center justify-center overflow-hidden shadow-2xs">
            {currentImg ? (
              <img 
                loading="lazy" 
                src={currentImg} 
                alt={displayTitle} 
                className="w-full h-full object-cover" 
                referrerPolicy="no-referrer"
                onError={handleImageError}
              />
            ) : (
              <div 
                className={`w-full h-full flex flex-col items-center justify-center select-none transition-colors ${accentTheme.text} ${accentTheme.bgSubtle}`}
              >
                {category === 'podcasts' ? <PodcastIcon className="w-6 h-6 opacity-85" /> :
                 category === 'youtube' ? <YoutubeIcon className="w-6 h-6 opacity-85" /> :
                 category === 'radio' ? <RadioIcon className="w-6 h-6 opacity-85" /> :
                 category === 'feeds' ? <RssIcon className="w-6 h-6 opacity-85" /> :
                 <span className="font-bold text-base tracking-tight">{displayTitle.slice(0, 2).trim().toUpperCase()}</span>}
              </div>
            )}
          </div>
        </div>

        {/* Center Details: 2-line readable Title & Clean Unboxed Meta */}
        <div className="min-w-0 flex-1 flex flex-col">
          <h3 
            className={`font-semibold text-[15px] sm:text-base leading-snug line-clamp-2 tracking-tight transition-colors ${
              isDark ? 'text-neutral-100 group-hover:text-white' : 'text-neutral-900 group-hover:text-black'
            }`} 
            title={displayTitle}
          >
            {displayTitle}
          </h3>
          
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1.5 text-xs text-neutral-500 dark:text-neutral-400 min-w-0">
            {item.language && (
              <span className="inline-flex items-center gap-1 select-none shrink-0 font-medium" title={item.language.toUpperCase()}>
                <span>{getFlagEmoji(item.language)}</span>
                <span className="text-[11px] uppercase opacity-75">{item.language}</span>
              </span>
            )}
            {item.language && <span aria-hidden="true" className="opacity-40">·</span>}
            <span className={`font-semibold shrink-0 ${accentTheme.text}`}>
              {categoryLabel}
            </span>
            {displaySubtitle && (
              <>
                <span aria-hidden="true" className="opacity-40">·</span>
                <span className="truncate text-neutral-600 dark:text-neutral-300 font-medium" title={displaySubtitle}>
                  {displaySubtitle}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="shrink-0 flex items-center gap-1.5 pt-0.5">
          {category === 'podcasts' && onPreviewPodcast && (
            <button 
              type="button"
              title={tr(settings.language, 'Preview episode', 'Folge vorhören')} 
              disabled={isPreviewing} 
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onPreviewPodcast(item.url, displayTitle, currentImg);
              }} 
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-purple-600 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-950/40 transition-colors cursor-pointer"
            >
              {isPreviewing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
            </button>
          )}

          {category === 'radio' && onPreviewRadio && (
            <button 
              type="button"
              title={tr(settings.language, 'Play radio', 'Radio abspielen')} 
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onPreviewRadio(item.url, displayTitle, currentImg);
              }} 
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
            </button>
          )}

          {isAlreadyAdded ? (
            <>
              {((matchingItem && onEditUser) || (isAdmin && onEdit)) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (isAdmin && !item.isUserCustom && onEdit) {
                      onEdit({
                        ...item,
                        isPublic: true,
                        isRadio: item.type === 'radio' || item.isRadio,
                        isPodcast: item.type === 'podcasts' || category === 'podcasts' || item.isPodcast,
                        type: item.type || (category === 'podcasts' ? 'podcasts' : category === 'radio' ? 'radio' : category === 'youtube' ? 'youtube' : 'feeds')
                      });
                    } else if (matchingItem && onEditUser) {
                      onEditUser(item, matchingItem);
                    }
                  }}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors shrink-0 cursor-pointer"
                  title={tr(settings.language, 'Edit', 'Bearbeiten')}
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
              <button 
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (matchingItem) {
                    onDeleteUserSource(matchingItem.id, category === 'radio');
                  }
                }}
                className="group/btn inline-flex items-center justify-center w-9 h-9 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-red-500/10 hover:border-red-500/30 hover:text-red-600 dark:hover:text-red-400 transition-all shrink-0 cursor-pointer"
                title={tr(settings.language, "Remove / Unfollow", "Entfernen / Entfolgen")}
              >
                <Check className="w-4 h-4 group-hover/btn:hidden text-emerald-600 dark:text-emerald-400" />
                <Trash2 className="w-4 h-4 hidden group-hover/btn:inline text-red-600 dark:text-red-400" />
              </button>
            </>
          ) : (
            <>
              {isAdmin && onEdit && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onEdit({
                      ...item,
                      isPublic: true,
                      isRadio: item.type === 'radio' || item.isRadio,
                      isPodcast: item.type === 'podcasts' || category === 'podcasts' || item.isPodcast,
                      type: item.type || (category === 'podcasts' ? 'podcasts' : category === 'radio' ? 'radio' : category === 'youtube' ? 'youtube' : 'feeds')
                    });
                  }}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors shrink-0 cursor-pointer"
                  title={tr(settings.language, 'Edit', 'Bearbeiten')}
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
              <button 
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onAdd(item, currentImg);
                }}
                disabled={isAdding}
                className={`inline-flex items-center justify-center w-9 h-9 rounded-xl transition-all active:scale-95 disabled:opacity-50 shrink-0 cursor-pointer ${accentTheme.button}`}
                title={tr(settings.language, "Add / Follow", "Abonnieren")}
              >
                {isAdding ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bottom Row: Rich Source Description or Clean Source Link Context */}
      {(cleanDescription || urlContext) && (
        <div className="mt-3 pt-2.5 border-t border-neutral-100 dark:border-white/[0.06] flex flex-col gap-1">
          {cleanDescription ? (
            <p className="text-xs sm:text-[13px] leading-relaxed text-neutral-600 dark:text-neutral-400 line-clamp-2" title={cleanDescription}>
              {cleanDescription}
            </p>
          ) : (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate opacity-85" title={urlContext}>
              {urlContext}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
