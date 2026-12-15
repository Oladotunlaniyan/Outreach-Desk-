import { z } from 'zod';
import type { DiscoveryCategory } from '../../models/LeadResearchJob.ts';

export interface ServiceSignalDefinition {
  id: string;
  label: string;
  description: string;
  patterns: string[];
  weight: number;
}

export interface ServiceCategoryMeta {
  id: string;
  code: string;
  name: string;
  description: string;
  defaultOrgTypes: string[];
  defaultRoles: string[];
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
  scoringWeights: {
    serviceFit: number;
    opportunitySignal: number;
    orgCredibility: number;
    decisionMaker: number;
    contactability: number;
  };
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
  positioning: 'Software Engineer & Developer Advocate building web apps, decentralized protocols, developer documentation, and technical communities.',
  proofPoints: [
    'Engineering: Next.js, React, TypeScript, Tailwind CSS, peer-to-peer / Waku messaging apps, GDGOC Unilorin Resource Hub, Whisper Board, Open Designers',
    'DevRel & Writing: Technical articles, developer onboarding tutorials, decentralized messaging & Logos stack explainers, hands-on integration guides',
    'Community & Events: DevFest Ilorin organizing/speaking, GDGOC Unilorin community leadership, technical workshops, mentorship & campus developer programmes',
  ],
};

export const ORGANIZATION_TYPE_OPTIONS: OrganizationTypeOption[] = [
  { id: 'startup', label: 'Startups', keywords: ['startup', 'seed', 'series a', 'series b', 'mvp', 'early-stage', 'venture', 'founder'] },
  { id: 'saas', label: 'SaaS Companies', keywords: ['saas', 'subscription', 'cloud platform', 'b2b software', 'workspace', 'dashboard', 'crm'] },
  { id: 'tech_company', label: 'Technology Companies', keywords: ['software', 'engineering', 'platform', 'technology', 'digital product', 'tech company'] },
  { id: 'devtools_api', label: 'Developer Tools & APIs', keywords: ['api', 'sdk', 'cli', 'developer', 'devtools', 'docs', 'webhook', 'documentation', 'sandbox'] },
  { id: 'cloud_infra', label: 'Cloud & Infrastructure', keywords: ['cloud', 'infrastructure', 'devops', 'kubernetes', 'serverless', 'hosting', 'observability'] },
  { id: 'web3_protocol', label: 'Web3 & P2P Protocols', keywords: ['web3', 'protocol', 'blockchain', 'decentralized', 'p2p', 'ecosystem', 'grants', 'hackathon'] },
  { id: 'open_source', label: 'Open-Source Projects', keywords: ['open source', 'open-source', 'github', 'contributors', 'maintainer', 'mit license', 'apache'] },
  { id: 'sme_business', label: 'SMEs & Established Businesses', keywords: ['agency', 'firm', 'services', 'consulting', 'clinic', 'retail', 'commerce', 'smb', 'sme'] },
  { id: 'ngo_foundation', label: 'NGOs & Educational Foundations', keywords: ['nonprofit', 'non-profit', 'ngo', 'foundation', 'fellowship', 'impact', 'charity', 'civic'] },
  { id: 'university_edu', label: 'Universities & Training Orgs', keywords: ['university', 'college', 'campus', 'faculty', 'department', 'bootcamp', 'academy', 'school'] },
  { id: 'conference_event', label: 'Conferences & Event Organizers', keywords: ['conference', 'summit', 'devfest', 'hackathon', 'symposium', 'meetup', 'call for speakers', 'cfp'] },
  { id: 'accelerator_hub', label: 'Accelerators & Innovation Hubs', keywords: ['accelerator', 'incubator', 'innovation hub', 'venture studio', 'tech hub', 'coworking'] },
  { id: 'tech_community', label: 'Developer & Tech Communities', keywords: ['community', 'chapter', 'gdg', 'guild', 'network', 'ambassador', 'collective'] },
  { id: 'creator_media', label: 'Developer Educators & Media', keywords: ['youtube', 'newsletter', 'podcast', 'tutorial', 'educator', 'course', 'media'] },
];

export const SERVICE_CATEGORIES: ServiceCategoryMeta[] = [
  {
    id: 'software_engineering',
    code: 'A',
    name: 'Software Engineering & Development',
    description: 'Frontend, full-stack Next.js/React apps, SaaS platforms, MVPs, internal dashboards, community portals, API integrations, and Web3/P2P prototypes.',
    defaultOrgTypes: ['startup', 'saas', 'tech_company', 'sme_business', 'ngo_foundation'],
    defaultRoles: ['CTO', 'Head of Engineering', 'Product Manager', 'Product Director', 'Founder', 'CEO', 'Operations Director'],
  },
  {
    id: 'developer_relations',
    code: 'B',
    name: 'Developer Relations & Advocacy',
    description: 'DevRel strategy, developer advocacy, onboarding, DX improvement, community activation, feedback programmes, and ecosystem adoption.',
    defaultOrgTypes: ['devtools_api', 'cloud_infra', 'web3_protocol', 'open_source', 'saas', 'startup'],
    defaultRoles: ['Head of Developer Relations', 'Developer Experience Lead', 'Developer Advocacy Lead', 'Head of Growth', 'VP Marketing', 'Product Marketing Director', 'CTO'],
  },
  {
    id: 'technical_content',
    code: 'C',
    name: 'Technical Documentation & Content',
    description: 'Technical & API documentation, developer tutorials, engineering articles, video demos, product walkthroughs, and onboarding guides.',
    defaultOrgTypes: ['devtools_api', 'saas', 'open_source', 'cloud_infra', 'startup', 'tech_company'],
    defaultRoles: ['Head of Content', 'Technical Content Manager', 'Developer Relations Lead', 'Developer Education Lead', 'Developer Experience Lead', 'Marketing Director', 'CTO'],
  },
  {
    id: 'developer_education',
    code: 'D',
    name: 'Developer Education, Training & Speaking',
    description: 'Technical workshops, developer training, conference speaking, keynotes, university tech training, mentorship, and bootcamps.',
    defaultOrgTypes: ['university_edu', 'conference_event', 'tech_community', 'ngo_foundation', 'accelerator_hub', 'tech_company'],
    defaultRoles: ['Programme Director', 'Training Manager', 'Learning and Development Lead', 'Conference Organizer', 'Event Director', 'Community Lead', 'University Department Head', 'Partnership Manager'],
  },
  {
    id: 'community_building',
    code: 'E',
    name: 'Community Building & Management',
    description: 'Developer community strategy, operations, growth, retention, university tech clubs, campus ambassador programmes, and community resource portals.',
    defaultOrgTypes: ['tech_community', 'devtools_api', 'web3_protocol', 'open_source', 'university_edu', 'accelerator_hub'],
    defaultRoles: ['Head of Community', 'Community Lead', 'Community Manager', 'Developer Ecosystem Manager', 'Programme Manager', 'Partnerships Lead'],
  },
  {
    id: 'events_hackathons',
    code: 'F',
    name: 'Events, Hackathons & Ecosystem Programmes',
    description: 'Hackathon planning & execution, developer events, conferences, campus programmes, ecosystem initiatives, and event partnerships.',
    defaultOrgTypes: ['conference_event', 'web3_protocol', 'devtools_api', 'accelerator_hub', 'university_edu', 'tech_community'],
    defaultRoles: ['Event Director', 'Head of Events', 'Hackathon Lead', 'Developer Marketing Lead', 'Ecosystem Lead', 'Partnerships Manager', 'Community Lead'],
  },
  {
    id: 'technical_consulting',
    code: 'G',
    name: 'Technical Consulting & Advisory',
    description: 'Product consulting, technical project planning, DX & onboarding reviews, docs audits, and community/ecosystem strategy advisory.',
    defaultOrgTypes: ['startup', 'saas', 'devtools_api', 'web3_protocol', 'ngo_foundation', 'sme_business'],
    defaultRoles: ['CTO', 'VP Engineering', 'Head of Product', 'Head of Developer Relations', 'Founder', 'Operations Director'],
  },
];

