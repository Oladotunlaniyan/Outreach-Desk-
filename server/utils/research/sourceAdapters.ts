import { getEnvConfig } from '../../config/env.ts';
import { validatePublicHttpUrl, type SafeHttpFetchOptions, type SafeHttpFetchResult } from '../webFetchSecurity.ts';
import { isUsefulPublicEmailAddress, normalizeEmailAddress } from './emailVerifier.ts';

export const DISCOVERY_CATEGORIES = ['businesses', 'creators', 'individuals'] as const;
export type DiscoveryCategory = (typeof DISCOVERY_CATEGORIES)[number];

export interface DiscoveryChannelMeta {
  platform: 'youtube';
  channelId: string;
  channelUrl: string;
  customUrl?: string;
  subscriberCount: number | null;
  country?: string;
  externalLinks: string[];
  descriptionEmails: string[];
}

export interface DiscoveryCandidate {
  sourceAdapter: 'tavily' | 'duckduckgo' | 'youtube' | 'public_website' | 'public_directory';
  category: DiscoveryCategory;
  company: string;
  domain: string;
  website: string;
  title: string;
  snippet: string;
  searchSourceUrl: string;
  query: string;
  location?: string;
  channelMeta?: DiscoveryChannelMeta;
}

export interface DiscoveryAdapterRequest {
  query: string;
  category: DiscoveryCategory;
  industry: string;
  location: string;
  desiredCount: number;
  notes?: string;
  signal?: AbortSignal;
}

export interface DiscoveryAdapterDeps {
  searchWebFn?: (query: string, signal?: AbortSignal) => Promise<Array<{ title: string; url: string; snippet: string; query: string }>>;
  tavilySearchFn?: (
    query: string,
    options: { apiKey?: string },
    signal?: AbortSignal
  ) => Promise<Array<{ title: string; url: string; snippet: string; query: string }>>;
  fetchPageFn?: (url: string, options?: SafeHttpFetchOptions) => Promise<SafeHttpFetchResult>;
  youtubeFetchFn?: typeof fetch;
  youtubeApiKey?: string;
  skipCache?: boolean;
}

export interface DiscoverySourceAdapter {
  readonly id: DiscoveryCandidate['sourceAdapter'];
  readonly label: string;
  readonly supportedCategories: readonly DiscoveryCategory[];
  isAvailable(deps?: DiscoveryAdapterDeps): boolean;
  discover(request: DiscoveryAdapterRequest, deps?: DiscoveryAdapterDeps): Promise<DiscoveryCandidate[]>;
}

const SOCIAL_AGGREGATORS_FOR_BUSINESSES = new Set([
  'yelp.com', 'yellowpages.com', 'whitepages.com', 'bbb.org', 'mapquest.com',
  'angi.com', 'angieslist.com', 'clutch.co', 'expertise.com', 'thumbtack.com',
  'facebook.com', 'fb.com', 'instagram.com', 'twitter.com', 'x.com',
  'youtube.com', 'tiktok.com', 'pinterest.com', 'wikipedia.org', 'wikimedia.org',
  'glassdoor.com', 'indeed.com', 'ziprecruiter.com', 'monster.com', 'zoominfo.com',
  'apollo.io', 'rocketreach.co', 'lusha.com', 'dnb.com', 'crunchbase.com',
  'bloomberg.com', 'linkedin.com', 'google.com', 'maps.google.com', 'apple.com',
  'amazon.com', 'reddit.com', 'quora.com', 'medium.com', 'g2.com', 'capterra.com',
  'trustpilot.com', 'chamberofcommerce.com', 'manta.com', 'alignable.com',
  'nextdoor.com', 'foursquare.com',
]);

