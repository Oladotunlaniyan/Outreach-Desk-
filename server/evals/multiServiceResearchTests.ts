/**
 * Multi-Service Lead Research Configuration Automated Test Suite
 *
 * Covers:
 * 1. Service Catalogue Categories A-G + portfolio grounding + org types
 * 2. Tailored service-driven query generation per service category
 * 3. Global vs single vs multi-location search query generation
 * 4. Custom Service (Category H) schema & end-to-end evaluation
 * 5. Multi-service org consolidation (1 unique org record, multiple serviceOpportunities, no double-counting)
 * 6. Non-executive multi-role decision-maker extraction & service role mapping
 * 7. Grounded opportunity signals (verbatim snippet + sourceUrl, zero fabrication)
 * 8. Rejection exclusion & needs_review non-qualification against desiredCount
 * 9. Legacy single-industry query backward compatibility
 * 10. CRM Import & first-touch email draft enrichment with matched services & signals
 *
 * Run:
 *   npm run test:multiservice
 */
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Lead, LeadResearchJob, Suppression } from '../models/index.ts';
import {
  buildSearchQueriesForJob,
  crawlCandidateWebsite,
  createLeadResearchJob,
  createResearchJobSchema,
  generateResearchDraftEmails,
  importApprovedResearchProspects,
  runResearchJobUntilStop,
  serializeResearchJob,
  type WebSearchHit,
} from '../utils/leadResearcher.ts';
import {
  buildCatalogResponse,
  buildServiceDrivenQueries,
  createCustomServiceSchema,
  customDocToServiceDefinition,
  DEFAULT_SERVICE_CATALOGUE,
  deriveCustomServiceBlueprint,
  detectOrganizationTypes,
  evaluateOrganizationServices,
  ORGANIZATION_TYPE_OPTIONS,
  PORTFOLIO_CAPABILITIES_SUMMARY,
  resolveServicesForJob,
  suggestRolesForServices,
} from '../utils/research/serviceCatalogue.ts';
import {
  extractContacts,
  extractExtractiveSummary,
  extractIdentity,
  extractStructuredData,
} from '../utils/research/extractors.ts';
import { mapWebHitToDiscoveryCandidate } from '../utils/research/sourceAdapters.ts';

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

await runTest('1. Service catalogue covers Categories A-G grounded in portfolio and org types', () => {
  const catalog = buildCatalogResponse();
  assert.equal(catalog.portfolioSummary.portfolioUrl, 'https://laniyanabdulqawi.vercel.app/');
  assert.ok(catalog.categories.length >= 8, 'Expected Categories A-G plus Custom Services');
  const requiredCategoryIds = [
    'software_engineering',
    'developer_relations',
    'technical_content',
    'developer_education',
    'community_building',
    'events_hackathons',
    'technical_consulting',
    'custom_services',
  ];
  for (const id of requiredCategoryIds) {
    assert.ok(catalog.categories.some((c) => c.id === id), `Missing category ${id}`);
  }
  assert.ok(DEFAULT_SERVICE_CATALOGUE.length >= 14, 'Expected rich service catalogue across A-G');
  assert.ok(ORGANIZATION_TYPE_OPTIONS.length >= 12);
  assert.ok(PORTFOLIO_CAPABILITIES_SUMMARY.proofPoints.length >= 3);
});

await runTest('2. Tailored search queries adapt to service categories (Engineering vs DevRel vs Events)', () => {
  const devrelSvc = DEFAULT_SERVICE_CATALOGUE.find((s) => s.id === 'devrel_strategy_advocacy')!;
  const docsSvc = DEFAULT_SERVICE_CATALOGUE.find((s) => s.id === 'content_docs_api')!;
  const confSvc = DEFAULT_SERVICE_CATALOGUE.find((s) => s.id === 'edu_speaking_keynotes')!;

  const devrelQueries = buildServiceDrivenQueries({
    services: [devrelSvc],
    locations: ['London, UK'],
    targetOrgTypes: ['devtools_api', 'cloud_infra'],
  });
  const docsQueries = buildServiceDrivenQueries({
    services: [docsSvc],
    locations: ['Global'],
    targetOrgTypes: ['saas'],
  });
  const confQueries = buildServiceDrivenQueries({
    services: [confSvc],
    locations: ['Lagos, Nigeria', 'Nairobi, Kenya'],
    targetOrgTypes: ['conference_event'],
  });

  assert.ok(devrelQueries.some((q) => /developer|devrel|advocacy/i.test(q)));
  assert.ok(devrelQueries.some((q) => /London, UK/i.test(q)));
  assert.ok(docsQueries.some((q) => /documentation|api/i.test(q)));
  assert.ok(docsQueries.every((q) => !/\bGlobal\b/i.test(q)), 'Global mode should not inject literal "Global" into search terms');
  assert.ok(confQueries.some((q) => /speaker|conference|workshop|cfp/i.test(q)));
});

await runTest('3. Custom service (Category H) validation & definition conversion works end-to-end', () => {
  const parsed = createCustomServiceSchema.parse({
    name: 'Local-First Waku Sync Architecture Audit',
    description: 'Architecture review for peer-to-peer offline-first web applications.',
    deliverables: ['Architecture report', 'Protocol benchmark'],
    idealCustomerProfile: 'Web3 and P2P startups building browser-first decentralized apps',
    targetOrgTypes: ['web3_p2p', 'startup'],
    relevantIndustries: ['Web3', 'Developer Tools'],
    decisionMakerRoles: ['CTO', 'Protocol Lead', 'Head of Engineering'],
    opportunitySignals: ['peer-to-peer messaging', 'decentralized protocol', 'waku'],
    exclusionCriteria: ['directory listing'],
  });
  const def = customDocToServiceDefinition({ ...parsed, serviceId: 'custom-waku-audit' });
  assert.equal(def.id, 'custom-waku-audit');
  assert.equal(def.isCustom, true);
  assert.equal(def.opportunitySignals.length, 3);
  const suggestedRoles = suggestRolesForServices([def]);
  assert.ok(suggestedRoles.includes('Protocol Lead'));
});

