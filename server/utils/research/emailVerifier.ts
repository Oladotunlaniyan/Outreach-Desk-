import dns from 'node:dns/promises';

export const DETERMINISTIC_EMAIL_STATUSES = [
  'published',
  'extracted',
  'invalid',
  'unverified',
  'unavailable',
] as const;

export type DeterministicEmailStatus = (typeof DETERMINISTIC_EMAIL_STATUSES)[number];

export type DnsCheckStatus =
  | 'mx_valid'
  | 'host_only'
  | 'nxdomain'
  | 'lookup_error'
  | 'skipped_reserved_tld'
  | 'not_checked';

export interface DeterministicEmailVerificationResult {
  normalizedEmail: string;
  domain: string;
  syntaxValid: boolean;
  isDisposable: boolean;
  isRoleBased: boolean;
  isDuplicate: boolean;
  dnsStatus: DnsCheckStatus;
  hasMx: boolean;
  mxHosts: string[];
  status: DeterministicEmailStatus;
  note: string;
}

export interface EmailVerifierDeps {
  dnsResolveMxFn?: (domain: string) => Promise<Array<{ exchange: string; priority: number }>>;
  dnsResolveHostFn?: (domain: string) => Promise<string[]>;
  skipDns?: boolean;
  dnsTimeoutMs?: number;
}

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  '10minutemail.com',
  '10minutemail.net',
  'burnermail.io',
  'dispostable.com',
  'emailondeck.com',
  'fakeinbox.com',
  'getairmail.com',
  'getnada.com',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'mailcatch.com',
  'maildrop.cc',
  'mailinator.com',
  'mailinator.net',
  'mailnesia.com',
  'mintemail.com',
  'mohmal.com',
  'mytemp.email',
  'sharklasers.com',
  'spamgourmet.com',
  'temp-mail.io',
  'temp-mail.org',
  'tempail.com',
  'tempmail.com',
  'tempmail.net',
  'tempmailo.com',
  'throwawaymail.com',
  'trashmail.com',
  'trashmail.net',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
]);

const RESERVED_TEST_TLDS = new Set(['test', 'example', 'localhost', 'invalid', 'local']);

const ROLE_BASED_PREFIXES = new Set([
  'info',
  'hello',
  'hi',
  'contact',
  'contacts',
  'support',
  'help',
  'sales',
  'admin',
  'office',
  'team',
  'enquiries',
  'inquiries',
  'inquiry',
  'press',
  'media',
  'jobs',
  'careers',
  'hr',
  'marketing',
  'billing',
  'accounts',
  'reception',
  'frontdesk',
  'appointments',
  'bookings',
  'service',
  'customerservice',
  'feedback',
  'general',
  'mail',
  'webmaster',
]);

const IGNORED_SYSTEM_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'sentry.io',
  'sentry-next.wixpress.com',
  'wixpress.com',
  'wix.com',
  'wordpress.org',
  'wordpress.com',
  'squarespace.com',
  'shopify.com',
  'w3.org',
  'schema.org',
  'googleapis.com',
  'gstatic.com',
  'cloudflare.com',
  'domain.com',
  'email.com',
]);

const IGNORED_SYSTEM_LOCAL_PARTS = new Set([
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'mailer-daemon',
  'postmaster',
  'bounce',
  'abuse',
  'privacy',
  'legal',
  'dmca',
  'security',
  'unsubscribe',
]);

const DNS_CACHE_TTL_MS = 15 * 60 * 1000;
const dnsDomainCache = new Map<
  string,
  { expiresAt: number; dnsStatus: DnsCheckStatus; hasMx: boolean; mxHosts: string[] }
>();

export function normalizeEmailAddress(raw: string): string {
  return raw.trim().replace(/^mailto:/i, '').split(/[?#]/)[0].trim().toLowerCase();
}

export function normalizeEmailDomain(domain: string): string {
  return domain.trim().toLowerCase().replace(/\.+$/, '');
}

export function isValidEmailSyntax(email: string): boolean {
  const normalized = normalizeEmailAddress(email);
  if (!normalized || normalized.length > 254) return false;
  if (normalized.includes('..')) return false;
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,14}$/i.test(normalized)) return false;
  const parts = normalized.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || !domain || local.length > 64) return false;
  if (local.startsWith('.') || local.endsWith('.')) return false;
  if (domain.startsWith('-') || domain.endsWith('-')) return false;
  if (/\.(png|jpe?g|gif|svg|webp|css|js|ico|woff2?|pdf)$/i.test(normalized)) return false;
  return true;
}