export function normalizeDomainHost(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function isBusinessDirectoryOrSocial(domain: string): boolean {
  if (!domain) return true;
  if (SOCIAL_AGGREGATORS_FOR_BUSINESSES.has(domain)) return true;
  for (const blocked of SOCIAL_AGGREGATORS_FOR_BUSINESSES) {
    if (domain.endsWith(`.${blocked}`)) return true;
  }
  return false;
}

function extractExternalLinksFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s"'<>()]+/gi) || [];
  const seen = new Set<string>();
  const external: string[] = [];

  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;!?)]+$/, '');
    const valid = validatePublicHttpUrl(cleaned);
    if (!valid.ok) continue;
    const domain = normalizeDomainHost(valid.url.toString());
    if (!domain || domain === 'youtube.com' || domain === 'youtu.be' || seen.has(valid.url.toString())) {
      continue;
    }
    seen.add(valid.url.toString());
    external.push(valid.url.toString());
    if (external.length >= 6) break;
  }
  return external;
}

function extractEmailsFromText(text: string): string[] {
  const matches = text.match(/\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,14}\b/g) || [];
  return Array.from(
    new Set(matches.map(normalizeEmailAddress).filter(isUsefulPublicEmailAddress))
  ).slice(0, 5);
}

/* -------------------------------------------------------------------------- */
/*  YouTube Data API v3 Adapter (Public Channel Discovery)                    */
/* -------------------------------------------------------------------------- */

interface YouTubeSearchResponse {
  items?: Array<{
    id?: { channelId?: string };
    snippet?: {
      channelId?: string;
      title?: string;
      description?: string;
    };
  }>;
}

interface YouTubeChannelsResponse {
  items?: Array<{
    id?: string;
    snippet?: {
      title?: string;
      description?: string;
      customUrl?: string;
      country?: string;
    };
    statistics?: {
      subscriberCount?: string;
      hiddenSubscriberCount?: boolean;
    };
  }>;
}

export const youtubeDiscoveryAdapter: DiscoverySourceAdapter = {
  id: 'youtube',
  label: 'YouTube Data API',
  supportedCategories: ['creators', 'businesses', 'individuals'],

  isAvailable(deps?: DiscoveryAdapterDeps): boolean {
    const key = deps?.youtubeApiKey ?? getEnvConfig().youtubeApiKey;
    return Boolean(key || deps?.youtubeFetchFn);
  },

  async discover(
    request: DiscoveryAdapterRequest,
    deps: DiscoveryAdapterDeps = {}
  ): Promise<DiscoveryCandidate[]> {
    const apiKey = deps.youtubeApiKey ?? getEnvConfig().youtubeApiKey;
    if (!apiKey && !deps.youtubeFetchFn) {
      return [];
    }

    const fetchImpl = deps.youtubeFetchFn ?? fetch;
    const maxResults = Math.min(25, Math.max(5, request.desiredCount * 2));
    const searchQuery = [request.industry, request.location, request.notes || '']
      .filter(Boolean)
      .join(' ')
      .trim();

    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'channel');
    searchUrl.searchParams.set('maxResults', String(maxResults));
    searchUrl.searchParams.set('q', searchQuery || request.query);
    if (apiKey) searchUrl.searchParams.set('key', apiKey);

    const searchRes = await fetchImpl(searchUrl.toString(), {
      method: 'GET',
      signal: request.signal,
    });
    if (!searchRes.ok) {
      return [];
    }

    const searchJson = (await searchRes.json()) as YouTubeSearchResponse;
    const channelIds = Array.from(
      new Set(
        (searchJson.items || [])
          .map((item) => item.id?.channelId || item.snippet?.channelId || '')
          .filter(Boolean)
      )
    ).slice(0, 25);

    if (channelIds.length === 0) {
      return [];
    }

    const channelsUrl = new URL('https://www.googleapis.com/youtube/v3/channels');
    channelsUrl.searchParams.set('part', 'snippet,statistics');
    channelsUrl.searchParams.set('id', channelIds.join(','));
    if (apiKey) channelsUrl.searchParams.set('key', apiKey);

    const channelsRes = await fetchImpl(channelsUrl.toString(), {
      method: 'GET',
      signal: request.signal,
    });
    if (!channelsRes.ok) {
      return [];
    }

    const channelsJson = (await channelsRes.json()) as YouTubeChannelsResponse;
    const candidates: DiscoveryCandidate[] = [];

    for (const ch of channelsJson.items || []) {
      const channelId = (ch.id || '').trim();
      if (!channelId) continue;

      const title = (ch.snippet?.title || channelId).trim().slice(0, 160);
      const description = (ch.snippet?.description || '').replace(/\s+/g, ' ').trim();
      const customUrl = ch.snippet?.customUrl?.trim();
      const channelUrl = customUrl
        ? `https://www.youtube.com/${customUrl.replace(/^\/+/, '')}`
        : `https://www.youtube.com/channel/${channelId}`;

      const externalLinks = extractExternalLinksFromText(ch.snippet?.description || '');
      const descriptionEmails = extractEmailsFromText(ch.snippet?.description || '');
      const primaryWebsite =
        externalLinks.find((u) => !isBusinessDirectoryOrSocial(normalizeDomainHost(u))) || channelUrl;
      const primaryDomain =
        normalizeDomainHost(primaryWebsite) || `youtube.com/channel/${channelId.toLowerCase()}`;

      const subCountRaw = ch.statistics?.subscriberCount;
      const subscriberCount =
        subCountRaw && !ch.statistics?.hiddenSubscriberCount && Number.isFinite(Number(subCountRaw))
          ? Number(subCountRaw)
          : null;

      candidates.push({
        sourceAdapter: 'youtube',
        category: request.category,
        company: title,
        domain: primaryWebsite === channelUrl ? `youtube.com/${channelId.toLowerCase()}` : primaryDomain,
        website: primaryWebsite,
        title,
        snippet: description.slice(0, 450),
        searchSourceUrl: channelUrl,
        query: searchQuery || request.query,
        location: ch.snippet?.country || undefined,
        channelMeta: {
          platform: 'youtube',
          channelId,
          channelUrl,
          ...(customUrl ? { customUrl } : {}),
          subscriberCount,
          ...(ch.snippet?.country ? { country: ch.snippet.country } : {}),
          externalLinks,
          descriptionEmails,
        },
      });
    }

    return candidates;
  },
};