await runTest('4. Identity extractor captures multiple non-CEO decision-makers and links personal emails', () => {
  const pages = [
    {
      url: 'https://devplatform.test/team',
      title: 'Team - DevPlatform',
      text: `
        Leadership & Developer Ecosystem Team
        Amara Okafor - Head of Developer Relations (amara.okafor@devplatform.test)
        David Chen - Technical Content Manager (david.chen@devplatform.test)
        Sarah Patel - Community Lead
      `,
      rawHtml: `
        <div class="team-card">
          <h3>Amara Okafor</h3><p>Head of Developer Relations</p>
          <a href="mailto:amara.okafor@devplatform.test">amara.okafor@devplatform.test</a>
          <a href="https://www.linkedin.com/in/amara-okafor-devrel">LinkedIn</a>
        </div>
        <div class="team-card">
          <h3>David Chen</h3><p>Technical Content Manager</p>
          <a href="mailto:david.chen@devplatform.test">david.chen@devplatform.test</a>
        </div>
        <div class="team-card">
          <h3>Sarah Patel</h3><p>Community Lead</p>
        </div>
      `,
    },
  ];
  const structured = extractStructuredData(pages);
  const contacts = extractContacts(pages, structured, 'devplatform.test');
  const idRes = extractIdentity(
    pages,
    structured,
    contacts,
    ['Head of Developer Relations', 'Technical Content Manager', 'Community Lead']
  );
  assert.ok(idRes.candidates.length >= 3, `Expected 3 decision-makers, got ${idRes.candidates.length}`);
  const amara = idRes.candidates.find((c) => c.fullName === 'Amara Okafor');
  const david = idRes.candidates.find((c) => c.fullName === 'David Chen');
  const sarah = idRes.candidates.find((c) => c.fullName === 'Sarah Patel');
  assert.ok(amara && /Head of Developer Relations/i.test(amara.role));
  assert.equal(amara?.email, 'amara.okafor@devplatform.test');
  assert.ok(david && /Technical Content Manager/i.test(david.role));
  assert.equal(david?.email, 'david.chen@devplatform.test');
  assert.ok(sarah && /Community Lead/i.test(sarah.role));
});

await runTest('5. EvaluateOrganizationServices maps multiple services with grounded evidence snippets', () => {
  const devrelSvc = DEFAULT_SERVICE_CATALOGUE.find((s) => s.id === 'devrel_strategy_advocacy')!;
  const docsSvc = DEFAULT_SERVICE_CATALOGUE.find((s) => s.id === 'content_docs_api')!;

  const summary = evaluateOrganizationServices({
    company: 'StackForge API',
    domain: 'stackforge.test',
    website: 'https://stackforge.test',
    businessSummary:
      'StackForge provides cloud developer APIs and SDKs for distributed SaaS engineering teams.',
    pages: [
      {
        url: 'https://stackforge.test/developers',
        title: 'StackForge Developer Portal & API Reference',
        text: 'Explore our public REST API reference, SDK documentation, and developer portal. Join our Discord developer community or subscribe to release notes and changelogs.',
      },
      {
        url: 'https://stackforge.test/team',
        title: 'Leadership Team',
        text: 'Amara Okafor, Head of Developer Relations. David Chen, Technical Content Manager.',
      },
    ],
    snippet: 'Developer API platform with public SDK and documentation portal.',
    searchSourceUrl: 'https://stackforge.test',
    decisionMakers: [
      { fullName: 'Amara Okafor', role: 'Head of Developer Relations', email: 'amara@stackforge.test' },
      { fullName: 'David Chen', role: 'Technical Content Manager', email: 'david@stackforge.test' },
    ],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 2,
    services: [devrelSvc, docsSvc],
    targetOrgTypes: ['devtool', 'api_provider'],
    targetRoles: ['Head of Developer Relations', 'Technical Content Manager'],
    industry: 'Developer Tools',
  });

  assert.equal(summary.qualificationStatus, 'qualified');
  assert.equal(summary.serviceOpportunities.length, 2);
  for (const op of summary.serviceOpportunities) {
    assert.ok(op.opportunitySignals.length >= 1, `Expected grounded signals for ${op.serviceName}`);
    for (const sig of op.opportunitySignals) {
      assert.ok(sig.evidenceSnippet.length > 10);
      assert.ok(sig.sourceUrl.startsWith('https://stackforge.test'));
    }
  }
});