export function isUsefulPublicEmailAddress(email: string): boolean {
  if (!isValidEmailSyntax(email)) return false;
  const normalized = normalizeEmailAddress(email);
  const [local, domain] = normalized.split('@');
  if (IGNORED_SYSTEM_LOCAL_PARTS.has(local)) return false;
  if (IGNORED_SYSTEM_DOMAINS.has(domain)) return false;
  return true;
}

export function isDisposableEmailDomain(domain: string): boolean {
  const norm = normalizeEmailDomain(domain);
  if (!norm) return false;
  if (DISPOSABLE_EMAIL_DOMAINS.has(norm)) return true;
  for (const disp of DISPOSABLE_EMAIL_DOMAINS) {
    if (norm.endsWith(`.${disp}`)) return true;
  }
  return false;
}

export function isRoleBasedLocalPart(email: string): boolean {
  const local = normalizeEmailAddress(email).split('@')[0] || '';
  return ROLE_BASED_PREFIXES.has(local);
}

function isReservedTestTld(domain: string): boolean {
  const tld = normalizeEmailDomain(domain).split('.').pop() || '';
  return RESERVED_TEST_TLDS.has(tld) || IGNORED_SYSTEM_DOMAINS.has(normalizeEmailDomain(domain));
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('DNS_TIMEOUT')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function lookupEmailDomainDns(
  rawDomain: string,
  deps: EmailVerifierDeps = {}
): Promise<{ dnsStatus: DnsCheckStatus; hasMx: boolean; mxHosts: string[] }> {
  const domain = normalizeEmailDomain(rawDomain);
  if (!domain) {
    return { dnsStatus: 'nxdomain', hasMx: false, mxHosts: [] };
  }
  if (deps.skipDns) {
    return { dnsStatus: 'not_checked', hasMx: false, mxHosts: [] };
  }

  const hasCustomResolvers = Boolean(deps.dnsResolveMxFn || deps.dnsResolveHostFn);
  if (!hasCustomResolvers && isReservedTestTld(domain)) {
    return { dnsStatus: 'skipped_reserved_tld', hasMx: false, mxHosts: [] };
  }

  if (!hasCustomResolvers) {
    const cached = dnsDomainCache.get(domain);
    if (cached && cached.expiresAt > Date.now()) {
      return { dnsStatus: cached.dnsStatus, hasMx: cached.hasMx, mxHosts: cached.mxHosts };
    }
  }

  const timeoutMs = deps.dnsTimeoutMs ?? 2500;
  const resolveMxFn = deps.dnsResolveMxFn ?? ((d: string) => dns.resolveMx(d));
  const resolveHostFn =
    deps.dnsResolveHostFn ??
    (async (d: string) => {
      try {
        return await dns.resolve4(d);
      } catch {
        return await dns.resolve6(d);
      }
    });

  let finalResult: { dnsStatus: DnsCheckStatus; hasMx: boolean; mxHosts: string[] };

  try {
    const mxRecords = await withTimeout(resolveMxFn(domain), timeoutMs);
    const validHosts = (mxRecords || [])
      .filter((r) => r && typeof r.exchange === 'string' && r.exchange.trim().length > 0)
      .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
      .map((r) => r.exchange.trim().toLowerCase().replace(/\.+$/, ''));

    if (validHosts.length > 0) {
      finalResult = { dnsStatus: 'mx_valid', hasMx: true, mxHosts: validHosts.slice(0, 5) };
    } else {
      // No MX entries -> check A/AAAA fallback
      try {
        const hosts = await withTimeout(resolveHostFn(domain), timeoutMs);
        finalResult =
          hosts && hosts.length > 0
            ? { dnsStatus: 'host_only', hasMx: false, mxHosts: [] }
            : { dnsStatus: 'nxdomain', hasMx: false, mxHosts: [] };
      } catch (hostErr) {
        const code = (hostErr as NodeJS.ErrnoException)?.code;
        finalResult =
          code === 'ENOTFOUND' || code === 'NXDOMAIN'
            ? { dnsStatus: 'nxdomain', hasMx: false, mxHosts: [] }
            : { dnsStatus: 'lookup_error', hasMx: false, mxHosts: [] };
      }
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'NXDOMAIN') {
      try {
        const hosts = await withTimeout(resolveHostFn(domain), timeoutMs);
        finalResult =
          hosts && hosts.length > 0
            ? { dnsStatus: 'host_only', hasMx: false, mxHosts: [] }
            : { dnsStatus: 'nxdomain', hasMx: false, mxHosts: [] };
      } catch (hostErr) {
        const hostCode = (hostErr as NodeJS.ErrnoException)?.code;
        finalResult =
          hostCode === 'ENOTFOUND' || hostCode === 'ENODATA' || hostCode === 'NXDOMAIN'
            ? { dnsStatus: 'nxdomain', hasMx: false, mxHosts: [] }
            : { dnsStatus: 'lookup_error', hasMx: false, mxHosts: [] };
      }
    } else {
      finalResult = { dnsStatus: 'lookup_error', hasMx: false, mxHosts: [] };
    }
  }

  if (!hasCustomResolvers) {
    dnsDomainCache.set(domain, {
      ...finalResult,
      expiresAt: Date.now() + DNS_CACHE_TTL_MS,
    });
  }

  return finalResult;
}

export async function verifyEmailDeterministically(
  rawEmail: string,
  options: {
    sourceKind: 'published_page' | 'structured_data' | 'snippet' | 'manual' | 'none';
    seenEmails?: Set<string>;
    deps?: EmailVerifierDeps;
  }
): Promise<DeterministicEmailVerificationResult> {
  const normalizedEmail = normalizeEmailAddress(rawEmail);
  if (!normalizedEmail || options.sourceKind === 'none') {
    return {
      normalizedEmail: '',
      domain: '',
      syntaxValid: false,
      isDisposable: false,
      isRoleBased: false,
      isDuplicate: false,
      dnsStatus: 'not_checked',
      hasMx: false,
      mxHosts: [],
      status: 'unavailable',
      note: 'No publicly published email address found.',
    };
  }

  const syntaxValid = isValidEmailSyntax(normalizedEmail);
  const domain = normalizeEmailDomain(normalizedEmail.split('@')[1] || '');
  const isDisposable = domain ? isDisposableEmailDomain(domain) : false;
  const isRoleBased = isRoleBasedLocalPart(normalizedEmail);
  const isDuplicate = options.seenEmails ? options.seenEmails.has(normalizedEmail) : false;
  if (options.seenEmails && syntaxValid) {
    options.seenEmails.add(normalizedEmail);
  }

  if (!syntaxValid) {
    return {
      normalizedEmail,
      domain,
      syntaxValid: false,
      isDisposable,
      isRoleBased,
      isDuplicate,
      dnsStatus: 'not_checked',
      hasMx: false,
      mxHosts: [],
      status: 'invalid',
      note: 'Email address failed syntax validation.',
    };
  }

  if (isDisposable) {
    return {
      normalizedEmail,
      domain,
      syntaxValid: true,
      isDisposable: true,
      isRoleBased,
      isDuplicate,
      dnsStatus: 'not_checked',
      hasMx: false,
      mxHosts: [],
      status: 'invalid',
      note: `Disposable email domain (${domain}) rejected.`,
    };
  }

  const dnsResult = await lookupEmailDomainDns(domain, options.deps);

  if (dnsResult.dnsStatus === 'nxdomain') {
    return {
      normalizedEmail,
      domain,
      syntaxValid: true,
      isDisposable: false,
      isRoleBased,
      isDuplicate,
      ...dnsResult,
      status: 'invalid',
      note: `Domain ${domain} has no active DNS/MX records (NXDOMAIN).`,
    };
  }

  const mxNote =
    dnsResult.dnsStatus === 'mx_valid'
      ? `Domain MX verified (${dnsResult.mxHosts[0]}); mailbox existence not probed.`
      : dnsResult.dnsStatus === 'host_only'
        ? `Domain host resolved without dedicated MX records.`
        : dnsResult.dnsStatus === 'skipped_reserved_tld'
          ? 'DNS check skipped for test/reserved domain.'
          : dnsResult.dnsStatus === 'lookup_error'
            ? 'DNS MX check temporarily unavailable.'
            : 'DNS check skipped.';

  if (options.sourceKind === 'published_page' || options.sourceKind === 'structured_data') {
    const baseNote =
      options.sourceKind === 'structured_data'
        ? 'Email extracted from structured page metadata.'
        : isRoleBased
          ? 'Published generic company inbox found verbatim on fetched website.'
          : 'Published personal email found verbatim on fetched website.';
    return {
      normalizedEmail,
      domain,
      syntaxValid: true,
      isDisposable: false,
      isRoleBased,
      isDuplicate,
      ...dnsResult,
      status: 'published',
      note: `${baseNote} ${mxNote}`,
    };
  }

  if (options.sourceKind === 'snippet') {
    return {
      normalizedEmail,
      domain,
      syntaxValid: true,
      isDisposable: false,
      isRoleBased,
      isDuplicate,
      ...dnsResult,
      status: 'extracted',
      note: `Email extracted from search snippet (not verified directly on fetched page). ${mxNote}`,
    };
  }

  return {
    normalizedEmail,
    domain,
    syntaxValid: true,
    isDisposable: false,
    isRoleBased,
    isDuplicate,
    ...dnsResult,
    status: 'unverified',
    note: `Manually entered or unverified email. ${mxNote}`,
  };
}