const SIGNALS = {
  hiringOrScaling: {
    id: 'hiring_scaling',
    label: 'Hiring engineers or expanding product team',
    description: 'Careers or team pages mentioning open engineering, product, or frontend roles.',
    patterns: ['hiring', 'careers', 'open roles', 'join our team', 'software engineer', 'frontend', 'full-stack'],
    weight: 14,
  },
  newProductLaunch: {
    id: 'product_launch',
    label: 'New product, portal, or MVP launch',
    description: 'Announcements about beta releases, new web portals, SaaS launches, or digital transformation.',
    patterns: ['beta', 'launch', 'introducing', 'new platform', 'web app', 'portal', 'dashboard', 'digital product', 'prototype'],
    weight: 16,
  },
  legacyOrWeakWeb: {
    id: 'web_modernization',
    label: 'Active services business needing modern web tools/dashboards',
    description: 'Organizations managing bookings, workflows, resource libraries, or customer portals online.',
    patterns: ['book online', 'client portal', 'resource hub', 'workflow', 'operations', 'appointment', 'member portal', 'custom software'],
    weight: 12,
  },
  apiOrSdkSurface: {
    id: 'api_sdk_surface',
    label: 'Public API, SDK, or developer platform',
    description: 'Mentions of REST/GraphQL APIs, SDKs, CLI tools, webhooks, or developer portals.',
    patterns: ['api', 'sdk', 'cli', 'developer portal', 'webhooks', 'sandbox', 'quickstart', 'documentation', 'docs'],
    weight: 18,
  },
  developerAdoptionPush: {
    id: 'developer_adoption',
    label: 'Developer ecosystem, grants, or ambassador growth',
    description: 'Signals of growing developer adoption, ecosystem funds, community Discord/Slack, or contributor onboarding.',
    patterns: ['developer community', 'ecosystem', 'ambassador', 'grants', 'bounty', 'contributors', 'discord', 'devrel', 'developer advocate'],
    weight: 18,
  },
  docsAndTutorialsNeeded: {
    id: 'docs_tutorials',
    label: 'Active technical blog, changelog, or guides hub',
    description: 'Company publishes changelog, tutorials, guides, or API reference materials for technical users.',
    patterns: ['tutorial', 'guide', 'changelog', 'getting started', 'api reference', 'walkthrough', 'blog', 'resources'],
    weight: 15,
  },
  workshopOrSpeakerCall: {
    id: 'speaker_workshop',
    label: 'Conferences, workshops, CFPs, or training programmes',
    description: 'Event schedule, call for speakers, bootcamp curriculum, university seminar, or training calendar.',
    patterns: ['workshop', 'bootcamp', 'training', 'conference', 'call for speakers', 'cfp', 'speakers', 'agenda', 'curriculum', 'cohort', 'mentorship'],
    weight: 18,
  },
  hackathonOrCampus: {
    id: 'hackathon_campus',
    label: 'Hackathons, campus chapters, or ecosystem programmes',
    description: 'Mentions of hackathons, buildathons, demo days, student chapters, or partner sponsorships.',
    patterns: ['hackathon', 'buildathon', 'demo day', 'campus', 'student', 'fellowship', 'accelerator', 'incubator', 'sponsor'],
    weight: 18,
  },
  web3OrP2P: {
    id: 'web3_p2p',
    label: 'Decentralized, Web3, or peer-to-peer architecture',
    description: 'Protocol tooling, messaging, decentralized apps, or Web3 developer ecosystems.',
    patterns: ['web3', 'decentralized', 'peer-to-peer', 'p2p', 'protocol', 'smart contract', 'onchain', 'waku', 'libp2p'],
    weight: 15,
  },
};

