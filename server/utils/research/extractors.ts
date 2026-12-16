import { isUsefulPublicEmailAddress, isRoleBasedLocalPart, normalizeEmailAddress } from './emailVerifier.ts';
import {
  createExtractedField,
  createEmptyExtractionRegistry,
  mergeRegistryField,
  type ExtractedField,
  type ProspectExtractionRegistry,
} from './extractionRegistry.ts';

export interface CrawledPagePayload {
  url: string;
  title: string;
  text: string;
  rawHtml?: string;
  rawVisibleText?: string;
  publishedDate?: string;
}

export interface StructuredOrganizationInfo {
  name: string;
  description: string;
  url: string;
  email: string;
  phone: string;
  location: string;
  socialUrls: string[];
  sourceUrl: string;
  extractionMethod: string;
}

export interface StructuredPersonInfo {
  fullName: string;
  role: string;
  email: string;
  linkedinUrl: string;
  worksFor: string;
  sourceUrl: string;
  extractionMethod: string;
}

export interface StructuredDataExtractionResult {
  organizations: StructuredOrganizationInfo[];
  persons: StructuredPersonInfo[];
  metaDescription: ExtractedField<string>;
  metaAuthor: ExtractedField<string>;
  metaLocation: ExtractedField<string>;
  siteName: ExtractedField<string>;
  socialUrls: Array<{ url: string; platform: SocialPlatform; sourceUrl: string; extractionMethod: string }>;
  pageDates: Record<string, string>;
}

export type SocialPlatform = 'linkedin' | 'youtube' | 'twitter' | 'instagram' | 'github' | 'facebook' | 'other';

export interface SocialLinksMap {
  linkedin: string;
  youtube: string;
  twitter: string;
  instagram: string;
  github: string;
  other: string[];
}

export interface ExtractedContactEmail {
  email: string;
  foundOnUrl: string;
  contactType: 'personal' | 'role_based';
  extractionMethod: string;
  contextSnippet: string;
}

export interface ExtractedPhoneNumber {
  phone: string;
  foundOnUrl: string;
  extractionMethod: string;
}

export interface ContactsExtractionResult {
  emails: ExtractedContactEmail[];
  phones: ExtractedPhoneNumber[];
  contactPageUrls: string[];
  socialLinks: SocialLinksMap;
  socialEntries: Array<{ platform: SocialPlatform; url: string; foundOnUrl: string; extractionMethod: string }>;
  externalWebsites: Array<{ url: string; foundOnUrl: string }>;
}

export interface IdentityCandidate {
  fullName: string;
  role: string;
  email?: string;
  linkedinUrl: string;
  sourceUrl: string;
  extractionMethod: string;
  status: ExtractedField<string>['status'];
  score: number;
}

export interface IdentityExtractionResult {
  bestName: ExtractedField<string>;
  bestRole: ExtractedField<string>;
  bestLinkedIn: ExtractedField<string>;
  candidates: IdentityCandidate[];
}

function decodeHtmlAttr(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifySocialPlatform(rawUrl: string): SocialPlatform {
  const lower = rawUrl.toLowerCase();
  if (lower.includes('linkedin.com/')) return 'linkedin';
  if (lower.includes('youtube.com/') || lower.includes('youtu.be/')) return 'youtube';
  if (lower.includes('twitter.com/') || lower.includes('x.com/')) return 'twitter';
  if (lower.includes('instagram.com/')) return 'instagram';
  if (lower.includes('github.com/')) return 'github';
  if (lower.includes('facebook.com/') || lower.includes('fb.com/')) return 'facebook';
  return 'other';
}

function cleanSocialUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    parsed.hash = '';
    // Keep YouTube watch/channel query or handle paths cleanly, strip tracking params
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (/^(utm_|fbclid|gclid|ref|si|feature)/i.test(key)) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function isLikelyPersonLinkedInUrl(url: string): boolean {
  return /linkedin\.com\/in\/[a-zA-Z0-9_%-]+/i.test(url);
}

function normalizePostalAddress(addr: Record<string, unknown>): string {
  const locality = typeof addr.addressLocality === 'string' ? addr.addressLocality.trim() : '';
  const region = typeof addr.addressRegion === 'string' ? addr.addressRegion.trim() : '';
  const country =
    typeof addr.addressCountry === 'string'
      ? addr.addressCountry.trim()
      : addr.addressCountry && typeof (addr.addressCountry as Record<string, unknown>).name === 'string'
        ? String((addr.addressCountry as Record<string, unknown>).name).trim()
        : '';

  const parts = [locality, region, country].filter(Boolean);
  if (parts.length > 0) return parts.join(', ').slice(0, 140);
  const street = typeof addr.streetAddress === 'string' ? addr.streetAddress.trim() : '';
  return street.slice(0, 140);
}

function flattenJsonLdNodes(input: unknown, acc: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (!input) return acc;
  if (Array.isArray(input)) {
    for (const item of input) flattenJsonLdNodes(item, acc);
    return acc;
  }
  if (typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    acc.push(obj);
    if (Array.isArray(obj['@graph'])) {
      flattenJsonLdNodes(obj['@graph'], acc);
    }
    for (const nestedKey of ['mainEntity', 'author', 'creator', 'founder', 'employee', 'member', 'publisher', 'worksFor', 'contactPoint']) {
      if (obj[nestedKey]) {
        flattenJsonLdNodes(obj[nestedKey], acc);
      }
    }
  }
  return acc;
}

function hasSchemaType(node: Record<string, unknown>, targets: string[]): boolean {
  const rawType = node['@type'];
  const types = Array.isArray(rawType) ? rawType : [rawType];
  return types.some(
    (t) =>
      typeof t === 'string' &&
      targets.some((target) => t.toLowerCase().endsWith(target.toLowerCase()))
  );
}

function extractMetaTags(html: string): Map<string, string> {
  const tags = new Map<string, string>();
  const metaRegex = /<meta\b([^>]+)>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(html)) !== null) {
    const attrs = match[1];
    const nameMatch = attrs.match(/(?:name|property|itemprop)\s*=\s*["']([^"']+)["']/i);
    const contentMatch = attrs.match(/content\s*=\s*["']([^"']*)["']/i);
    if (nameMatch?.[1] && contentMatch?.[1]) {
      const key = nameMatch[1].trim().toLowerCase();
      const val = decodeHtmlAttr(contentMatch[1]);
      if (val && !tags.has(key)) {
        tags.set(key, val);
      }
    }
  }
  return tags;
}

/* -------------------------------------------------------------------------- */
/*  1. Structured Data Extractor (JSON-LD, Schema.org, OpenGraph, Meta)       */
/* -------------------------------------------------------------------------- */