/* -------------------------------------------------------------------------- */
/*  Public Website & Direct URL Discovery Adapter                             */
/* -------------------------------------------------------------------------- */

export const publicWebsiteAdapter: DiscoverySourceAdapter = {
  id: 'public_website',
  label: 'Public Website URLs',
  supportedCategories: ['businesses', 'creators', 'individuals'],

  isAvailable(): boolean {
    return true;
  },

  async discover(request: DiscoveryAdapterRequest): Promise<DiscoveryCandidate[]> {
    const raw = [request.query, request.notes || ''].join(' ');
    const urls = extractExternalLinksFromText(raw);
    const candidates: DiscoveryCandidate[] = [];
    const seen = new Set<string>();

    for (const url of urls) {
      const domain = normalizeDomainHost(url);
      if (!domain || seen.has(domain)) continue;
      if (request.category === 'businesses' && isBusinessDirectoryOrSocial(domain)) continue;
      seen.add(domain);
      candidates.push({
        sourceAdapter: 'public_website',
        category: request.category,
        company: domain,
        domain,
        website: url,
        title: domain,
        snippet: `Direct public website from query: ${url}`,
        searchSourceUrl: url,
        query: request.query,
      });
    }
    return candidates;
  },
};

/* -------------------------------------------------------------------------- */
/*  Public Directory / Profile Discovery Adapter (Opt-In, Non-Bypassing)      */
/* -------------------------------------------------------------------------- */

