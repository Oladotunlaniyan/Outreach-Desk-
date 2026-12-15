/**
 * Deterministic-First Lead Research Engine Automated Test Suite
 *
 * Covers:
 * 1. Default RESEARCH_ENRICHMENT_MODE is 'deterministic' and makes zero AI calls
 * 2. Structured Data Extractor (JSON-LD Organization/Person/PostalAddress, @graph, OpenGraph, Meta)
 * 3. Contact Extractor (mailto:, regex emails, tel:/phone regex, contact pages, social links)
 * 4. Identity Extractor (structured Person, leadership/team cards, LinkedIn matching, non-name guard)
 * 5. Location Extractor (PostalAddress, geo meta, published City/ST, never fabricates query.location)
 * 6. Extractive Summary Engine (keyword-ranked grounded paragraphs, boilerplate exclusion)
 * 7. ExtractionRegistry provenance & precedence (stronger deterministic evidence never overwritten)
 * 8. Deterministic Email Verifier (syntax, normalization, duplicates, disposable, MX valid, NXDOMAIN)
 * 9. Hybrid mode (skips AI when complete, fills only missing fields, preserves deterministic, falls back safely)
 * 10. Modular Source Adapters (YouTube Data API v3 channel discovery + public website + directory)
 * 11. End-to-end deterministic job -> singleStep checkpoint recovery -> CRM Lead import
 *
 * Run:
 *   npm run test:deterministic
 */
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { getEnvConfig, parseResearchEnrichmentMode } from '../config/env.ts';
import { Lead, LeadResearchJob, Suppression } from '../models/index.ts';
import {
  createLeadResearchJob,
  importApprovedResearchProspects,
  runResearchJobUntilStop,
  type WebSearchHit,
} from '../utils/leadResearcher.ts';
import {
  verifyEmailDeterministically,
  lookupEmailDomainDns,
} from '../utils/research/emailVerifier.ts';
import {
  buildFieldEvidenceFromRegistry,
  createEmptyExtractionRegistry,
  createExtractedField,
  mergeRegistryField,
  preferStrongerExtractedField,
} from '../utils/research/extractionRegistry.ts';
import {
  extractContacts,
  extractExtractiveSummary,
  extractIdentity,
  extractLocation,
  extractStructuredData,
  type CrawledPagePayload,
} from '../utils/research/extractors.ts';
import {
  publicDirectoryAdapter,
  publicWebsiteAdapter,
  youtubeDiscoveryAdapter,
} from '../utils/research/sourceAdapters.ts';

let passed = 0;
async function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`[PASS] ${name}`);
  } catch (err) {
    console.error(`[FAIL] ${name}:`, err);
    process.exitCode = 1;
  }
}

interface StoredJobDoc extends Record<string, unknown> {
  _id: mongoose.Types.ObjectId;
  query: Record<string, unknown>;
  status: string;
  progress: Record<string, unknown>;
  searchQueriesExecuted: string[];
  rawCandidates: Array<Record<string, unknown>>;
  prospects: Array<Record<string, unknown>>;
  lastError: Record<string, unknown> | null;
  resumeAfter: Date | null;
  workerLease?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  save: () => Promise<StoredJobDoc>;
}