export function extractStructuredData(
  pages: CrawledPagePayload[],
  now: Date = new Date()
): StructuredDataExtractionResult {
  const organizations: StructuredOrganizationInfo[] = [];
  const persons: StructuredPersonInfo[] = [];
  const socialUrls: StructuredDataExtractionResult['socialUrls'] = [];
  const seenSocial = new Set<string>();
  const pageDates: Record<string, string> = {};

  const normalizeIsoDate = (raw: unknown): string => {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    const isoMatch = trimmed.match(/(?:^|[^\d])(20\d{2}-\d{2}-\d{2})(?=[^\d]|$)/);
    if (isoMatch) return isoMatch[1];
    const ymMatch = trimmed.match(/(?:^|[^\d])(20\d{2}-\d{2})(?=[^\d]|$)/);
    return ymMatch ? ymMatch[1] : '';
  };

  let metaDescription: ExtractedField<string> = createExtractedField<string>(null, 'not_found', null, null, now);
  let metaAuthor: ExtractedField<string> = createExtractedField<string>(null, 'not_found', null, null, now);
  let metaLocation: ExtractedField<string> = createExtractedField<string>(null, 'not_found', null, null, now);
  let siteName: ExtractedField<string> = createExtractedField<string>(null, 'not_found', null, null, now);

  const orgSchemaTypes = [
    'Organization',
    'LocalBusiness',
    'Corporation',
    'MedicalBusiness',
    'Dentist',
    'LegalService',
    'ProfessionalService',
    'Store',
    'Restaurant',
    'HomeAndConstructionBusiness',
  ];

  for (const page of pages) {
    const html = page.rawHtml || '';
    if (!html) continue;

    // A. JSON-LD blocks
    const ldRegex = /<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let ldMatch: RegExpExecArray | null;
    while ((ldMatch = ldRegex.exec(html)) !== null) {
      const rawJson = ldMatch[1].trim();
      if (!rawJson) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        continue;
      }

      const nodes = flattenJsonLdNodes(parsed);
      for (const node of nodes) {
        const sameAsList = Array.isArray(node.sameAs)
          ? node.sameAs.filter((u): u is string => typeof u === 'string')
          : typeof node.sameAs === 'string'
            ? [node.sameAs]
            : [];

        const cleanedSocials: string[] = [];
        for (const s of sameAsList) {
          const clean = cleanSocialUrl(s);
          if (!clean) continue;
          const platform = classifySocialPlatform(clean);
          cleanedSocials.push(clean);
          if (platform !== 'other' && !seenSocial.has(clean.toLowerCase())) {
            seenSocial.add(clean.toLowerCase());
            socialUrls.push({
              url: clean,
              platform,
              sourceUrl: page.url,
              extractionMethod: 'json_ld_same_as',
            });
          }
        }

        if (hasSchemaType(node, orgSchemaTypes)) {
          const name = typeof node.name === 'string' ? node.name.trim().slice(0, 140) : '';
          const description =
            typeof node.description === 'string' ? node.description.trim().slice(0, 600) : '';
          const email =
            typeof node.email === 'string'
              ? normalizeEmailAddress(node.email)
              : '';
          const phone =
            typeof node.telephone === 'string' ? node.telephone.trim().slice(0, 40) : '';
          const url = typeof node.url === 'string' ? node.url.trim() : '';
          const addressObj =
            node.address && typeof node.address === 'object'
              ? normalizePostalAddress(node.address as Record<string, unknown>)
              : typeof node.address === 'string'
                ? node.address.trim()
                : '';

          if (name || description || email || phone || addressObj) {
            organizations.push({
              name,
              description,
              url,
              email: isUsefulPublicEmailAddress(email) ? email : '',
              phone,
              location: addressObj,
              socialUrls: cleanedSocials,
              sourceUrl: page.url,
              extractionMethod: 'json_ld_organization',
            });
          }
        }

        if (hasSchemaType(node, ['Person'])) {
          const fullName = typeof node.name === 'string' ? node.name.trim().slice(0, 120) : '';
          const role = typeof node.jobTitle === 'string' ? node.jobTitle.trim().slice(0, 120) : '';
          const email = typeof node.email === 'string' ? normalizeEmailAddress(node.email) : '';
          const linkedinUrl =
            cleanedSocials.find((u) => isLikelyPersonLinkedInUrl(u)) ||
            (typeof node.url === 'string' && isLikelyPersonLinkedInUrl(node.url) ? node.url.trim() : '');
          const worksFor =
            node.worksFor && typeof (node.worksFor as Record<string, unknown>).name === 'string'
              ? String((node.worksFor as Record<string, unknown>).name).trim()
              : '';

          if (fullName && fullName.split(/\s+/).length >= 2) {
            persons.push({
              fullName,
              role,
              email: isUsefulPublicEmailAddress(email) ? email : '',
              linkedinUrl,
              worksFor,
              sourceUrl: page.url,
              extractionMethod: 'json_ld_person',
            });
          }
        }

        if (!pageDates[page.url]) {
          const ldDate = normalizeIsoDate(node.datePublished) || normalizeIsoDate(node.dateModified);
          if (ldDate) pageDates[page.url] = ldDate;
        }

        if (hasSchemaType(node, ['PostalAddress']) && !metaLocation.value) {
          const loc = normalizePostalAddress(node);
          if (loc) {
            metaLocation = createExtractedField(
              loc,
              'structured_data',
              page.url,
              'json_ld_postal_address',
              now
            );
          }
        }
      }
    }

    // B. OpenGraph & Standard HTML Meta Tags
    const meta = extractMetaTags(html);
    if (!siteName.value) {
      const ogSite = meta.get('og:site_name') || meta.get('application-name');
      if (ogSite) {
        siteName = createExtractedField(
          ogSite.slice(0, 140),
          'structured_data',
          page.url,
          meta.get('og:site_name') ? 'opengraph_site_name' : 'html_meta_app_name',
          now
        );
      }
    }

    if (!metaDescription.value) {
      const desc = meta.get('og:description') || meta.get('description');
      if (desc && desc.length >= 25) {
        metaDescription = createExtractedField(
          desc.slice(0, 500),
          'structured_data',
          page.url,
          meta.get('og:description') ? 'opengraph_description' : 'html_meta_description',
          now
        );
      }
    }

    if (!metaAuthor.value) {
      const author = meta.get('author') || meta.get('article:author');
      if (author && /^[A-Z][a-zA-Z'-]+(?:\s+[A-Z][a-zA-Z'-]+){1,3}$/.test(author)) {
        metaAuthor = createExtractedField(
          author,
          'structured_data',
          page.url,
          meta.get('article:author') ? 'opengraph_article_author' : 'html_meta_author',
          now
        );
      }
    }

    if (!metaLocation.value) {
      const locality = meta.get('og:locality') || meta.get('business:contact_data:locality') || '';
      const region = meta.get('og:region') || meta.get('business:contact_data:region') || '';
      const country = meta.get('og:country-name') || meta.get('business:contact_data:country_name') || '';
      const geoPlace = meta.get('geo.placename') || meta.get('geo.region') || '';
      const combinedLoc = [locality, region, country].filter(Boolean).join(', ') || geoPlace;
      if (combinedLoc) {
        metaLocation = createExtractedField(
          combinedLoc.slice(0, 140),
          'structured_data',
          page.url,
          locality ? 'opengraph_location_meta' : 'html_geo_meta',
          now
        );
      }
    }
    if (!pageDates[page.url]) {
      const metaDate =
        normalizeIsoDate(meta.get('article:published_time')) ||
        normalizeIsoDate(meta.get('og:updated_time')) ||
        normalizeIsoDate(meta.get('date')) ||
        normalizeIsoDate(meta.get('pubdate')) ||
        normalizeIsoDate(meta.get('publish_date'));
      if (metaDate) {
        pageDates[page.url] = metaDate;
      } else {
        const timeTag = html.match(/<time\b[^>]*datetime\s*=\s*["']([^"']+)["']/i);
        const dt = timeTag?.[1] ? normalizeIsoDate(timeTag[1]) : '';
        if (dt) pageDates[page.url] = dt;
      }
    }
  }

  return {
    organizations,
    persons,
    metaDescription,
    metaAuthor,
    metaLocation,
    siteName,
    socialUrls,
    pageDates,
  };
}