await runTest('6. End-to-end multi-service research job: no double-counting, rejects bad fits, excludes needs_review from qualified target', async () => {
  const harness = createInMemoryResearchJobHarness();
  const leadsMock = mockEmptyLeadsAndSuppressions();

  try {
    const job = await createLeadResearchJob({
      selectedServiceIds: ['devrel_strategy_advocacy', 'content_docs_api', 'edu_speaking_keynotes'],
      targetOrgTypes: ['devtools_api', 'conference_event'],
      isGlobal: true,
      desiredCount: 2,
      enrichmentMode: 'deterministic',
      runImmediately: false,
    });

    assert.equal(job.query.location, 'Global');
    assert.equal(job.query.isGlobal, true);
    assert.ok((job.query.targetRoles || []).length >= 3);

    const searchQueries: string[] = [];
    const hits: WebSearchHit[] = [
      // 1. Directory/aggregator -> should be rejected cleanly
      {
        title: 'Best 15 Developer API Tools Directory Listing',
        url: 'https://topapitools.test/',
        snippet: 'List of top 15 API platforms and directory listing comparison.',
        query: 'q',
      },
      // 2. Qualified Org #1 matching multiple services
      {
        title: 'StackForge API Platform',
        url: 'https://stackforge.test/',
        snippet: 'Developer API platform with SDK and public developer portal.',
        query: 'q',
      },
      // 3. Needs Review Org (matches conference topic but zero email & zero decision-maker)
      {
        title: 'CloudSummit Europe Conference',
        url: 'https://cloudsummit.test/',
        snippet: 'Annual cloud developer conference announcing call for speakers and workshops.',
        query: 'q',
      },
      // 4. Qualified Org #2 matching workshops & speaking
      {
        title: 'AfricaDevCon & Bootcamp',
        url: 'https://africadevcon.test/',
        snippet: 'Developer conference, hackathon, and technical workshop programme in Africa.',
        query: 'q',
      },
    ];

    const siteHtml: Record<string, Record<string, string>> = {
      'https://topapitools.test/': {
        html: `<html><head><title>Top 15 API Platforms</title></head><body><p>List of top 15 agencies and directory listing to compare pricing.</p></body></html>`,
      },
      'https://stackforge.test/': {
        html: `<html><head><title>StackForge API</title></head><body>
          <h1>StackForge Developer API & SDK Platform</h1>
          <p>StackForge builds developer tools and cloud APIs with an open developer portal, REST API reference, and developer community.</p>
          <a href="/team">Team</a><a href="/contact">Contact</a><a href="/docs">Docs</a>
        </body></html>`,
      },
      'https://stackforge.test/team': {
        html: `<html><head><title>Team</title></head><body>
          <h2>Team</h2>
          <p>Amara Okafor - Head of Developer Relations</p>
          <a href="mailto:amara@stackforge.test">amara@stackforge.test</a>
          <p>David Chen - Technical Content Manager</p>
          <a href="mailto:david@stackforge.test">david@stackforge.test</a>
        </body></html>`,
      },
      'https://stackforge.test/docs': {
        html: `<html><head><title>API Docs</title></head><body>
          <p>Our SDK documentation and API quickstart help engineering teams integrate webhooks and telemetry.</p>
        </body></html>`,
      },
      'https://cloudsummit.test/': {
        html: `<html><head><title>CloudSummit</title></head><body>
          <h1>CloudSummit Conference</h1>
          <p>Our upcoming developer conference is opening call for speakers and technical workshops soon.</p>
        </body></html>`,
      },
      'https://africadevcon.test/': {
        html: `<html><head><title>AfricaDevCon</title></head><body>
          <h1>AfricaDevCon Developer Conference & Workshops</h1>
          <p>AfricaDevCon runs technical workshops, developer training, hackathon tracks, and keynote talks across Africa.</p>
          <a href="/contact">Contact</a>
        </body></html>`,
      },
      'https://africadevcon.test/contact': {
        html: `<html><head><title>Contact AfricaDevCon</title></head><body>
          <p>Tunde Bakare - Conference Organizer</p>
          <a href="mailto:tunde@africadevcon.test">tunde@africadevcon.test</a>
        </body></html>`,
      },
    };

    const completed = await runResearchJobUntilStop(String(job._id), {
      skipCache: true,
      sleepFn: async () => undefined,
      emailVerifierDeps: {
        dnsResolveMxFn: async () => [{ exchange: 'mx.example.test', priority: 10 }],
        dnsResolveHostFn: async () => ['93.184.216.34'],
      },
      searchWebFn: async (q) => {
        searchQueries.push(q);
        return hits.map((h) => ({ ...h, query: q }));
      },
      fetchPageFn: async (url) => {
        const clean = url.endsWith('/') || url.split('/').length > 3 ? url : `${url}/`;
        const entry = siteHtml[clean] || siteHtml[url] || siteHtml[`${url}/`];
        if (!entry) {
          return { ok: false, status: 404, url, finalUrl: url, contentType: 'text/html', body: '', error: 'Not found' };
        }
        return { ok: true, status: 200, url, finalUrl: url, contentType: 'text/html', body: entry.html };
      },
    });

    assert.ok(completed);
    assert.equal(completed.status, 'Completed');
    assert.ok(searchQueries.length >= 1);

    // Rejected directory must NOT be in completed.prospects, and must be tracked in organizationsRejected
    assert.ok(
      !completed.prospects.some((p) => p.domain === 'topapitools.test'),
      'Rejected aggregator should not be kept in prospects'
    );
    assert.ok((completed.progress.organizationsRejected || 0) >= 1);

    // Target of 2 qualified organizations must produce 2 qualified orgs (not counting needs_review toward 2)
    const qualifiedOrgs = completed.prospects.filter((p) => p.qualificationStatus === 'qualified');
    assert.equal(qualifiedOrgs.length, 2, 'Expected exactly 2 qualified organizations');

    const stackforge = completed.prospects.find((p) => p.domain === 'stackforge.test');
    assert.ok(stackforge);
    assert.ok(
      (stackforge.serviceOpportunities?.length || 0) >= 2,
      'StackForge should hold multiple matched services on a single unique organization record'
    );
    assert.ok(
      (stackforge.decisionMakers?.length || 0) >= 2,
      'StackForge should capture both Amara Okafor and David Chen'
    );

    const serialized = serializeResearchJob(completed);
    assert.equal(serialized.progress.qualifiedOrganizationsCount, 2);
    assert.ok((serialized.progress.serviceOpportunitiesCount || 0) >= 3);

    // Verify CRM Import carries service opportunities and decision-makers cleanly
    const importRes = await importApprovedResearchProspects(String(job._id), {
      prospectIds: qualifiedOrgs.map((p) => String(p._id)),
    });
    assert.equal(importRes.summary.importedCount, 2);
    assert.equal(leadsMock.createdLeads.length, 2);
    const importedStackForgeLead = leadsMock.createdLeads.find(
      (l) => l.company === 'StackForge' || String(l.website).includes('stackforge.test')
    );
    assert.ok(importedStackForgeLead);
    const cf = importedStackForgeLead.customFields as Record<string, string>;
    assert.ok(cf.matchedServices && cf.matchedServices.length > 0);
    assert.equal(cf.qualificationStatus, 'qualified');
  } finally {
    harness.restore();
    leadsMock.restore();
  }
});

await runTest('7. Legacy query payload (without selectedServiceIds) preserves backward compatibility', async () => {
  const parsed = createResearchJobSchema.safeParse({
    industry: 'Independent dental clinics',
    location: 'Austin, TX',
    targetRoles: 'Founder, Practice Owner',
    desiredCount: 5,
  });
  assert.equal(parsed.success, true);

  const queries = buildSearchQueriesForJob({
    industry: 'Independent dental clinics',
    location: 'Austin, TX',
    targetRoles: ['Founder', 'Practice Owner'],
    desiredCount: 5,
    notes: '',
  });
  assert.equal(queries.length, 3);
  assert.ok(queries[0].includes('Austin, TX'));
});

