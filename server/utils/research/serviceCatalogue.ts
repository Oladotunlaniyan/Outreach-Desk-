import { z } from 'zod';
import type {
  DiscoveryCategory,
  ProspectCategory,
  ProspectRelationshipRole,
  ServiceOpportunityScoreBreakdown,
  SignalConfidenceLevel,
} from '../../models/LeadResearchJob.ts';

export interface ServiceSignalDefinition {
  id: string;
  label: string;
  description: string;
  patterns: string[];
  weight: number;
  whyTemplate?: string;
}

export interface ServiceCategoryMeta {
  id: string;
  code: string;
  name: string;
  description: string;
  defaultOrgTypes: string[];
  defaultRoles: string[];
}

export interface ServiceScoringWeights {
  orgFit: number;
  serviceRelevance: number;
  opportunityEvidence: number;
  decisionMakerRelevance: number;
  contactConfidence: number;
}

export interface ResearchServiceDefinition {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  description: string;
  deliverables: string[];
  idealCustomerProfile: string;
  targetOrgTypes: string[];
  relevantIndustries: string[];
  decisionMakerRoles: string[];
  discoveryStrategies: string[];
  queryTemplates: string[];
  opportunitySignals: ServiceSignalDefinition[];
  exclusionCriteria: string[];
  preferredAdapters: Array<'tavily' | 'duckduckgo' | 'youtube' | 'public_website' | 'public_directory'>;
  preferredCategories: DiscoveryCategory[];
  portfolioProofPoints: string[];
  scoringWeights: ServiceScoringWeights;
  isCustom?: boolean;
}

export interface OrganizationTypeOption {
  id: string;
  label: string;
  keywords: string[];
}

export const PORTFOLIO_CAPABILITIES_SUMMARY = {
  ownerName: 'Laniyan Abdul-Qawi',
  portfolioUrl: 'https://laniyanabdulqawi.vercel.app/',
  positioning:
    'Software Engineer & Developer Advocate building web apps, decentralized protocols, developer documentation, and technical communities.',
  proofPoints: [
    'Engineering: Next.js, React, TypeScript, Tailwind CSS, peer-to-peer / Waku messaging apps, GDGOC Unilorin Resource Hub, Whisper Board, Open Designers',
    'DevRel & Writing: Technical articles, developer onboarding tutorials, decentralized messaging & Logos stack explainers, hands-on integration guides',
    'Community & Events: DevFest Ilorin organizing/speaking, GDGOC Unilorin community leadership, technical workshops, mentorship & campus developer programmes',
  ],
};

export const ORGANIZATION_TYPE_OPTIONS: OrganizationTypeOption[] = [
  {
    id: 'startup',
    label: 'Startups & Scaleups',
    keywords: ['startup', 'scaleup', 'seed', 'series a', 'series b', 'mvp', 'early-stage', 'venture', 'founder'],
  },
  {
    id: 'saas',
    label: 'SaaS & Cloud Products',
    keywords: ['saas', 'subscription', 'cloud platform', 'b2b software', 'workspace', 'dashboard', 'crm'],
  },
  {
    id: 'tech_company',
    label: 'Technology Companies',
    keywords: ['software', 'engineering', 'platform', 'technology', 'digital product', 'tech company'],
  },
  {
    id: 'devtools_api',
    label: 'Developer Tools & APIs',
    keywords: ['api', 'sdk', 'cli', 'developer', 'devtools', 'docs', 'webhook', 'documentation', 'sandbox'],
  },
  {
    id: 'cloud_infra',
    label: 'Cloud & Infrastructure',
    keywords: ['cloud', 'infrastructure', 'devops', 'kubernetes', 'serverless', 'hosting', 'observability'],
  },
  {
    id: 'web3_protocol',
    label: 'Web3 & P2P Protocols',
    keywords: ['web3', 'protocol', 'blockchain', 'decentralized', 'p2p', 'ecosystem', 'grants', 'hackathon'],
  },
  {
    id: 'open_source',
    label: 'Open-Source Projects',
    keywords: ['open source', 'open-source', 'github', 'contributors', 'maintainer', 'mit license', 'apache'],
  },
  {
    id: 'sme_business',
    label: 'SMEs & Non-Tech Businesses',
    keywords: [
      'clinic',
      'dental',
      'retail',
      'ecommerce',
      'e-commerce',
      'logistics',
      'hospitality',
      'real estate',
      'services',
      'smb',
      'sme',
      'local business',
      'practice',
      'firm',
    ],
  },
  {
    id: 'agency_consultancy',
    label: 'Agencies, Studios & Consultancies',
    keywords: [
      'marketing agency',
      'design agency',
      'creative studio',
      'digital agency',
      'branding studio',
      'consultancy',
      'advisory firm',
      'pr agency',
    ],
  },
  {
    id: 'enterprise_corp',
    label: 'Enterprises & Corporate Teams',
    keywords: [
      'enterprise',
      'corporation',
      'fortune 500',
      'global enterprise',
      'corporate innovation',
      'learning and development',
      'l&d',
    ],
  },
  {
    id: 'individual_founder',
    label: 'Individuals, Founders & Freelancers',
    keywords: [
      'independent consultant',
      'freelancer',
      'solo founder',
      'personal brand',
      'career coach',
      'business coach',
      'author',
      'keynote speaker',
      'portfolio',
    ],
  },
  {
    id: 'creator_media',
    label: 'Creators, YouTubers & Media',
    keywords: [
      'youtube',
      'youtuber',
      'content creator',
      'creator',
      'influencer',
      'newsletter',
      'substack',
      'podcast',
      'podcaster',
      'tutorial',
      'educator',
      'course',
      'media',
    ],
  },
  {
    id: 'ngo_foundation',
    label: 'NGOs, Nonprofits & Foundations',
    keywords: ['nonprofit', 'non-profit', 'ngo', 'foundation', 'fellowship', 'impact', 'charity', 'civic'],
  },
  {
    id: 'university_edu',
    label: 'Universities, Bootcamps & Training Orgs',
    keywords: ['university', 'college', 'campus', 'faculty', 'department', 'bootcamp', 'academy', 'school', 'cohort'],
  },
  {
    id: 'conference_event',
    label: 'Conferences & Hackathon Organizers',
    keywords: ['conference', 'summit', 'devfest', 'hackathon', 'buildathon', 'symposium', 'meetup', 'call for speakers', 'cfp'],
  },
  {
    id: 'accelerator_hub',
    label: 'Accelerators & Innovation Hubs',
    keywords: ['accelerator', 'incubator', 'innovation hub', 'venture studio', 'tech hub', 'coworking'],
  },
  {
    id: 'vc_investor',
    label: 'VCs & Ecosystem Backers',
    keywords: ['venture capital', 'vc firm', 'angel network', 'ecosystem fund', 'seed fund', 'portfolio companies'],
  },
  {
    id: 'tech_community',
    label: 'Communities & Membership Orgs',
    keywords: ['community', 'chapter', 'gdg', 'guild', 'network', 'ambassador', 'collective', 'membership', 'association'],
  },
  {
    id: 'public_sector',
    label: 'Government & Public-Sector Programmes',
    keywords: ['government', 'public sector', 'municipality', 'ministry', 'civic tech', 'digital public', 'city innovation'],
  },
];

export const SERVICE_CATEGORIES: ServiceCategoryMeta[] = [
  {
    id: 'software_engineering',
    code: 'A',
    name: 'Software Engineering & Development',
    description:
      'Frontend, full-stack Next.js/React apps, SaaS platforms, MVPs, internal dashboards, community portals, API integrations, and Web3/P2P prototypes.',
    defaultOrgTypes: [
      'startup',
      'saas',
      'tech_company',
      'sme_business',
      'agency_consultancy',
      'individual_founder',
      'creator_media',
      'ngo_foundation',
    ],
    defaultRoles: [
      'CTO',
      'Head of Engineering',
      'Product Manager',
      'Product Director',
      'Founder',
      'CEO',
      'Operations Director',
    ],
  },
  {
    id: 'developer_relations',
    code: 'B',
    name: 'Developer Relations & Advocacy',
    description:
      'DevRel strategy, developer advocacy, onboarding, DX improvement, community activation, feedback programmes, and ecosystem adoption.',
    defaultOrgTypes: ['devtools_api', 'cloud_infra', 'web3_protocol', 'open_source', 'saas', 'startup'],
    defaultRoles: [
      'Head of Developer Relations',
      'Developer Experience Lead',
      'Developer Advocacy Lead',
      'Head of Growth',
      'VP Marketing',
      'Product Marketing Director',
      'CTO',
    ],
  },
  {
    id: 'technical_content',
    code: 'C',
    name: 'Technical Documentation & Content',
    description:
      'Technical & API documentation, developer tutorials, engineering articles, video demos, product walkthroughs, and onboarding guides.',
    defaultOrgTypes: [
      'devtools_api',
      'saas',
      'open_source',
      'cloud_infra',
      'startup',
      'tech_company',
      'creator_media',
    ],
    defaultRoles: [
      'Head of Content',
      'Technical Content Manager',
      'Developer Relations Lead',
      'Developer Education Lead',
      'Developer Experience Lead',
      'Marketing Director',
      'CTO',
    ],
  },
  {
    id: 'developer_education',
    code: 'D',
    name: 'Developer Education, Training & Speaking',
    description:
      'Technical workshops, developer training, conference speaking, keynotes, university tech training, mentorship, and bootcamps.',
    defaultOrgTypes: [
      'university_edu',
      'conference_event',
      'tech_community',
      'ngo_foundation',
      'accelerator_hub',
      'enterprise_corp',
      'tech_company',
    ],
    defaultRoles: [
      'Programme Director',
      'Training Manager',
      'Learning and Development Lead',
      'Conference Organizer',
      'Event Director',
      'Community Lead',
      'University Department Head',
      'Partnership Manager',
    ],
  },
  {
    id: 'community_building',
    code: 'E',
    name: 'Community Building & Management',
    description:
      'Developer community strategy, operations, growth, retention, university tech clubs, campus ambassador programmes, and community resource portals.',
    defaultOrgTypes: [
      'tech_community',
      'devtools_api',
      'web3_protocol',
      'open_source',
      'university_edu',
      'accelerator_hub',
      'creator_media',
    ],
    defaultRoles: [
      'Head of Community',
      'Community Lead',
      'Community Manager',
      'Developer Ecosystem Manager',
      'Programme Manager',
      'Partnerships Lead',
    ],
  },
  {
    id: 'events_hackathons',
    code: 'F',
    name: 'Events, Hackathons & Ecosystem Programmes',
    description:
      'Hackathon planning & execution, developer events, conferences, campus programmes, ecosystem initiatives, and event partnerships.',
    defaultOrgTypes: [
      'conference_event',
      'web3_protocol',
      'devtools_api',
      'accelerator_hub',
      'vc_investor',
      'university_edu',
      'tech_community',
      'public_sector',
    ],
    defaultRoles: [
      'Event Director',
      'Head of Events',
      'Hackathon Lead',
      'Developer Marketing Lead',
      'Ecosystem Lead',
      'Partnerships Manager',
      'Community Lead',
    ],
  },
  {
    id: 'technical_consulting',
    code: 'G',
    name: 'Technical Consulting & Advisory',
    description:
      'Product consulting, technical project planning, DX & onboarding reviews, docs audits, and community/ecosystem strategy advisory.',
    defaultOrgTypes: [
      'startup',
      'saas',
      'devtools_api',
      'web3_protocol',
      'sme_business',
      'agency_consultancy',
      'ngo_foundation',
      'individual_founder',
    ],
    defaultRoles: [
      'CTO',
      'VP Engineering',
      'Head of Product',
      'Head of Developer Relations',
      'Founder',
      'Operations Director',
    ],
  },
];