/* -------------------------------------------------------------------------- */
/*  2. Contact Extractor (Emails, Phones, Contact Pages, Social Profiles)     */
/* -------------------------------------------------------------------------- */

function isPlausiblePhoneNumber(raw: string): string | null {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  // Reject obvious years/date ranges like 2020-2026 or 1999-2025
  if (/^(?:19|20)\d{2}[-/](?:19|20)\d{2}$/.test(cleaned)) return null;
  // Reject repeated identical digits like 0000000 or 12345678
  if (/^(\d)\1{6,}$/.test(digits)) return null;
  return cleaned;
}

export function extractContacts(
  pages: CrawledPagePayload[],
  structuredData?: StructuredDataExtractionResult,
  baseWebsiteDomain?: string
): ContactsExtractionResult {
  const emailMap = new Map<string, ExtractedContactEmail>();
  const phoneMap = new Map<string, ExtractedPhoneNumber>();
  const contactPageSet = new Set<string>();
  const socialMap = new Map<string, { platform: SocialPlatform; url: string; foundOnUrl: string; extractionMethod: string }>();
  const externalSiteMap = new Map<string, { url: string; foundOnUrl: string }>();

  const addEmail = (
    rawEmail: string,
    foundOnUrl: string,
    extractionMethod: string,
    contextSnippet: string
  ) => {
    const email = normalizeEmailAddress(rawEmail);
    if (!isUsefulPublicEmailAddress(email)) return;
    if (!emailMap.has(email)) {
      emailMap.set(email, {
        email,
        foundOnUrl,
        contactType: isRoleBasedLocalPart(email) ? 'role_based' : 'personal',
        extractionMethod,
        contextSnippet: contextSnippet.slice(0, 180),
      });
    }
  };

  const addPhone = (rawPhone: string, foundOnUrl: string, extractionMethod: string) => {
    const normalized = isPlausiblePhoneNumber(rawPhone);
    if (!normalized) return;
    const digitsKey = normalized.replace(/\D/g, '');
    if (!phoneMap.has(digitsKey)) {
      phoneMap.set(digitsKey, { phone: normalized, foundOnUrl, extractionMethod });
    }
  };

  const addSocial = (rawUrl: string, foundOnUrl: string, extractionMethod: string) => {
    const clean = cleanSocialUrl(rawUrl);
    if (!clean) return;
    const platform = classifySocialPlatform(clean);
    if (platform === 'other') return;
    // Skip LinkedIn share/intent URLs or generic company/login paths without handle
    if (/linkedin\.com\/(?:shareArticle|feed|learning|jobs)/i.test(clean)) return;
    if (/(?:twitter|x)\.com\/(?:intent|share|home|search)/i.test(clean)) return;
    if (/youtube\.com\/(?:watch|embed|results|feed|shorts)/i.test(clean)) return;

    const key = clean.toLowerCase();
    if (!socialMap.has(key)) {
      socialMap.set(key, { platform, url: clean, foundOnUrl, extractionMethod });
    }
  };

  if (structuredData) {
    for (const org of structuredData.organizations) {
      if (org.email) addEmail(org.email, org.sourceUrl, 'json_ld_organization_email', org.email);
      if (org.phone) addPhone(org.phone, org.sourceUrl, 'json_ld_organization_phone');
    }
    for (const person of structuredData.persons) {
      if (person.email) addEmail(person.email, person.sourceUrl, 'json_ld_person_email', person.email);
      if (person.linkedinUrl) addSocial(person.linkedinUrl, person.sourceUrl, 'json_ld_person_linkedin');
    }
    for (const social of structuredData.socialUrls) {
      addSocial(social.url, social.sourceUrl, social.extractionMethod);
    }
  }

  for (const page of pages) {
    if (/(?:contact|inquiry|inquiries|get-in-touch|reach-us|support)/i.test(page.url)) {
      contactPageSet.add(page.url);
    }

    const html = page.rawHtml || '';
    const visible = page.rawVisibleText || page.text || '';

    // 1. mailto: links
    const mailtoRegex = /href\s*=\s*["']mailto:([^"'?#\s>]+)/gi;
    let m: RegExpExecArray | null;
    while ((m = mailtoRegex.exec(html)) !== null) {
      let decoded = m[1];
      try {
        decoded = decodeURIComponent(m[1]);
      } catch {
        // Keep raw
      }
      addEmail(decoded, page.url, 'mailto_link', `mailto:${decoded}`);
    }

    // 2. Visible text emails
    const emailRegex = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,14}\b/g;
    while ((m = emailRegex.exec(visible)) !== null) {
      const idx = m.index;
      const snippet = visible.slice(Math.max(0, idx - 50), Math.min(visible.length, idx + m[0].length + 50));
      addEmail(m[0], page.url, 'page_regex_email', snippet);
    }

    // 3. tel: links & formatted public phone numbers
    const telRegex = /href\s*=\s*["']tel:([^"'?#]+)["']/gi;
    while ((m = telRegex.exec(html)) !== null) {
      addPhone(m[1], page.url, 'tel_link');
    }

    const phoneRegex =
      /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]\d{3,4}[\s.-]\d{3,4}\b/g;
    while ((m = phoneRegex.exec(visible)) !== null) {
      addPhone(m[0], page.url, 'page_regex_phone');
    }

    // 4. Social profile URLs & contact/external links
    const urlRegex = /https?:\/\/[^\s"'<>()]+/gi;
    while ((m = urlRegex.exec(html || visible)) !== null) {
      const candidateUrl = m[0].replace(/[.,;!?]+$/, '');
      const platform = classifySocialPlatform(candidateUrl);
      if (platform !== 'other') {
        addSocial(candidateUrl, page.url, 'html_social_link');
      } else if (baseWebsiteDomain) {
        try {
          const parsed = new URL(candidateUrl);
          const linkDomain = parsed.hostname.toLowerCase().replace(/^www\./, '');
          if (
            linkDomain &&
            linkDomain !== baseWebsiteDomain &&
            !/\.(png|jpe?g|gif|svg|webp|css|js|woff2?|ico)$/i.test(parsed.pathname) &&
            !/(googleapis|gstatic|cloudflare|w3\.org|schema\.org|googletagmanager|google-analytics|fonts\.google)/i.test(
              linkDomain
            )
          ) {
            const originUrl = `${parsed.protocol}//${parsed.host}/`;
            if (!externalSiteMap.has(linkDomain) && externalSiteMap.size < 10) {
              externalSiteMap.set(linkDomain, { url: originUrl, foundOnUrl: page.url });
            }
          }
        } catch {
          // Ignore invalid URL
        }
      }
    }

    const anchorHrefRegex = /<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>/gi;
    while ((m = anchorHrefRegex.exec(html)) !== null) {
      const href = m[1].trim();
      if (/(?:contact|inquiry|inquiries|get-in-touch|reach-us)/i.test(href)) {
        try {
          const resolved = new URL(href, page.url);
          if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
            contactPageSet.add(resolved.toString());
          }
        } catch {
          // Ignore malformed href
        }
      }
    }
  }

  const socialEntries = Array.from(socialMap.values());
  const linkedinUrls = socialEntries.filter((s) => s.platform === 'linkedin');
  const personalLinkedin = linkedinUrls.find((s) => isLikelyPersonLinkedInUrl(s.url));
  const youtubeEntry = socialEntries.find((s) => s.platform === 'youtube');
  const twitterEntry = socialEntries.find((s) => s.platform === 'twitter');
  const instagramEntry = socialEntries.find((s) => s.platform === 'instagram');
  const githubEntry = socialEntries.find((s) => s.platform === 'github');
  const otherSocials = socialEntries
    .filter(
      (s) =>
        s.url !== (personalLinkedin?.url || linkedinUrls[0]?.url) &&
        s.url !== youtubeEntry?.url &&
        s.url !== twitterEntry?.url &&
        s.url !== instagramEntry?.url &&
        s.url !== githubEntry?.url
    )
    .map((s) => s.url)
    .slice(0, 6);

  return {
    emails: Array.from(emailMap.values()).slice(0, 12),
    phones: Array.from(phoneMap.values()).slice(0, 6),
    contactPageUrls: Array.from(contactPageSet).slice(0, 6),
    socialLinks: {
      linkedin: personalLinkedin?.url || linkedinUrls[0]?.url || '',
      youtube: youtubeEntry?.url || '',
      twitter: twitterEntry?.url || '',
      instagram: instagramEntry?.url || '',
      github: githubEntry?.url || '',
      other: otherSocials,
    },
    socialEntries,
    externalWebsites: Array.from(externalSiteMap.values()),
  };
}