await runTest('8. First-touch draft generation receives matched services and opportunity signal evidence', async () => {
  const harness = createInMemoryResearchJobHarness();
  try {
    const job = await LeadResearchJob.create({
      query: {
        industry: 'Developer Tools',
        location: 'Global',
        locations: ['Global'],
        isGlobal: true,
        selectedServiceIds: ['api_docs_tutorials'],
        targetOrgTypes: ['devtool'],
        targetRoles: ['Technical Content Manager'],
        desiredCount: 1,
        notes: '',
        enrichmentMode: 'deterministic',
        category: 'businesses',
      },
      status: 'Completed',
      progress: {
        totalTarget: 1,
        discoveredCount: 1,
        companiesDiscoveredCount: 1,
        decisionMakersFoundCount: 1,
        verifiedEmailCount: 1,
        importedCount: 0,
        searchedQueriesCount: 1,
        crawledSitesCount: 1,
        topUpRounds: 0,
        maxSearchBudget: 8,
        batchSize: 3,
        currentBatch: 1,
        processedCandidateCount: 1,
        totalCandidatesQueued: 1,
        lastStepMessage: 'Done',
      },
      prospects: [
        {
          _id: new mongoose.Types.ObjectId(),
          company: 'StackForge',
          domain: 'stackforge.test',
          industry: 'Developer Tools',
          location: 'London, UK',
          website: 'https://stackforge.test',
          businessSummary: 'Developer API platform with SDKs.',
          qualificationStatus: 'qualified',
          serviceOpportunities: [
            {
              serviceId: 'api_docs_tutorials',
              serviceName: 'Technical & API Documentation',
              categoryId: 'technical_documentation',
              categoryName: 'Technical Documentation and Content',
              qualificationStatus: 'qualified',
              fitScore: 90,
              commercialScore: 84,
              evidenceConfidenceScore: 85,
              fitReason: 'Published API documentation portal detected.',
              explanation: 'Published API documentation portal detected.',
              opportunitySignals: [
                {
                  signalId: 'sig_api_docs',
                  label: 'Public API & SDK portal',
                  evidenceSnippet: 'Explore our public REST API reference and SDK documentation.',
                  sourceUrl: 'https://stackforge.test/docs',
                  matchedTerms: ['api reference', 'sdk documentation'],
                },
              ],
              matchedRoles: ['David Chen (Technical Content Manager)'],
              priority: 'high',
            },
          ],
          fullName: 'David Chen',
          firstName: 'David',
          lastName: 'Chen',
          role: 'Technical Content Manager',
          email: 'david@stackforge.test',
          emailConfidence: 'verified_published',
          emailEvidence: { foundOnUrl: 'https://stackforge.test/team', contactType: 'personal', verificationNote: 'Verified' },
          sourceUrls: ['https://stackforge.test/docs'],
          linkedinUrl: '',
          relevanceNotes: 'API docs fit',
          duplicateStatus: { isDuplicate: false, matchType: 'none', reason: '' },
          reviewStatus: 'pending',
          draftEmail: null,
        },
      ],
    });

    let capturedUserPrompt = '';
    const res = await generateResearchDraftEmails(
      String(job._id),
      { prospectIds: [String(job.prospects[0]._id)] },
      {
        skipUsageLogging: true,
        completionFn: async ({ messages }) => {
          capturedUserPrompt = messages.map((m) => m.content).join('\n');
          return {
            content: JSON.stringify({
              subject: 'StackForge API documentation & onboarding guides',
              text: 'Hi David, noticed your public REST API reference and SDK documentation portal.',
              personalizationNotes: ['Referenced StackForge public API docs'],
              missingInformation: [],
            }),
            model: 'mock-test-model',
            finishReason: 'stop',
            durationMs: 5,
            usage: { promptTokens: 10, completionTokens: 10, totalTokens: 20 },
          };
        },
      }
    );

    assert.equal(res.generatedCount, 1);
    assert.ok(capturedUserPrompt.includes('Technical & API Documentation'));
    assert.ok(capturedUserPrompt.includes('Public API & SDK portal'));
  } finally {
    harness.restore();
  }
});

await runTest('9. Regression: blog hit normalization, root-first crawl, Use Case filter, and comma-safe signals', async () => {
  // 9a. Title + URL normalization for deep blog listicle hits
  const mappedLuhhu = mapWebHitToDiscoveryCandidate(
    {
      title: 'Best API Documentation Tools for SaaS Teams (And How to Choose) | Luhhu',
      url: 'https://luhhu.test/blog/best-api-documentation-tools-for-saas-teams',
      snippet: 'Comparing tools for API documentation.',
      query: 'q',
    },
    'tavily',
    'businesses'
  );
  assert.ok(mappedLuhhu);
  assert.equal(mappedLuhhu.company, 'Luhhu');
  assert.equal(mappedLuhhu.website, 'https://luhhu.test/');

  const mappedHeadline = mapWebHitToDiscoveryCandidate(
    {
      title: '6 technical documentation services every scaling SaaS product needs',
      url: 'https://hackmamba.test/blog/technical-documentation-services',
      snippet: 'Services for SaaS teams.',
      query: 'q',
    },
    'tavily',
    'businesses'
  );
  assert.ok(mappedHeadline);
  assert.equal(mappedHeadline.company, 'Hackmamba');

  // 9b. Signal labels with commas must NOT shatter into fragments
  const parsedJob = createResearchJobSchema.parse({
    selectedServiceIds: ['content_docs_api'],
    isGlobal: true,
    opportunitySignals: 'Active technical blog, changelog, or guides hub; Public API, SDK, or developer platform',
  });
  assert.equal(parsedJob.opportunitySignals.length, 2);
  assert.equal(parsedJob.opportunitySignals[0], 'Active technical blog, changelog, or guides hub');

  // 9c. Crawl root homepage first even if passed a subpage, and skip random blog posts in extractive summary
  const crawl = await crawlCandidateWebsite('https://luhhu.test/blog/best-api-documentation-tools', {
    skipCache: true,
    fetchPageFn: async (url) => {
      if (url === 'https://luhhu.test/' || url === 'https://luhhu.test') {
        return {
          ok: true,
          status: 200,
          url,
          finalUrl: 'https://luhhu.test/',
          contentType: 'text/html',
          body: `<html><head><title>Luhhu | Workflow Automation SaaS</title></head><body>
            <p>Luhhu builds workflow automation software and API integrations for modern product teams.</p>
            <a href="/blog/top-5-ai-video-tools">Top 5 AI Video Tools</a>
          </body></html>`,
        };
      }
      return {
        ok: true,
        status: 200,
        url,
        finalUrl: url,
        contentType: 'text/html',
        body: `<html><head><title>Top 5 AI Video Tools</title></head><body><p>Top 5 AI Video Tools for Creating Social Media Content in 2026.</p></body></html>`,
      };
    },
  });
  assert.ok(crawl);
  assert.equal(crawl.website, 'https://luhhu.test/');

  // 9d. "Use Case" following lowercase "by" must NEVER extract as a person name
  const identityPages = [
    {
      url: 'https://luhhu.test/blog/best-api-tools',
      title: 'Best API Docs Tools | Luhhu',
      text: 'Filter tools by Use Case or sort by Open Source.\nBy Andrew Davison\nCompare API Reference features.',
    },
  ];
  const st = extractStructuredData(identityPages);
  const ct = extractContacts(identityPages, st, 'luhhu.test');
  const idRes = extractIdentity(identityPages, st, ct, ['Head of Content']);
  assert.ok(!idRes.candidates.some((c) => c.fullName === 'Use Case'), 'Use Case should never be extracted as a person');
  assert.ok(!idRes.candidates.some((c) => c.fullName === 'Open Source'));
  assert.ok(idRes.candidates.some((c) => c.fullName === 'Andrew Davison'));

  // 9e. Summary engine prioritizes homepage/about over blog listicle text
  const summaryField = extractExtractiveSummary(
    [
      {
        url: 'https://luhhu.test/blog/top-5-video-tools',
        title: 'Top 5 AI Video Tools',
        text: 'Top 5 AI Video Tools for Creating Social Media Content in 2026 with SaaS developer API workflows.',
      },
      {
        url: 'https://luhhu.test/',
        title: 'Luhhu',
        text: 'Luhhu provides workflow automation software and custom API integration dashboards for SaaS teams.',
      },
    ],
    st,
    { industry: 'SaaS', targetRoles: ['CTO'] }
  );
  assert.ok(summaryField.value?.includes('workflow automation'), `Expected homepage summary, got: ${summaryField.value}`);

  // 9f. Org type classification caps noisy tags and rejects unrelated vertical
  const orgTypes = detectOrganizationTypes(
    'We build developer API SDK platforms and SaaS dashboards for enterprise clients.'
  );
  assert.ok(orgTypes.length <= 5);
  assert.ok(orgTypes.includes('devtools_api'));
  assert.ok(!orgTypes.includes('university_edu'));
});