const SIGNALS = {
  hiringOrScaling: {
    id: 'hiring_scaling',
    label: 'Hiring engineers or expanding product team',
    description: 'Careers or team pages mentioning open engineering, product, or frontend roles.',
    patterns: [
      'hiring engineers',
      'software engineer',
      'frontend engineer',
      'full-stack engineer',
      'careers',
      'open roles',
      'engineering team',
    ],
    weight: 14,
    whyTemplate:
      'Active engineering hiring or team growth signals delivery backlog where external product engineering adds immediate capacity.',
  },
  newProductLaunch: {
    id: 'product_launch',
    label: 'New product, portal, or MVP launch',
    description: 'Announcements about beta releases, new web portals, SaaS launches, or digital transformation.',
    patterns: [
      'public beta',
      'launching',
      'new platform',
      'web app',
      'mvp',
      'client portal',
      'digital product',
      'introducing',
      'early access',
    ],
    weight: 16,
    whyTemplate:
      'Shipping or expanding a digital product, portal, or MVP creates direct demand for frontend, full-stack, and architecture execution.',
  },
  legacyOrWeakWeb: {
    id: 'web_modernization',
    label: 'Digital transformation, booking, or portal modernization',
    description: 'Organizations managing bookings, workflows, resource libraries, or customer portals online.',
    patterns: [
      'book online',
      'client portal',
      'member portal',
      'resource hub',
      'digital transformation',
      'modernize',
      'migration',
      'workflow automation',
      'custom software',
      'dashboard',
    ],
    weight: 15,
    whyTemplate:
      'Operational workflows, member portals, or modernization efforts indicate realistic budget for custom web platforms and integrations.',
  },
  apiIntegrations: {
    id: 'api_integrations',
    label: 'API integrations, automation, or platform upgrades',
    description: 'Product announcements around integrations, webhooks, CRM/payment sync, or infrastructure upgrades.',
    patterns: ['integrations', 'webhooks', 'automation', 'sync', 'checkout', 'payment portal', 'api integration'],
    weight: 14,
    whyTemplate:
      'Expanding third-party integrations or operational automation often requires dedicated engineering and custom connector builds.',
  },
  apiOrSdkSurface: {
    id: 'api_sdk_surface',
    label: 'Public API, SDK, or developer platform',
    description: 'Mentions of REST/GraphQL APIs, SDKs, CLI tools, webhooks, or developer portals.',
    patterns: [
      'rest api',
      'graphql',
      'sdk',
      'cli',
      'developer portal',
      'webhooks',
      'sandbox',
      'quickstart',
      'api reference',
      'open source',
    ],
    weight: 18,
    whyTemplate:
      'Operating a public API, SDK, or developer portal creates ongoing need for developer onboarding, docs, tutorials, and DevRel advocacy.',
  },
  developerAdoptionPush: {
    id: 'developer_adoption',
    label: 'Developer ecosystem, DevRel, grants, or ambassador growth',
    description: 'Signals of growing developer adoption, ecosystem funds, DevRel hiring, or contributor onboarding.',
    patterns: [
      'developer community',
      'developer ecosystem',
      'ambassador',
      'grants',
      'bounty',
      'contributors',
      'devrel',
      'developer advocate',
      'developer experience',
    ],
    weight: 18,
    whyTemplate:
      'Explicit investment in developer adoption, grants, or DevRel demonstrates active budget for advocacy, DX, and community programmes.',
  },
  docsAndTutorialsNeeded: {
    id: 'docs_tutorials',
    label: 'Technical documentation, changelog, or guides hub',
    description: 'Company publishes changelog, tutorials, guides, or API reference materials for technical users.',
    patterns: [
      'api reference',
      'changelog',
      'getting started',
      'quickstart',
      'sdk guide',
      'developer docs',
      'technical writer',
      'walkthrough',
      'release notes',
    ],
    weight: 16,
    whyTemplate:
      'Maintaining an API changelog, quickstart hub, or developer guides for a technical product points to continuous documentation & tutorial needs.',
  },
  workshopOrSpeakerCall: {
    id: 'speaker_workshop',
    label: 'Conferences, workshops, CFPs, or training programmes',
    description: 'Event schedule, call for speakers, bootcamp curriculum, university seminar, or training calendar.',
    patterns: [
      'workshop',
      'bootcamp',
      'training',
      'conference',
      'call for speakers',
      'cfp',
      'speakers',
      'curriculum',
      'cohort',
      'mentorship',
      'upskilling',
    ],
    weight: 18,
    whyTemplate:
      'Active training cohorts, workshops, or speaker calls indicate direct demand for external technical instructors, curriculum, or speakers.',
  },
  communityGrowthPush: {
    id: 'community_growth',
    label: 'Community expansion, ambassador chapters, or engagement initiatives',
    description: 'Hiring community managers, launching ambassador cohorts, campus chapters, or member hubs.',
    patterns: [
      'ambassador programme',
      'ambassador program',
      'campus chapter',
      'community manager',
      'community lead',
      'member hub',
      'fellowship',
      'user group',
      'guild',
      'community events',
    ],
    weight: 18,
    whyTemplate:
      'Launching chapters, fellowships, or hiring community roles confirms active programme expansion rather than a passive chat link.',
  },
  hackathonOrCampus: {
    id: 'hackathon_campus',
    label: 'Hackathons, demo days, or ecosystem programmes',
    description: 'Mentions of hackathons, buildathons, demo days, innovation challenges, or partner sponsorships.',
    patterns: [
      'hackathon',
      'buildathon',
      'demo day',
      'innovation challenge',
      'campus',
      'fellowship',
      'accelerator',
      'incubator',
      'partner tracks',
      'sponsor',
    ],
    weight: 18,
    whyTemplate:
      'Running hackathons, buildathons, or demo days indicates active organizer budget for tracks, workshops, judging, and ecosystem ops.',
  },
  advisoryAndMigrationNeed: {
    id: 'advisory_migration',
    label: 'Architecture scaling, migration, or DX/onboarding audit need',
    description: 'Signals of platform migration, technical debt, multi-team scaling, or fractional technical leadership.',
    patterns: [
      'migration',
      'architecture',
      'scaling',
      'technical debt',
      'fractional cto',
      'advisory',
      'onboarding',
      'developer experience',
      'audit',
      'roadmap',
    ],
    weight: 16,
    whyTemplate:
      'Scaling architecture, migrating platforms, or resolving onboarding friction creates strong buy-in for senior technical consulting.',
  },
  web3OrP2P: {
    id: 'web3_p2p',
    label: 'Decentralized, Web3, or peer-to-peer architecture',
    description: 'Protocol tooling, messaging, decentralized apps, or Web3 developer ecosystems.',
    patterns: ['web3', 'decentralized', 'peer-to-peer', 'p2p', 'protocol', 'smart contract', 'onchain', 'waku', 'libp2p'],
    weight: 15,
    whyTemplate:
      'Decentralized protocol teams regularly commission developer showcases, technical explainers, and ecosystem onboarding.',
  },
} satisfies Record<string, ServiceSignalDefinition>;