export const publicDirectoryAdapter: DiscoverySourceAdapter = {
  id: 'public_directory',
  label: 'Public Profile & Directory Discovery',
  supportedCategories: ['creators', 'individuals'],

  isAvailable(): boolean {
    return true;
  },

  async discover(
    request: DiscoveryAdapterRequest,
    deps: DiscoveryAdapterDeps = {}
  ): Promise<DiscoveryCandidate[]> {
    if (!deps.searchWebFn || request.category === 'businesses') {
      return [];
    }
    const hits = await deps.searchWebFn(request.query, request.signal);
    const out: DiscoveryCandidate[] = [];
    const seen = new Set<string>();
    for (const hit of hits) {
      const valid = validatePublicHttpUrl(hit.url);
      if (!valid.ok) continue;
      const domain = normalizeDomainHost(valid.url.toString());
      if (!domain || seen.has(valid.url.toString())) continue;
      seen.add(valid.url.toString());
      out.push({
        sourceAdapter: 'public_directory',
        category: request.category,
        company: hit.title.split(/[|\-–—:]/)[0]?.trim() || domain,
        domain,
        website: valid.url.toString(),
        title: hit.title,
        snippet: hit.snippet,
        searchSourceUrl: valid.url.toString(),
        query: hit.query,
      });
    }
    return out;
  },
};

const DEEP_EDITORIAL_PATH_RE =
  /^\/(?:blog|blogs|posts?|articles?|news|insights|guides?|tutorials?|resources|magazine|press)\/.+/i;

const ARTICLE_HEADLINE_PREFIX_RE =
  /^(?:\d+\s+|top\s+\d+|best\s+|how\s+to\s+|why\s+|what\s+is\b|guide\s+to\b|complete\s+guide\b|introduction\s+to\b|a\s+guide\s+to\b|the\s+ultimate\b|the\s+complete\b)/i;

const GENERIC_TITLE_TAIL_RE =
  /^(?:blog|home|homepage|resources|articles|insights|news|docs|documentation|official website|guide|tutorials)$/i;

function humanizeDomainBrand(domain: string): string {
  const stem = domain.split('.')[0] || domain;
  return stem
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function isArticleLikeHeadline(segment: string): boolean {
  const trimmed = segment.trim();
  if (!trimmed) return true;
  const wordCount = trimmed.split(/\s+/).length;
  if (wordCount > 6) return true;
  if (ARTICLE_HEADLINE_PREFIX_RE.test(trimmed)) return true;
  if (/\b(?:tools?|services|platforms?|ways|tips|examples|templates|trends)\s+(?:for|to|in|every)\b/i.test(trimmed)) {
    return true;
  }
  return false;
}

export function deriveCompanyNameFromHit(title: string, domain: string): string {
  const raw = (title || '').trim();
  if (!raw) return humanizeDomainBrand(domain) || domain;

  const segments = raw
    .split(/\s*[|\-–—:]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length > 0) {
    const first = segments[0];
    if (!isArticleLikeHeadline(first)) {
      return first;
    }
    if (segments.length > 1) {
      const last = segments[segments.length - 1];
      const lastWords = last.split(/\s+/).length;
      if (lastWords >= 1 && lastWords <= 4 && !GENERIC_TITLE_TAIL_RE.test(last) && !isArticleLikeHeadline(last)) {
        return last;
      }
    }
  }

  return humanizeDomainBrand(domain) || domain;
}

export function mapWebHitToDiscoveryCandidate(
  hit: { title: string; url: string; snippet: string; query: string },
  sourceAdapter: 'tavily' | 'duckduckgo',
  category: DiscoveryCategory
): DiscoveryCandidate | null {
  const valid = validatePublicHttpUrl(hit.url);
  if (!valid.ok) return null;
  const cleanUrl = valid.url.toString();
  const domain = normalizeDomainHost(cleanUrl);
  if (!domain) return null;
  if (category === 'businesses' && isBusinessDirectoryOrSocial(domain)) {
    return null;
  }

  const rootWebsite = `${valid.url.protocol}//${valid.url.host}/`;
  const isDeepEditorial =
    category === 'businesses' && DEEP_EDITORIAL_PATH_RE.test(valid.url.pathname);

  return {
    sourceAdapter,
    category,
    company: deriveCompanyNameFromHit(hit.title, domain),
    domain,
    website: isDeepEditorial ? rootWebsite : cleanUrl,
    title: hit.title,
    snippet: hit.snippet,
    searchSourceUrl: cleanUrl,
    query: hit.query,
  };
}