await runTest('10. Competitor agencies, wrong-vertical firms, and zero-email candidates are gated properly', async () => {
  const harness = createInMemoryResearchJobHarness();
  const leadsMock = mockEmptyLeadsAndSuppressions();

  try {
    const job = await createLeadResearchJob({
      selectedServiceIds: ['content_docs_api', 'content_tutorials_video'],
      targetOrgTypes: ['devtools_api', 'saas'],
      isGlobal: true,
      opportunitySignals: 'Active technical blog, changelog, or guides hub',
      desiredCount: 1,
      enrichmentMode: 'deterministic',
      runImmediately: false,
    });

    const hits: WebSearchHit[] = [
      // Competitor / wrong-vertical firm (architectural & construction documentation)
      {
        title: 'Documentation Services Lab | Request a free quote',
        url: 'https://documentationserviceslab.test/',
        snippet: 'Good documentation supports architects, developers, contractors and seamless construction.',
        query: 'q',
      },
      // Competitor DevRel / documentation agency blog post
      {
        title: '6 technical documentation services every scaling SaaS product needs',
        url: 'https://hackmamba.test/blog/technical-documentation-services',
        snippet: 'As a DevRel agency and technical writing agency we help SaaS products.',
        query: 'q',
      },
      // Valid SaaS product org WITH fit, signals, and NO email -> needs_review (never Qualified)
      {
        title: 'NoEmailDev | Cloud API Platform',
        url: 'https://noemaildev.test/',
        snippet: 'Cloud API platform and SDK workspace for engineering teams.',
        query: 'q',
      },
      // Valid SaaS product org WITH fit, signals, AND published email -> Qualified
      {
        title: 'PulseAPI | Developer API & SDK Platform',
        url: 'https://pulseapi.test/',
        snippet: 'Developer API platform with REST API reference, SDK documentation, and changelog.',
        query: 'q',
      },
    ];

    const siteHtml: Record<string, string> = {
      'https://documentationserviceslab.test/': `<html><head><title>Documentation Services Lab</title></head><body>
        <p>We support architects, developers, contractors and design teams with accurate documentation for seamless construction. Request a free quote.</p>
        <a href="mailto:quotes@documentationserviceslab.test">quotes@documentationserviceslab.test</a>
      </body></html>`,
      'https://hackmamba.test/': `<html><head><title>Hackmamba - DevRel Agency</title></head><body>
        <p>Hackmamba is a full-service developer relations agency and technical writing agency helping developer tools grow.</p>
        <a href="mailto:hello@hackmamba.test">hello@hackmamba.test</a>
      </body></html>`,
      'https://noemaildev.test/': `<html><head><title>NoEmailDev</title></head><body>
        <p>NoEmailDev is a SaaS developer platform providing REST APIs, SDK documentation, webhooks, and a developer portal for engineering teams.</p>
      </body></html>`,
      'https://pulseapi.test/': `<html><head><title>PulseAPI</title></head><body>
        <p>PulseAPI is a B2B SaaS developer platform offering REST APIs, client SDKs, webhooks, changelog guides, and an open developer portal.</p>
        <a href="/team">Team</a>
      </body></html>`,
      'https://pulseapi.test/team': `<html><head><title>Team</title></head><body>
        <p>Maya Lin - Technical Content Manager</p>
        <a href="mailto:maya@pulseapi.test">maya@pulseapi.test</a>
      </body></html>`,
    };

    const completed = await runResearchJobUntilStop(String(job._id), {
      skipCache: true,
      sleepFn: async () => undefined,
      emailVerifierDeps: {
        dnsResolveMxFn: async () => [{ exchange: 'mx.example.test', priority: 10 }],
        dnsResolveHostFn: async () => ['93.184.216.34'],
      },
      searchWebFn: async (q) => hits.map((h) => ({ ...h, query: q })),
      fetchPageFn: async (url) => {
        const clean = url.endsWith('/') || url.split('/').length > 3 ? url : `${url}/`;
        const html = siteHtml[clean] || siteHtml[url] || siteHtml[`${url}/`];
        if (!html) {
          return { ok: false, status: 404, url, finalUrl: url, contentType: 'text/html', body: '', error: 'Not found' };
        }
        return { ok: true, status: 200, url, finalUrl: url, contentType: 'text/html', body: html };
      },
    });

    assert.ok(completed);
    assert.ok(!completed.prospects.some((p) => p.domain === 'documentationserviceslab.test'), 'Construction/docs agency must be rejected');
    assert.ok(!completed.prospects.some((p) => p.domain === 'hackmamba.test'), 'DevRel agency competitor must be rejected');
    assert.ok((completed.progress.organizationsRejected || 0) >= 2);

    const noEmail = completed.prospects.find((p) => p.domain === 'noemaildev.test');
    if (noEmail) {
      assert.equal(noEmail.qualificationStatus, 'needs_review', 'Organization without email must never be Qualified');
    }

    const pulse = completed.prospects.find((p) => p.domain === 'pulseapi.test');
    assert.ok(pulse);
    assert.equal(pulse.qualificationStatus, 'qualified');
    for (const op of pulse.serviceOpportunities || []) {
      const sigLabels = op.opportunitySignals.map((s) => s.label);
      assert.equal(new Set(sigLabels).size, sigLabels.length, 'Opportunity signals should not duplicate user input matching built-in signal');
    }
  } finally {
    harness.restore();
    leadsMock.restore();
  }
});