export const DEFAULT_SERVICE_CATALOGUE: ResearchServiceDefinition[] = [
  // Category A: Software Engineering & Development
  {
    id: 'eng_frontend_fullstack',
    name: 'Frontend & Full-Stack Web Development',
    categoryId: 'software_engineering',
    categoryName: 'Software Engineering & Development',
    description:
      'Production React, Next.js, TypeScript, and full-stack web applications tailored for speed, reliability, and clear UX.',
    deliverables: [
      'Responsive React/Next.js frontend',
      'Full-stack API & database integration',
      'Authentication, dashboards, and deployment',
    ],
    idealCustomerProfile:
      'Startups, SaaS companies, SMEs, non-tech businesses, agencies, creators, and NGOs launching or modernizing web platforms.',
    targetOrgTypes: [
      'startup',
      'saas',
      'tech_company',
      'sme_business',
      'agency_consultancy',
      'individual_founder',
      'creator_media',
      'ngo_foundation',
    ],
    relevantIndustries: [
      'B2B SaaS',
      'Fintech',
      'EdTech',
      'Healthcare & Clinics',
      'E-commerce',
      'Digital Agencies',
      'Creator Businesses',
    ],
    decisionMakerRoles: [
      'Founder',
      'CEO',
      'CTO',
      'Head of Engineering',
      'VP of Engineering',
      'Product Manager',
      'Operations Director',
    ],
    discoveryStrategies: [
      'Search startups, SMEs, non-tech firms, agencies, and creators launching digital products or modernizing web platforms',
      'Detect hiring engineers, new portal launches, or custom integration initiatives',
    ],
    queryTemplates: [
      '"{industry}" {location} launching new web platform OR portal "contact" -outsourcing',
      '{orgType} {location} custom web application OR client portal "about" "contact"',
      '{industry} {location} hiring "software engineer" OR "frontend" product team',
    ],
    opportunitySignals: [
      SIGNALS.newProductLaunch,
      SIGNALS.hiringOrScaling,
      SIGNALS.legacyOrWeakWeb,
      SIGNALS.apiIntegrations,
    ],
    exclusionCriteria: [
      'software development agency',
      'staff augmentation',
      'recruitment job boards',
      'review directories',
    ],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website', 'public_directory'],
    preferredCategories: ['businesses', 'individuals'],
    portfolioProofPoints: [
      'Built Whisper Board & GDGOC Unilorin Resource Hub using Next.js, React, TypeScript, and Tailwind CSS',
    ],
    scoringWeights: {
      orgFit: 20,
      serviceRelevance: 25,
      opportunityEvidence: 28,
      decisionMakerRelevance: 15,
      contactConfidence: 12,
    },
  },
  {
    id: 'eng_saas_mvp',
    name: 'SaaS, Custom Web Apps & MVP Prototyping',
    categoryId: 'software_engineering',
    categoryName: 'Software Engineering & Development',
    description:
      'Rapid MVP builds, SaaS product architecture, and custom digital tools from discovery to production launch.',
    deliverables: ['Interactive MVP prototype', 'Multi-tenant SaaS workflows', 'Payment/API integrations'],
    idealCustomerProfile:
      'Founders, solo operators, creators, innovation hubs, NGOs, and SMEs validating new digital products or internal platforms.',
    targetOrgTypes: [
      'startup',
      'saas',
      'individual_founder',
      'creator_media',
      'accelerator_hub',
      'sme_business',
      'agency_consultancy',
      'ngo_foundation',
    ],
    relevantIndustries: [
      'Early-stage Startups',
      'SaaS',
      'Creator Platforms',
      'Innovation Hubs',
      'Social Impact Tech',
      'B2B Services',
    ],
    decisionMakerRoles: [
      'Founder',
      'Solo Founder',
      'CEO',
      'Product Director',
      'Product Manager',
      'CTO',
      'Operations Director',
    ],
    discoveryStrategies: [
      'Target founders, creators, venture studios, SMEs, and non-tech organizations launching new digital products or MVPs',
    ],
    queryTemplates: [
      '{industry} {location} launching digital product OR MVP OR portal contact',
      '{orgType} {location} building SaaS OR membership platform early access',
    ],
    opportunitySignals: [SIGNALS.newProductLaunch, SIGNALS.legacyOrWeakWeb, SIGNALS.hiringOrScaling],
    exclusionCriteria: ['job aggregators', 'generic SEO blogs', 'staff augmentation'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website', 'youtube', 'public_directory'],
    preferredCategories: ['businesses', 'individuals', 'creators'],
    portfolioProofPoints: ['Delivered end-to-end digital platforms, API workflows, and interactive dashboards'],
    scoringWeights: {
      orgFit: 20,
      serviceRelevance: 25,
      opportunityEvidence: 28,
      decisionMakerRelevance: 15,
      contactConfidence: 12,
    },
  },
  {
    id: 'eng_dashboards_portals',
    name: 'Dashboards, Community Portals & API Integrations',
    categoryId: 'software_engineering',
    categoryName: 'Software Engineering & Development',
    description:
      'Internal business dashboards, member/community resource portals, and third-party API integrations.',
    deliverables: [
      'Admin & analytics dashboards',
      'Community resource hubs',
      'REST/Webhook/Google Sheets/CRM integrations',
    ],
    idealCustomerProfile:
      'Growing SMEs, clinics, NGOs, communities, agencies, and SaaS teams needing custom portals, resource directories, or automation.',
    targetOrgTypes: [
      'sme_business',
      'agency_consultancy',
      'ngo_foundation',
      'tech_community',
      'saas',
      'university_edu',
      'enterprise_corp',
    ],
    relevantIndustries: ['Communities', 'Education', 'Nonprofits', 'Healthcare & Clinics', 'B2B Operations', 'Tech Hubs'],
    decisionMakerRoles: [
      'Operations Director',
      'Programme Director',
      'Product Manager',
      'CTO',
      'Community Lead',
      'Founder',
    ],
    discoveryStrategies: [
      'Target organizations running member portals, resource hubs, booking operations, or multi-step workflows',
    ],
    queryTemplates: [
      '{industry} {location} member portal OR resource hub OR client dashboard contact',
      '{orgType} {location} workflow automation OR CRM integration OR booking portal',
    ],
    opportunitySignals: [SIGNALS.legacyOrWeakWeb, SIGNALS.apiIntegrations, SIGNALS.newProductLaunch],
    exclusionCriteria: ['template marketplaces', 'wordpress theme lists'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Built GDGOC Unilorin Resource Hub and Google Sheets-backed directory workflows'],
    scoringWeights: {
      orgFit: 20,
      serviceRelevance: 25,
      opportunityEvidence: 28,
      decisionMakerRelevance: 15,
      contactConfidence: 12,
    },
  },
  {
    id: 'eng_web3_p2p',
    name: 'Web3 & Peer-to-Peer Application Prototypes',
    categoryId: 'software_engineering',
    categoryName: 'Software Engineering & Development',
    description:
      'Decentralized web frontends, peer-to-peer messaging prototypes, and Web3 developer showcase applications.',
    deliverables: ['P2P messaging or Web3 web prototype', 'Protocol SDK integration', 'Technical demo & walkthrough'],
    idealCustomerProfile:
      'Web3 protocols, decentralized infrastructure teams, and ecosystem grant programmes seeking working developer demos.',
    targetOrgTypes: ['web3_protocol', 'open_source', 'devtools_api', 'startup'],
    relevantIndustries: ['Web3 Infrastructure', 'Decentralized Messaging', 'Blockchain Tooling', 'Open Protocols'],
    decisionMakerRoles: [
      'Head of Developer Relations',
      'Ecosystem Lead',
      'CTO',
      'Product Manager',
      'Protocol Lead',
      'Grants Lead',
    ],
    discoveryStrategies: ['Search Web3/P2P protocols running developer ecosystems, grants, or SDK showcases'],
    queryTemplates: [
      'web3 decentralized protocol developer ecosystem grants {location}',
      '{industry} peer-to-peer SDK protocol developer docs contact',
    ],
    opportunitySignals: [SIGNALS.web3OrP2P, SIGNALS.apiOrSdkSurface, SIGNALS.developerAdoptionPush],
    exclusionCriteria: ['token price trackers', 'crypto casino', 'airdrop spam'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Built decentralized P2P messaging apps and technical showcases using the Waku / Logos stack'],
    scoringWeights: {
      orgFit: 20,
      serviceRelevance: 25,
      opportunityEvidence: 28,
      decisionMakerRelevance: 15,
      contactConfidence: 12,
    },
  },

  // Category B: Developer Relations & Advocacy
  {
    id: 'devrel_strategy_advocacy',
    name: 'Developer Relations Strategy & Advocacy',
    categoryId: 'developer_relations',
    categoryName: 'Developer Relations & Advocacy',
    description:
      'End-to-end DevRel strategy, developer advocacy, ecosystem evangelism, and technical product education.',
    deliverables: ['DevRel programme roadmap', 'Technical advocacy campaigns & talks', 'Developer feedback loops'],
    idealCustomerProfile:
      'API providers, developer-tool startups, cloud infrastructure companies, and Web3 protocols growing external developer adoption.',
    targetOrgTypes: ['devtools_api', 'cloud_infra', 'web3_protocol', 'open_source', 'saas', 'startup'],
    relevantIndustries: ['Developer Tools', 'API Platforms', 'Cloud Infrastructure', 'AI/ML APIs', 'Web3 Protocols'],
    decisionMakerRoles: [
      'Head of Developer Relations',
      'Developer Advocacy Lead',
      'Developer Experience Lead',
      'Head of Growth',
      'VP Marketing',
      'Product Marketing Director',
      'CTO',
    ],
    discoveryStrategies: ['Discover API-first, SDK, cloud, and open-source products scaling external developer adoption'],
    queryTemplates: [
      '{industry} developer platform "API" "SDK" "pricing" OR "docs" -agency {location}',
      '{orgType} "developer relations" OR "developer advocate" product team {location}',
    ],
    opportunitySignals: [SIGNALS.apiOrSdkSurface, SIGNALS.developerAdoptionPush, SIGNALS.docsAndTutorialsNeeded],
    exclusionCriteria: ['generic marketing agencies', 'devrel agency', 'developer relations agency', 'fractional devrel'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: [
      'Active Developer Advocate experienced in community activation, technical workshops, and ecosystem growth',
    ],
    scoringWeights: {
      orgFit: 22,
      serviceRelevance: 28,
      opportunityEvidence: 25,
      decisionMakerRelevance: 15,
      contactConfidence: 10,
    },
  },
  {
    id: 'devrel_onboarding_dx',
    name: 'Developer Onboarding, DX & Adoption Programmes',
    categoryId: 'developer_relations',
    categoryName: 'Developer Relations & Advocacy',
    description:
      'Friction audits, quickstart onboarding flows, developer feedback programmes, and product adoption campaigns.',
    deliverables: [
      'Developer onboarding & DX audit',
      'Sample apps & starter templates',
      'Feedback & adoption metrics playbook',
    ],
    idealCustomerProfile:
      'SaaS businesses targeting developers, API platforms, and infrastructure startups launching new SDKs.',
    targetOrgTypes: ['devtools_api', 'cloud_infra', 'saas', 'open_source', 'web3_protocol'],
    relevantIndustries: ['API Infrastructure', 'DevTools', 'Fintech APIs', 'Data & AI Platforms', 'Cloud Services'],
    decisionMakerRoles: [
      'Developer Experience Lead',
      'Head of Developer Relations',
      'Product Marketing Director',
      'Head of Product',
      'CTO',
    ],
    discoveryStrategies: ['Identify developer platforms launching v2 APIs, SDKs, sandboxes, or self-serve onboarding'],
    queryTemplates: [
      '{industry} "API" "SDK" "quickstart" "pricing" -agency {location}',
      '{orgType} developer platform "developers" "sandbox" "contact" {location}',
    ],
    opportunitySignals: [SIGNALS.apiOrSdkSurface, SIGNALS.newProductLaunch, SIGNALS.developerAdoptionPush],
    exclusionCriteria: ['job boards', 'news aggregators', 'devrel agency'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Combines engineering implementation with DevRel onboarding clarity'],
    scoringWeights: {
      orgFit: 22,
      serviceRelevance: 28,
      opportunityEvidence: 25,
      decisionMakerRelevance: 15,
      contactConfidence: 10,
    },
  },

  // Category C: Technical Documentation & Content
  {
    id: 'content_docs_api',
    name: 'Technical & API Documentation',
    categoryId: 'technical_content',
    categoryName: 'Technical Documentation & Content',
    description:
      'Clear API references, architecture docs, SDK integration guides, and developer onboarding documentation.',
    deliverables: [
      'API & SDK documentation suites',
      'Developer onboarding & quickstart guides',
      'Sample code & reference walkthroughs',
    ],
    idealCustomerProfile:
      'API companies, open-source projects, SaaS platforms, and infrastructure startups with complex technical products.',
    targetOrgTypes: ['devtools_api', 'open_source', 'cloud_infra', 'saas', 'web3_protocol'],
    relevantIndustries: ['Developer Tools', 'Fintech APIs', 'Cloud & DevOps', 'Open Source Software', 'B2B SaaS'],
    decisionMakerRoles: [
      'Head of Content',
      'Technical Content Manager',
      'Developer Relations Lead',
      'Developer Experience Lead',
      'CTO',
      'Marketing Director',
    ],
    discoveryStrategies: ['Find software companies maintaining public developer docs, API references, or SDK portals'],
    queryTemplates: [
      '{industry} "API reference" OR "developer portal" SaaS platform -agency {location}',
      '{orgType} "SDK" "documentation" "pricing" OR "developers" {location}',
    ],
    opportunitySignals: [SIGNALS.apiOrSdkSurface, SIGNALS.docsAndTutorialsNeeded, SIGNALS.newProductLaunch],
    exclusionCriteria: [
      'generic copywriting agencies',
      'content farms',
      'documentation agency',
      'technical writing agency',
    ],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: [
      'Published clear technical explainers on decentralized messaging, React Router workflows, and developer setups',
    ],
    scoringWeights: {
      orgFit: 20,
      serviceRelevance: 28,
      opportunityEvidence: 27,
      decisionMakerRelevance: 13,
      contactConfidence: 12,
    },
  },
  {
    id: 'content_tutorials_video',
    name: 'Developer Tutorials, Technical Articles & Video Walkthroughs',
    categoryId: 'technical_content',
    categoryName: 'Technical Documentation & Content',
    description:
      'Hands-on developer tutorials, engineering blog articles, product walkthroughs, and technical video content.',
    deliverables: [
      'Step-by-step developer tutorials',
      'Engineering blog posts & case studies',
      'Technical video demos & walkthroughs',
    ],
    idealCustomerProfile:
      'Developer-tool companies, SaaS teams, open-source ecosystems, and technical YouTube/media initiatives.',
    targetOrgTypes: ['devtools_api', 'saas', 'open_source', 'web3_protocol', 'creator_media'],
    relevantIndustries: ['Developer Tools', 'AI Platforms', 'Web3', 'Cloud SaaS', 'Developer Education'],
    decisionMakerRoles: [
      'Head of Content',
      'Technical Content Manager',
      'Developer Relations Lead',
      'Developer Education Lead',
      'Product Marketing Director',
    ],
    discoveryStrategies: [
      'Locate developer tools, SaaS products, and technical creator platforms publishing tutorials, changelogs, or product demos',
    ],
    queryTemplates: [
      '{industry} developer platform "changelog" OR "quickstart" OR "SDK" -agency {location}',
      '{orgType} developer tools "docs" "tutorials" "pricing" {location}',
    ],
    opportunitySignals: [SIGNALS.docsAndTutorialsNeeded, SIGNALS.apiOrSdkSurface, SIGNALS.developerAdoptionPush],
    exclusionCriteria: ['SEO link farms', 'scraped tutorial sites', 'content marketing agency'],
    preferredAdapters: ['tavily', 'duckduckgo', 'youtube', 'public_website'],
    preferredCategories: ['businesses', 'creators'],
    portfolioProofPoints: [
      'Authored developer-facing tutorials covering Logos/Waku messaging and modern frontend integrations',
    ],
    scoringWeights: {
      orgFit: 20,
      serviceRelevance: 28,
      opportunityEvidence: 27,
      decisionMakerRelevance: 13,
      contactConfidence: 12,
    },
  },

  // Category D: Developer Education, Training & Speaking
  {
    id: 'edu_workshops_training',
    name: 'Technical Workshops, Developer Training & Bootcamps',
    categoryId: 'developer_education',
    categoryName: 'Developer Education, Training & Speaking',
    description:
      'Hands-on technical workshops, practical developer training programmes, mentorship cohorts, and university tech sessions.',
    deliverables: [
      'Live technical workshop curriculum',
      'Hands-on coding labs & starter repos',
      'Developer cohort mentorship & training',
    ],
    idealCustomerProfile:
      'Universities, coding bootcamps, NGOs, educational foundations, tech hubs, communities, and corporate L&D teams.',
    targetOrgTypes: [
      'university_edu',
      'ngo_foundation',
      'accelerator_hub',
      'tech_community',
      'enterprise_corp',
      'tech_company',
      'public_sector',
    ],
    relevantIndustries: [
      'Higher Education',
      'Developer Bootcamps',
      'NGO Digital Skills',
      'Tech Hubs',
      'Corporate L&D',
    ],
    decisionMakerRoles: [
      'Programme Director',
      'Training Manager',
      'Learning and Development Lead',
      'University Department Head',
      'Community Lead',
      'Partnership Manager',
    ],
    discoveryStrategies: [
      'Discover universities, fellowships, digital skills foundations, coding bootcamps, corporate L&D teams, and innovation hubs',
    ],
    queryTemplates: [
      '{industry} developer training OR coding bootcamp OR technical workshop {location}',
      'university OR foundation OR tech hub fellowship training cohort {location} contact',
    ],
    opportunitySignals: [SIGNALS.workshopOrSpeakerCall, SIGNALS.hackathonOrCampus, SIGNALS.communityGrowthPush],
    exclusionCriteria: ['course aggregator marketplaces', 'unverified affiliate blogs', 'udemy coupon'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website', 'public_directory'],
    preferredCategories: ['businesses', 'individuals'],
    portfolioProofPoints: [
      'Led hands-on university & community training sessions, GDGOC mentorship, and workshop curricula',
    ],
    scoringWeights: {
      orgFit: 22,
      serviceRelevance: 23,
      opportunityEvidence: 28,
      decisionMakerRelevance: 15,
      contactConfidence: 12,
    },
  },
  {
    id: 'edu_speaking_keynotes',
    name: 'Conference Speaking, Keynotes & Technical Presentations',
    categoryId: 'developer_education',
    categoryName: 'Developer Education, Training & Speaking',
    description:
      'Conference talks, keynotes, technical presentations, and live product/architecture sessions for developer audiences.',
    deliverables: [
      'Conference keynote or technical talk',
      'Live coding demo & slide deck',
      'Post-event community engagement',
    ],
    idealCustomerProfile:
      'Tech conferences, developer summits, event organizers, universities, communities, and ecosystem roadshows.',
    targetOrgTypes: [
      'conference_event',
      'tech_community',
      'university_edu',
      'web3_protocol',
      'devtools_api',
      'accelerator_hub',
    ],
    relevantIndustries: [
      'Tech Conferences',
      'Developer Summits',
      'Web3 Ecosystems',
      'Software Engineering Events',
    ],
    decisionMakerRoles: [
      'Conference Organizer',
      'Event Director',
      'Programme Director',
      'Community Lead',
      'Partnership Manager',
    ],
    discoveryStrategies: ['Find tech conferences, regional developer summits, CFPs, and community speaker series'],
    queryTemplates: [
      'tech conference OR developer summit {location} "speakers" OR "call for speakers" contact',
      '{industry} developer conference {location} programme organizer email',
    ],
    opportunitySignals: [SIGNALS.workshopOrSpeakerCall, SIGNALS.hackathonOrCampus, SIGNALS.developerAdoptionPush],
    exclusionCriteria: ['ticket reseller spam', 'past dead event archives without contact'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website', 'public_directory'],
    preferredCategories: ['businesses', 'individuals'],
    portfolioProofPoints: [
      'Experienced conference speaker and community organizer (including DevFest Ilorin & university developer summits)',
    ],
    scoringWeights: {
      orgFit: 22,
      serviceRelevance: 23,
      opportunityEvidence: 28,
      decisionMakerRelevance: 15,
      contactConfidence: 12,
    },
  },

  // Category E: Community Building & Management
  {
    id: 'comm_strategy_management',
    name: 'Developer Community Strategy, Growth & Management',
    categoryId: 'community_building',
    categoryName: 'Community Building & Management',
    description:
      'Community strategy, daily operations, member retention, ambassador programmes, and regional chapter activation.',
    deliverables: [
      'Community growth & retention playbook',
      'Ambassador/advocate programme design',
      'Community events & feedback cadence',
    ],
    idealCustomerProfile:
      'Developer-tool startups, SaaS/creator platforms, Web3 protocols, open-source foundations, and membership networks scaling communities.',
    targetOrgTypes: [
      'tech_community',
      'devtools_api',
      'web3_protocol',
      'open_source',
      'accelerator_hub',
      'saas',
      'creator_media',
    ],
    relevantIndustries: [
      'Developer Ecosystems',
      'Web3 Communities',
      'Open Source',
      'Tech Hubs',
      'Creator Memberships',
    ],
    decisionMakerRoles: [
      'Head of Community',
      'Community Lead',
      'Community Manager',
      'Developer Ecosystem Manager',
      'Head of Developer Relations',
      'Partnerships Lead',
    ],
    discoveryStrategies: ['Identify ecosystems running ambassador cohorts, regional chapters, or membership hubs'],
    queryTemplates: [
      '{industry} community ambassador programme OR chapter launch {location} -agency',
      '{orgType} "community manager" OR "ecosystem lead" {location} contact',
    ],
    opportunitySignals: [SIGNALS.communityGrowthPush, SIGNALS.developerAdoptionPush, SIGNALS.hackathonOrCampus],
    exclusionCriteria: ['reddit/quora threads', 'social media aggregators', 'community management agency'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website', 'youtube'],
    preferredCategories: ['businesses', 'creators'],
    portfolioProofPoints: ['Built and scaled local developer communities including GDGOC Unilorin & DevFest Ilorin'],
    scoringWeights: {
      orgFit: 22,
      serviceRelevance: 23,
      opportunityEvidence: 28,
      decisionMakerRelevance: 15,
      contactConfidence: 12,
    },
  },
  {
    id: 'comm_university_campus',
    name: 'University Tech Communities, Campus Programmes & Resource Hubs',
    categoryId: 'community_building',
    categoryName: 'Community Building & Management',
    description:
      'Campus ambassador activation, student developer chapters, educational partnerships, and custom community resource hubs.',
    deliverables: [
      'Campus programme structure & partnerships',
      'Community resource platform',
      'Student mentorship & workshop series',
    ],
    idealCustomerProfile:
      'Technology companies running campus outreach, educational foundations, student hubs, and developer ecosystems.',
    targetOrgTypes: ['university_edu', 'tech_community', 'ngo_foundation', 'devtools_api', 'web3_protocol'],
    relevantIndustries: ['Campus Tech Ecosystems', 'Developer Education', 'NGO Tech Programmes', 'Developer Platforms'],
    decisionMakerRoles: [
      'Programme Manager',
      'Community Lead',
      'University Department Head',
      'Developer Ecosystem Manager',
      'Partnerships Lead',
    ],
    discoveryStrategies: [
      'Search campus developer programmes, regional tech hubs, and student-focused ecosystem initiatives',
    ],
    queryTemplates: [
      'campus ambassador OR university developer programme {location}',
      'tech hub OR foundation youth developer programme {location} contact',
    ],
    opportunitySignals: [SIGNALS.hackathonOrCampus, SIGNALS.communityGrowthPush, SIGNALS.workshopOrSpeakerCall],
    exclusionCriteria: ['generic scholarship spam sites', 'community management agency'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: [
      'Led GDGOC Unilorin community initiatives and engineered the GDGOC Unilorin Resource Hub',
    ],
    scoringWeights: {
      orgFit: 22,
      serviceRelevance: 23,
      opportunityEvidence: 28,
      decisionMakerRelevance: 15,
      contactConfidence: 12,
    },
  },

  // Category F: Events, Hackathons & Ecosystem Programmes
  {
    id: 'events_hackathons_ecosystem',
    name: 'Hackathons, Developer Events & Ecosystem Programmes',
    categoryId: 'events_hackathons',
    categoryName: 'Events, Hackathons & Ecosystem Programmes',
    description:
      'Hackathon planning & execution, developer meetups, technical programming, ecosystem campaigns, and event partnerships.',
    deliverables: [
      'Hackathon track & challenge design',
      'Technical mentoring & judging ops',
      'Developer event programming & partner coordination',
    ],
    idealCustomerProfile:
      'Web3 ecosystems, developer-tool companies, accelerators, VCs, public-sector innovation programmes, and conference organizers.',
    targetOrgTypes: [
      'conference_event',
      'web3_protocol',
      'accelerator_hub',
      'vc_investor',
      'devtools_api',
      'tech_community',
      'university_edu',
      'public_sector',
    ],
    relevantIndustries: ['Hackathons & Buildathons', 'Tech Events', 'Web3 Ecosystems', 'Startup Accelerators'],
    decisionMakerRoles: [
      'Event Director',
      'Head of Events',
      'Hackathon Lead',
      'Ecosystem Lead',
      'Partnerships Manager',
      'Developer Marketing Lead',
    ],
    discoveryStrategies: [
      'Find hackathon organizers, ecosystem grant teams, accelerators, VCs, and annual developer summits',
    ],
    queryTemplates: [
      'hackathon OR buildathon {location} {industry} organizer sponsor contact',
      'developer ecosystem event OR demo day OR tech summit {location} partnerships contact',
    ],
    opportunitySignals: [SIGNALS.hackathonOrCampus, SIGNALS.workshopOrSpeakerCall, SIGNALS.developerAdoptionPush],
    exclusionCriteria: ['expired event ticket sites', 'ticket reseller', 'event management agency'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Organized and supported developer events & DevFest Ilorin community programming'],
    scoringWeights: {
      orgFit: 20,
      serviceRelevance: 22,
      opportunityEvidence: 33,
      decisionMakerRelevance: 13,
      contactConfidence: 12,
    },
  },

  // Category G: Technical Consulting & Advisory
  {
    id: 'consult_dx_docs_architecture',
    name: 'Technical Product, DX, Docs & Ecosystem Advisory',
    categoryId: 'technical_consulting',
    categoryName: 'Technical Consulting & Advisory',
    description:
      'Product planning, technical architecture reviews, developer experience & onboarding audits, documentation audits, and community strategy consulting.',
    deliverables: [
      'DX & developer onboarding audit',
      'Technical documentation & adoption review',
      'Product architecture & ecosystem action plan',
    ],
    idealCustomerProfile:
      'Startups, SaaS teams, SMEs, agencies, solo founders, API companies, NGOs, and Web3 protocols seeking senior guidance before scaling.',
    targetOrgTypes: [
      'startup',
      'saas',
      'devtools_api',
      'web3_protocol',
      'sme_business',
      'agency_consultancy',
      'individual_founder',
      'ngo_foundation',
      'enterprise_corp',
    ],
    relevantIndustries: ['B2B SaaS', 'Developer Tools', 'Web3', 'Tech Startups', 'Digital Nonprofits', 'SME Digital'],
    decisionMakerRoles: [
      'CTO',
      'VP Engineering',
      'Head of Product',
      'Head of Developer Relations',
      'Founder',
      'Operations Director',
    ],
    discoveryStrategies: [
      'Identify growing organizations or founders navigating platform migrations, DX friction, or multi-team scaling',
    ],
    queryTemplates: [
      '{industry} {location} scaling platform migration OR architecture roadmap contact',
      '{orgType} {location} product launch OR onboarding audit OR fractional CTO',
    ],
    opportunitySignals: [
      SIGNALS.advisoryAndMigrationNeed,
      SIGNALS.newProductLaunch,
      SIGNALS.apiOrSdkSurface,
      SIGNALS.hiringOrScaling,
    ],
    exclusionCriteria: ['staffing agencies', 'directories', 'recruitment agency'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website', 'public_directory'],
    preferredCategories: ['businesses', 'individuals'],
    portfolioProofPoints: ['Bridges full-stack engineering execution with DevRel, technical documentation, and ecosystem growth'],
    scoringWeights: {
      orgFit: 20,
      serviceRelevance: 25,
      opportunityEvidence: 25,
      decisionMakerRelevance: 18,
      contactConfidence: 12,
    },
  },
];

export const createCustomServiceSchema = z.object({
  serviceId: z.string().trim().max(120).optional(),
  name: z.string().trim().min(2, 'Service name must be at least 2 characters.').max(140),
  categoryId: z.string().trim().max(80).optional().default('custom_services'),
  categoryName: z.string().trim().max(100).optional().default('Custom Services'),
  description: z.string().trim().min(5, 'Enter a short service description.').max(800),
  deliverables: z
    .union([z.array(z.string().trim().min(1).max(160)), z.string().trim()])
    .optional()
    .default([])
    .transform((v) =>
      Array.isArray(v)
        ? v.filter(Boolean).slice(0, 12)
        : v.split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 12)
    ),
  idealCustomerProfile: z.string().trim().max(600).optional().default(''),
  targetOrgTypes: z
    .union([z.array(z.string().trim().min(1).max(80)), z.string().trim()])
    .optional()
    .default([])
    .transform((v) =>
      Array.isArray(v)
        ? v.filter(Boolean).slice(0, 14)
        : v.split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 14)
    ),
  relevantIndustries: z
    .union([z.array(z.string().trim().min(1).max(80)), z.string().trim()])
    .optional()
    .default([])
    .transform((v) =>
      Array.isArray(v)
        ? v.filter(Boolean).slice(0, 12)
        : v.split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 12)
    ),
  decisionMakerRoles: z
    .union([z.array(z.string().trim().min(1).max(80)), z.string().trim()])
    .optional()
    .default([])
    .transform((v) =>
      Array.isArray(v)
        ? v.filter(Boolean).slice(0, 12)
        : v.split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 12)
    ),
  opportunitySignals: z
    .union([z.array(z.string().trim().min(1).max(120)), z.string().trim()])
    .optional()
    .default([])
    .transform((v) =>
      Array.isArray(v)
        ? v.filter(Boolean).slice(0, 12)
        : v.split(/[;\n|]+/).map((s) => s.trim()).filter(Boolean).slice(0, 12)
    ),
  exclusionCriteria: z
    .union([z.array(z.string().trim().min(1).max(120)), z.string().trim()])
    .optional()
    .default([])
    .transform((v) =>
      Array.isArray(v)
        ? v.filter(Boolean).slice(0, 12)
        : v.split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 12)
    ),
  queryTemplates: z
    .union([z.array(z.string().trim().min(1).max(200)), z.string().trim()])
    .optional()
    .default([])
    .transform((v) =>
      Array.isArray(v)
        ? v.filter(Boolean).slice(0, 8)
        : v.split(/[\n;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 8)
    ),
});

export type CustomServiceInput = z.input<typeof createCustomServiceSchema>;

/* -------------------------------------------------------------------------- */
/*  Category H (Custom Services) Deterministic Blueprint Derivation           */
/* -------------------------------------------------------------------------- */

const CUSTOM_STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'your',
  'our',
  'their',
  'help',
  'helping',
  'service',
  'services',
  'custom',
  'build',
  'building',
  'create',
  'creating',
  'setup',
  'using',
  'into',
  'more',
  'better',
  'who',
  'need',
  'want',
  'also',
  'have',
  'are',
  'can',
  'will',
]);

function extractCustomContentTokens(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 3 && !CUSTOM_STOP_WORDS.has(w))
    )
  );
}

export interface DerivedCustomServiceBlueprint {
  idealCustomerProfile: string;
  targetOrgTypes: string[];
  relevantIndustries: string[];
  decisionMakerRoles: string[];
  opportunitySignals: ServiceSignalDefinition[];
  exclusionCriteria: string[];
  queryTemplates: string[];
  preferredCategories: DiscoveryCategory[];
  preferredAdapters: ResearchServiceDefinition['preferredAdapters'];
  scoringWeights: ServiceScoringWeights;
}

export function deriveCustomServiceBlueprint(input: {
  name: string;
  description: string;
  deliverables?: string[];
  idealCustomerProfile?: string;
  targetOrgTypes?: string[];
  relevantIndustries?: string[];
  decisionMakerRoles?: string[];
  opportunitySignals?: string[];
  exclusionCriteria?: string[];
  queryTemplates?: string[];
}): DerivedCustomServiceBlueprint {
  const combinedText = [
    input.name,
    input.description,
    input.idealCustomerProfile || '',
    ...(input.deliverables || []),
  ]
    .join(' ')
    .toLowerCase();

  // 1. Infer buyer/prospect categories across the expanded 19-type universe
  let targetOrgTypes = (input.targetOrgTypes || []).filter(Boolean);
  if (targetOrgTypes.length === 0) {
    const inferred = new Set<string>();
    for (const opt of ORGANIZATION_TYPE_OPTIONS) {
      if (opt.keywords.some((kw) => textMatchesOrgKeyword(combinedText, kw))) {
        inferred.add(opt.id);
      }
    }
    if (/\b(youtuber|youtube|creator|influencer|podcast|newsletter|streamer|artist)\b/.test(combinedText)) {
      inferred.add('creator_media');
      inferred.add('individual_founder');
    }
    if (/\b(founder|solo|freelancer|consultant|coach|speaker|author|personal brand)\b/.test(combinedText)) {
      inferred.add('individual_founder');
    }
    if (/\b(shopify|ecommerce|store|clinic|restaurant|local business|real estate|smb|sme)\b/.test(combinedText)) {
      inferred.add('sme_business');
    }
    if (/\b(agency|studio|consultancy)\b/.test(combinedText)) {
      inferred.add('agency_consultancy');
    }
    if (/\b(saas|software|app|platform|web app)\b/.test(combinedText)) {
      inferred.add('saas');
      inferred.add('startup');
    }
    if (/\b(ngo|nonprofit|non-profit|foundation|charity)\b/.test(combinedText)) {
      inferred.add('ngo_foundation');
    }
    if (/\b(university|school|student|bootcamp|course|training)\b/.test(combinedText)) {
      inferred.add('university_edu');
    }
    if (/\b(event|conference|hackathon|summit|meetup)\b/.test(combinedText)) {
      inferred.add('conference_event');
    }
    if (/\b(government|public sector|civic|municipal)\b/.test(combinedText)) {
      inferred.add('public_sector');
    }
    targetOrgTypes =
      inferred.size > 0
        ? Array.from(inferred).slice(0, 6)
        : ['startup', 'sme_business', 'individual_founder'];
  }

  // 2. Infer preferred discovery categories & adapters
  const preferredCategoriesSet = new Set<DiscoveryCategory>(['businesses']);
  if (targetOrgTypes.includes('creator_media')) preferredCategoriesSet.add('creators');
  if (targetOrgTypes.includes('individual_founder')) preferredCategoriesSet.add('individuals');
  const preferredCategories = Array.from(preferredCategoriesSet);
  const preferredAdapters: ResearchServiceDefinition['preferredAdapters'] = [
    'tavily',
    'duckduckgo',
    'public_website',
    ...(preferredCategories.includes('creators') ? (['youtube'] as const) : []),
    ...(preferredCategories.includes('individuals') ? (['public_directory'] as const) : []),
  ];

  // 3. Infer relevant industries
  const coreTokens = extractCustomContentTokens(`${input.name} ${input.description}`);
  const relevantIndustries =
    input.relevantIndustries && input.relevantIndustries.length > 0
      ? input.relevantIndustries
      : Array.from(
          new Set([
            ...targetOrgTypes.slice(0, 3).map(resolveOrgTypeLabel),
            ...coreTokens.slice(0, 4).map((t) => t.charAt(0).toUpperCase() + t.slice(1)),
          ])
        ).slice(0, 6);

  // 4. Infer buyer decision-maker roles
  let decisionMakerRoles = (input.decisionMakerRoles || []).filter(Boolean);
  if (decisionMakerRoles.length === 0) {
    const roles = new Set<string>();
    if (targetOrgTypes.includes('creator_media')) {
      roles.add('Creator');
      roles.add('Channel Owner');
      roles.add('Producer');
    }
    if (targetOrgTypes.includes('individual_founder')) {
      roles.add('Founder');
      roles.add('Owner');
      roles.add('Consultant');
    }
    if (targetOrgTypes.includes('sme_business') || targetOrgTypes.includes('agency_consultancy')) {
      roles.add('Founder');
      roles.add('Managing Director');
      roles.add('Operations Director');
    }
    if (targetOrgTypes.includes('saas') || targetOrgTypes.includes('startup') || targetOrgTypes.includes('tech_company')) {
      roles.add('Founder');
      roles.add('CTO');
      roles.add('Head of Product');
      roles.add('Marketing Director');
    }
    if (targetOrgTypes.includes('ngo_foundation') || targetOrgTypes.includes('university_edu')) {
      roles.add('Programme Director');
      roles.add('Executive Director');
    }
    if (targetOrgTypes.includes('conference_event')) {
      roles.add('Event Director');
      roles.add('Conference Organizer');
    }
    if (roles.size === 0) {
      roles.add('Founder');
      roles.add('Director');
      roles.add('Owner');
    }
    decisionMakerRoles = Array.from(roles).slice(0, 7);
  }

  // 5. Derive opportunity signals strictly from description & user overrides (NEVER force Technical Docs signals)
  let opportunitySignals: ServiceSignalDefinition[] = [];
  if (input.opportunitySignals && input.opportunitySignals.length > 0) {
    opportunitySignals = input.opportunitySignals.filter(Boolean).map((sig, idx) => ({
      id: `custom_sig_${idx}`,
      label: sig,
      description: `Custom opportunity signal: ${sig}`,
      patterns: extractCustomContentTokens(sig),
      weight: 16,
      whyTemplate: `Presence of "${sig}" directly indicates an active need aligned with ${input.name}.`,
    }));
  } else {
    const descClauses = [input.name, ...input.description.split(/[.;,\n]+/)]
      .map((s) => s.trim())
      .filter((s) => s.length >= 6);
    const seenSig = new Set<string>();
    for (let idx = 0; idx < descClauses.length && opportunitySignals.length < 3; idx += 1) {
      const clause = descClauses[idx];
      const pats = extractCustomContentTokens(clause).slice(0, 6);
      if (pats.length === 0) continue;
      const label = clause.charAt(0).toUpperCase() + clause.slice(1).slice(0, 88);
      if (seenSig.has(label.toLowerCase())) continue;
      seenSig.add(label.toLowerCase());
      opportunitySignals.push({
        id: `custom_derived_sig_${idx}`,
        label,
        description: `Evidence matching ${input.name}: ${clause}`,
        patterns: pats,
        weight: 16,
        whyTemplate: `Published activity referencing ${pats.slice(0, 3).join(', ')} shows plausible buyer demand for ${input.name}.`,
      });
    }
    if (opportunitySignals.length === 0) {
      opportunitySignals.push({
        id: 'custom_derived_sig_fallback',
        label: `Active initiative aligned with ${input.name}`,
        description: input.description,
        patterns: coreTokens.slice(0, 6),
        weight: 16,
        whyTemplate: `Published pages align directly with the target need of ${input.name}.`,
      });
    }
    // Add growth / contact / launch signal tailored to custom domain
    opportunitySignals.push({
      id: 'custom_growth_intent',
      label: 'Active launch, partnership, or business growth intent',
      description: 'Mentions of launch, partnerships, sponsor inquiries, expansion, or hiring.',
      patterns: ['launch', 'sponsor', 'partnership', 'growing', 'new', 'hiring', 'booking', 'collaborat'],
      weight: 13,
      whyTemplate: `Active launch or partnership initiatives indicate budget and readiness to engage for ${input.name}.`,
    });
  }

  // 6. Derive service-specific exclusions (competitor agencies selling the exact same custom service)
  const corePhrase = coreTokens.slice(0, 3).join(' ');
  const derivedExclusions = [
    ...(input.exclusionCriteria || []),
    ...(corePhrase ? [`${corePhrase} agency`, `${corePhrase} services`] : []),
    'job board',
    'directory listing',
  ];
  const exclusionCriteria = Array.from(new Set(derivedExclusions.map((e) => e.trim()).filter(Boolean))).slice(0, 8);

  // 7. Derive buyer-intent query templates
  const queryFocus = coreTokens.slice(0, 4).join(' ');
  const queryTemplates =
    input.queryTemplates && input.queryTemplates.length > 0
      ? input.queryTemplates
      : [
          `{orgType} ${queryFocus} {location} contact OR email -agency`.replace(/\s+/g, ' ').trim(),
          `{industry} ${coreTokens.slice(0, 3).join(' ')} {location} about OR sponsor OR partnerships`.replace(/\s+/g, ' ').trim(),
        ];

  const idealCustomerProfile =
    input.idealCustomerProfile?.trim() ||
    `${targetOrgTypes.slice(0, 3).map(resolveOrgTypeLabel).join(', ')} seeking ${input.name}: ${input.description}`.slice(0, 580);

  return {
    idealCustomerProfile,
    targetOrgTypes,
    relevantIndustries,
    decisionMakerRoles,
    opportunitySignals,
    exclusionCriteria,
    queryTemplates,
    preferredCategories,
    preferredAdapters,
    scoringWeights: {
      orgFit: 22,
      serviceRelevance: 26,
      opportunityEvidence: 27,
      decisionMakerRelevance: 13,
      contactConfidence: 12,
    },
  };
}

export function buildCatalogResponse(customServices: ResearchServiceDefinition[] = []) {
  const categories: ServiceCategoryMeta[] = [
    ...SERVICE_CATEGORIES,
    {
      id: 'custom_services',
      code: 'H',
      name: 'Custom Services',
      description:
        'User-defined custom services with automatically derived ICP, buyer categories, signals, exclusions, and scoring weights.',
      defaultOrgTypes: ['startup', 'saas', 'sme_business', 'individual_founder', 'creator_media'],
      defaultRoles: ['Founder', 'CTO', 'Head of Product', 'Programme Director', 'Creator'],
    },
  ];
  const normalizedCustom = customServices.map((cs) => ({
    ...cs,
    categoryId: cs.categoryId || 'custom_services',
    categoryName: cs.categoryName || 'Custom Services',
    isCustom: true,
  }));
  return {
    categories,
    services: [...DEFAULT_SERVICE_CATALOGUE, ...normalizedCustom],
    organizationTypes: ORGANIZATION_TYPE_OPTIONS.map(({ id, label }) => ({ id, label })),
    portfolioSummary: PORTFOLIO_CAPABILITIES_SUMMARY,
  };
}

export function customDocToServiceDefinition(doc: {
  serviceId?: string;
  _id?: unknown;
  name: string;
  categoryId?: string;
  categoryName?: string;
  description: string;
  deliverables?: string[];
  idealCustomerProfile?: string;
  targetOrgTypes?: string[];
  relevantIndustries?: string[];
  decisionMakerRoles?: string[];
  opportunitySignals?: string[];
  exclusionCriteria?: string[];
  queryTemplates?: string[];
}): ResearchServiceDefinition {
  const id =
    doc.serviceId ||
    `custom_${String(doc._id || doc.name.toLowerCase().replace(/[^a-z0-9]+/g, '_'))}`;

  const blueprint = deriveCustomServiceBlueprint({
    name: doc.name,
    description: doc.description,
    deliverables: doc.deliverables,
    idealCustomerProfile: doc.idealCustomerProfile,
    targetOrgTypes: doc.targetOrgTypes,
    relevantIndustries: doc.relevantIndustries,
    decisionMakerRoles: doc.decisionMakerRoles,
    opportunitySignals: doc.opportunitySignals,
    exclusionCriteria: doc.exclusionCriteria,
    queryTemplates: doc.queryTemplates,
  });

  return {
    id,
    name: doc.name,
    categoryId: doc.categoryId || 'custom_services',
    categoryName: doc.categoryName || 'Custom Services',
    description: doc.description,
    deliverables: doc.deliverables || [],
    idealCustomerProfile: blueprint.idealCustomerProfile,
    targetOrgTypes: blueprint.targetOrgTypes,
    relevantIndustries: blueprint.relevantIndustries,
    decisionMakerRoles: blueprint.decisionMakerRoles,
    discoveryStrategies: [`Custom buyer discovery for ${doc.name}`],
    queryTemplates: blueprint.queryTemplates,
    opportunitySignals: blueprint.opportunitySignals,
    exclusionCriteria: blueprint.exclusionCriteria,
    preferredAdapters: blueprint.preferredAdapters,
    preferredCategories: blueprint.preferredCategories,
    portfolioProofPoints: [],
    scoringWeights: blueprint.scoringWeights,
    isCustom: true,
  };
}

export function resolveServicesForJob(
  selectedServiceIds: string[] = [],
  customServices: ResearchServiceDefinition[] = []
): ResearchServiceDefinition[] {
  const byId = new Map<string, ResearchServiceDefinition>();
  for (const s of DEFAULT_SERVICE_CATALOGUE) {
    byId.set(s.id, s);
  }
  for (const cs of customServices) {
    byId.set(cs.id, { ...cs, isCustom: true });
  }

  const resolved: ResearchServiceDefinition[] = [];
  const seen = new Set<string>();
  for (const id of selectedServiceIds) {
    const svc = byId.get(id);
    if (svc && !seen.has(svc.id)) {
      seen.add(svc.id);
      resolved.push(svc);
    }
  }
  return resolved;
}

export function suggestRolesForServices(services: ResearchServiceDefinition[]): string[] {
  const roles = new Set<string>();
  for (const svc of services) {
    for (const r of svc.decisionMakerRoles) {
      roles.add(r);
    }
  }
  return Array.from(roles);
}

export function suggestOrgTypesForServices(services: ResearchServiceDefinition[]): string[] {
  const orgTypes = new Set<string>();
  for (const svc of services) {
    for (const ot of svc.targetOrgTypes) {
      orgTypes.add(ot);
    }
  }
  return Array.from(orgTypes);
}

export function suggestOpportunitySignalsForServices(
  services: ResearchServiceDefinition[]
): ServiceSignalDefinition[] {
  const map = new Map<string, ServiceSignalDefinition>();
  for (const svc of services) {
    for (const sig of svc.opportunitySignals) {
      if (!map.has(sig.id)) {
        map.set(sig.id, sig);
      }
    }
  }
  return Array.from(map.values());
}

export function resolveOrgTypeLabel(idOrLabel: string): string {
  const match = ORGANIZATION_TYPE_OPTIONS.find(
    (o) => o.id === idOrLabel || o.label.toLowerCase() === idOrLabel.toLowerCase()
  );
  return match ? match.label : idOrLabel;
}

export function buildServiceDrivenQueries(params: {
  services: ResearchServiceDefinition[];
  industry?: string;
  locations?: string[];
  targetOrgTypes?: string[];
  targetRoles?: string[];
  opportunitySignals?: string[];
  notes?: string;
  round?: number;
  executedQueries?: string[];
}): string[] {
  const {
    services,
    industry = '',
    locations = [],
    targetOrgTypes = [],
    targetRoles = [],
    opportunitySignals = [],
    notes = '',
    round = 0,
    executedQueries = [],
  } = params;

  const executedSet = new Set(executedQueries.map((q) => q.trim().toLowerCase()));
  const cleanLocations = locations
    .map((l) => l.trim())
    .filter((l) => l && l.toLowerCase() !== 'global');
  const locationCycle = cleanLocations.length > 0 ? cleanLocations : [''];
  const orgLabels = targetOrgTypes.map(resolveOrgTypeLabel).filter(Boolean);
  const roleCycle = targetRoles.length > 0 ? targetRoles : suggestRolesForServices(services);
  const queries: string[] = [];

  if (services.length === 0) {
    const loc = locationCycle[0];
    const rolesSnippet = roleCycle.slice(0, 3).join(' OR ');
    const focus = notes ? ` ${notes}` : '';
    const base = [
      `${industry} organizations ${loc ? `in ${loc}` : ''}${focus} official website`.trim(),
      `${industry} ${loc} ${rolesSnippet} contact email`.trim(),
      `${industry} ${loc} leadership team about contact`.trim(),
    ];
    return base.filter((q) => q && !executedSet.has(q.toLowerCase()));
  }

  for (let i = 0; i < services.length; i += 1) {
    const svc = services[i];
    const loc = locationCycle[(i + round) % locationCycle.length];
    const orgTerm =
      orgLabels[(i + round) % Math.max(1, orgLabels.length)] ||
      resolveOrgTypeLabel(svc.targetOrgTypes[(i + round) % Math.max(1, svc.targetOrgTypes.length)] || 'tech_company');
    const industryTerm =
      industry.trim() ||
      svc.relevantIndustries[(i + round) % Math.max(1, svc.relevantIndustries.length)] ||
      '';
    const roleTerm =
      roleCycle[(i + round) % Math.max(1, roleCycle.length)] ||
      svc.decisionMakerRoles[0] ||
      'Founder';
    const signalTerm =
      opportunitySignals[(i + round) % Math.max(1, opportunitySignals.length)] ||
      svc.opportunitySignals[(i + round) % Math.max(1, svc.opportunitySignals.length)]?.label ||
      '';

    const template = svc.queryTemplates[(round + i) % svc.queryTemplates.length];
    if (template) {
      const rendered = template
        .replace(/\{industry\}/g, industryTerm)
        .replace(/\{location\}/g, loc)
        .replace(/\{orgType\}/g, orgTerm)
        .replace(/\{role\}/g, roleTerm)
        .replace(/\s+/g, ' ')
        .trim();
      if (rendered && !executedSet.has(rendered.toLowerCase())) {
        queries.push(rendered);
      }
    }

    const secondaryIndustry =
      industry.trim() ||
      svc.relevantIndustries[(i + round + 1) % Math.max(1, svc.relevantIndustries.length)] ||
      '';
    const secondary = [
      secondaryIndustry || orgTerm,
      loc,
      signalTerm ? signalTerm.split(/[,;]/)[0]?.split(' ').slice(0, 4).join(' ') : roleTerm,
      'contact',
    ]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (secondary && !executedSet.has(secondary.toLowerCase())) {
      queries.push(secondary);
    }
  }

  if (notes.trim()) {
    const noteQuery = [
      industry || orgLabels[0] || services[0]?.name,
      locationCycle[0],
      notes.trim(),
      'official website',
    ]
      .filter(Boolean)
      .join(' ')
      .trim();
    if (noteQuery && !executedSet.has(noteQuery.toLowerCase())) {
      queries.push(noteQuery);
    }
  }

  return Array.from(new Set(queries)).slice(0, 12);
}

export interface DetectedCommercialSignal {
  signalId: string;
  label: string;
  evidenceSnippet: string;
  sourceUrl: string;
  matchedTerms: string[];
  sourceType: string;
  detectedDate: string;
  confidenceLevel: SignalConfidenceLevel;
  whyItIndicatesOpportunity: string;
}

export interface EvaluatedServiceOpportunity {
  serviceId: string;
  serviceName: string;
  categoryId: string;
  categoryName: string;
  qualificationStatus: 'qualified' | 'needs_review' | 'rejected';
  relationshipRole: ProspectRelationshipRole;
  fitScore: number;
  commercialScore: number;
  evidenceConfidenceScore: number;
  scoreBreakdown: ServiceOpportunityScoreBreakdown;
  fitReason: string;
  explanation: string;
  opportunitySignals: DetectedCommercialSignal[];
  matchedRoles: string[];
  priority: 'high' | 'medium' | 'low';
}

export interface OrganizationEvaluationSummary {
  qualificationStatus: 'qualified' | 'needs_review' | 'rejected';
  rejectionReason: string;
  prospectCategory: ProspectCategory;
  relationshipRole: ProspectRelationshipRole;
  primaryActivity: string;
  whyWorthApproaching: string;
  organizationTypes: string[];
  serviceOpportunities: EvaluatedServiceOpportunity[];
  overallRelevanceScore: number;
  summaryReason: string;
}

const HIGH_SPECIFICITY_ORG_KEYWORDS = new Set([
  'saas',
  'b2b software',
  'developer portal',
  'open-source',
  'open source',
  'nonprofit',
  'non-profit',
  'call for speakers',
  'peer-to-peer',
  'smart contract',
  'blockchain',
  'web3',
  'university',
  'bootcamp',
  'conference',
  'hackathon',
  'buildathon',
  'accelerator',
  'innovation hub',
  'youtube',
  'youtuber',
  'podcast',
  'podcaster',
  'substack',
  'devtools',
  'sdk',
  'marketing agency',
  'design agency',
  'creative studio',
  'venture capital',
  'government',
  'public sector',
  'clinic',
  'ecommerce',
  'e-commerce',
  'independent consultant',
  'solo founder',
]);

function escapeRegexLiteral(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textMatchesOrgKeyword(lowerText: string, kw: string): boolean {
  if (kw.length <= 4 || !kw.includes(' ')) {
    const re = new RegExp(`\\b${escapeRegexLiteral(kw)}\\b`, 'i');
    return re.test(lowerText);
  }
  return lowerText.includes(kw);
}

export function detectOrganizationTypes(text: string, configuredOrgTypes: string[] = []): string[] {
  const lower = text.toLowerCase();
  const scored: Array<{ id: string; score: number }> = [];

  for (const opt of ORGANIZATION_TYPE_OPTIONS) {
    const hits = opt.keywords.filter((kw) => textMatchesOrgKeyword(lower, kw));
    if (hits.length === 0) continue;
    const hasHighSpec = hits.some((kw) => HIGH_SPECIFICITY_ORG_KEYWORDS.has(kw));
    if (hits.length >= 2 || hasHighSpec) {
      scored.push({
        id: opt.id,
        score: hits.length + (hasHighSpec ? 1 : 0),
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const matched = new Set<string>(scored.slice(0, 5).map((s) => s.id));

  for (const customType of configuredOrgTypes) {
    const clean = customType.trim().toLowerCase();
    if (clean && !ORGANIZATION_TYPE_OPTIONS.some((o) => o.id === clean) && lower.includes(clean)) {
      matched.add(customType.trim());
    }
  }
  return Array.from(matched);
}

export function classifyProspectCategory(params: {
  domain: string;
  detectedOrgTypes: string[];
  identityText: string;
  hasChannelMeta?: boolean;
  discoveryCategory?: DiscoveryCategory;
}): ProspectCategory {
  const { domain, detectedOrgTypes, identityText, hasChannelMeta, discoveryCategory } = params;
  const lower = identityText.toLowerCase();

  if (
    hasChannelMeta ||
    /youtube\.com|youtu\.be|substack\.com/i.test(domain) ||
    (detectedOrgTypes.includes('creator_media') &&
      !detectedOrgTypes.includes('saas') &&
      !detectedOrgTypes.includes('devtools_api')) ||
    /\b(youtuber|youtube channel|content creator|podcast host|newsletter creator|patreon)\b/i.test(lower)
  ) {
    return 'creator';
  }

  if (
    detectedOrgTypes.includes('individual_founder') ||
    discoveryCategory === 'individuals' ||
    (/\b(independent consultant|freelancer|solo founder|personal website|keynote speaker|coach)\b/i.test(lower) &&
      !detectedOrgTypes.includes('enterprise_corp') &&
      !detectedOrgTypes.includes('saas'))
  ) {
    return 'individual';
  }

  return 'organization';
}

const HARD_NON_PROSPECT_PATTERNS = [
  /\b(list of top \d+|best \d+ agencies|directory listing|job board|compare pricing|wikipedia|news aggregator|coupon code)\b/i,
];

const EDITORIAL_LISTICLE_TITLE_RE =
  /\b(top\s+\d+|best\s+\d+|\d+\s+best|list\s+of\s+top|\d+\s+.*services\s+every\s+scaling|best\s+.*tools\s+for|why\s+every\s+.*needs)\b/i;

const COMPETITOR_TECHNICAL_DOCS_RE =
  /\b(technical documentation services|api documentation services|technical writing services|technical writing agency|documentation agency|documentation services lab|docs[- ]as[- ]a[- ]service|content marketing agency|b2b content agency|hire technical writers|request a free quote)\b/i;

const COMPETITOR_DEVREL_AGENCY_RE =
  /\b(devrel agency|developer relations agency|devrel[- ]as[- ]a[- ]service|developer marketing agency|fractional devrel|devrel consultancy)\b/i;

const COMPETITOR_SOFTWARE_AGENCY_RE =
  /\b(software development agency|custom software development company|web development agency|outsourcing company|staff augmentation|dedicated development team|hire our developers|it outsourcing)\b/i;

const COMPETITOR_COMMUNITY_AGENCY_RE =
  /\b(community management agency|community building agency|community[- ]as[- ]a[- ]service|we manage communities for brands)\b/i;

const COMPETITOR_EVENT_AGENCY_OR_RESELLER_RE =
  /\b(event management agency|ticket reseller|buy resale tickets|expired event archive|udemy coupon|course aggregator)\b/i;

const COMPETITOR_STAFFING_RE =
  /\b(it staffing agency|tech recruiting agency|staffing firm|placement agency|talent staffing)\b/i;

const NON_SOFTWARE_CONSTRUCTION_VERTICAL_RE =
  /\b(architects?|contractors?|construction|building permits?|cad drafting|blueprints?|real estate developers?|civil engineering|structural engineering)\b/i;

const GENUINE_SOFTWARE_API_CUE_RE =
  /\b(sdk|rest api|graphql|webhooks?|github|saas|open[- ]source|developer portal|cli|npm|pypi|api reference|api key|oauth)\b/i;

function isEditorialUrl(urlStr: string): boolean {
  return /\/(?:blog|blogs|posts?|articles?|news|insights|tag|category)\b/i.test(urlStr);
}

export function classifySignalSourceType(urlStr: string, hasChannelMeta = false): string {
  if (hasChannelMeta || /youtube\.com|youtu\.be|substack\.com/i.test(urlStr)) {
    return 'creator_channel';
  }
  const lower = urlStr.toLowerCase();
  if (/docs\.|\/(?:docs|documentation|developer|developers|api|sdk|reference)\b/.test(lower)) {
    return 'docs_portal';
  }
  if (/\/(?:careers|jobs|hiring|join-us|join)\b/.test(lower)) {
    return 'careers_page';
  }
  if (/\/(?:events?|hackathon|buildathon|summit|conference|cfp|workshops?|fellowship)\b/.test(lower)) {
    return 'events_page';
  }
  if (/\/(?:blog|blogs|news|changelog|releases?|posts?|articles?|insights|announcements?)\b/.test(lower)) {
    return 'announcement_blog';
  }
  if (/\/(?:product|platform|features|solutions|pricing|integrations|services)\b/.test(lower)) {
    return 'product_page';
  }
  if (urlStr) return 'company_homepage';
  return 'search_snippet';
}

function extractSentenceAround(text: string, term: string): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(term.toLowerCase());
  if (idx === -1) return '';
  const start = Math.max(0, text.lastIndexOf('.', idx - 1) + 1);
  const endPeriod = text.indexOf('.', idx + term.length);
  const end = endPeriod !== -1 ? Math.min(text.length, endPeriod + 1) : Math.min(text.length, idx + 150);
  return text.slice(start, end).replace(/\s+/g, ' ').trim().slice(0, 220);
}

function normalizeSignalTokens(label: string): string[] {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['and', 'the', 'for', 'with'].includes(w));
}

function isDuplicateUserSignal(userLabel: string, builtInSignals: ServiceSignalDefinition[]): boolean {
  const normUser = userLabel.toLowerCase().trim();
  const userTokens = normalizeSignalTokens(userLabel);
  for (const sig of builtInSignals) {
    const normSig = sig.label.toLowerCase().trim();
    if (normSig === normUser || normSig.includes(normUser) || normUser.includes(normSig)) {
      return true;
    }
    if (userTokens.length > 0) {
      const sigTokens = new Set(normalizeSignalTokens(sig.label));
      const overlap = userTokens.filter((t) => sigTokens.has(t)).length;
      if (overlap / userTokens.length >= 0.75) {
        return true;
      }
    }
  }
  return false;
}

function buildWhyIndicatesOpportunity(sig: ServiceSignalDefinition, svc: ResearchServiceDefinition): string {
  if (sig.whyTemplate) return sig.whyTemplate;
  return `Detected evidence of "${sig.label}" indicates realistic buyer demand for ${svc.name}.`;
}

function evaluateServiceCompetitorAndVertical(
  svc: ResearchServiceDefinition,
  ctx: {
    identityText: string;
    fullText: string;
    identityPagesCount: number;
    hasChannelMeta: boolean;
  }
): { excluded: boolean; reason: string } {
  const { identityText, fullText, identityPagesCount, hasChannelMeta } = ctx;
  const combinedCheck = `${identityText}\n${fullText}`;

  if (svc.categoryId === 'software_engineering') {
    if (COMPETITOR_SOFTWARE_AGENCY_RE.test(identityText)) {
      return {
        excluded: true,
        reason: 'Organization appears to be a software outsourcing or staff-augmentation agency rather than an end-client buyer.',
      };
    }
    if (svc.id === 'eng_web3_p2p' && COMPETITOR_DEVREL_AGENCY_RE.test(combinedCheck)) {
      return {
        excluded: true,
        reason: 'Organization is a competing DevRel vendor rather than a Web3 protocol buyer.',
      };
    }
  }

  if (svc.categoryId === 'developer_relations') {
    if (COMPETITOR_DEVREL_AGENCY_RE.test(combinedCheck) || COMPETITOR_TECHNICAL_DOCS_RE.test(combinedCheck)) {
      return {
        excluded: true,
        reason: 'Organization appears to be a competing DevRel or technical content agency rather than a product buyer.',
      };
    }
    if (!GENUINE_SOFTWARE_API_CUE_RE.test(identityText) && identityPagesCount > 0 && !hasChannelMeta) {
      return {
        excluded: true,
        reason: 'No developer-facing product, API, SDK, or open-source surface found on operating pages.',
      };
    }
  }

  if (svc.categoryId === 'technical_content') {
    if (COMPETITOR_TECHNICAL_DOCS_RE.test(combinedCheck) || COMPETITOR_DEVREL_AGENCY_RE.test(combinedCheck)) {
      return {
        excluded: true,
        reason: 'Organization appears to be a competing technical writing, DevRel, or documentation agency.',
      };
    }
    if (NON_SOFTWARE_CONSTRUCTION_VERTICAL_RE.test(identityText) && !GENUINE_SOFTWARE_API_CUE_RE.test(identityText)) {
      return {
        excluded: true,
        reason: 'Organization operates in construction/architecture rather than software or developer products.',
      };
    }
    if (!GENUINE_SOFTWARE_API_CUE_RE.test(identityText) && !hasChannelMeta && identityPagesCount > 0) {
      return {
        excluded: true,
        reason: 'No software, SaaS, API, or technical developer product confirmed on operating pages.',
      };
    }
  }

  if (svc.categoryId === 'developer_education') {
    if (COMPETITOR_EVENT_AGENCY_OR_RESELLER_RE.test(combinedCheck)) {
      return {
        excluded: true,
        reason: 'Candidate appears to be a course aggregator or ticket site rather than a training/event buyer.',
      };
    }
  }

  if (svc.categoryId === 'community_building') {
    if (COMPETITOR_COMMUNITY_AGENCY_RE.test(combinedCheck) || COMPETITOR_DEVREL_AGENCY_RE.test(combinedCheck)) {
      return {
        excluded: true,
        reason: 'Organization appears to be a competing community management or DevRel agency.',
      };
    }
  }

  if (svc.categoryId === 'events_hackathons') {
    if (COMPETITOR_EVENT_AGENCY_OR_RESELLER_RE.test(combinedCheck)) {
      return {
        excluded: true,
        reason: 'Candidate appears to be a ticket reseller or event logistics vendor rather than an event/ecosystem organizer.',
      };
    }
  }

  if (svc.categoryId === 'technical_consulting') {
    if (COMPETITOR_STAFFING_RE.test(identityText) || COMPETITOR_SOFTWARE_AGENCY_RE.test(identityText)) {
      return {
        excluded: true,
        reason: 'Organization appears to be a staffing or software outsourcing vendor rather than a consulting buyer.',
      };
    }
  }

  // Custom & generic service-specific exclusion terms
  const identityLower = identityText.toLowerCase();
  const fullLower = fullText.toLowerCase();
  const excludedBy = svc.exclusionCriteria.find(
    (ex) => ex.trim() && (identityLower.includes(ex.toLowerCase()) || fullLower.includes(ex.toLowerCase()))
  );
  if (excludedBy) {
    return {
      excluded: true,
      reason: `Matched exclusion rule "${excludedBy}" for ${svc.name}.`,
    };
  }

  return { excluded: false, reason: '' };
}

function classifyRelationshipRoleForService(params: {
  svc: ResearchServiceDefinition;
  detectedOrgTypes: string[];
  signals: DetectedCommercialSignal[];
  identityLower: string;
}): ProspectRelationshipRole {
  const { svc, detectedOrgTypes, signals, identityLower } = params;
  if (detectedOrgTypes.includes('vc_investor') || /\b(grants programme|ecosystem fund|venture fund)\b/.test(identityLower)) {
    return 'sponsor_funder';
  }
  if (
    svc.id === 'edu_speaking_keynotes' &&
    /\b(call for speakers|cfp|speaker application|conference organizer)\b/.test(
      `${identityLower} ${signals.map((s) => s.evidenceSnippet).join(' ').toLowerCase()}`
    )
  ) {
    return 'partner_collaborator';
  }
  if (
    svc.categoryId === 'events_hackathons' &&
    detectedOrgTypes.includes('conference_event') &&
    /\b(partner|community partner|track partner|co-host)\b/.test(identityLower)
  ) {
    return 'partner_collaborator';
  }
  return 'potential_buyer';
}

export function evaluateOrganizationServices(input: {
  company: string;
  domain: string;
  website: string;
  businessSummary: string;
  pages: Array<{ url: string; title: string; text: string; publishedDate?: string }>;
  snippet: string;
  searchSourceUrl: string;
  decisionMakers: Array<{ fullName: string; role: string; email?: string; linkedinUrl?: string }>;
  hasVerifiedOrPublishedEmail: boolean;
  hasAnyEmail: boolean;
  hasPhoneOrContactPage: boolean;
  crawledPagesCount: number;
  services: ResearchServiceDefinition[];
  targetOrgTypes?: string[];
  targetRoles?: string[];
  userOpportunitySignals?: string[];
  industry?: string;
  hasChannelMeta?: boolean;
  discoveryCategory?: DiscoveryCategory;
}): OrganizationEvaluationSummary {
  const primaryUrl = input.pages[0]?.url || input.website || input.searchSourceUrl || '';
  const identityPages = input.pages.filter((p) => !isEditorialUrl(p.url));
  const editorialPages = input.pages.filter((p) => isEditorialUrl(p.url));

  const identityCorpusSegments: Array<{ text: string; url: string; publishedDate?: string }> = [
    ...identityPages.map((p) => ({
      text: `${p.title}\n${p.text}`,
      url: p.url,
      publishedDate: p.publishedDate || '',
    })),
    ...(identityPages.length === 0 && input.snippet
      ? [{ text: `${input.company} ${input.snippet}`, url: input.searchSourceUrl || primaryUrl, publishedDate: '' }]
      : []),
  ];
  const allCorpusSegments: Array<{ text: string; url: string; publishedDate?: string }> = [
    ...identityPages.map((p) => ({
      text: `${p.title}\n${p.text}`,
      url: p.url,
      publishedDate: p.publishedDate || '',
    })),
    ...editorialPages.map((p) => ({
      text: `${p.title}\n${p.text}`,
      url: p.url,
      publishedDate: p.publishedDate || '',
    })),
    ...(input.snippet
      ? [{ text: `${input.company} ${input.snippet}`, url: input.searchSourceUrl || primaryUrl, publishedDate: '' }]
      : []),
  ];

  const identityText = [input.company, input.businessSummary, ...identityCorpusSegments.map((s) => s.text)].join('\n');
  const identityLower = identityText.toLowerCase();
  const fullText = [input.company, input.businessSummary, ...allCorpusSegments.map((s) => s.text)].join('\n');
  const fullLower = fullText.toLowerCase();

  // Hard exclusion checks (listicles / aggregators)
  for (const pat of HARD_NON_PROSPECT_PATTERNS) {
    if (pat.test(`${input.company} ${input.snippet}`) && input.crawledPagesCount <= 1 && !input.hasChannelMeta) {
      return {
        qualificationStatus: 'rejected',
        rejectionReason:
          'Candidate appears to be a directory, listicle, or aggregator rather than an operating organization or buyer.',
        prospectCategory: 'organization',
        relationshipRole: 'irrelevant',
        primaryActivity: input.businessSummary || input.snippet.slice(0, 180),
        whyWorthApproaching: '',
        organizationTypes: [],
        serviceOpportunities: [],
        overallRelevanceScore: 0,
        summaryReason: 'Rejected as directory/aggregator.',
      };
    }
  }

  // Reject pure editorial roundup / listicle hits when no operating identity pages back them
  const hitLooksListicle = EDITORIAL_LISTICLE_TITLE_RE.test(
    `${input.company} ${input.pages[0]?.title || ''} ${input.snippet}`
  );
  if (
    hitLooksListicle &&
    isEditorialUrl(input.searchSourceUrl || primaryUrl) &&
    identityPages.length === 0 &&
    !input.hasChannelMeta
  ) {
    return {
      qualificationStatus: 'rejected',
      rejectionReason: 'Search result is an editorial roundup or explanatory article rather than a buyer organization.',
      prospectCategory: 'organization',
      relationshipRole: 'irrelevant',
      primaryActivity: input.businessSummary || input.snippet.slice(0, 180),
      whyWorthApproaching: '',
      organizationTypes: [],
      serviceOpportunities: [],
      overallRelevanceScore: 0,
      summaryReason: 'Rejected as editorial listicle article.',
    };
  }

  const detectedOrgTypes = detectOrganizationTypes(identityText || fullText, input.targetOrgTypes);
  const prospectCategory = classifyProspectCategory({
    domain: input.domain,
    detectedOrgTypes,
    identityText,
    hasChannelMeta: input.hasChannelMeta,
    discoveryCategory: input.discoveryCategory,
  });

  const primaryActivity = (
    input.businessSummary ||
    input.pages.find((p) => !isEditorialUrl(p.url))?.text.split(/\n+/)[0] ||
    input.snippet ||
    ''
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);

  if (input.services.length === 0) {
    const hasContactOrPerson =
      input.hasVerifiedOrPublishedEmail || (input.decisionMakers.length > 0 && Boolean(input.businessSummary));
    return {
      qualificationStatus: hasContactOrPerson ? 'qualified' : 'needs_review',
      rejectionReason: '',
      prospectCategory,
      relationshipRole: 'potential_buyer',
      primaryActivity,
      whyWorthApproaching: primaryActivity ? `Active ${prospectCategory}: ${primaryActivity}` : '',
      organizationTypes: detectedOrgTypes,
      serviceOpportunities: [],
      overallRelevanceScore: 0,
      summaryReason: '',
    };
  }

  const opportunities: EvaluatedServiceOpportunity[] = [];
  let maxExclusionsTriggered = 0;
  let competitorRejectionReason = '';

  const identityOnlySignals = new Set(['api_sdk_surface', 'developer_adoption', 'web3_p2p', 'product_launch']);
  const isVerifiedCreatorChannel = Boolean(input.hasChannelMeta);

  for (const svc of input.services) {
    // 0. Service-specific competitor & vertical gate
    const guard = evaluateServiceCompetitorAndVertical(svc, {
      identityText,
      fullText,
      identityPagesCount: identityPages.length,
      hasChannelMeta: isVerifiedCreatorChannel,
    });
    if (guard.excluded) {
      maxExclusionsTriggered += 1;
      if (!competitorRejectionReason) competitorRejectionReason = guard.reason;
      continue;
    }

    const weights = svc.scoringWeights || {
      orgFit: 20,
      serviceRelevance: 25,
      opportunityEvidence: 28,
      decisionMakerRelevance: 15,
      contactConfidence: 12,
    };

    // 1. Org Fit (0..weights.orgFit)
    const orgOverlap = svc.targetOrgTypes.filter((ot) => detectedOrgTypes.includes(ot));
    const configuredOrgOverlap = (input.targetOrgTypes || []).filter((ot) => detectedOrgTypes.includes(ot));
    const categoryFitsIndividualOrCreator =
      (prospectCategory === 'creator' &&
        (svc.targetOrgTypes.includes('creator_media') || svc.preferredCategories.includes('creators'))) ||
      (prospectCategory === 'individual' &&
        (svc.targetOrgTypes.includes('individual_founder') || svc.preferredCategories.includes('individuals')));

    const orgMatchRatio = Math.min(
      1,
      (orgOverlap.length * 0.45 +
        configuredOrgOverlap.length * 0.25 +
        (categoryFitsIndividualOrCreator ? 0.5 : 0) +
        (input.crawledPagesCount >= 2 || isVerifiedCreatorChannel ? 0.25 : input.crawledPagesCount === 1 ? 0.15 : 0) +
        (input.businessSummary.length >= 30 ? 0.15 : 0))
    );
    const orgFitScore = Math.round(orgMatchRatio * weights.orgFit);

    // 2. Service Relevance (0..weights.serviceRelevance) — distinct domain concept matches, NO repetition inflation
    const industryTokens = (input.industry || '')
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    const serviceKeywords = [
      ...svc.name.toLowerCase().split(/[\s,&/]+/),
      ...svc.relevantIndustries.join(' ').toLowerCase().split(/[\s,&/]+/),
      ...industryTokens,
    ].filter((w) => w.length >= 3 && !['and', 'for', 'the', 'with', 'services'].includes(w));
    const uniqueKw = Array.from(new Set(serviceKeywords));
    const fitHaystack = identityPages.length > 0 ? identityLower : fullLower;
    const kwHits = uniqueKw.filter((kw) => fitHaystack.includes(kw));
    const kwRatio = Math.min(1, kwHits.length / Math.max(3, Math.min(6, uniqueKw.length)));
    const serviceRelevanceScore = Math.round(
      Math.min(1, kwRatio * 0.8 + (orgOverlap.length > 0 ? 0.2 : 0)) * weights.serviceRelevance
    );

    // 3. Opportunity Evidence (0..weights.opportunityEvidence) — strictly deduplicated across URLs/snippets
    const detectedSignals: DetectedCommercialSignal[] = [];
    const seenSigLabels = new Set<string>();
    const seenSnippetFingerprints = new Set<string>();

    const filteredUserSignals = (input.userOpportunitySignals || []).filter(
      (label) => !isDuplicateUserSignal(label, svc.opportunitySignals)
    );
    const allSignalDefs: ServiceSignalDefinition[] = [
      ...svc.opportunitySignals,
      ...filteredUserSignals.map((label, idx) => ({
        id: `user_sig_${idx}`,
        label,
        description: label,
        patterns: normalizeSignalTokens(label),
        weight: 14,
      })),
    ];

    let rawSignalPoints = 0;
    for (const sig of allSignalDefs) {
      if (seenSigLabels.has(sig.label.toLowerCase())) continue;
      const segmentsToSearch =
        identityOnlySignals.has(sig.id) && identityCorpusSegments.length > 0
          ? identityCorpusSegments
          : allCorpusSegments;

      const matchedTermsSet = new Set<string>();
      let foundUrl = primaryUrl;
      let evidenceSnippet = '';
      let detectedDate = '';
      let matchedOnOperatingPage = false;

      for (const seg of segmentsToSearch) {
        const segLower = seg.text.toLowerCase();
        const hits = sig.patterns.filter((pat) => segLower.includes(pat.toLowerCase()));
        if (hits.length > 0) {
          for (const h of hits) matchedTermsSet.add(h);
          if (!evidenceSnippet) {
            foundUrl = seg.url || foundUrl;
            evidenceSnippet = extractSentenceAround(seg.text, hits[0]);
            detectedDate = seg.publishedDate || '';
            matchedOnOperatingPage = !isEditorialUrl(foundUrl) && foundUrl !== input.searchSourceUrl;
          }
        }
      }

      const uniqueTerms = Array.from(matchedTermsSet).slice(0, 4);
      if (uniqueTerms.length === 0) continue;

      const snippetText = evidenceSnippet || `Matched published terms: ${uniqueTerms.join(', ')}`;
      const snippetFingerprint = snippetText.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 56);
      if (seenSnippetFingerprints.has(`${sig.id}:${snippetFingerprint}`)) continue;
      // Avoid counting identical repeated blurbs from duplicate URLs as separate signals
      if (snippetFingerprint.length >= 24 && seenSnippetFingerprints.has(snippetFingerprint)) {
        continue;
      }

      seenSigLabels.add(sig.label.toLowerCase());
      seenSnippetFingerprints.add(`${sig.id}:${snippetFingerprint}`);
      if (snippetFingerprint.length >= 24) seenSnippetFingerprints.add(snippetFingerprint);

      const sourceType = classifySignalSourceType(foundUrl, isVerifiedCreatorChannel && foundUrl === primaryUrl);
      const confidenceLevel: SignalConfidenceLevel =
        sourceType === 'search_snippet'
          ? 'low'
          : (matchedOnOperatingPage || sourceType === 'creator_channel') && uniqueTerms.length >= 2
            ? 'high'
            : sourceType === 'announcement_blog' && uniqueTerms.length === 1
              ? 'low'
              : 'medium';

      detectedSignals.push({
        signalId: sig.id,
        label: sig.label,
        evidenceSnippet: snippetText,
        sourceUrl: foundUrl,
        matchedTerms: uniqueTerms,
        sourceType,
        detectedDate,
        confidenceLevel,
        whyItIndicatesOpportunity: buildWhyIndicatesOpportunity(sig, svc),
      });

      const tierMultiplier = confidenceLevel === 'high' ? 1.0 : confidenceLevel === 'medium' ? 0.8 : 0.5;
      rawSignalPoints += Math.min(14, (sig.weight * 0.55 + uniqueTerms.length * 1.8) * tierMultiplier);
    }

    const opportunityEvidenceScore = Math.min(
      weights.opportunityEvidence,
      Math.round((Math.min(30, rawSignalPoints) / 30) * weights.opportunityEvidence)
    );

    // 4. Decision-Maker Relevance (0..weights.decisionMakerRelevance)
    const serviceRolePool = Array.from(
      new Set([...(input.targetRoles || []), ...svc.decisionMakerRoles])
    ).map((r) => r.toLowerCase());
    const matchedRoleStrings = new Set<string>();
    let dmMatchRatio = 0;

    for (const dm of input.decisionMakers) {
      if (dm.fullName && dm.role) {
        const rLower = dm.role.toLowerCase();
        const roleHit = serviceRolePool.some((target) => {
          const toks = target.split(/\s+/).filter((t) => t.length >= 2);
          return rLower.includes(target) || (toks.length > 0 && toks.every((t) => rLower.includes(t)));
        });
        matchedRoleStrings.add(`${dm.fullName} (${dm.role})`);
        dmMatchRatio = Math.max(dmMatchRatio, roleHit ? 1.0 : 0.6);
      } else if (dm.fullName) {
        matchedRoleStrings.add(dm.fullName);
        dmMatchRatio = Math.max(
          dmMatchRatio,
          prospectCategory === 'creator' || prospectCategory === 'individual' ? 0.85 : 0.4
        );
      }
    }
    if (dmMatchRatio === 0 && (prospectCategory === 'creator' || prospectCategory === 'individual')) {
      dmMatchRatio = 0.75; // For creators/solo operators, the entity itself is the buyer
    }
    const decisionMakerRelevanceScore = Math.round(dmMatchRatio * weights.decisionMakerRelevance);

    // 5. Contact Confidence (0..weights.contactConfidence)
    let contactRatio = 0;
    if (input.hasVerifiedOrPublishedEmail) contactRatio = 1.0;
    else if (input.hasAnyEmail) contactRatio = 0.6;
    else if (input.hasPhoneOrContactPage) contactRatio = 0.25;
    const contactConfidenceScore = Math.round(contactRatio * weights.contactConfidence);

    const scoreBreakdown: ServiceOpportunityScoreBreakdown = {
      orgFit: orgFitScore,
      serviceRelevance: serviceRelevanceScore,
      opportunityEvidence: opportunityEvidenceScore,
      decisionMakerRelevance: decisionMakerRelevanceScore,
      contactConfidence: contactConfidenceScore,
    };

    const commercialScore = Math.min(
      100,
      orgFitScore +
        serviceRelevanceScore +
        opportunityEvidenceScore +
        decisionMakerRelevanceScore +
        contactConfidenceScore
    );

    const fitMax = weights.orgFit + weights.serviceRelevance;
    const fitScore = fitMax > 0 ? Math.min(100, Math.round(((orgFitScore + serviceRelevanceScore) / fitMax) * 100)) : 0;

    const evidenceConfidenceScore = Math.min(
      100,
      Math.round(
        (input.crawledPagesCount >= 2 || isVerifiedCreatorChannel
          ? 30
          : input.crawledPagesCount === 1
            ? 15
            : 5) +
          (input.hasVerifiedOrPublishedEmail ? 30 : input.hasAnyEmail ? 15 : 0) +
          (input.decisionMakers.length > 0 || prospectCategory !== 'organization' ? 20 : 0) +
          (detectedSignals.length >= 2 ? 20 : detectedSignals.length === 1 ? 10 : 0)
      )
    );

    const hasStrongFit =
      orgFitScore + serviceRelevanceScore >= 16 ||
      (detectedSignals.length >= 1 && kwHits.length >= 1) ||
      (detectedSignals.some((s) => s.confidenceLevel === 'high') && orgFitScore >= 8);
    const hasReachableEmail = input.hasVerifiedOrPublishedEmail || input.hasAnyEmail;

    if (!hasStrongFit && detectedSignals.length === 0) {
      continue;
    }

    // For Community Building & Events/Hackathons, require at least one real expansion/chapter/hub/event signal (not zero signals or a lone Discord mention)
    if (
      (svc.categoryId === 'community_building' || svc.categoryId === 'events_hackathons') &&
      (detectedSignals.length === 0 ||
        (detectedSignals.length === 1 &&
          detectedSignals[0].matchedTerms.every((t) => t === 'discord')))
    ) {
      continue;
    }

    if (detectedSignals.length === 0 && serviceRelevanceScore < Math.round(weights.serviceRelevance * 0.55)) {
      continue;
    }

    const relationshipRole = classifyRelationshipRoleForService({
      svc,
      detectedOrgTypes,
      signals: detectedSignals,
      identityLower,
    });

    let svcStatus: EvaluatedServiceOpportunity['qualificationStatus'] = 'rejected';
    if (
      commercialScore >= 52 &&
      hasStrongFit &&
      detectedSignals.length >= 1 &&
      input.hasVerifiedOrPublishedEmail &&
      (input.crawledPagesCount >= 1 || isVerifiedCreatorChannel)
    ) {
      svcStatus = 'qualified';
    } else if (commercialScore >= 32 && (hasStrongFit || detectedSignals.length > 0)) {
      svcStatus = 'needs_review';
    } else {
      continue;
    }

    const orgLabelList = orgOverlap.map(resolveOrgTypeLabel);
    const fitReasonParts = [
      orgLabelList.length > 0
        ? `Matches ${orgLabelList.join(', ')} profile`
        : prospectCategory !== 'organization'
          ? `Matches ${prospectCategory} buyer profile`
          : '',
      kwHits.length > 0 ? `Focus aligns with ${kwHits.slice(0, 4).join(', ')}` : '',
      detectedSignals.length > 0
        ? `${detectedSignals.length} commercial signal${detectedSignals.length > 1 ? 's' : ''}: ${detectedSignals
            .map((s) => s.label)
            .slice(0, 2)
            .join('; ')}`
        : '',
    ].filter(Boolean);

    const explanation =
      fitReasonParts.join('. ') || `Prospect aligns with ${svc.name} (${svc.categoryName}).`;

    opportunities.push({
      serviceId: svc.id,
      serviceName: svc.name,
      categoryId: svc.categoryId,
      categoryName: svc.categoryName,
      qualificationStatus: svcStatus,
      relationshipRole,
      fitScore,
      commercialScore,
      evidenceConfidenceScore,
      scoreBreakdown,
      fitReason: fitReasonParts[0] || `Fits ${svc.name} buyer profile`,
      explanation,
      opportunitySignals: detectedSignals.slice(0, 5),
      matchedRoles: Array.from(matchedRoleStrings).slice(0, 5),
      priority: commercialScore >= 72 ? 'high' : commercialScore >= 52 ? 'medium' : 'low',
    });
  }

  opportunities.sort((a, b) => b.commercialScore - a.commercialScore);

  if (opportunities.length === 0) {
    return {
      qualificationStatus: 'rejected',
      rejectionReason:
        competitorRejectionReason ||
        (maxExclusionsTriggered > 0
          ? 'Matched exclusion criteria for selected services.'
          : 'No verifiable fit or commercial opportunity signal found for the selected services.'),
      prospectCategory,
      relationshipRole: maxExclusionsTriggered > 0 ? 'competitor_provider' : 'irrelevant',
      primaryActivity,
      whyWorthApproaching: '',
      organizationTypes: detectedOrgTypes,
      serviceOpportunities: [],
      overallRelevanceScore: 0,
      summaryReason: 'No qualified service match.',
    };
  }

  const topOp = opportunities[0];
  const hasQualifiedService = opportunities.some((o) => o.qualificationStatus === 'qualified');
  const hasReachableEmail = input.hasVerifiedOrPublishedEmail || input.hasAnyEmail;
  const orgStatus: OrganizationEvaluationSummary['qualificationStatus'] =
    hasQualifiedService && input.hasVerifiedOrPublishedEmail ? 'qualified' : 'needs_review';

  const whyWorthApproaching = [
    topOp.fitReason,
    topOp.opportunitySignals[0]?.whyItIndicatesOpportunity || '',
  ]
    .filter(Boolean)
    .join(' — ')
    .slice(0, 420);

  return {
    qualificationStatus: orgStatus,
    rejectionReason:
      orgStatus === 'needs_review'
        ? hasReachableEmail
          ? 'Plausible service fit detected, but requires human review before outreach.'
          : 'Strong service fit detected, but no publicly published email address was found — review or add a contact manually.'
        : '',
    prospectCategory,
    relationshipRole: topOp.relationshipRole,
    primaryActivity,
    whyWorthApproaching,
    organizationTypes: detectedOrgTypes,
    serviceOpportunities: opportunities,
    overallRelevanceScore: topOp.commercialScore,
    summaryReason: `${opportunities.length} matching service(s): ${opportunities
      .slice(0, 3)
      .map((o) => o.serviceName)
      .join(', ')}`,
  };
}
