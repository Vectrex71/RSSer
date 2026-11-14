
export const getRootDomain = (urlStr: string) => {
  try {
    const hostname = new URL(urlStr).hostname.replace(/^www\./, '');
    const parts = hostname.split('.');
    if (parts.length > 2) {
      const secondToLast = parts[parts.length - 2];
      const tlds = ['com', 'co', 'org', 'net', 'edu', 'gov', 'ac', 'de', 'ch', 'at'];
      if (tlds.includes(secondToLast)) {
        return parts.slice(-3).join('.');
      }
      return parts.slice(-2).join('.');
    }
    return hostname;
  } catch {
    return null;
  }
};

export const getCanonicalOrigin = () => {
  if (typeof window === 'undefined') return 'https://rsser.syn-labs.app';
  const origin = window.location.origin;
  // During development or preview, we want links to be relative to the current origin
  // so that internal navigation works within the platform.
  if (origin.includes('run.app') || origin.includes('localhost')) {
    return origin;
  }
  return origin;
};

export const isInternalAppLink = (link: string) => {
    if (!link) return false;
    try {
        const url = new URL(link, window.location.origin);
        
        // Hostname check
        const isInternalHost = url.hostname === window.location.hostname || 
                            url.hostname.includes('rsser.syn-labs.app') || 
                            url.hostname.includes('syn-labs.app') || 
                            url.hostname.includes('rsser.news') || 
                            url.hostname.includes('run.app') || 
                            url.hostname.includes('localhost') ||
                            url.hostname === '127.0.0.1';
        
        if (!isInternalHost) return false;

        const path = url.pathname;
        
        // List of routes that should be handled internally
        const internalRoutes = [
            '/discover',
            '/rss',
            '/rss-feeds',
            '/podcasts',
            '/radio',
            '/youtube',
            '/settings',
            '/admin'
        ];
        
        return internalRoutes.some(route => path.includes(route));
    } catch {
        // Relative link check
        if (link.startsWith('/')) {
            const path = link.split('?')[0].split('#')[0];
            const internalRoutes = [
                '/discover',
                '/rss',
                '/rss-feeds',
                '/podcasts',
                '/radio',
                '/youtube',
                '/settings',
                '/admin'
            ];
            return internalRoutes.some(route => path.includes(route));
        }
        return false;
    }
};

export const isInternalBlogLink = isInternalAppLink;

export const getInternalPath = (link: string) => {
    if (!link) return '/';
    try {
        const url = new URL(link, window.location.origin);
        return url.pathname + url.search + url.hash;
    } catch {
        return link;
    }
};

export const getInternalBlogPath = getInternalPath;

export const normalizeLinks = (html: string) => {
  if (typeof document === 'undefined') return html;
  const div = document.createElement('div');
  div.innerHTML = html;
  const links = div.querySelectorAll('a');
  links.forEach(a => {
    const href = a.getAttribute('href');
    if (!href) return;

    const hasProtocol = /^(https?:\/\/|mailto:|tel:)/i.test(href);
    const isRelative = href.startsWith('/') || href.startsWith('#');

    // If it's an absolute-looking link without protocol (e.g., www.example.com or example.com)
    if (!hasProtocol && !isRelative) {
      if (href.startsWith('www.') || (href.includes('.') && !href.startsWith('.'))) {
        a.setAttribute('href', 'https://' + href);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
        return;
      }
    }

    // For all links, if it's external, ensure target="_blank"
    if (href.startsWith('http')) {
      try {
        const url = new URL(href, window.location.origin);
        const isInternal = url.hostname === window.location.hostname || 
                          url.hostname.includes('rsser.syn-labs.app') || 
                          url.hostname.includes('syn-labs.app') || 
                          url.hostname.includes('rsser.news') || 
                          url.hostname.includes('run.app') || 
                          url.hostname.includes('localhost') ||
                          url.hostname === '127.0.0.1';
        if (!isInternal) {
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer');
        }
      } catch (e) {
        // ignore
      }
    }
  });
  return div.innerHTML;
};

/**
 * Intercepts clicks on links within dangerouslySetInnerHTML or other rendered HTML.
 * If the link is internal, it uses the provided navigate function.
 */
export const handleInternalLinkClick = (e: React.MouseEvent, navigate: (path: string) => void) => {
    const target = e.target as HTMLElement;
    const anchor = target.closest('a');
    
    if (anchor) {
        const rawHref = anchor.getAttribute('href');
        
        // If it looks like a domain but lacks a protocol (e.g., rsser.news or www.rsser.news)
        // it shouldn't be treated as a relative path by the browser.
        const looksLikeDomain = rawHref && !rawHref.startsWith('/') && !rawHref.startsWith('#') && !rawHref.includes('://') && rawHref.includes('.');
        
        if (looksLikeDomain) {
            e.preventDefault();
            e.stopPropagation();
            window.open('https://' + rawHref, '_blank', 'noopener,noreferrer');
            return;
        }

        if (anchor.href && isInternalBlogLink(anchor.href)) {
            e.preventDefault();
            e.stopPropagation();
            navigate(getInternalBlogPath(anchor.href));
        }
    }
};

/**
 * Normalizes a source URL (protocol, www., case, trailing slashes) for duplicate detection.
 */
export const normalizeSourceUrl = (url?: string): string => {
  if (!url) return '';
  return url
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '');
};

/**
 * Generates a deterministic, Firestore-safe document ID from a normalized source URL.
 * Guarantees that concurrent or repeated writes for the same URL target the same document ID.
 */
export const getSourceDocId = (url: string, prefix = 'src'): string => {
  const norm = normalizeSourceUrl(url) || url.trim().toLowerCase();
  let h1 = 0x811c9dc5;
  let h2 = 5381;
  for (let i = 0; i < norm.length; i++) {
    const ch = norm.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 = ((h2 << 5) + h2) ^ ch;
  }
  const hashHex = ((h1 >>> 0).toString(16).padStart(8, '0')) + ((h2 >>> 0).toString(16).padStart(8, '0'));
  const slug = norm
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${prefix}-${slug || 'url'}-${hashHex}`;
};

/**
 * Extracts a numeric upload/creation timestamp in milliseconds from a source document.
 */
export const getSourceTimestamp = (source: any): number => {
  if (!source) return 0;
  const candidates = [source.addedAt, source.createdAt, source.updatedAt, source.timestamp];
  for (const val of candidates) {
    if (val === undefined || val === null || val === '') continue;
    if (typeof val === 'number' && !Number.isNaN(val) && val > 0) return val;
    if (typeof val === 'object') {
      if (typeof val.toMillis === 'function') return val.toMillis();
      if (typeof val.seconds === 'number') return val.seconds * 1000;
    }
    if (typeof val === 'string') {
      const parsed = Date.parse(val);
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
    }
  }
  return 0;
};

/**
 * Formats a source's upload/creation date cleanly in the active UI language.
 */
export const formatSourceDate = (source: any, language: string): string | null => {
  const ts = getSourceTimestamp(source);
  if (!ts) return null;
  try {
    const locale = language === 'en' ? 'en-US' : language === 'fr' ? 'fr-FR' : language === 'es' ? 'es-ES' : 'de-CH';
    return new Date(ts).toLocaleDateString(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return null;
  }
};