function createInMemoryResearchJobHarness() {
  const jobs = new Map<string, StoredJobDoc>();

  function attachSave(doc: Record<string, unknown>): StoredJobDoc {
    const obj = doc as StoredJobDoc;
    if (!obj._id) obj._id = new mongoose.Types.ObjectId();
    if (!obj.createdAt) obj.createdAt = new Date();
    if (!obj.updatedAt) obj.updatedAt = new Date();
    if (!Array.isArray(obj.searchQueriesExecuted)) obj.searchQueriesExecuted = [];
    if (!Array.isArray(obj.rawCandidates)) obj.rawCandidates = [];
    if (!Array.isArray(obj.prospects)) obj.prospects = [];

    obj.save = async () => {
      for (const p of obj.prospects) {
        if (!p._id) p._id = new mongoose.Types.ObjectId();
      }
      obj.updatedAt = new Date();
      jobs.set(String(obj._id), obj);
      return obj;
    };
    jobs.set(String(obj._id), obj);
    return obj;
  }

  const origCreate = LeadResearchJob.create;
  const origFindById = LeadResearchJob.findById;
  const origFindOneAndUpdate = LeadResearchJob.findOneAndUpdate;

  (LeadResearchJob as unknown as { create: (d: Record<string, unknown>) => Promise<StoredJobDoc> }).create =
    async (data: Record<string, unknown>) =>
      attachSave({
        ...data,
        searchQueriesExecuted: data.searchQueriesExecuted || [],
        rawCandidates: data.rawCandidates || [],
        prospects: data.prospects || [],
        lastError: null,
        resumeAfter: null,
      });

  (LeadResearchJob as unknown as { findById: (id: string) => unknown }).findById = (id: string) => {
    const found = jobs.get(String(id)) || null;
    return {
      select: () => ({ lean: async () => (found ? { ...found } : null) }),
      lean: async () => (found ? { ...found } : null),
      then: (resolve: (val: StoredJobDoc | null) => void, reject?: (err: unknown) => void) =>
        Promise.resolve(found).then(resolve, reject),
    };
  };

  (LeadResearchJob as unknown as {
    findOneAndUpdate: (
      f: Record<string, unknown>,
      u: { $set?: Record<string, unknown> }
    ) => Promise<StoredJobDoc | null>;
  }).findOneAndUpdate = async (filter, update) => {
    const found = jobs.get(String(filter._id));
    if (!found) return null;
    const allowedStatuses = (filter.status as { $in?: string[] })?.$in || [];
    if (allowedStatuses.length > 0 && !allowedStatuses.includes(found.status)) {
      return null;
    }
    if (Array.isArray(filter.$or)) {
      const lease = found.workerLease as { expiresAt?: Date | string } | undefined;
      const expired = !lease || !lease.expiresAt || new Date(lease.expiresAt).getTime() <= Date.now();
      if (!expired) return null;
    }
    if (update.$set) Object.assign(found, update.$set);
    found.updatedAt = new Date();
    return found;
  };

  return {
    jobs,
    restore() {
      LeadResearchJob.create = origCreate;
      LeadResearchJob.findById = origFindById;
      LeadResearchJob.findOneAndUpdate = origFindOneAndUpdate;
    },
  };
}

function mockEmptyLeadsAndSuppressions() {
  const origLeadFind = Lead.find;
  const origLeadCreate = Lead.create;
  const origSupFind = Suppression.find;
  const createdLeads: Array<Record<string, unknown>> = [];

  (Lead as unknown as { find: () => unknown }).find = () => ({
    select: () => ({ lean: async () => [] }),
    lean: async () => [],
  });

  (Lead as unknown as { create: (doc: Record<string, unknown>) => Promise<Record<string, unknown>> }).create =
    async (doc: Record<string, unknown>) => {
      const saved = { _id: new mongoose.Types.ObjectId(), ...doc };
      createdLeads.push(saved);
      return saved;
    };

  (Suppression as unknown as { find: () => unknown }).find = () => ({
    select: () => ({ lean: async () => [] }),
    lean: async () => [],
  });

  return {
    createdLeads,
    restore() {
      Lead.find = origLeadFind;
      Lead.create = origLeadCreate;
      Suppression.find = origSupFind;
    },
  };
}