/* -------------------------------------------------------------------------- */
/*  3. Identity Extractor (Names, Titles, Person-Company & LinkedIn Links)    */
/* -------------------------------------------------------------------------- */

const NON_PERSON_NAME_PHRASES = new Set([
  'privacy policy',
  'terms of service',
  'cookie settings',
  'cookie policy',
  'contact us',
  'about us',
  'our team',
  'learn more',
  'read more',
  'get started',
  'sign in',
  'sign up',
  'home page',
  'all rights',
  'united states',
  'new york',
  'san francisco',
  'los angeles',
  'customer support',
  'technical support',
  'business hours',
  'case studies',
  'case study',
  'use case',
  'use cases',
  'blog posts',
  'quick links',
  'quick start',
  'api reference',
  'release notes',
  'open source',
  'best practices',
  'tech stack',
  'contact sales',
  'free trial',
  'free quote',
  'dark mode',
  'table of contents',
  'next post',
  'previous post',
  'skip to',
  'documentation services',
  'developer relations',
  'all categories',
  'social media',
  'video tools',
  'content marketing',
  'lead generation',
  'user guide',
  'getting started',
  'product tour',
  'pricing plans',
  'key features',
]);

const NON_PERSON_SINGLE_WORDS = new Set([
  'use', 'case', 'cases', 'study', 'studies', 'guide', 'guides', 'tools', 'tool',
  'docs', 'documentation', 'api', 'apis', 'sdk', 'sdks', 'pricing', 'blog', 'post',
  'posts', 'article', 'articles', 'news', 'stack', 'mode', 'page', 'pages', 'cloud',
  'platform', 'platforms', 'app', 'apps', 'software', 'services', 'service', 'company',
  'team', 'hub', 'portal', 'forum', 'support', 'sales', 'marketing', 'engineering',
  'product', 'products', 'design', 'video', 'audio', 'content', 'data', 'security',
  'privacy', 'terms', 'cookie', 'cookies', 'faq', 'help', 'status', 'changelog',
  'roadmap', 'overview', 'feature', 'features', 'solution', 'solutions', 'resource',
  'resources', 'event', 'events', 'webinar', 'podcast', 'newsletter', 'report',
  'ebook', 'whitepaper', 'template', 'templates', 'example', 'examples', 'demo',
  'trial', 'quote', 'contact', 'about', 'home', 'login', 'signup', 'dashboard',
  'analytics', 'integration', 'integrations', 'workflow', 'workflows', 'automation',
  'tutorial', 'tutorials', 'reference', 'references', 'architecture', 'infrastructure',
  'copyright', 'categories', 'comparison', 'alternatives',
]);

const ROLE_KEYWORDS = [
  'head of developer relations',
  'developer relations lead',
  'developer advocacy lead',
  'developer experience lead',
  'developer education lead',
  'developer ecosystem manager',
  'developer marketing lead',
  'learning and development lead',
  'product marketing director',
  'technical content manager',
  'university department head',
  'chief executive officer',
  'chief technology officer',
  'chief operating officer',
  'chief marketing officer',
  'head of engineering',
  'head of community',
  'head of content',
  'head of product',
  'head of growth',
  'head of events',
  'head of devrel',
  'vp of engineering',
  'vp engineering',
  'vp marketing',
  'vice president',
  'managing partner',
  'managing principal',
  'managing director',
  'executive director',
  'operations director',
  'marketing director',
  'programme director',
  'program director',
  'programme manager',
  'program manager',
  'product director',
  'product manager',
  'engineering manager',
  'documentation lead',
  'community manager',
  'community lead',
  'conference organizer',
  'event director',
  'hackathon lead',
  'ecosystem lead',
  'partnerships manager',
  'partnership manager',
  'partnerships lead',
  'training manager',
  'developer advocate',
  'devrel lead',
  'dx lead',
  'technical writer',
  'protocol lead',
  'grants lead',
  'co-founder',
  'cofounder',
  'solo founder',
  'founder',
  'ceo',
  'cto',
  'cfo',
  'coo',
  'cmo',
  'president',
  'owner',
  'principal',
  'partner',
  'director',
  'manager',
  'lead',
  'organizer',
  'curator',
  'creator',
  'youtuber',
  'podcaster',
  'educator',
  'instructor',
  'trainer',
  'speaker',
  'coach',
  'mentor',
  'consultant',
  'advisor',
  'adviser',
  'freelancer',
  'entrepreneur',
  'host',
  'producer',
  'editor',
  'architect',
];