await runTest('11. All 8 services (A-H) evaluate distinct buyers with weighted scoreBreakdown and rich signal metadata', async () => {
  const byId = new Map(DEFAULT_SERVICE_CATALOGUE.map((s) => [s.id, s]));

  // A. Software Engineering: Non-tech SME clinic seeking patient portal & web platform
  const svcA = byId.get('eng_saas_mvp')!;
  const evalA = evaluateOrganizationServices({
    company: 'DentalCare Group',
    domain: 'dentalcare-group.test',
    website: 'https://dentalcare-group.test/',
    businessSummary: 'Multi-location dental clinic building a patient booking web application and customer portal.',
    pages: [
      {
        url: 'https://dentalcare-group.test/',
        title: 'DentalCare Group',
        text: 'We are launching a new patient booking web application and custom portal across 6 clinic locations. Now hiring software engineers.',
        publishedDate: '2026-04-02',
      },
    ],
    snippet: 'Multi-location dental clinic launching patient booking platform.',
    searchSourceUrl: 'https://dentalcare-group.test/',
    decisionMakers: [{ fullName: 'Dr. Omar Bello', role: 'Founder & Managing Director' }],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 2,
    services: [svcA],
    targetOrgTypes: ['sme_business'],
    industry: 'Healthcare Clinic',
  });
  assert.equal(evalA.qualificationStatus, 'qualified');
  assert.equal(evalA.serviceOpportunities[0]?.serviceId, svcA.id);
  assert.ok(evalA.serviceOpportunities[0]?.scoreBreakdown);
  assert.equal(evalA.serviceOpportunities[0]?.opportunitySignals[0]?.detectedDate, '2026-04-02');
  assert.ok(evalA.serviceOpportunities[0]?.opportunitySignals[0]?.whyItIndicatesOpportunity);
  assert.ok(evalA.whyWorthApproaching.length > 10);

  // B. Developer Relations
  const svcB = byId.get('devrel_strategy_advocacy')!;
  const evalB = evaluateOrganizationServices({
    company: 'ApiForge',
    domain: 'apiforge.test',
    website: 'https://apiforge.test/',
    businessSummary: 'Cloud API platform expanding developer adoption, SDK onboarding, and developer relations.',
    pages: [
      {
        url: 'https://apiforge.test/careers',
        title: 'Careers at ApiForge',
        text: 'ApiForge provides REST APIs and TypeScript SDKs. Hiring our first developer advocate and scaling developer community onboarding.',
      },
    ],
    snippet: 'Cloud API platform hiring developer advocate.',
    searchSourceUrl: 'https://apiforge.test/careers',
    decisionMakers: [{ fullName: 'Nadia Khan', role: 'Head of Developer Relations' }],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 2,
    services: [svcB],
  });
  assert.equal(evalB.qualificationStatus, 'qualified');
  assert.equal(evalB.serviceOpportunities[0]?.opportunitySignals[0]?.sourceType, 'careers_page');

  // C. Technical Documentation
  const svcC = byId.get('content_docs_api')!;
  const evalC = evaluateOrganizationServices({
    company: 'CloudLedger',
    domain: 'cloudledger.test',
    website: 'https://cloudledger.test/',
    businessSummary: 'B2B financial API SaaS with OpenAPI reference, webhooks, and changelog.',
    pages: [
      {
        url: 'https://cloudledger.test/docs',
        title: 'CloudLedger API Docs',
        text: 'CloudLedger offers a REST API, GraphQL webhooks, SDK reference, and OpenAPI changelog for developers.',
      },
    ],
    snippet: 'CloudLedger API docs.',
    searchSourceUrl: 'https://cloudledger.test/docs',
    decisionMakers: [{ fullName: 'Sam Patel', role: 'CTO' }],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 2,
    services: [svcC],
  });
  assert.equal(evalC.qualificationStatus, 'qualified');
  assert.equal(evalC.serviceOpportunities[0]?.opportunitySignals[0]?.sourceType, 'docs_portal');

  // D. Speaking / Education -> Partner / Collaborator role
  const svcD = byId.get('edu_speaking_keynotes')!;
  const evalD = evaluateOrganizationServices({
    company: 'DevSummit Lagos',
    domain: 'devsummit-lagos.test',
    website: 'https://devsummit-lagos.test/',
    businessSummary: 'Annual West Africa software engineering conference and developer summit.',
    pages: [
      {
        url: 'https://devsummit-lagos.test/cfp',
        title: 'Call for Speakers | DevSummit Lagos',
        text: 'Submit your workshop or keynote proposal to our Call for Speakers for the upcoming engineering conference.',
      },
    ],
    snippet: 'Call for speakers open for DevSummit Lagos conference.',
    searchSourceUrl: 'https://devsummit-lagos.test/cfp',
    decisionMakers: [{ fullName: 'Tunde Ade', role: 'Conference Organizer' }],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 2,
    services: [svcD],
  });
  assert.equal(evalD.qualificationStatus, 'qualified');
  assert.equal(evalD.relationshipRole, 'partner_collaborator');

  // E. Community Building
  const svcE = byId.get('comm_strategy_management')!;
  const evalE = evaluateOrganizationServices({
    company: 'ChainBuilders',
    domain: 'chainbuilders.test',
    website: 'https://chainbuilders.test/',
    businessSummary: 'Open-source developer ecosystem running regional chapters and ambassador programmes.',
    pages: [
      {
        url: 'https://chainbuilders.test/community',
        title: 'Ambassador Programme',
        text: 'Apply to lead a regional chapter in our developer ambassador programme and community mentorship cohort.',
      },
    ],
    snippet: 'Regional chapters and ambassador programme.',
    searchSourceUrl: 'https://chainbuilders.test/community',
    decisionMakers: [{ fullName: 'Elena Costa', role: 'Head of Community' }],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 2,
    services: [svcE],
  });
  assert.equal(evalE.qualificationStatus, 'qualified');

  // F. Events & Hackathons
  const svcF = byId.get('events_hackathons_ecosystem')!;
  const evalF = evaluateOrganizationServices({
    company: 'LaunchHub Accelerator',
    domain: 'launchhub-vc.test',
    website: 'https://launchhub-vc.test/',
    businessSummary: 'Startup accelerator and venture fund hosting quarterly hackathons and demo days.',
    pages: [
      {
        url: 'https://launchhub-vc.test/hackathon',
        title: 'Global Buildathon & Demo Day',
        text: 'LaunchHub Accelerator is organizing a global hackathon and developer demo day with partner sponsors.',
      },
    ],
    snippet: 'Startup accelerator organizing developer hackathon and demo day.',
    searchSourceUrl: 'https://launchhub-vc.test/hackathon',
    decisionMakers: [{ fullName: 'Grace Liu', role: 'Event Director' }],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 2,
    services: [svcF],
  });
  assert.equal(evalF.qualificationStatus, 'qualified');

  // G. Technical Consulting (even a Marketing Agency buying tech migration consulting qualifies!)
  const svcG = byId.get('consult_dx_docs_architecture')!;
  const evalG = evaluateOrganizationServices({
    company: 'BrightMark Marketing Agency',
    domain: 'brightmark-agency.test',
    website: 'https://brightmark-agency.test/',
    businessSummary: 'B2B growth marketing agency migrating its internal client analytics portal and seeking fractional CTO technical architecture guidance.',
    pages: [
      {
        url: 'https://brightmark-agency.test/',
        title: 'BrightMark Marketing Agency',
        text: 'Our marketing agency is undergoing a platform migration and architecture review for our new client analytics workspace, seeking a technical advisor.',
      },
    ],
    snippet: 'Marketing agency scaling client analytics platform migration.',
    searchSourceUrl: 'https://brightmark-agency.test/',
    decisionMakers: [{ fullName: 'David Ross', role: 'Managing Director' }],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 2,
    services: [svcG],
  });
  assert.equal(evalG.qualificationStatus, 'qualified', 'Non-competing marketing agency should qualify as a consulting buyer');

  // H. Custom Service derived solely from name + description (never uses Technical Docs logic)
  const customBlueprint = deriveCustomServiceBlueprint({
    name: 'Developer Podcast & YouTube Technical Series Launch',
    description: 'Help developer YouTubers and technical podcast creators launch sponsored video series and engineering workshops.',
  });
  assert.ok(customBlueprint.targetOrgTypes.includes('creator_media'));
  assert.ok(customBlueprint.preferredCategories.includes('creators'));
  assert.ok(customBlueprint.queryTemplates.length >= 2);
  const customSvc = customDocToServiceDefinition({
    serviceId: 'custom-podcast-series',
    name: 'Developer Podcast & YouTube Technical Series Launch',
    description: 'Help developer YouTubers and technical podcast creators launch sponsored video series and engineering workshops.',
  });
  const evalH = evaluateOrganizationServices({
    company: 'CodeStream Podcast',
    domain: 'codestream-pod.test',
    website: 'https://codestream-pod.test/',
    businessSummary: 'Weekly developer YouTube channel and engineering podcast open for new sponsored technical series.',
    pages: [
      {
        url: 'https://codestream-pod.test/',
        title: 'CodeStream Podcast',
        text: 'We run a weekly developer podcast and YouTube technical workshop series with active sponsor partnerships.',
      },
    ],
    snippet: 'Developer YouTube channel and engineering podcast.',
    searchSourceUrl: 'https://codestream-pod.test/',
    decisionMakers: [{ fullName: 'Alex Mercer', role: 'Creator & Host' }],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 2,
    services: [customSvc],
  });
  assert.equal(evalH.qualificationStatus, 'qualified');
  assert.equal(evalH.prospectCategory, 'creator');
});