export const DEFAULT_SERVICE_CATALOGUE: ResearchServiceDefinition[] = [
  // Category A: Software Engineering & Development
  {
    id: 'eng_frontend_fullstack',
    name: 'Frontend & Full-Stack Web Development',
    categoryId: 'software_engineering',
    categoryName: 'Software Engineering & Development',
    description: 'Production React, Next.js, TypeScript, and full-stack web applications tailored for speed, reliability, and clear UX.',
    deliverables: ['Responsive React/Next.js frontend', 'Full-stack API & database integration', 'Authentication, dashboards, and deployment'],
    idealCustomerProfile: 'Startups, SaaS companies, tech companies, and SMEs shipping new digital products or modernizing web platforms.',
    targetOrgTypes: ['startup', 'saas', 'tech_company', 'sme_business', 'ngo_foundation'],
    relevantIndustries: ['B2B SaaS', 'Fintech', 'EdTech', 'Healthcare Tech', 'Digital Agencies', 'E-commerce'],
    decisionMakerRoles: ['CTO', 'Head of Engineering', 'VP of Engineering', 'Product Manager', 'Founder', 'CEO'],
    discoveryStrategies: ['Search startups & SaaS firms launching web products or hiring product engineering capacity', 'Scan for API/dashboard/portal mentions'],
    queryTemplates: [
      '"{industry}" {location} software product platform "contact" OR "about"',
      '{orgType} in {location} web platform SaaS product team',
      '{industry} startup {location} engineering product lead email',
    ],
    opportunitySignals: [SIGNALS.newProductLaunch, SIGNALS.hiringOrScaling, SIGNALS.legacyOrWeakWeb],
    exclusionCriteria: ['enterprise staffing agencies', 'recruitment job boards', 'review directories'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Built Whisper Board & GDGOC Unilorin Resource Hub using Next.js, React, TypeScript, and Tailwind CSS'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 25, orgCredibility: 15, decisionMaker: 15, contactability: 15 },
  },
  {
    id: 'eng_saas_mvp',
    name: 'SaaS, Custom Web Apps & MVP Prototyping',
    categoryId: 'software_engineering',
    categoryName: 'Software Engineering & Development',
    description: 'Rapid MVP builds, SaaS product architecture, and custom digital tools from discovery to production launch.',
    deliverables: ['Interactive MVP prototype', 'Multi-tenant SaaS workflows', 'Payment/API integrations'],
    idealCustomerProfile: 'Founders, innovation hubs, NGOs, and SMEs validating new digital products or internal platforms.',
    targetOrgTypes: ['startup', 'saas', 'accelerator_hub', 'sme_business', 'ngo_foundation'],
    relevantIndustries: ['Early-stage Startups', 'SaaS', 'Innovation Hubs', 'Social Impact Tech', 'B2B Services'],
    decisionMakerRoles: ['Founder', 'CEO', 'Product Director', 'Product Manager', 'CTO', 'Operations Director'],
    discoveryStrategies: ['Target venture studios, accelerators, SaaS startups, and digital-first organizations launching new tools'],
    queryTemplates: [
      '{industry} {location} SaaS MVP digital product studio OR startup',
      '{orgType} {location} launching platform portal beta contact',
    ],
    opportunitySignals: [SIGNALS.newProductLaunch, SIGNALS.hiringOrScaling, SIGNALS.apiOrSdkSurface],
    exclusionCriteria: ['job aggregators', 'generic SEO blogs'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Delivered end-to-end digital platforms, API workflows, and interactive dashboards'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 25, orgCredibility: 15, decisionMaker: 15, contactability: 15 },
  },
  {
    id: 'eng_dashboards_portals',
    name: 'Dashboards, Community Portals & API Integrations',
    categoryId: 'software_engineering',
    categoryName: 'Software Engineering & Development',
    description: 'Internal business dashboards, member/community resource portals, and third-party API integrations.',
    deliverables: ['Admin & analytics dashboards', 'Community resource hubs', 'REST/Webhook/Google Sheets/CRM integrations'],
    idealCustomerProfile: 'Growing SMEs, NGOs, communities, and SaaS teams needing custom portals, resource directories, or automation.',
    targetOrgTypes: ['sme_business', 'ngo_foundation', 'tech_community', 'saas', 'university_edu'],
    relevantIndustries: ['Communities', 'Education', 'Nonprofits', 'B2B Operations', 'Tech Hubs'],
    decisionMakerRoles: ['Operations Director', 'Programme Director', 'Product Manager', 'CTO', 'Community Lead', 'Founder'],
    discoveryStrategies: ['Target organizations running member portals, resource hubs, fellowship directories, or multi-step operations'],
    queryTemplates: [
      '{industry} {location} member portal OR resource hub OR dashboard',
      '{orgType} {location} fellowship directory programme applications contact',
    ],
    opportunitySignals: [SIGNALS.legacyOrWeakWeb, SIGNALS.newProductLaunch, SIGNALS.apiOrSdkSurface],
    exclusionCriteria: ['template marketplaces', 'wordpress theme lists'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Built GDGOC Unilorin Resource Hub and Google Sheets-backed directory workflows'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 25, orgCredibility: 15, decisionMaker: 15, contactability: 15 },
  },
  {
    id: 'eng_web3_p2p',
    name: 'Web3 & Peer-to-Peer Application Prototypes',
    categoryId: 'software_engineering',
    categoryName: 'Software Engineering & Development',
    description: 'Decentralized web frontends, peer-to-peer messaging prototypes, and Web3 developer showcase applications.',
    deliverables: ['P2P messaging or Web3 web prototype', 'Protocol SDK integration', 'Technical demo & walkthrough'],
    idealCustomerProfile: 'Web3 protocols, decentralized infrastructure teams, and ecosystem grant programmes seeking working developer demos.',
    targetOrgTypes: ['web3_protocol', 'open_source', 'devtools_api', 'startup'],
    relevantIndustries: ['Web3 Infrastructure', 'Decentralized Messaging', 'Blockchain Tooling', 'Open Protocols'],
    decisionMakerRoles: ['Head of Developer Relations', 'Ecosystem Lead', 'CTO', 'Product Manager', 'Protocol Lead', 'Grants Lead'],
    discoveryStrategies: ['Search Web3/P2P protocols running developer ecosystems, grants, or SDK showcases'],
    queryTemplates: [
      'web3 decentralized protocol developer ecosystem grants {location}',
      '{industry} peer-to-peer SDK protocol developer docs contact',
    ],
    opportunitySignals: [SIGNALS.web3OrP2P, SIGNALS.apiOrSdkSurface, SIGNALS.developerAdoptionPush],
    exclusionCriteria: ['token price trackers', 'crypto casino / trading spam'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Built decentralized P2P messaging apps and technical showcases using the Waku / Logos stack'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 25, orgCredibility: 15, decisionMaker: 15, contactability: 15 },
  },

  // Category B: Developer Relations & Advocacy
  {
    id: 'devrel_strategy_advocacy',
    name: 'Developer Relations Strategy & Advocacy',
    categoryId: 'developer_relations',
    categoryName: 'Developer Relations & Advocacy',
    description: 'End-to-end DevRel strategy, developer advocacy, ecosystem evangelism, and technical product education.',
    deliverables: ['DevRel programme roadmap', 'Technical advocacy campaigns & talks', 'Developer feedback loops'],
    idealCustomerProfile: 'API providers, developer-tool startups, cloud infrastructure companies, and Web3 protocols growing developer adoption.',
    targetOrgTypes: ['devtools_api', 'cloud_infra', 'web3_protocol', 'open_source', 'saas', 'startup'],
    relevantIndustries: ['Developer Tools', 'API Platforms', 'Cloud Infrastructure', 'AI/ML APIs', 'Web3 Protocols'],
    decisionMakerRoles: ['Head of Developer Relations', 'Developer Advocacy Lead', 'Developer Experience Lead', 'Head of Growth', 'VP Marketing', 'Product Marketing Director', 'CTO'],
    discoveryStrategies: ['Discover API-first, SDK, cloud, and open-source products scaling external developer adoption'],
    queryTemplates: [
      '{industry} developer platform API SDK {location} "developers" OR "docs"',
      '{orgType} {location} developer relations OR developer advocacy team',
    ],
    opportunitySignals: [SIGNALS.apiOrSdkSurface, SIGNALS.developerAdoptionPush, SIGNALS.docsAndTutorialsNeeded],
    exclusionCriteria: ['generic marketing agencies', 'non-technical consumer brands'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Active Developer Advocate experienced in community activation, technical workshops, and ecosystem growth'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 28, orgCredibility: 12, decisionMaker: 15, contactability: 15 },
  },
  {
    id: 'devrel_onboarding_dx',
    name: 'Developer Onboarding, DX & Adoption Programmes',
    categoryId: 'developer_relations',
    categoryName: 'Developer Relations & Advocacy',
    description: 'Friction audits, quickstart onboarding flows, developer feedback programmes, and product adoption campaigns.',
    deliverables: ['Developer onboarding & DX audit', 'Sample apps & starter templates', 'Feedback & adoption metrics playbook'],
    idealCustomerProfile: 'SaaS businesses targeting developers, API platforms, and infrastructure startups launching new SDKs.',
    targetOrgTypes: ['devtools_api', 'cloud_infra', 'saas', 'open_source', 'web3_protocol'],
    relevantIndustries: ['API Infrastructure', 'DevTools', 'Fintech APIs', 'Data & AI Platforms', 'Cloud Services'],
    decisionMakerRoles: ['Developer Experience Lead', 'Head of Developer Relations', 'Product Marketing Director', 'Head of Product', 'CTO'],
    discoveryStrategies: ['Identify developer platforms launching v2 APIs, SDKs, sandboxes, or self-serve onboarding'],
    queryTemplates: [
      '{industry} API SDK quickstart sandbox {location} developers',
      '{orgType} developer experience onboarding {location} contact',
    ],
    opportunitySignals: [SIGNALS.apiOrSdkSurface, SIGNALS.newProductLaunch, SIGNALS.developerAdoptionPush],
    exclusionCriteria: ['job boards', 'news aggregators'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Combines engineering implementation with DevRel onboarding clarity'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 28, orgCredibility: 12, decisionMaker: 15, contactability: 15 },
  },

  // Category C: Technical Documentation & Content
  {
    id: 'content_docs_api',
    name: 'Technical & API Documentation',
    categoryId: 'technical_content',
    categoryName: 'Technical Documentation & Content',
    description: 'Clear API references, architecture docs, SDK integration guides, and developer onboarding documentation.',
    deliverables: ['API & SDK documentation suites', 'Developer onboarding & quickstart guides', 'Sample code & reference walkthroughs'],
    idealCustomerProfile: 'API companies, open-source projects, SaaS platforms, and infrastructure startups with complex technical products.',
    targetOrgTypes: ['devtools_api', 'open_source', 'cloud_infra', 'saas', 'web3_protocol'],
    relevantIndustries: ['Developer Tools', 'Fintech APIs', 'Cloud & DevOps', 'Open Source Software', 'B2B SaaS'],
    decisionMakerRoles: ['Head of Content', 'Technical Content Manager', 'Developer Relations Lead', 'Developer Experience Lead', 'CTO', 'Marketing Director'],
    discoveryStrategies: ['Find companies maintaining public developer docs, API references, or open-source wikis'],
    queryTemplates: [
      '{industry} "documentation" "API" developer guides {location}',
      '{orgType} technical documentation API reference {location}',
    ],
    opportunitySignals: [SIGNALS.apiOrSdkSurface, SIGNALS.docsAndTutorialsNeeded, SIGNALS.newProductLaunch],
    exclusionCriteria: ['generic copywriting agencies', 'content farms'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Published clear technical explainers on decentralized messaging, React Router workflows, and developer setups'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 25, orgCredibility: 15, decisionMaker: 15, contactability: 15 },
  },
  {
    id: 'content_tutorials_video',
    name: 'Developer Tutorials, Technical Articles & Video Walkthroughs',
    categoryId: 'technical_content',
    categoryName: 'Technical Documentation & Content',
    description: 'Hands-on developer tutorials, engineering blog articles, product walkthroughs, and technical video content.',
    deliverables: ['Step-by-step developer tutorials', 'Engineering blog posts & case studies', 'Technical video demos & walkthroughs'],
    idealCustomerProfile: 'Developer-tool companies, SaaS teams, open-source ecosystems, and technical YouTube/media initiatives.',
    targetOrgTypes: ['devtools_api', 'saas', 'open_source', 'web3_protocol', 'creator_media'],
    relevantIndustries: ['Developer Tools', 'AI Platforms', 'Web3', 'Cloud SaaS', 'Developer Education'],
    decisionMakerRoles: ['Head of Content', 'Technical Content Manager', 'Developer Relations Lead', 'Developer Education Lead', 'Product Marketing Director'],
    discoveryStrategies: ['Locate developer tools and SaaS blogs publishing technical tutorials, release walkthroughs, or YouTube developer channels'],
    queryTemplates: [
      '{industry} developer blog tutorials walkthroughs {location}',
      '{orgType} technical writing developer content {location}',
    ],
    opportunitySignals: [SIGNALS.docsAndTutorialsNeeded, SIGNALS.apiOrSdkSurface, SIGNALS.developerAdoptionPush],
    exclusionCriteria: ['SEO link farms', 'scraped tutorial sites'],
    preferredAdapters: ['tavily', 'duckduckgo', 'youtube', 'public_website'],
    preferredCategories: ['businesses', 'creators'],
    portfolioProofPoints: ['Authored developer-facing tutorials covering Logos/Waku messaging and modern frontend integrations'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 25, orgCredibility: 15, decisionMaker: 15, contactability: 15 },
  },

  // Category D: Developer Education, Training & Speaking
  {
    id: 'edu_workshops_training',
    name: 'Technical Workshops, Developer Training & Bootcamps',
    categoryId: 'developer_education',
    categoryName: 'Developer Education, Training & Speaking',
    description: 'Hands-on technical workshops, practical developer training programmes, mentorship cohorts, and university tech sessions.',
    deliverables: ['Live technical workshop curriculum', 'Hands-on coding labs & starter repos', 'Developer cohort mentorship & training'],
    idealCustomerProfile: 'Universities, training organizations, NGOs, educational foundations, tech hubs, and corporate L&D teams.',
    targetOrgTypes: ['university_edu', 'ngo_foundation', 'accelerator_hub', 'tech_community', 'tech_company'],
    relevantIndustries: ['Higher Education', 'Developer Bootcamps', 'NGO Digital Skills', 'Tech Hubs', 'Corporate Training'],
    decisionMakerRoles: ['Programme Director', 'Training Manager', 'Learning and Development Lead', 'University Department Head', 'Community Lead', 'Partnership Manager'],
    discoveryStrategies: ['Discover universities, fellowships, digital skills foundations, coding bootcamps, and innovation hubs'],
    queryTemplates: [
      '{industry} developer training OR coding bootcamp OR workshop {location}',
      'university computer science OR tech hub fellowship training {location} contact',
    ],
    opportunitySignals: [SIGNALS.workshopOrSpeakerCall, SIGNALS.hackathonOrCampus, SIGNALS.docsAndTutorialsNeeded],
    exclusionCriteria: ['course aggregator marketplaces', 'unverified affiliate blogs'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website', 'public_directory'],
    preferredCategories: ['businesses', 'individuals'],
    portfolioProofPoints: ['Led hands-on university & community training sessions, GDGOC mentorship, and workshop curricula'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 28, orgCredibility: 12, decisionMaker: 15, contactability: 15 },
  },
  {
    id: 'edu_speaking_keynotes',
    name: 'Conference Speaking, Keynotes & Technical Presentations',
    categoryId: 'developer_education',
    categoryName: 'Developer Education, Training & Speaking',
    description: 'Conference talks, keynotes, technical presentations, and live product/architecture sessions for developer audiences.',
    deliverables: ['Conference keynote or technical talk', 'Live coding demo & slide deck', 'Post-event community engagement'],
    idealCustomerProfile: 'Tech conferences, developer summits, event organizers, universities, and ecosystem roadshows.',
    targetOrgTypes: ['conference_event', 'tech_community', 'university_edu', 'web3_protocol', 'devtools_api'],
    relevantIndustries: ['Tech Conferences', 'Developer Summits', 'Web3 Ecosystems', 'Software Engineering Events'],
    decisionMakerRoles: ['Conference Organizer', 'Event Director', 'Programme Director', 'Community Lead', 'Partnership Manager'],
    discoveryStrategies: ['Find tech conferences, regional developer summits, CFPs, and community speaker series'],
    queryTemplates: [
      'tech conference OR developer summit {location} "speakers" OR "call for speakers" contact',
      '{industry} developer conference {location} programme organizer email',
    ],
    opportunitySignals: [SIGNALS.workshopOrSpeakerCall, SIGNALS.hackathonOrCampus, SIGNALS.developerAdoptionPush],
    exclusionCriteria: ['ticket reseller spam', 'past dead event archives without contact'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses', 'individuals'],
    portfolioProofPoints: ['Experienced conference speaker and community organizer (including DevFest Ilorin & university developer summits)'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 28, orgCredibility: 12, decisionMaker: 15, contactability: 15 },
  },

  // Category E: Community Building & Management
  {
    id: 'comm_strategy_management',
    name: 'Developer Community Strategy, Growth & Management',
    categoryId: 'community_building',
    categoryName: 'Community Building & Management',
    description: 'Community strategy, daily operations, member retention, ambassador programmes, and regional chapter activation.',
    deliverables: ['Community growth & retention playbook', 'Ambassador/advocate programme design', 'Community events & feedback cadence'],
    idealCustomerProfile: 'Developer-tool startups, Web3 protocols, open-source foundations, and tech ecosystems building active user communities.',
    targetOrgTypes: ['tech_community', 'devtools_api', 'web3_protocol', 'open_source', 'accelerator_hub'],
    relevantIndustries: ['Developer Ecosystems', 'Web3 Communities', 'Open Source', 'Tech Hubs', 'Developer Tools'],
    decisionMakerRoles: ['Head of Community', 'Community Lead', 'Community Manager', 'Developer Ecosystem Manager', 'Head of Developer Relations', 'Partnerships Lead'],
    discoveryStrategies: ['Identify ecosystems running ambassador cohorts, regional chapters, or developer guilds'],
    queryTemplates: [
      '{industry} developer community ambassador programme {location}',
      '{orgType} community manager OR ecosystem lead {location} contact',
    ],
    opportunitySignals: [SIGNALS.developerAdoptionPush, SIGNALS.hackathonOrCampus, SIGNALS.workshopOrSpeakerCall],
    exclusionCriteria: ['reddit/quora threads', 'social media aggregators'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Built and scaled local developer communities including GDGOC Unilorin & DevFest Ilorin'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 28, orgCredibility: 12, decisionMaker: 15, contactability: 15 },
  },
  {
    id: 'comm_university_campus',
    name: 'University Tech Communities, Campus Programmes & Resource Hubs',
    categoryId: 'community_building',
    categoryName: 'Community Building & Management',
    description: 'Campus ambassador activation, student developer chapters, educational partnerships, and custom community resource hubs.',
    deliverables: ['Campus programme structure & partnerships', 'Community resource platform', 'Student mentorship & workshop series'],
    idealCustomerProfile: 'Technology companies running campus outreach, educational foundations, student hubs, and developer ecosystems.',
    targetOrgTypes: ['university_edu', 'tech_community', 'ngo_foundation', 'devtools_api', 'web3_protocol'],
    relevantIndustries: ['Campus Tech Ecosystems', 'Developer Education', 'NGO Tech Programmes', 'Developer Platforms'],
    decisionMakerRoles: ['Programme Manager', 'Community Lead', 'University Department Head', 'Developer Ecosystem Manager', 'Partnerships Lead'],
    discoveryStrategies: ['Search campus developer programmes, regional tech hubs, and student-focused ecosystem initiatives'],
    queryTemplates: [
      'campus ambassador OR university developer programme {location}',
      'tech hub OR foundation youth developer programme {location} contact',
    ],
    opportunitySignals: [SIGNALS.hackathonOrCampus, SIGNALS.workshopOrSpeakerCall, SIGNALS.developerAdoptionPush],
    exclusionCriteria: ['generic scholarship spam sites'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Led GDGOC Unilorin community initiatives and engineered the GDGOC Unilorin Resource Hub'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 28, orgCredibility: 12, decisionMaker: 15, contactability: 15 },
  },

  // Category F: Events, Hackathons & Ecosystem Programmes
  {
    id: 'events_hackathons_ecosystem',
    name: 'Hackathons, Developer Events & Ecosystem Programmes',
    categoryId: 'events_hackathons',
    categoryName: 'Events, Hackathons & Ecosystem Programmes',
    description: 'Hackathon planning & execution, developer meetups, technical programming, ecosystem campaigns, and event partnerships.',
    deliverables: ['Hackathon track & challenge design', 'Technical mentoring & judging ops', 'Developer event programming & partner coordination'],
    idealCustomerProfile: 'Web3 ecosystems, developer-tool companies, accelerators, tech hubs, and conference organizers.',
    targetOrgTypes: ['conference_event', 'web3_protocol', 'accelerator_hub', 'devtools_api', 'tech_community', 'university_edu'],
    relevantIndustries: ['Hackathons & Buildathons', 'Tech Events', 'Web3 Ecosystems', 'Startup Accelerators'],
    decisionMakerRoles: ['Event Director', 'Head of Events', 'Hackathon Lead', 'Ecosystem Lead', 'Partnerships Manager', 'Developer Marketing Lead'],
    discoveryStrategies: ['Find hackathon organizers, ecosystem grant teams, accelerators, and annual developer summits'],
    queryTemplates: [
      'hackathon OR buildathon {location} {industry} organizer sponsor contact',
      'developer ecosystem event OR tech summit {location} partnerships contact',
    ],
    opportunitySignals: [SIGNALS.hackathonOrCampus, SIGNALS.workshopOrSpeakerCall, SIGNALS.developerAdoptionPush],
    exclusionCriteria: ['expired event ticket sites', 'generic listings without organizers'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: ['Organized and supported developer events & DevFest Ilorin community programming'],
    scoringWeights: { serviceFit: 30, opportunitySignal: 30, orgCredibility: 10, decisionMaker: 15, contactability: 15 },
  },

  // Category G: Technical Consulting & Advisory
  {
    id: 'consult_dx_docs_architecture',
    name: 'Technical Product, DX, Docs & Ecosystem Advisory',
    categoryId: 'technical_consulting',
    categoryName: 'Technical Consulting & Advisory',
    description: 'Product planning, technical architecture reviews, developer experience & onboarding audits, documentation audits, and community strategy consulting.',
    deliverables: ['DX & developer onboarding audit', 'Technical documentation & adoption review', 'Product architecture & ecosystem action plan'],
    idealCustomerProfile: 'Startups, SaaS teams, API companies, NGOs, and Web3 protocols seeking senior guidance before scaling engineering or ecosystem spend.',
    targetOrgTypes: ['startup', 'saas', 'devtools_api', 'web3_protocol', 'ngo_foundation', 'sme_business'],
    relevantIndustries: ['B2B SaaS', 'Developer Tools', 'Web3', 'Tech Startups', 'Digital Nonprofits'],
    decisionMakerRoles: ['CTO', 'VP Engineering', 'Head of Product', 'Head of Developer Relations', 'Founder', 'Operations Director'],
    discoveryStrategies: ['Identify growing technical organizations scaling new APIs, multi-team apps, or ecosystem launches'],
    queryTemplates: [
      '{industry} {location} engineering product team scaling platform contact',
      '{orgType} {location} API platform developer documentation advisory',
    ],
    opportunitySignals: [SIGNALS.apiOrSdkSurface, SIGNALS.newProductLaunch, SIGNALS.developerAdoptionPush, SIGNALS.hiringOrScaling],
    exclusionCriteria: ['staffing agencies', 'directories'],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses', 'individuals'],
    portfolioProofPoints: ['Bridges full-stack engineering execution with DevRel, technical documentation, and ecosystem growth'],
    scoringWeights: { serviceFit: 28, opportunitySignal: 27, orgCredibility: 15, decisionMaker: 15, contactability: 15 },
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
        : v.split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 12)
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

export function buildCatalogResponse(customServices: ResearchServiceDefinition[] = []) {
  const categories: ServiceCategoryMeta[] = [
    ...SERVICE_CATEGORIES,
    {
      id: 'custom_services',
      code: 'H',
      name: 'Custom Services',
      description:
        'User-defined custom services saved for tailored organization discovery and qualification.',
      defaultOrgTypes: ['startup', 'saas', 'tech_company', 'devtools_api'],
      defaultRoles: ['Founder', 'CTO', 'Head of Product', 'Programme Director'],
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
  const id = doc.serviceId || `custom_${String(doc._id || doc.name.toLowerCase().replace(/[^a-z0-9]+/g, '_'))}`;
  const customSignals: ServiceSignalDefinition[] = (doc.opportunitySignals || [])
    .filter(Boolean)
    .map((sig, idx) => ({
      id: `${id}_sig_${idx}`,
      label: sig,
      description: `Custom commercial signal: ${sig}`,
      patterns: sig
        .toLowerCase()
        .split(/[\s,;/]+/)
        .filter((w) => w.length >= 3),
      weight: 16,
    }));

  return {
    id,
    name: doc.name,
    categoryId: doc.categoryId || 'custom',
    categoryName: doc.categoryName || 'Custom Services',
    description: doc.description,
    deliverables: doc.deliverables || [],
    idealCustomerProfile: doc.idealCustomerProfile || doc.description,
    targetOrgTypes: doc.targetOrgTypes && doc.targetOrgTypes.length > 0 ? doc.targetOrgTypes : ['startup', 'tech_company'],
    relevantIndustries: doc.relevantIndustries || [],
    decisionMakerRoles:
      doc.decisionMakerRoles && doc.decisionMakerRoles.length > 0
        ? doc.decisionMakerRoles
        : ['Founder', 'CTO', 'Head of Product', 'Programme Director'],
    discoveryStrategies: [`Custom service search for ${doc.name}`],
    queryTemplates:
      doc.queryTemplates && doc.queryTemplates.length > 0
        ? doc.queryTemplates
        : [`${doc.name} {industry} {location} contact`, `{orgType} {location} ${doc.name}`],
    opportunitySignals:
      customSignals.length > 0
        ? customSignals
        : [SIGNALS.newProductLaunch, SIGNALS.hiringOrScaling],
    exclusionCriteria: doc.exclusionCriteria || [],
    preferredAdapters: ['tavily', 'duckduckgo', 'public_website'],
    preferredCategories: ['businesses'],
    portfolioProofPoints: [],
    scoringWeights: { serviceFit: 30, opportunitySignal: 25, orgCredibility: 15, decisionMaker: 15, contactability: 15 },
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
      resolveOrgTypeLabel(svc.targetOrgTypes[0] || 'tech_company');
    const industryTerm = industry.trim() || svc.relevantIndustries[0] || '';
    const roleTerm =
      roleCycle[(i + round) % Math.max(1, roleCycle.length)] ||
      svc.decisionMakerRoles[0] ||
      'Lead';
    const signalTerm =
      opportunitySignals[(i + round) % Math.max(1, opportunitySignals.length)] ||
      svc.opportunitySignals[0]?.label ||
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

    const secondary = [
      industryTerm || orgTerm,
      loc,
      svc.name.split('&')[0]?.trim(),
      signalTerm ? signalTerm.split(' ').slice(0, 3).join(' ') : roleTerm,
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
    const noteQuery = [industry || orgLabels[0] || services[0]?.name, locationCycle[0], notes.trim(), 'official website']
      .filter(Boolean)
      .join(' ')
      .trim();
    if (noteQuery && !executedSet.has(noteQuery.toLowerCase())) {
      queries.push(noteQuery);
    }
  }

  return Array.from(new Set(queries)).slice(0, 10);
}

export interface DetectedCommercialSignal {
  signalId: string;
  label: string;
  evidenceSnippet: string;
  sourceUrl: string;
  matchedTerms: string[];
}

export interface EvaluatedServiceOpportunity {
  serviceId: string;
  serviceName: string;
  categoryId: string;
  categoryName: string;
  qualificationStatus: 'qualified' | 'needs_review' | 'rejected';
  fitScore: number;
  commercialScore: number;
  evidenceConfidenceScore: number;
  fitReason: string;
  explanation: string;
  opportunitySignals: DetectedCommercialSignal[];
  matchedRoles: string[];
  priority: 'high' | 'medium' | 'low';
}

export interface OrganizationEvaluationSummary {
  qualificationStatus: 'qualified' | 'needs_review' | 'rejected';
  rejectionReason: string;
  organizationTypes: string[];
  serviceOpportunities: EvaluatedServiceOpportunity[];
  overallRelevanceScore: number;
  summaryReason: string;
}

export function detectOrganizationTypes(text: string, configuredOrgTypes: string[] = []): string[] {
  const lower = text.toLowerCase();
  const matched = new Set<string>();
  for (const opt of ORGANIZATION_TYPE_OPTIONS) {
    if (opt.keywords.some((kw) => lower.includes(kw))) {
      matched.add(opt.id);
    }
  }
  // Keep configured org types only if text actually supports at least one keyword or domain cue
  for (const customType of configuredOrgTypes) {
    const clean = customType.trim().toLowerCase();
    if (clean && !ORGANIZATION_TYPE_OPTIONS.some((o) => o.id === clean) && lower.includes(clean)) {
      matched.add(customType.trim());
    }
  }
  return Array.from(matched);
}

const HARD_NON_PROSPECT_PATTERNS = [
  /\b(list of top \d+|best \d+ agencies|directory listing|job board|compare pricing|wikipedia|news aggregator|coupon code)\b/i,
];

function extractSentenceAround(text: string, term: string): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(term.toLowerCase());
  if (idx === -1) return '';
  const start = Math.max(0, text.lastIndexOf('.', idx - 1) + 1);
  const endPeriod = text.indexOf('.', idx + term.length);
  const end = endPeriod !== -1 ? Math.min(text.length, endPeriod + 1) : Math.min(text.length, idx + 150);
  return text.slice(start, end).replace(/\s+/g, ' ').trim().slice(0, 220);
}

export function evaluateOrganizationServices(input: {
  company: string;
  domain: string;
  website: string;
  businessSummary: string;
  pages: Array<{ url: string; title: string; text: string }>;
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
}): OrganizationEvaluationSummary {
  const primaryUrl = input.pages[0]?.url || input.website || input.searchSourceUrl || '';
  const corpusSegments: Array<{ text: string; url: string }> = [
    ...input.pages.map((p) => ({ text: `${p.title}\n${p.text}`, url: p.url })),
    ...(input.snippet ? [{ text: `${input.company} ${input.snippet}`, url: input.searchSourceUrl || primaryUrl }] : []),
  ];
  const fullText = [input.company, input.businessSummary, ...corpusSegments.map((s) => s.text)].join('\n');
  const fullLower = fullText.toLowerCase();

  // Hard exclusion checks (e.g. listicles / aggregators)
  for (const pat of HARD_NON_PROSPECT_PATTERNS) {
    if (pat.test(`${input.company} ${input.snippet}`) && input.crawledPagesCount <= 1) {
      return {
        qualificationStatus: 'rejected',
        rejectionReason: 'Candidate appears to be a directory, listicle, or aggregator rather than an operating organization.',
        organizationTypes: [],
        serviceOpportunities: [],
        overallRelevanceScore: 0,
        summaryReason: 'Rejected as directory/aggregator.',
      };
    }
  }

  const detectedOrgTypes = detectOrganizationTypes(fullText, input.targetOrgTypes);

  if (input.services.length === 0) {
    return {
      qualificationStatus:
        input.hasVerifiedOrPublishedEmail || (input.decisionMakers.length > 0 && input.businessSummary)
          ? 'qualified'
          : 'needs_review',
      rejectionReason: '',
      organizationTypes: detectedOrgTypes,
      serviceOpportunities: [],
      overallRelevanceScore: 0,
      summaryReason: '',
    };
  }

  const opportunities: EvaluatedServiceOpportunity[] = [];
  let maxExclusionsTriggered = 0;

  for (const svc of input.services) {
    // Check service-specific exclusion criteria
    const excludedBy = svc.exclusionCriteria.find((ex) => ex.trim() && fullLower.includes(ex.toLowerCase()));
    if (excludedBy) {
      maxExclusionsTriggered += 1;
      continue;
    }

    // 1. Service & org type fit (0-35)
    const orgOverlap = svc.targetOrgTypes.filter((ot) => detectedOrgTypes.includes(ot));
    const configuredOrgOverlap = (input.targetOrgTypes || []).filter((ot) => detectedOrgTypes.includes(ot));
    const industryTokens = (input.industry || '')
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    const serviceKeywords = [
      ...svc.name.toLowerCase().split(/[\s,&/]+/),
      ...svc.relevantIndustries.join(' ').toLowerCase().split(/[\s,&/]+/),
      ...industryTokens,
    ].filter((w) => w.length >= 3 && !['and', 'for', 'the', 'with'].includes(w));
    const uniqueKw = Array.from(new Set(serviceKeywords));
    const kwHits = uniqueKw.filter((kw) => fullLower.includes(kw));

    let serviceFit = 0;
    serviceFit += Math.min(16, orgOverlap.length * 8 + configuredOrgOverlap.length * 4);
    serviceFit += Math.min(19, kwHits.length * 4);

    // 2. Evidence-backed commercial opportunity signals (0-30)
    const detectedSignals: DetectedCommercialSignal[] = [];
    const seenSig = new Set<string>();
    const allSignalDefs: ServiceSignalDefinition[] = [
      ...svc.opportunitySignals,
      ...(input.userOpportunitySignals || []).map((label, idx) => ({
        id: `user_sig_${idx}`,
        label,
        description: label,
        patterns: label
          .toLowerCase()
          .split(/[\s,;/]+/)
          .filter((w) => w.length >= 3),
        weight: 14,
      })),
    ];

    let signalScore = 0;
    for (const sig of allSignalDefs) {
      if (seenSig.has(sig.label.toLowerCase())) continue;
      const matchedTerms: string[] = [];
      let foundUrl = primaryUrl;
      let evidenceSnippet = '';

      for (const seg of corpusSegments) {
        const segLower = seg.text.toLowerCase();
        const hits = sig.patterns.filter((pat) => segLower.includes(pat.toLowerCase()));
        if (hits.length > 0) {
          matchedTerms.push(...hits);
          foundUrl = seg.url || foundUrl;
          if (!evidenceSnippet) {
            evidenceSnippet = extractSentenceAround(seg.text, hits[0]);
          }
        }
      }

      if (matchedTerms.length > 0) {
        seenSig.add(sig.label.toLowerCase());
        const uniqueTerms = Array.from(new Set(matchedTerms)).slice(0, 4);
        detectedSignals.push({
          signalId: sig.id,
          label: sig.label,
          evidenceSnippet: evidenceSnippet || `Matched published terms: ${uniqueTerms.join(', ')}`,
          sourceUrl: foundUrl,
          matchedTerms: uniqueTerms,
        });
        signalScore += Math.min(14, sig.weight * 0.65 + uniqueTerms.length * 2);
      }
    }
    signalScore = Math.min(30, Math.round(signalScore));

    // 3. Organization credibility (0-12)
    let orgCredibility = 0;
    if (input.crawledPagesCount >= 2) orgCredibility += 6;
    else if (input.crawledPagesCount === 1) orgCredibility += 3;
    if (input.businessSummary.length >= 35) orgCredibility += 4;
    if (input.hasPhoneOrContactPage) orgCredibility += 2;

    // 4. Decision-maker match for this service (0-13)
    const serviceRolePool = Array.from(
      new Set([...(input.targetRoles || []), ...svc.decisionMakerRoles])
    ).map((r) => r.toLowerCase());
    const matchedRoleStrings = new Set<string>();
    let bestDmScore = 0;
    for (const dm of input.decisionMakers) {
      if (dm.fullName && dm.role) {
        const rLower = dm.role.toLowerCase();
        const roleHit = serviceRolePool.some((target) => {
          const toks = target.split(/\s+/).filter((t) => t.length >= 2);
          return rLower.includes(target) || (toks.length > 0 && toks.every((t) => rLower.includes(t)));
        });
        if (roleHit) {
          matchedRoleStrings.add(`${dm.fullName} (${dm.role})`);
          bestDmScore = Math.max(bestDmScore, 13);
        } else {
          matchedRoleStrings.add(`${dm.fullName} (${dm.role})`);
          bestDmScore = Math.max(bestDmScore, 8);
        }
      } else if (dm.fullName) {
        bestDmScore = Math.max(bestDmScore, 5);
      }
    }

    // 5. Public contactability (0-10)
    let contactScore = 0;
    if (input.hasVerifiedOrPublishedEmail) contactScore = 10;
    else if (input.hasAnyEmail) contactScore = 6;
    else if (input.hasPhoneOrContactPage) contactScore = 3;

    const commercialScore = Math.min(100, Math.round(serviceFit + signalScore + orgCredibility + bestDmScore + contactScore));
    const evidenceConfidenceScore = Math.min(
      100,
      Math.round(
        (input.crawledPagesCount >= 2 ? 30 : input.crawledPagesCount === 1 ? 15 : 5) +
          (input.hasVerifiedOrPublishedEmail ? 30 : input.hasAnyEmail ? 15 : 0) +
          (input.decisionMakers.length > 0 ? 20 : 0) +
          (detectedSignals.length >= 2 ? 20 : detectedSignals.length === 1 ? 10 : 0)
      )
    );

    const hasStrongFit = serviceFit >= 12 || (detectedSignals.length >= 1 && kwHits.length >= 1);
    const hasContactOrPerson =
      input.hasVerifiedOrPublishedEmail || input.hasAnyEmail || input.decisionMakers.length > 0;

    if (!hasStrongFit && detectedSignals.length === 0) {
      continue;
    }

    let svcStatus: EvaluatedServiceOpportunity['qualificationStatus'] = 'rejected';
    if (commercialScore >= 52 && hasStrongFit && hasContactOrPerson && input.crawledPagesCount >= 1) {
      svcStatus = 'qualified';
    } else if (commercialScore >= 32 && (hasStrongFit || detectedSignals.length > 0)) {
      svcStatus = 'needs_review';
    } else {
      continue;
    }

    const orgLabelList = orgOverlap.map(resolveOrgTypeLabel);
    const fitReasonParts = [
      orgLabelList.length > 0 ? `Matches ${orgLabelList.join(', ')} profile` : '',
      kwHits.length > 0 ? `Published focus aligns with ${kwHits.slice(0, 4).join(', ')}` : '',
      detectedSignals.length > 0
        ? `${detectedSignals.length} commercial signal${detectedSignals.length > 1 ? 's' : ''}: ${detectedSignals.map((s) => s.label).slice(0, 2).join('; ')}`
        : '',
    ].filter(Boolean);

    const explanation =
      fitReasonParts.join('. ') ||
      `Organization aligns with ${svc.name} (${svc.categoryName}).`;

    opportunities.push({
      serviceId: svc.id,
      serviceName: svc.name,
      categoryId: svc.categoryId,
      categoryName: svc.categoryName,
      qualificationStatus: svcStatus,
      fitScore: Math.min(100, Math.round((serviceFit / 35) * 100)),
      commercialScore,
      evidenceConfidenceScore,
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
        maxExclusionsTriggered > 0
          ? 'Matched exclusion criteria for selected services.'
          : 'No verifiable fit or commercial opportunity signal found for the selected services.',
      organizationTypes: detectedOrgTypes,
      serviceOpportunities: [],
      overallRelevanceScore: 0,
      summaryReason: 'No qualified service match.',
    };
  }

  const hasQualifiedService = opportunities.some((o) => o.qualificationStatus === 'qualified');
  const orgStatus: OrganizationEvaluationSummary['qualificationStatus'] =
    hasQualifiedService && (input.hasVerifiedOrPublishedEmail || input.hasAnyEmail || input.decisionMakers.length > 0)
      ? 'qualified'
      : 'needs_review';

  return {
    qualificationStatus: orgStatus,
    rejectionReason:
      orgStatus === 'needs_review'
        ? 'Plausible service fit detected, but missing verified public contact or decision-maker evidence.'
        : '',
    organizationTypes: detectedOrgTypes,
    serviceOpportunities: opportunities,
    overallRelevanceScore: opportunities[0].commercialScore,
    summaryReason: `${opportunities.length} matching service(s): ${opportunities
      .slice(0, 3)
      .map((o) => o.serviceName)
      .join(', ')}`,
  };
}