function isPlausiblePersonName(raw: string): boolean {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 4 || cleaned.length > 55) return false;
  const lower = cleaned.toLowerCase();
  if (NON_PERSON_NAME_PHRASES.has(lower)) return false;
  for (const phrase of NON_PERSON_NAME_PHRASES) {
    if (lower.includes(phrase)) return false;
  }
  if (/\d/.test(cleaned)) return false;
  const words = cleaned.replace(/^(?:Dr\.|Mr\.|Ms\.|Mrs\.|Prof\.)\s+/i, '').split(/\s+/);
  if (words.length < 2 || words.length > 4) return false;
  if (words.some((w) => NON_PERSON_SINGLE_WORDS.has(w.toLowerCase()))) return false;
  return words.every((w) => /^[A-Z][a-zA-Z'’-]{1,22}$/.test(w));
}

function cleanRoleLabel(raw: string): string {
  return raw
    .trim()
    .replace(/^[-–—:|,\s]+|[-–—:|,\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 120);
}

function scoreRoleAgainstTargets(role: string, targetRoles: string[]): number {
  const lower = role.toLowerCase();
  let score = 0;
  for (const target of targetRoles) {
    const t = target.trim().toLowerCase();
    if (!t) continue;
    if (lower.includes(t)) {
      score += 20;
    } else {
      const tokens = t.split(/\s+/).filter((tok) => tok.length >= 2);
      if (tokens.some((tok) => lower.includes(tok))) score += 10;
    }
  }
  if (ROLE_KEYWORDS.some((kw) => lower.includes(kw))) score += 5;
  return score;
}

export function extractIdentity(
  pages: CrawledPagePayload[],
  structuredData: StructuredDataExtractionResult,
  contacts: ContactsExtractionResult,
  targetRoles: string[],
  snippet = '',
  searchSourceUrl = '',
  now: Date = new Date()
): IdentityExtractionResult {
  const candidates: IdentityCandidate[] = [];
  const personLinkedinUrls = contacts.socialEntries
    .filter((s) => s.platform === 'linkedin' && isLikelyPersonLinkedInUrl(s.url))
    .map((s) => s);

  const matchLinkedinForName = (fullName: string): string => {
    const tokens = fullName
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    if (tokens.length === 0) return personLinkedinUrls[0]?.url || '';
    const match = personLinkedinUrls.find((li) =>
      tokens.some((tok) => li.url.toLowerCase().includes(tok))
    );
    return match?.url || personLinkedinUrls[0]?.url || '';
  };

  // A. Structured Data Persons (JSON-LD & Meta Author)
  for (const person of structuredData.persons) {
    if (!isPlausiblePersonName(person.fullName)) continue;
    const roleScore = person.role ? scoreRoleAgainstTargets(person.role, targetRoles) : 0;
    candidates.push({
      fullName: person.fullName,
      role: cleanRoleLabel(person.role),
      linkedinUrl: person.linkedinUrl || matchLinkedinForName(person.fullName),
      sourceUrl: person.sourceUrl,
      extractionMethod: person.extractionMethod,
      status: 'structured_data',
      score: 40 + roleScore + (person.role ? 10 : 0),
    });
  }

  if (structuredData.metaAuthor.value && isPlausiblePersonName(structuredData.metaAuthor.value)) {
    candidates.push({
      fullName: structuredData.metaAuthor.value,
      role: 'Author',
      linkedinUrl: matchLinkedinForName(structuredData.metaAuthor.value),
      sourceUrl: structuredData.metaAuthor.sourceUrl || '',
      extractionMethod: structuredData.metaAuthor.extractionMethod || 'html_meta_author',
      status: 'structured_data',
      score: 28,
    });
  }

  // B. Crawled Team / Leadership / About / Contact Page Patterns
  const toCaseInsensitiveLiteral = (kw: string): string =>
    kw
      .split('')
      .map((ch) =>
        /[a-zA-Z]/.test(ch)
          ? `[${ch.toLowerCase()}${ch.toUpperCase()}]`
          : ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      )
      .join('');
  const roleRegexAlt = ROLE_KEYWORDS.map(toCaseInsensitiveLiteral).join('|');
  const titleThenNameRe = new RegExp(
    `\\b(${roleRegexAlt})(?:[ \\t]+(?:and|&|of)[ \\t]+[A-Za-z]{2,20})?[ \\t]*[:\\-–—][ \\t]*((?:Dr\\.[ \\t]+)?[A-Z][a-zA-Z'’-]+(?:[ \\t]+[A-Z][a-zA-Z'’-]+){1,3})`,
    'g'
  );
  const nameThenTitleRe = new RegExp(
    `((?:Dr\\.[ \\t]+)?[A-Z][a-zA-Z'’-]+(?:[ \\t]+[A-Z][a-zA-Z'’-]+){1,2})[ \\t]*[,|–—\\-][ \\t]*(${roleRegexAlt}(?:[ \\t]+(?:and|&|of)[ \\t]+[A-Za-z]{2,20})?)`,
    'g'
  );
  const bylineRe = /(?:^|[\n|])[ \t]*(?:[Ww]ritten [Bb]y|[Aa]uthored [Bb]y|[Pp]osted [Bb]y|By|[Aa]uthor|[Ll]ed [Bb]y|[Ff]ounded [Bb]y)[ \t]*[:\-]?[ \t]*((?:Dr\.[ \t]+)?[A-Z][a-zA-Z'’-]+(?:[ \t]+[A-Z][a-zA-Z'’-]+){1,2})/g;

  for (const page of pages) {
    const isLeadershipPage = /(?:team|leadership|about|founder|people|author|profile)/i.test(page.url);
    const pageBonus = isLeadershipPage ? 14 : 4;
    const textSources = [page.text, page.rawVisibleText || ''].filter(Boolean);

    for (const srcText of textSources) {
      let m: RegExpExecArray | null;

      titleThenNameRe.lastIndex = 0;
      while ((m = titleThenNameRe.exec(srcText)) !== null) {
        const role = cleanRoleLabel(m[1]);
        const name = m[2].trim();
        if (!isPlausiblePersonName(name)) continue;
        candidates.push({
          fullName: name,
          role,
          linkedinUrl: matchLinkedinForName(name),
          sourceUrl: page.url,
          extractionMethod: isLeadershipPage ? 'team_page_role_pattern' : 'page_role_pattern',
          status: 'page_extracted',
          score: 30 + pageBonus + scoreRoleAgainstTargets(role, targetRoles),
        });
      }

      nameThenTitleRe.lastIndex = 0;
      while ((m = nameThenTitleRe.exec(srcText)) !== null) {
        const name = m[1].trim();
        const role = cleanRoleLabel(m[2]);
        if (!isPlausiblePersonName(name)) continue;
        candidates.push({
          fullName: name,
          role,
          linkedinUrl: matchLinkedinForName(name),
          sourceUrl: page.url,
          extractionMethod: isLeadershipPage ? 'team_page_name_role' : 'page_name_role',
          status: 'page_extracted',
          score: 30 + pageBonus + scoreRoleAgainstTargets(role, targetRoles),
        });
      }

      bylineRe.lastIndex = 0;
      while ((m = bylineRe.exec(srcText)) !== null) {
        const name = m[1].trim();
        if (!isPlausiblePersonName(name)) continue;
        candidates.push({
          fullName: name,
          role: '',
          linkedinUrl: matchLinkedinForName(name),
          sourceUrl: page.url,
          extractionMethod: 'page_byline_pattern',
          status: 'page_extracted',
          score: 18 + pageBonus,
        });
      }
    }

    // HTML card adjacency: <h3>Jane Doe</h3><p>Founder</p>
    if (page.rawHtml) {
      const cardRe = new RegExp(
        `<h[1-6][^>]*>\\s*((?:Dr\\.\\s+)?[A-Z][a-zA-Z'’-]+(?:\\s+[A-Z][a-zA-Z'’-]+){1,2})\\s*</h[1-6]>\\s*(?:<[^>]+>\\s*)*(${roleRegexAlt}[^<]{0,40})<`,
        'gi'
      );
      let cm: RegExpExecArray | null;
      while ((cm = cardRe.exec(page.rawHtml)) !== null) {
        const name = cm[1].trim();
        const role = cleanRoleLabel(cm[2]);
        if (!isPlausiblePersonName(name)) continue;
        candidates.push({
          fullName: name,
          role,
          linkedinUrl: matchLinkedinForName(name),
          sourceUrl: page.url,
          extractionMethod: 'html_heading_role_card',
          status: 'page_extracted',
          score: 34 + pageBonus + scoreRoleAgainstTargets(role, targetRoles),
        });
      }
    }
  }

  // C. Snippet fallback (lowest precedence)
  if (snippet) {
    let sm: RegExpExecArray | null;
    titleThenNameRe.lastIndex = 0;
    while ((sm = titleThenNameRe.exec(snippet)) !== null) {
      const role = cleanRoleLabel(sm[1]);
      const name = sm[2].trim();
      if (!isPlausiblePersonName(name)) continue;
      candidates.push({
        fullName: name,
        role,
        linkedinUrl: matchLinkedinForName(name),
        sourceUrl: searchSourceUrl,
        extractionMethod: 'snippet_role_pattern',
        status: 'snippet',
        score: 12 + scoreRoleAgainstTargets(role, targetRoles),
      });
    }
    bylineRe.lastIndex = 0;
    while ((sm = bylineRe.exec(snippet)) !== null) {
      const name = sm[1].trim();
      if (!isPlausiblePersonName(name)) continue;
      candidates.push({
        fullName: name,
        role: '',
        linkedinUrl: matchLinkedinForName(name),
        sourceUrl: searchSourceUrl,
        extractionMethod: 'snippet_byline_pattern',
        status: 'snippet',
        score: 8,
      });
    }
  }

  const matchEmailForName = (fullName: string, explicitEmail = ''): string => {
    if (explicitEmail && isUsefulPublicEmailAddress(explicitEmail)) {
      return explicitEmail;
    }
    const tokens = fullName
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    if (tokens.length === 0) return '';
    // Match personal emails containing first or last name in local part, or whose contextSnippet names the person
    const byLocal = contacts.emails.find((e) => {
      if (e.contactType !== 'personal') return false;
      const local = e.email.split('@')[0]?.toLowerCase() || '';
      return tokens.some((tok) => local.includes(tok));
    });
    if (byLocal) return byLocal.email;
    const bySnippet = contacts.emails.find((e) => {
      const snip = (e.contextSnippet || '').toLowerCase();
      return tokens.length >= 2 && tokens.every((tok) => snip.includes(tok));
    });
    return bySnippet?.email || '';
  };

  candidates.sort((a, b) => b.score - a.score);

  // Deduplicate by person name while merging role, LinkedIn, and matched published email
  const dedupedByName = new Map<string, IdentityCandidate>();
  for (const cand of candidates) {
    const key = cand.fullName.toLowerCase().replace(/\s+/g, ' ').trim();
    const structuredPerson = structuredData.persons.find(
      (sp) => sp.fullName.toLowerCase().trim() === key
    );
    const matchedEmail = matchEmailForName(cand.fullName, structuredPerson?.email || '');
    const existing = dedupedByName.get(key);
    if (!existing) {
      dedupedByName.set(key, {
        ...cand,
        ...(matchedEmail ? { email: matchedEmail } : {}),
      });
    } else {
      if (!existing.role && cand.role) existing.role = cand.role;
      if (!existing.linkedinUrl && cand.linkedinUrl) existing.linkedinUrl = cand.linkedinUrl;
      if (!existing.email && matchedEmail) existing.email = matchedEmail;
    }
  }

  const dedupedCandidates = Array.from(dedupedByName.values()).sort((a, b) => b.score - a.score);
  const best = dedupedCandidates[0];

  const bestName = best
    ? createExtractedField(best.fullName, best.status, best.sourceUrl, best.extractionMethod, now)
    : createExtractedField<string>(null, 'not_found', null, null, now);

  const bestWithRole = dedupedCandidates.find((c) => c.role) || best;
  const bestRole =
    bestWithRole && bestWithRole.role
      ? createExtractedField(
          bestWithRole.role,
          bestWithRole.status,
          bestWithRole.sourceUrl,
          bestWithRole.extractionMethod,
          now
        )
      : createExtractedField<string>(null, 'not_found', null, null, now);

  const primaryLinkedin = personLinkedinUrls[0] || contacts.socialEntries.find((s) => s.platform === 'linkedin');
  const chosenLinkedinUrl = best?.linkedinUrl || primaryLinkedin?.url || '';
  const chosenLinkedinSource =
    contacts.socialEntries.find((s) => s.url === chosenLinkedinUrl)?.foundOnUrl ||
    best?.sourceUrl ||
    '';
  const chosenLinkedinMethod =
    contacts.socialEntries.find((s) => s.url === chosenLinkedinUrl)?.extractionMethod ||
    'html_social_link';

  const bestLinkedIn = chosenLinkedinUrl
    ? createExtractedField(
        chosenLinkedinUrl,
        chosenLinkedinMethod.startsWith('json_ld') ? 'structured_data' : 'page_extracted',
        chosenLinkedinSource,
        chosenLinkedinMethod,
        now
      )
    : createExtractedField<string>(null, 'not_found', null, null, now);

  return {
    bestName,
    bestRole,
    bestLinkedIn,
    candidates: dedupedCandidates.slice(0, 8),
  };
}

/* -------------------------------------------------------------------------- */
/*  4. Location Extractor (Structured Addresses + Published Location Patterns)*/
/* -------------------------------------------------------------------------- */

const US_STATES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
]);