await runTest('12. Service-specific competitor exclusions & community Discord guard', async () => {
  const byId = new Map(DEFAULT_SERVICE_CATALOGUE.map((s) => [s.id, s]));

  // Competing software outsourcing agency rejected for Software Engineering
  const outSourceEval = evaluateOrganizationServices({
    company: 'BuildFast Outsourcing',
    domain: 'buildfast.test',
    website: 'https://buildfast.test/',
    businessSummary: 'Dedicated software development agency and staff augmentation partner. Hire our developers.',
    pages: [{ url: 'https://buildfast.test/', title: 'BuildFast', text: 'We are a custom software development agency offering staff augmentation and dedicated development teams.' }],
    snippet: 'Software development agency.',
    searchSourceUrl: 'https://buildfast.test/',
    decisionMakers: [],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 2,
    services: [byId.get('eng_saas_mvp')!],
  });
  assert.equal(outSourceEval.qualificationStatus, 'rejected');
  assert.equal(outSourceEval.relationshipRole, 'competitor_provider');

  // Competing DevRel agency rejected for DevRel
  const devrelAgencyEval = evaluateOrganizationServices({
    company: 'AdvocateOps',
    domain: 'advocateops.test',
    website: 'https://advocateops.test/',
    businessSummary: 'Fractional DevRel agency helping developer tools.',
    pages: [{ url: 'https://advocateops.test/', title: 'AdvocateOps', text: 'Full-service developer relations agency and fractional devrel consultancy for API startups.' }],
    snippet: 'DevRel agency.',
    searchSourceUrl: 'https://advocateops.test/',
    decisionMakers: [],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 2,
    services: [byId.get('devrel_strategy_advocacy')!],
  });
  assert.equal(devrelAgencyEval.qualificationStatus, 'rejected');

  // Lone Discord footer link without ambassador/chapter/community growth signal should NOT qualify Community Building
  const loneDiscordEval = evaluateOrganizationServices({
    company: 'WidgetSaaS',
    domain: 'widgetsaas.test',
    website: 'https://widgetsaas.test/',
    businessSummary: 'B2B SaaS invoicing software for small accountants.',
    pages: [{ url: 'https://widgetsaas.test/', title: 'WidgetSaaS', text: 'Simple B2B invoicing software. Join our Discord.' }],
    snippet: 'B2B invoicing SaaS.',
    searchSourceUrl: 'https://widgetsaas.test/',
    decisionMakers: [],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 1,
    services: [byId.get('comm_strategy_management')!],
  });
  assert.equal(loneDiscordEval.qualificationStatus, 'rejected');
});

await runTest('13. Expanded prospect universe: YouTube creator with published gmail.com qualifies end-to-end', async () => {
  const harness = createInMemoryResearchJobHarness();
  const leadsMock = mockEmptyLeadsAndSuppressions();

  try {
    const job = await createLeadResearchJob({
      selectedServiceIds: ['content_tutorials_video'],
      category: 'creators',
      isGlobal: true,
      desiredCount: 1,
      enrichmentMode: 'deterministic',
      runImmediately: false,
    });

    const ytFetch: typeof fetch = (async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      if (urlStr.includes('/youtube/v3/search')) {
        return {
          ok: true,
          json: async () => ({
            items: [{ id: { channelId: 'UC_DEV_CREATOR_1' }, snippet: { title: 'Dev Craft Studio' } }],
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          items: [
            {
              id: 'UC_DEV_CREATOR_1',
              snippet: {
                title: 'Dev Craft Studio',
                customUrl: '@devcraftstudio',
                country: 'NG',
                description:
                  'Software engineering tutorials, API walkthroughs, and developer workshops. Business & sponsorship inquiries: devcraftstudio@gmail.com',
              },
              statistics: { subscriberCount: '64000', hiddenSubscriberCount: false },
            },
          ],
        }),
      } as Response;
    }) as typeof fetch;

    const completed = await runResearchJobUntilStop(String(job._id), {
      skipCache: true,
      sleepFn: async () => undefined,
      youtubeFetchFn: ytFetch,
      youtubeApiKey: 'test-yt-key',
      emailVerifierDeps: {
        dnsResolveMxFn: async () => [{ exchange: 'gmail-smtp-in.l.google.com', priority: 5 }],
        dnsResolveHostFn: async () => ['142.250.1.26'],
      },
      searchWebFn: async () => [],
      fetchPageFn: async (url) => ({
        ok: false,
        status: 404,
        url,
        finalUrl: url,
        contentType: 'text/html',
        body: '',
      }),
    });

    assert.ok(completed);
    assert.equal(completed.prospects.length, 1);
    const creator = completed.prospects[0];
    assert.equal(creator.prospectCategory, 'creator');
    assert.equal(creator.email, 'devcraftstudio@gmail.com');
    assert.equal(creator.emailConfidence, 'verified_published');
    assert.equal(creator.qualificationStatus, 'qualified');
    const serialized = serializeResearchJob(completed);
    assert.equal(serialized.prospects[0].prospectCategory, 'creator');
  } finally {
    harness.restore();
    leadsMock.restore();
  }
});