async function main() {
  process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost/test-only';
  process.env.ACCESS_CODE = process.env.ACCESS_CODE || 'test-access-code';

  // 1. Default mode is deterministic & makes zero AI calls
  await runTest('1. RESEARCH_ENRICHMENT_MODE defaults to deterministic and makes zero AI calls', async () => {
    const prevMode = process.env.RESEARCH_ENRICHMENT_MODE;
    delete process.env.RESEARCH_ENRICHMENT_MODE;

    const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, value: 0 });
    const jobHarness = createInMemoryResearchJobHarness();
    const leadMocks = mockEmptyLeadsAndSuppressions();

    try {
      assert.equal(parseResearchEnrichmentMode(undefined), 'deterministic');
      assert.equal(parseResearchEnrichmentMode('unknown_mode'), 'deterministic');
      assert.equal(parseResearchEnrichmentMode('HYBRID'), 'hybrid');
      assert.equal(parseResearchEnrichmentMode('ai'), 'ai');
      assert.equal(getEnvConfig().researchEnrichmentMode, 'deterministic');

      const job = await createLeadResearchJob({
        industry: 'Boutique Architecture',
        location: 'Denver, CO',
        targetRoles: ['Principal', 'Founder'],
        desiredCount: 1,
        runImmediately: false,
      });

      assert.equal(job.query.enrichmentMode, 'deterministic');

      const completed = await runResearchJobUntilStop(String(job._id), {
        skipCache: true,
        skipUsageLogging: true,
        searchWebFn: async () => [
          {
            title: 'Peak Timber Architecture',
            url: 'https://peaktimber.test/',
            snippet: 'Commercial timber studio in Denver, CO.',
            query: 'q1',
          },
        ],
        fetchPageFn: async (url) => {
          if (url === 'https://peaktimber.test/') {
            return {
              ok: true,
              status: 200,
              finalUrl: url,
              contentType: 'text/html',
              body: `
                <html>
                  <head>
                    <title>Peak Timber Architecture</title>
                    <meta name="description" content="Peak Timber Architecture designs mass-timber commercial buildings across Denver, CO." />
                    <script type="application/ld+json">
                      {"@context":"https://schema.org","@type":"Organization","name":"Peak Timber Architecture","address":{"@type":"PostalAddress","addressLocality":"Denver","addressRegion":"CO"}}
                    </script>
                  </head>
                  <body>
                    <p>Principal: Clara Jensen — <a href="mailto:clara@peaktimber.test">clara@peaktimber.test</a> · (303) 555-0142</p>
                    <a href="https://www.linkedin.com/in/clara-jensen-arch">LinkedIn</a>
                  </body>
                </html>
              `,
            };
          }
          return { ok: false, status: 404, finalUrl: url, contentType: 'text/html', body: '' };
        },
        completionFn: async () => {
          throw new Error('AI completionFn MUST NOT be called in deterministic mode');
        },
      });

      assert.ok(completed);
      assert.equal(completed.status, 'Completed');
      assert.equal(completed.prospects.length, 1);
      const p = completed.prospects[0];
      assert.equal(p.company, 'Peak Timber Architecture');
      assert.equal(p.fullName, 'Clara Jensen');
      assert.equal(p.role, 'Principal');
      assert.equal(p.email, 'clara@peaktimber.test');
      assert.equal(p.phone, '(303) 555-0142');
      assert.equal(p.location, 'Denver, CO');
      assert.equal(p.linkedinUrl, 'https://www.linkedin.com/in/clara-jensen-arch');
      assert.equal(p.enrichmentModeUsed, 'deterministic');
    } finally {
      if (prevMode === undefined) delete process.env.RESEARCH_ENRICHMENT_MODE;
      else process.env.RESEARCH_ENRICHMENT_MODE = prevMode;
      jobHarness.restore();
      leadMocks.restore();
      if (origReadyState) Object.defineProperty(mongoose.connection, 'readyState', origReadyState);
    }
  });

  // 2. Structured Data Extractor
  await runTest('2. Structured Data Extractor parses JSON-LD @graph, Person, Organization, PostalAddress, OpenGraph, and meta tags', () => {
    const pages: CrawledPagePayload[] = [
      {
        url: 'https://veridian.test/',
        title: 'Veridian Robotics',
        text: 'Veridian Robotics homepage',
        rawHtml: `
          <html>
            <head>
              <meta property="og:site_name" content="Veridian Robotics" />
              <meta property="og:description" content="Industrial warehouse robotics engineering firm headquartered in Pittsburgh." />
              <meta name="author" content="Devon Brooks" />
              <script type="application/ld+json">
                {
                  "@context": "https://schema.org",
                  "@graph": [
                    {
                      "@type": "Organization",
                      "name": "Veridian Robotics Inc.",
                      "description": "Autonomous palletizing systems for Midwest warehouses.",
                      "telephone": "+1-412-555-0199",
                      "email": "contact@veridian.test",
                      "sameAs": ["https://www.youtube.com/@veridianrobotics", "https://x.com/veridianbot"],
                      "address": {
                        "@type": "PostalAddress",
                        "addressLocality": "Pittsburgh",
                        "addressRegion": "PA",
                        "addressCountry": "US"
                      }
                    },
                    {
                      "@type": "Person",
                      "name": "Hannah Kim",
                      "jobTitle": "Chief Executive Officer",
                      "email": "hannah@veridian.test",
                      "sameAs": "https://www.linkedin.com/in/hannah-kim-robotics"
                    }
                  ]
                }
              </script>
            </head>
          </html>
        `,
      },
    ];

    const res = extractStructuredData(pages);
    assert.equal(res.organizations.length, 1);
    assert.equal(res.organizations[0].name, 'Veridian Robotics Inc.');
    assert.equal(res.organizations[0].phone, '+1-412-555-0199');
    assert.equal(res.organizations[0].location, 'Pittsburgh, PA, US');
    assert.equal(res.persons.length, 1);
    assert.equal(res.persons[0].fullName, 'Hannah Kim');
    assert.equal(res.persons[0].role, 'Chief Executive Officer');
    assert.equal(res.persons[0].linkedinUrl, 'https://www.linkedin.com/in/hannah-kim-robotics');
    assert.equal(res.siteName.value, 'Veridian Robotics');
    assert.equal(res.metaAuthor.value, 'Devon Brooks');
    assert.ok(res.socialUrls.some((s) => s.platform === 'youtube'));
    assert.ok(res.socialUrls.some((s) => s.platform === 'twitter'));
  });

  // 3. Contact Extractor
  await runTest('3. Contact Extractor extracts mailto, regex emails (ignoring noreply), tel/phones, contact pages, and socials', () => {
    const pages: CrawledPagePayload[] = [
      {
        url: 'https://acme-studio.test/',
        title: 'Acme Studio',
        text: 'Copyright 2020-2026 Acme Studio',
        rawHtml: `
          <a href="/contact-us">Contact Us</a>
          <a href="mailto:hello@acme-studio.test?subject=Hi">Email Us</a>
          <a href="tel:+15125550177">Call</a>
          <a href="https://github.com/acme-studio">GitHub</a>
          <a href="https://www.linkedin.com/in/alex-morgan-studio">LinkedIn</a>
        `,
        rawVisibleText: 'Reach founders at alex@acme-studio.test or noreply@acme-studio.test. Years 2020-2026.',
      },
    ];

    const structured = extractStructuredData(pages);
    const contacts = extractContacts(pages, structured, 'acme-studio.test');

    assert.ok(contacts.emails.some((e) => e.email === 'alex@acme-studio.test' && e.contactType === 'personal'));
    assert.ok(contacts.emails.some((e) => e.email === 'hello@acme-studio.test' && e.contactType === 'role_based'));
    assert.ok(!contacts.emails.some((e) => e.email === 'noreply@acme-studio.test'));
    assert.equal(contacts.phones.length, 1);
    assert.equal(contacts.phones[0].phone, '+15125550177');
    assert.ok(contacts.contactPageUrls.includes('https://acme-studio.test/contact-us'));
    assert.equal(contacts.socialLinks.linkedin, 'https://www.linkedin.com/in/alex-morgan-studio');
    assert.equal(contacts.socialLinks.github, 'https://github.com/acme-studio');
  });

  // 4. Identity Extractor
  await runTest('4. Identity Extractor ranks leadership/team headings and rejects non-person phrases', () => {
    const pages: CrawledPagePayload[] = [
      {
        url: 'https://summit.test/our-team',
        title: 'Our Team',
        text: 'Privacy Policy | Cookie Settings\nManaging Partner: Rachel Alvarez\nContact Us',
        rawHtml: `
          <h2>Privacy Policy</h2><p>Owner</p>
          <h3>Rachel Alvarez</h3><p>Managing Partner</p>
          <a href="https://www.linkedin.com/in/rachel-alvarez-cpa">LinkedIn</a>
        `,
        rawVisibleText: 'Privacy Policy\nManaging Partner: Rachel Alvarez\nCookie Settings',
      },
    ];

    const structured = extractStructuredData(pages);
    const contacts = extractContacts(pages, structured, 'summit.test');
    const identity = extractIdentity(pages, structured, contacts, ['Managing Partner', 'Founder']);

    assert.equal(identity.bestName.value, 'Rachel Alvarez');
    assert.equal(identity.bestName.status, 'page_extracted');
    assert.equal(identity.bestRole.value, 'Managing Partner');
    assert.equal(identity.bestLinkedIn.value, 'https://www.linkedin.com/in/rachel-alvarez-cpa');
    assert.ok(!identity.candidates.some((c) => /privacy policy|cookie settings/i.test(c.fullName)));
  });

  // 5. Location Extractor
  await runTest('5. Location Extractor extracts City/ST and returns not_found when absent (never assumes query location)', () => {
    const pageWithCityState: CrawledPagePayload[] = [
      {
        url: 'https://harbor.test/contact',
        title: 'Contact Harbor',
        text: 'Office address: 410 Congress Ave, Austin, TX 78701',
      },
    ];
    const loc1 = extractLocation(pageWithCityState, extractStructuredData(pageWithCityState));
    assert.equal(loc1.value, 'Austin, TX');
    assert.equal(loc1.status, 'page_extracted');
    assert.equal(loc1.sourceUrl, 'https://harbor.test/contact');

    const pageWithoutLoc: CrawledPagePayload[] = [
      {
        url: 'https://mystery.test/',
        title: 'Mystery Co',
        text: 'We build software tools for logistics companies.',
      },
    ];
    const loc2 = extractLocation(pageWithoutLoc, extractStructuredData(pageWithoutLoc));
    assert.equal(loc2.value, null);
    assert.equal(loc2.status, 'not_found');
  });

  // 6. Extractive Summary Engine
  await runTest('6. Extractive Summary Engine ranks relevant About paragraphs and excludes cookie/privacy boilerplate', () => {
    const pages: CrawledPagePayload[] = [
      {
        url: 'https://dental.test/',
        title: 'Home',
        text: 'Accept cookies and read our privacy policy before continuing.\nWelcome to our website for patients.',
      },
      {
        url: 'https://dental.test/about-us',
        title: 'About Us',
        text: 'All rights reserved copyright © 2026.\nBrightline Dental provides implant dentistry and digital smile design for families across Seattle neighborhoods.',
      },
    ];

    const summary = extractExtractiveSummary(pages, extractStructuredData(pages), {
      industry: 'Dental Clinics',
      targetRoles: ['Owner'],
      notes: 'implant dentistry',
    });

    assert.equal(summary.status, 'page_extracted');
    assert.equal(summary.sourceUrl, 'https://dental.test/about-us');
    assert.ok(summary.value?.includes('Brightline Dental provides implant dentistry'));
    assert.ok(!summary.value?.toLowerCase().includes('accept cookies'));
  });

  // 7. ExtractionRegistry precedence
  await runTest('7. ExtractionRegistry never overwrites stronger deterministic evidence with weaker snippet/AI fields', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const verifiedField = createExtractedField(
      'Maya Patel',
      'page_extracted',
      'https://example.test/team',
      'team_page_role_pattern',
      now
    );
    const weakerSnippet = createExtractedField(
      'Wrong Person',
      'snippet',
      'https://search.test',
      'snippet_role_pattern',
      now
    );

    const winner = preferStrongerExtractedField(verifiedField, weakerSnippet);
    assert.equal(winner.value, 'Maya Patel');
    assert.equal(winner.status, 'page_extracted');
    assert.equal(winner.sourceUrl, 'https://example.test/team');

    const registry = createEmptyExtractionRegistry(now);
    mergeRegistryField(registry, 'fullName', weakerSnippet);
    mergeRegistryField(registry, 'fullName', verifiedField);
    assert.equal(registry.fullName.value, 'Maya Patel');

    const evidence = buildFieldEvidenceFromRegistry(registry);
    assert.equal(evidence.fullName.status, 'published');
    assert.equal(evidence.fullName.registryStatus, 'page_extracted');
    assert.equal(evidence.fullName.extractionMethod, 'team_page_role_pattern');
  });

  // 8. Deterministic Email Verifier (Syntax, Disposable, Duplicate, MX valid, NXDOMAIN)
  await runTest('8. Deterministic Email Verifier checks syntax, disposable domains, duplicates, MX records, and NXDOMAIN', async () => {
    const seen = new Set<string>();

    // Disposable domain rejected
    const disposableRes = await verifyEmailDeterministically('founder@mailinator.com', {
      sourceKind: 'published_page',
      seenEmails: seen,
    });
    assert.equal(disposableRes.status, 'invalid');
    assert.equal(disposableRes.isDisposable, true);

    // Invalid syntax rejected
    const badSyntax = await verifyEmailDeterministically('not-an-email', {
      sourceKind: 'published_page',
      seenEmails: seen,
    });
    assert.equal(badSyntax.status, 'invalid');
    assert.equal(badSyntax.syntaxValid, false);

    // Valid MX domain -> published + hasMx=true, explicitly notes mailbox existence is NOT probed
    const mxValid = await verifyEmailDeterministically('  Elena@Northbeam.COM ', {
      sourceKind: 'published_page',
      seenEmails: seen,
      deps: {
        dnsResolveMxFn: async () => [{ exchange: 'aspmx.l.google.com', priority: 1 }],
      },
    });
    assert.equal(mxValid.normalizedEmail, 'elena@northbeam.com');
    assert.equal(mxValid.status, 'published');
    assert.equal(mxValid.hasMx, true);
    assert.equal(mxValid.dnsStatus, 'mx_valid');
    assert.equal(mxValid.isDuplicate, false);
    assert.ok(mxValid.note.toLowerCase().includes('mailbox existence not probed'));

    // Duplicate email detection
    const dupCheck = await verifyEmailDeterministically('elena@northbeam.com', {
      sourceKind: 'published_page',
      seenEmails: seen,
      deps: {
        dnsResolveMxFn: async () => [{ exchange: 'aspmx.l.google.com', priority: 1 }],
      },
    });
    assert.equal(dupCheck.isDuplicate, true);

    // NXDOMAIN domain rejected as invalid
    const nxRes = await verifyEmailDeterministically('ceo@nonexistent-domain-xyz.com', {
      sourceKind: 'published_page',
      deps: {
        dnsResolveMxFn: async () => {
          const err = new Error('queryMx ENOTFOUND') as NodeJS.ErrnoException;
          err.code = 'ENOTFOUND';
          throw err;
        },
        dnsResolveHostFn: async () => {
          const err = new Error('resolve4 ENOTFOUND') as NodeJS.ErrnoException;
          err.code = 'ENOTFOUND';
          throw err;
        },
      },
    });
    assert.equal(nxRes.status, 'invalid');
    assert.equal(nxRes.dnsStatus, 'nxdomain');

    // Host-only A/AAAA fallback
    const hostOnly = await lookupEmailDomainDns('hostonly.com', {
      dnsResolveMxFn: async () => [],
      dnsResolveHostFn: async () => ['93.184.216.34'],
    });
    assert.equal(hostOnly.dnsStatus, 'host_only');
    assert.equal(hostOnly.hasMx, false);
  });

  // 9. Hybrid Mode: skips AI when deterministic is complete, fills missing fields only, never overwrites deterministic
  await runTest('9. Hybrid mode runs deterministic first, skips unnecessary AI, and never overwrites deterministic evidence', async () => {
    const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, value: 0 });
    const jobHarness = createInMemoryResearchJobHarness();
    const leadMocks = mockEmptyLeadsAndSuppressions();

    try {
      // Case A: All key fields present deterministically -> AI should NOT be called
      const jobComplete = await createLeadResearchJob({
        industry: 'HVAC Engineering',
        location: 'Columbus, OH',
        targetRoles: ['Founder'],
        desiredCount: 1,
        enrichmentMode: 'hybrid',
        runImmediately: false,
      });

      let aiCallsComplete = 0;
      const doneA = await runResearchJobUntilStop(String(jobComplete._id), {
        skipCache: true,
        skipUsageLogging: true,
        searchWebFn: async () => [
          { title: 'Buckeye HVAC', url: 'https://buckeye-hvac.test/', snippet: 'Columbus, OH HVAC', query: 'q' },
        ],
        fetchPageFn: async (url) =>
          url === 'https://buckeye-hvac.test/'
            ? {
                ok: true,
                status: 200,
                finalUrl: url,
                contentType: 'text/html',
                body: '<p>Buckeye HVAC designs commercial climate systems in Columbus, OH. Founder: Sam Carter sam@buckeye-hvac.test</p>',
              }
            : { ok: false, status: 404, finalUrl: url, contentType: 'text/html', body: '' },
        completionFn: async () => {
          aiCallsComplete += 1;
          throw new Error('Should skip AI when deterministic fields are complete');
        },
      });
      assert.equal(aiCallsComplete, 0);
      assert.equal(doneA?.prospects[0].fullName, 'Sam Carter');

      // Case B: Missing fullName/role deterministically, but company/location/email ARE deterministic -> AI fills missing name/role without overwriting deterministic location/email
      const jobPartial = await createLeadResearchJob({
        industry: 'HVAC Engineering',
        location: 'Columbus, OH',
        targetRoles: ['Founder'],
        desiredCount: 1,
        enrichmentMode: 'hybrid',
        runImmediately: false,
      });

      let aiCallsPartial = 0;
      const doneB = await runResearchJobUntilStop(String(jobPartial._id), {
        skipCache: true,
        skipUsageLogging: true,
        searchWebFn: async () => [
          { title: 'Scioto Mechanical', url: 'https://scioto-mech.test/', snippet: 'Commercial HVAC', query: 'q' },
        ],
        fetchPageFn: async (url) =>
          url === 'https://scioto-mech.test/'
            ? {
                ok: true,
                status: 200,
                finalUrl: url,
                contentType: 'text/html',
                body: '<p>Scioto Mechanical serves hospitals in Columbus, OH. Our team includes Maria Gomez. Email info@scioto-mech.test</p>',
              }
            : { ok: false, status: 404, finalUrl: url, contentType: 'text/html', body: '' },
        completionFn: async () => {
          aiCallsPartial += 1;
          return {
            content: JSON.stringify({
              prospects: [
                {
                  candidateIndex: 0,
                  isRelevantBusiness: true,
                  company: 'Scioto Mechanical',
                  businessSummary: 'AI summary attempt',
                  location: 'Cleveland, OH', // should NOT overwrite deterministic Columbus, OH
                  fullName: 'Maria Gomez', // grounded verbatim on page
                  role: null,
                  email: null,
                },
              ],
            }),
            model: 'auto/coding:free',
            usage: { promptTokens: 50, completionTokens: 50, totalTokens: 100 },
            finishReason: 'stop',
            durationMs: 90,
          };
        },
      });

      assert.equal(aiCallsPartial, 1);
      assert.ok(doneB);
      assert.equal(doneB.prospects[0].fullName, 'Maria Gomez');
      assert.equal(doneB.prospects[0].location, 'Columbus, OH');
      assert.equal(doneB.prospects[0].email, 'info@scioto-mech.test');
      assert.equal(doneB.prospects[0].enrichmentModeUsed, 'hybrid');
    } finally {
      jobHarness.restore();
      leadMocks.restore();
      if (origReadyState) Object.defineProperty(mongoose.connection, 'readyState', origReadyState);
    }
  });

  // 10. Modular Source Adapters (YouTube Data API v3 + publicWebsite + publicDirectory)
  await runTest('10. Source adapters discover YouTube channels, external links, description emails, and direct websites', async () => {
    const mockYoutubeFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/youtube/v3/search')) {
        return new Response(
          JSON.stringify({
            items: [{ id: { channelId: 'UC123456' }, snippet: { title: 'Tech Build Lab' } }],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('/youtube/v3/channels')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'UC123456',
                snippet: {
                  title: 'Tech Build Lab',
                  customUrl: '@techbuildlab',
                  country: 'US',
                  description:
                    'Hardware engineering channel. Business inquiries: partnerships@techbuildlab.test Visit https://techbuildlab.test',
                },
                statistics: { subscriberCount: '142000', hiddenSubscriberCount: false },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    };

    const ytResults = await youtubeDiscoveryAdapter.discover(
      {
        query: 'Hardware creators',
        category: 'creators',
        industry: 'Hardware Engineering',
        location: 'US',
        desiredCount: 5,
      },
      { youtubeFetchFn: mockYoutubeFetch, youtubeApiKey: 'yt-test-key' }
    );

    assert.equal(ytResults.length, 1);
    assert.equal(ytResults[0].sourceAdapter, 'youtube');
    assert.equal(ytResults[0].website, 'https://techbuildlab.test/');
    assert.equal(ytResults[0].channelMeta?.subscriberCount, 142000);
    assert.ok(ytResults[0].channelMeta?.descriptionEmails.includes('partnerships@techbuildlab.test'));

    const directWeb = await publicWebsiteAdapter.discover({
      query: 'https://direct-firm.test/about',
      category: 'businesses',
      industry: 'Legal',
      location: 'NYC',
      desiredCount: 3,
    });
    assert.equal(directWeb.length, 1);
    assert.equal(directWeb[0].sourceAdapter, 'public_website');

    const dirHits = await publicDirectoryAdapter.discover(
      {
        query: 'indie creators',
        category: 'creators',
        industry: 'Creators',
        location: 'Global',
        desiredCount: 3,
      },
      {
        searchWebFn: async () => [
          {
            title: 'Creator Hub - Jane Doe',
            url: 'https://creatorhub.test/janedoe',
            snippet: 'Podcast host and author.',
            query: 'indie creators',
          },
        ],
      }
    );
    assert.equal(dirHits.length, 1);
    assert.equal(dirHits[0].sourceAdapter, 'public_directory');
  });

  // 11. End-to-end deterministic step checkpointing + CRM Lead import
  await runTest('11. End-to-end deterministic job steps incrementally, recovers cleanly, and imports Lead into CRM', async () => {
    const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, value: 0 });
    const jobHarness = createInMemoryResearchJobHarness();
    const leadMocks = mockEmptyLeadsAndSuppressions();

    try {
      const job = await createLeadResearchJob({
        industry: 'Creator Studios',
        location: 'Austin, TX',
        targetRoles: ['Founder'],
        desiredCount: 1,
        category: 'creators',
        runImmediately: false,
      });

      const hits: WebSearchHit[] = [
        {
          title: 'Lone Star Studio',
          url: 'https://lonestar-studio.test/',
          snippet: 'Video production studio in Austin, TX.',
          query: 'q',
        },
      ];

      // Step 1: Discovery only (singleStep: true)
      const afterDiscovery = await runResearchJobUntilStop(String(job._id), {
        skipCache: true,
        singleStep: true,
        searchWebFn: async () => hits,
      });
      assert.equal(afterDiscovery?.status, 'Pending');
      assert.equal(afterDiscovery?.rawCandidates.length, 1);

      // Step 2: Deterministic enrichment
      const completed = await runResearchJobUntilStop(String(job._id), {
        skipCache: true,
        emailVerifierDeps: {
          dnsResolveMxFn: async () => [{ exchange: 'mx.lonestar-studio.test', priority: 10 }],
        },
        searchWebFn: async () => {
          throw new Error('Must not re-search already queued candidate');
        },
        fetchPageFn: async (url) =>
          url === 'https://lonestar-studio.test/'
            ? {
                ok: true,
                status: 200,
                finalUrl: url,
                contentType: 'text/html',
                body: '<p>Founder: Mia Torres · mia@lonestar-studio.test · +1 512-555-0188 · Austin, TX</p>',
              }
            : { ok: false, status: 404, finalUrl: url, contentType: 'text/html', body: '' },
      });

      assert.equal(completed?.status, 'Completed');
      assert.equal(completed?.prospects.length, 1);
      const prospect = completed!.prospects[0];
      assert.equal(prospect.email, 'mia@lonestar-studio.test');
      assert.equal(prospect.emailVerification?.hasMx, true);
      assert.equal(prospect.phone, '+1 512-555-0188');

      // Import into CRM Lead system
      const imported = await importApprovedResearchProspects(String(job._id), {
        prospectIds: [String(prospect._id)],
        allowInferredEmails: false,
        createDraftCampaign: false,
      });
      assert.equal(imported.summary.importedCount, 1);
      assert.equal(leadMocks.createdLeads.length, 1);
      assert.equal(leadMocks.createdLeads[0].source, 'ai_research');
      assert.equal(
        (leadMocks.createdLeads[0].customFields as Record<string, string>).enrichmentModeUsed,
        'deterministic'
      );
      assert.equal(
        (leadMocks.createdLeads[0].customFields as Record<string, string>).phone,
        '+1 512-555-0188'
      );
    } finally {
      jobHarness.restore();
      leadMocks.restore();
      if (origReadyState) Object.defineProperty(mongoose.connection, 'readyState', origReadyState);
    }
  });

  if (process.exitCode && process.exitCode !== 0) {
    console.error(`\nDeterministic Lead Research Tests failed (${passed} passed).`);
    process.exit(1);
  } else {
    console.log(`\nAll ${passed} Deterministic Lead Research tests passed.`);
  }
}

void main();