const KNOWN_COUNTRIES_OR_REGIONS = new Set([
  'uk',
  'united kingdom',
  'usa',
  'united states',
  'canada',
  'australia',
  'germany',
  'france',
  'spain',
  'netherlands',
  'india',
  'singapore',
  'ireland',
  'ontario',
  'british columbia',
  'quebec',
  'england',
  'scotland',
  'california',
  'texas',
  'new york',
  'florida',
  'washington',
  'colorado',
  'illinois',
  'massachusetts',
  'arizona',
  'michigan',
]);

function extractLocationFromText(text: string): string | null {
  // 1. "City, ST" (validated against US state abbreviations)
  const usCityStateRe = /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2}),\s*([A-Z]{2})\b/g;
  let m: RegExpExecArray | null;
  while ((m = usCityStateRe.exec(text)) !== null) {
    const city = m[1].trim();
    const state = m[2].trim();
    if (US_STATES.has(state) && city.length >= 3 && !/^(?:Inc|Co|All|Our|The|New|For)$/i.test(city)) {
      return `${city}, ${state}`;
    }
  }

  // 2. "City, Country/Region"
  const cityRegionRe = /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2}),\s*([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,1})\b/g;
  while ((m = cityRegionRe.exec(text)) !== null) {
    const city = m[1].trim();
    const region = m[2].trim();
    if (KNOWN_COUNTRIES_OR_REGIONS.has(region.toLowerCase()) && city.length >= 3) {
      return `${city}, ${region}`;
    }
  }

  // 3. Explicit contextual phrasing: "based in Austin", "headquartered in Denver", "located in London"
  const contextRe = /\b(?:headquartered in|based in|located in|offices? in)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2}(?:,\s*[A-Z]{2,})?)/g;
  while ((m = contextRe.exec(text)) !== null) {
    const loc = m[1].trim().replace(/[.,;]+$/, '');
    if (loc.length >= 3) return loc;
  }

  return null;
}

