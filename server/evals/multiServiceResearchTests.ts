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
  evaluateOrganizationServices,
  ORGANIZATION_TYPE_OPTIONS,
  PORTFOLIO_CAPABILITIES_SUMMARY,
  suggestRolesForServices,
} from '../utils/research/serviceCatalogue.ts';
import {
  extractContacts,
  extractIdentity,
  extractStructuredData,
} from '../utils/research/extractors.ts';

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

console.log(`\nMulti-Service Research Tests finished: ${passed} passed.`);
if (process.exitCode && process.exitCode !== 0) {
  process.exit(process.exitCode);
}