await runTest('14. Generic org inbox stays out of named DecisionMaker.email while strong no-email buyers stay needs_review', async () => {
  const harness = createInMemoryResearchJobHarness();
  const leadsMock = mockEmptyLeadsAndSuppressions();

  try {
    const job = await createLeadResearchJob({
      selectedServiceIds: ['eng_saas_mvp'],
      targetOrgTypes: ['saas', 'startup'],
      isGlobal: true,
      desiredCount: 2,
      enrichmentMode: 'deterministic',
      runImmediately: false,
    });

    const hits: WebSearchHit[] = [
      {
        title: 'GenericInboxSaaS | Workflow Platform',
        url: 'https://genericinbox.test/',
        snippet: 'SaaS workflow platform launching new API integrations and dashboard portal.',
        query: 'q',
      },
      {
        title: 'ZeroMailSaaS | Launching New Portal',
        url: 'https://zeromail.test/',
        snippet: 'B2B SaaS platform hiring software engineers to build custom customer dashboard.',
        query: 'q',
      },
    ];

    const siteHtml: Record<string, string> = {
      'https://genericinbox.test/': `<html><head><title>GenericInboxSaaS</title></head><body>
        <p>GenericInboxSaaS builds workflow SaaS dashboards and is launching a new web platform and hiring engineers.</p>
        <p>Founder & CEO: Jordan Vance</p>
        <a href="mailto:info@genericinbox.test">info@genericinbox.test</a>
      </body></html>`,
      'https://zeromail.test/': `<html><head><title>ZeroMailSaaS</title></head><body>
        <p>ZeroMailSaaS is a B2B SaaS startup launching a new product dashboard and hiring full-stack engineers.</p>
        <a href="/contact">Contact Us</a>
      </body></html>`,
    };

    const completed = await runResearchJobUntilStop(String(job._id), {
      skipCache: true,
      sleepFn: async () => undefined,
      emailVerifierDeps: {
        dnsResolveMxFn: async () => [{ exchange: 'mx.example.test', priority: 10 }],
        dnsResolveHostFn: async () => ['93.184.216.34'],
      },
      searchWebFn: async (q) => hits.map((h) => ({ ...h, query: q })),
      fetchPageFn: async (url) => {
        const html = siteHtml[url] || siteHtml[`${url}/`];
        if (!html) {
          return { ok: false, status: 404, url, finalUrl: url, contentType: 'text/html', body: '' };
        }
        return { ok: true, status: 200, url, finalUrl: url, contentType: 'text/html', body: html };
      },
    });

    assert.ok(completed);
    const genericOrg = completed.prospects.find((p) => p.domain === 'genericinbox.test');
    assert.ok(genericOrg);
    assert.equal(genericOrg.email, 'info@genericinbox.test');
    assert.equal(genericOrg.emailConfidence, 'published_generic');
    assert.ok((genericOrg.decisionMakers || []).length >= 1);
    assert.equal(
      genericOrg.decisionMakers?.[0]?.email,
      '',
      'Generic org email must NEVER be attached to a named DecisionMaker personal email'
    );

    const zeroMail = completed.prospects.find((p) => p.domain === 'zeromail.test');
    assert.ok(zeroMail, 'Strong buyer without email must be preserved as needs_review, not rejected');
    assert.equal(zeroMail.qualificationStatus, 'needs_review');
  } finally {
    harness.restore();
    leadsMock.restore();
  }
});

await runTest('15. Anti-inflation score deduplication & published date extraction', async () => {
  const htmlWithDate = `<html><head>
    <title>ScaleFlow | Platform</title>
    <meta property="article:published_time" content="2026-03-14T09:00:00Z" />
  </head><body><p>ScaleFlow SaaS platform hiring software engineers and launching a new product portal.</p></body></html>`;
  const htmlNoDate = `<html><head><title>ScaleFlow Blog</title></head><body><p>ScaleFlow SaaS platform hiring software engineers and launching a new product portal.</p></body></html>`;

  const st = extractStructuredData([
    { url: 'https://scaleflow.test/news', title: 'ScaleFlow News', text: 'ScaleFlow SaaS platform hiring software engineers.', rawHtml: htmlWithDate },
    { url: 'https://scaleflow.test/blog/dup', title: 'ScaleFlow Blog', text: 'ScaleFlow SaaS platform hiring software engineers.', rawHtml: htmlNoDate },
  ]);
  assert.equal(st.pageDates['https://scaleflow.test/news'], '2026-03-14');
  assert.equal(st.pageDates['https://scaleflow.test/blog/dup'], undefined);

  const svc = resolveServicesForJob(['eng_saas_mvp'])[0];
  const baseline = evaluateOrganizationServices({
    company: 'ScaleFlow',
    domain: 'scaleflow.test',
    website: 'https://scaleflow.test/',
    businessSummary: 'SaaS workflow product.',
    pages: [
      {
        url: 'https://scaleflow.test/',
        title: 'ScaleFlow',
        text: 'ScaleFlow SaaS platform hiring engineers and launching a new web application.',
        publishedDate: st.pageDates['https://scaleflow.test/news'] || '',
      },
    ],
    snippet: 'SaaS platform.',
    searchSourceUrl: 'https://scaleflow.test/',
    decisionMakers: [],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 1,
    services: [svc],
  });

  const repeated = evaluateOrganizationServices({
    company: 'ScaleFlow',
    domain: 'scaleflow.test',
    website: 'https://scaleflow.test/',
    businessSummary: 'SaaS workflow product.',
    pages: [
      {
        url: 'https://scaleflow.test/',
        title: 'ScaleFlow',
        text: 'ScaleFlow SaaS platform hiring engineers and launching a new web application. '.repeat(8),
        publishedDate: '2026-03-14',
      },
      {
        url: 'https://scaleflow.test/duplicate',
        title: 'ScaleFlow',
        text: 'ScaleFlow SaaS platform hiring engineers and launching a new web application. '.repeat(8),
        publishedDate: '',
      },
    ],
    snippet: 'SaaS platform.',
    searchSourceUrl: 'https://scaleflow.test/',
    decisionMakers: [],
    hasVerifiedOrPublishedEmail: true,
    hasAnyEmail: true,
    hasPhoneOrContactPage: true,
    crawledPagesCount: 1,
    services: [svc],
  });

  assert.equal(
    repeated.serviceOpportunities[0]?.scoreBreakdown?.opportunityEvidence,
    baseline.serviceOpportunities[0]?.scoreBreakdown?.opportunityEvidence,
    'Repeating identical blurbs/keywords across duplicate URLs must not inflate opportunityEvidence score'
  );
  assert.equal(
    repeated.serviceOpportunities[0]?.opportunitySignals.length,
    baseline.serviceOpportunities[0]?.opportunitySignals.length
  );
});

console.log(`\nMulti-Service Research Tests finished: ${passed} passed.`);
if (process.exitCode && process.exitCode !== 0) {
  process.exit(process.exitCode);
}