export function extractLocation(
  pages: CrawledPagePayload[],
  structuredData: StructuredDataExtractionResult,
  snippet = '',
  searchSourceUrl = '',
  now: Date = new Date()
): ExtractedField<string> {
  // 1. Structured PostalAddress from JSON-LD organizations
  for (const org of structuredData.organizations) {
    if (org.location) {
      return createExtractedField(
        org.location,
        'structured_data',
        org.sourceUrl,
        'json_ld_postal_address',
        now
      );
    }
  }

  // 2. Structured meta location
  if (structuredData.metaLocation.value) {
    return structuredData.metaLocation;
  }

  // 3. Published page text (contact/about pages prioritized)
  const prioritized = [...pages].sort((a, b) => {
    const aScore = /(?:contact|about|location|office)/i.test(a.url) ? 1 : 0;
    const bScore = /(?:contact|about|location|office)/i.test(b.url) ? 1 : 0;
    return bScore - aScore;
  });

  for (const page of prioritized) {
    const found =
      extractLocationFromText(page.text) ||
      extractLocationFromText(page.rawVisibleText || '');
    if (found) {
      return createExtractedField(
        found,
        'page_extracted',
        page.url,
        'published_address_pattern',
        now
      );
    }
  }

  // 4. Snippet fallback (never assumes query.location if absent)
  if (snippet) {
    const snippetLoc = extractLocationFromText(snippet);
    if (snippetLoc) {
      return createExtractedField(
        snippetLoc,
        'snippet',
        searchSourceUrl || null,
        'snippet_location_pattern',
        now
      );
    }
  }

  return createExtractedField<string>(null, 'not_found', null, null, now);
}

/* -------------------------------------------------------------------------- */
/*  5. Extractive Summary Engine (Grounded Paragraphs Ranked by Relevance)    */
/* -------------------------------------------------------------------------- */

const SUMMARY_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'your', 'our', 'their',
  'about', 'into', 'over', 'more', 'firm', 'company', 'business', 'services',
  'service', 'solutions', 'group', 'team', 'inc', 'llc', 'ltd', 'corp',
]);

function tokenizeKeywords(input: string): string[] {
  return Array.from(
    new Set(
      input
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 3 && !SUMMARY_STOP_WORDS.has(t))
    )
  );
}

export function extractExtractiveSummary(
  pages: CrawledPagePayload[],
  structuredData: StructuredDataExtractionResult,
  query: { industry: string; targetRoles?: string[]; notes?: string },
  snippet = '',
  searchSourceUrl = '',
  now: Date = new Date()
): ExtractedField<string> {
  const keywords = tokenizeKeywords(
    [query.industry, ...(query.targetRoles || []), query.notes || ''].join(' ')
  );

  const candidates: Array<{
    text: string;
    score: number;
    sourceUrl: string;
    status: ExtractedField<string>['status'];
    extractionMethod: string;
  }> = [];

  for (const org of structuredData.organizations) {
    if (org.description && org.description.length >= 25) {
      const lower = org.description.toLowerCase();
      const kwMatches = keywords.filter((k) => lower.includes(k)).length;
      candidates.push({
        text: org.description.slice(0, 340),
        score: 26 + kwMatches * 8,
        sourceUrl: org.sourceUrl,
        status: 'structured_data',
        extractionMethod: 'json_ld_description',
      });
    }
  }

  if (structuredData.metaDescription.value && structuredData.metaDescription.value.length >= 25) {
    const desc = structuredData.metaDescription.value;
    const lower = desc.toLowerCase();
    const kwMatches = keywords.filter((k) => lower.includes(k)).length;
    candidates.push({
      text: desc.slice(0, 340),
      score: 20 + kwMatches * 7,
      sourceUrl: structuredData.metaDescription.sourceUrl || '',
      status: 'structured_data',
      extractionMethod: structuredData.metaDescription.extractionMethod || 'html_meta_description',
    });
  }

  const boilerplatePattern =
    /(?:cookie|privacy policy|terms of use|all rights reserved|subscribe to our newsletter|accept cookies|copyright ©)/i;

  const isEditorialPageUrl = (urlStr: string): boolean =>
    /\/(?:blog|blogs|posts?|articles?|news|insights|tag|category)\b/i.test(urlStr);

  for (const page of pages) {
    const isAboutOrServices = /(?:about|services|solutions|company|who-we-are|platform|product)/i.test(page.url);
    const isEditorial = isEditorialPageUrl(page.url);
    let isRootHome = false;
    try {
      const parsed = new URL(page.url);
      isRootHome = parsed.pathname === '/' || parsed.pathname === '';
    } catch {
      isRootHome = page.url.endsWith('/');
    }
    const pageWeight = isEditorial ? -14 : isAboutOrServices ? 18 : isRootHome ? 15 : 4;

    const lines = page.text
      .split(/\n+/)
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter((l) => l.length >= 30 && l.length <= 420 && !boilerplatePattern.test(l));

    for (const line of lines) {
      // Skip bare navigation/phone-only/email-only lines or listicle headlines
      if (line.split(/\s+/).length < 5) continue;
      if (/^[a-z0-9._%+-]+@[a-z0-9.-]+$/i.test(line)) continue;
      if (/^(?:top\s+\d+|best\s+\d+|\d+\s+(?:best|top)\b)/i.test(line)) continue;

      const lower = line.toLowerCase();
      const kwMatches = keywords.filter((k) => lower.includes(k)).length;
      const descriptorBoost =
        /\b(specializ|provid|build|help|deliver|design|consult|clinic|agency|studio|platform|founder|serving|partner|creat|empower|enable)\w*\b/i.test(
          line
        )
          ? 6
          : 0;

      candidates.push({
        text: line.slice(0, 340),
        score: pageWeight + kwMatches * (isEditorial ? 2 : 9) + descriptorBoost + (line.length >= 60 ? 4 : 0),
        sourceUrl: page.url,
        status: 'page_extracted',
        extractionMethod: isAboutOrServices ? 'extractive_about_paragraph' : 'extractive_page_paragraph',
      });
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    const top = candidates[0];
    // Optionally append a second complementary short sentence if top is short and from pages
    let summaryText = top.text;
    const second = candidates.find(
      (c) =>
        c.text !== top.text &&
        !summaryText.toLowerCase().includes(c.text.slice(0, 30).toLowerCase()) &&
        summaryText.length + c.text.length < 340 &&
        c.score >= 16
    );
    if (second && summaryText.length < 180) {
      summaryText = `${summaryText.replace(/[.!?]*$/, '.')} ${second.text}`;
    }

    return createExtractedField(
      summaryText.slice(0, 360),
      top.status,
      top.sourceUrl,
      top.extractionMethod,
      now
    );
  }

  if (snippet && snippet.trim().length >= 15) {
    return createExtractedField(
      snippet.trim().slice(0, 360),
      'snippet',
      searchSourceUrl || null,
      'search_snippet_summary',
      now
    );
  }

  return createExtractedField<string>(null, 'not_found', null, null, now);
}

/* -------------------------------------------------------------------------- */
/*  6. Unified Deterministic Candidate Enrichment                             */
/* -------------------------------------------------------------------------- */

export interface DeterministicCandidateEnrichment {
  registry: ProspectExtractionRegistry;
  structuredData: StructuredDataExtractionResult;
  contacts: ContactsExtractionResult;
  identity: IdentityExtractionResult;
  companyName: string;
  preferredEmail: ExtractedContactEmail | null;
  preferredPhone: ExtractedPhoneNumber | null;
}

export function runDeterministicCandidateEnrichment(input: {
  pages: CrawledPagePayload[];
  fallbackCompany: string;
  fallbackWebsite: string;
  baseDomain: string;
  query: { industry: string; location: string; targetRoles: string[]; notes?: string };
  snippet?: string;
  searchSourceUrl?: string;
  now?: Date;
}): DeterministicCandidateEnrichment {
  const now = input.now ?? new Date();
  const registry = createEmptyExtractionRegistry(now);

  const structuredData = extractStructuredData(input.pages, now);
  const contacts = extractContacts(input.pages, structuredData, input.baseDomain);
  const identity = extractIdentity(
    input.pages,
    structuredData,
    contacts,
    input.query.targetRoles,
    input.snippet || '',
    input.searchSourceUrl || '',
    now
  );
  const locationField = extractLocation(
    input.pages,
    structuredData,
    input.snippet || '',
    input.searchSourceUrl || '',
    now
  );
  const summaryField = extractExtractiveSummary(
    input.pages,
    structuredData,
    input.query,
    input.snippet || '',
    input.searchSourceUrl || '',
    now
  );

  // Company name resolution (JSON-LD -> og:site_name -> cleaned page title -> search title fallback)
  const orgWithName = structuredData.organizations.find((o) => o.name);
  const rawTitleSegment = input.pages[0]?.title?.split(/[|\-–—]/)[0]?.trim() || '';
  const looksLikeArticleHeadline =
    rawTitleSegment.split(/\s+/).length > 6 ||
    /^(?:\d+\s+|top\s+\d+|best\s+|how\s+to\s+|why\s+|what\s+is\b|guide\s+to\b)/i.test(rawTitleSegment);
  const pageTitleName = !looksLikeArticleHeadline ? rawTitleSegment : '';
  const companyName =
    orgWithName?.name ||
    structuredData.siteName.value ||
    pageTitleName ||
    input.fallbackCompany ||
    input.baseDomain;

  mergeRegistryField(
    registry,
    'company',
    createExtractedField(
      companyName,
      orgWithName?.name || structuredData.siteName.value ? 'structured_data' : pageTitleName ? 'page_extracted' : 'snippet',
      orgWithName?.sourceUrl || structuredData.siteName.sourceUrl || input.pages[0]?.url || input.searchSourceUrl || null,
      orgWithName?.name ? 'json_ld_organization' : structuredData.siteName.value ? 'opengraph_site_name' : 'page_title_or_search',
      now
    )
  );

  mergeRegistryField(
    registry,
    'website',
    createExtractedField(
      input.fallbackWebsite,
      input.pages.length > 0 ? 'verified_published' : 'snippet',
      input.pages[0]?.url || input.searchSourceUrl || null,
      input.pages.length > 0 ? 'crawled_canonical_url' : 'search_result_url',
      now
    )
  );

  mergeRegistryField(registry, 'fullName', identity.bestName);
  mergeRegistryField(registry, 'role', identity.bestRole);
  mergeRegistryField(registry, 'linkedinUrl', identity.bestLinkedIn);
  mergeRegistryField(registry, 'location', locationField);
  mergeRegistryField(registry, 'businessSummary', summaryField);

  // Prefer personal published email over role-based email
  const preferredEmail =
    contacts.emails.find((e) => e.contactType === 'personal') || contacts.emails[0] || null;
  if (preferredEmail) {
    mergeRegistryField(
      registry,
      'email',
      createExtractedField(
        preferredEmail.email,
        preferredEmail.extractionMethod.startsWith('json_ld')
          ? 'structured_data'
          : 'verified_published',
        preferredEmail.foundOnUrl,
        preferredEmail.extractionMethod,
        now
      )
    );
  }

  const preferredPhone = contacts.phones[0] || null;
  if (preferredPhone) {
    mergeRegistryField(
      registry,
      'phone',
      createExtractedField(
        preferredPhone.phone,
        preferredPhone.extractionMethod.startsWith('json_ld')
          ? 'structured_data'
          : 'page_extracted',
        preferredPhone.foundOnUrl,
        preferredPhone.extractionMethod,
        now
      )
    );
  }

  return {
    registry,
    structuredData,
    contacts,
    identity,
    companyName,
    preferredEmail,
    preferredPhone,
  };
}
