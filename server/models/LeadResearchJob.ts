import mongoose, { Schema, type Document, type Model } from 'mongoose';

export const RESEARCH_JOB_STATUSES = [
  'Pending',
  'Running',
  'Paused',
  'Completed',
  'Failed',
  'Cancelled',
] as const;

export type ResearchJobStatus = (typeof RESEARCH_JOB_STATUSES)[number];

export const EMAIL_CONFIDENCE_LEVELS = [
  'verified_published',
  'published_generic',
  'inferred_unverified',
  'not_found',
] as const;

export type EmailConfidenceLevel = (typeof EMAIL_CONFIDENCE_LEVELS)[number];

export const PROSPECT_REVIEW_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'imported',
] as const;

export type ProspectReviewStatus = (typeof PROSPECT_REVIEW_STATUSES)[number];

export const RESEARCH_ENRICHMENT_MODES = ['deterministic', 'hybrid', 'ai'] as const;
export type ResearchEnrichmentMode = (typeof RESEARCH_ENRICHMENT_MODES)[number];

export const DISCOVERY_CATEGORIES = ['businesses', 'creators', 'individuals'] as const;
export type DiscoveryCategory = (typeof DISCOVERY_CATEGORIES)[number];

export const FIELD_EVIDENCE_STATUSES = [
  'published',
  'search_result',
  'ai_inferred',
  'not_found',
] as const;

export type FieldEvidenceStatus = (typeof FIELD_EVIDENCE_STATUSES)[number];

export const REGISTRY_FIELD_STATUSES = [
  'verified_published',
  'structured_data',
  'page_extracted',
  'snippet',
  'not_found',
] as const;

export type RegistryFieldStatus = (typeof REGISTRY_FIELD_STATUSES)[number];

export const EVIDENCE_CONFIDENCE_TIERS = ['high', 'medium', 'low', 'none'] as const;

export type EvidenceConfidenceTier = (typeof EVIDENCE_CONFIDENCE_TIERS)[number];

export interface FieldEvidenceEntry {
  status: FieldEvidenceStatus;
  registryStatus?: RegistryFieldStatus;
  sourceUrl: string;
  extractionMethod?: string;
  extractedAt?: Date;
  note: string;
}

export interface ProspectFieldEvidence {
  fullName: FieldEvidenceEntry;
  role: FieldEvidenceEntry;
  email: FieldEvidenceEntry;
  linkedinUrl: FieldEvidenceEntry;
  businessSummary: FieldEvidenceEntry;
  location: FieldEvidenceEntry;
}

export interface RelevanceBreakdown {
  industry: number;
  geography: number;
  partnership: number;
  decisionMaker: number;
  evidence: number;
}

export interface ResearchCandidateChannelMeta {
  platform?: string;
  channelId?: string;
  channelUrl?: string;
  customUrl?: string;
  subscriberCount?: number | null;
  country?: string;
  externalLinks?: string[];
  descriptionEmails?: string[];
}

export interface ResearchCandidateEntry {
  company: string;
  domain: string;
  website: string;
  title: string;
  snippet: string;
  searchSourceUrl: string;
  sourceAdapter?: string;
  category?: DiscoveryCategory;
  location?: string;
  channelMeta?: ResearchCandidateChannelMeta;
  processed: boolean;
}

export interface ResearchProspectDraftEmail {
  subject: string;
  text: string;
  html: string;
  personalizationNotes: string[];
  missingInformation: string[];
  generatedAt?: Date;
  model?: string;
  senderProfileUsed?: boolean;
  edited: boolean;
}

export interface ProspectSocialLinks {
  linkedin?: string;
  youtube?: string;
  twitter?: string;
  instagram?: string;
  github?: string;
  other?: string[];
}

export interface ProspectEmailVerification {
  status: 'published' | 'extracted' | 'invalid' | 'unverified' | 'unavailable';
  domain: string;
  syntaxValid: boolean;
  isDisposable: boolean;
  isRoleBased: boolean;
  dnsStatus: string;
  hasMx: boolean;
  mxHosts: string[];
  note: string;
}

export const QUALIFICATION_STATUSES = ['qualified', 'needs_review', 'rejected'] as const;
export type QualificationStatus = (typeof QUALIFICATION_STATUSES)[number];

export const PROSPECT_CATEGORIES = ['organization', 'individual', 'creator'] as const;
export type ProspectCategory = (typeof PROSPECT_CATEGORIES)[number];

export const PROSPECT_RELATIONSHIP_ROLES = [
  'potential_buyer',
  'competitor_provider',
  'partner_collaborator',
  'sponsor_funder',
  'referral_source',
  'irrelevant',
] as const;
export type ProspectRelationshipRole = (typeof PROSPECT_RELATIONSHIP_ROLES)[number];

export const SIGNAL_CONFIDENCE_LEVELS = ['high', 'medium', 'low'] as const;
export type SignalConfidenceLevel = (typeof SIGNAL_CONFIDENCE_LEVELS)[number];

export interface ProspectOpportunitySignal {
  signalId: string;
  label: string;
  evidenceSnippet: string;
  sourceUrl: string;
  matchedTerms: string[];
  sourceType?: string;
  detectedDate?: string;
  confidenceLevel?: SignalConfidenceLevel;
  whyItIndicatesOpportunity?: string;
}

export interface ServiceOpportunityScoreBreakdown {
  orgFit: number;
  serviceRelevance: number;
  opportunityEvidence: number;
  decisionMakerRelevance: number;
  contactConfidence: number;
}

export interface ProspectServiceOpportunity {
  serviceId: string;
  serviceName: string;
  categoryId: string;
  categoryName: string;
  qualificationStatus: QualificationStatus;
  relationshipRole?: ProspectRelationshipRole;
  fitScore: number;
  commercialScore: number;
  evidenceConfidenceScore: number;
  scoreBreakdown?: ServiceOpportunityScoreBreakdown;
  fitReason: string;
  explanation: string;
  opportunitySignals: ProspectOpportunitySignal[];
  matchedRoles: string[];
  priority: 'high' | 'medium' | 'low';
}

export interface ProspectDecisionMaker {
  fullName: string;
  firstName: string;
  lastName: string;
  role: string;
  email: string;
  emailConfidence: EmailConfidenceLevel;
  emailVerification?: ProspectEmailVerification;
  phone?: string;
  linkedinUrl: string;
  sourceUrl: string;
  extractionMethod: string;
  matchedServiceIds?: string[];
}

export interface ResearchProspectSubdoc {
  _id?: mongoose.Types.ObjectId;
  company: string;
  domain: string;
  industry: string;
  location: string;
  website: string;
  businessSummary: string;
  prospectCategory?: ProspectCategory;
  relationshipRole?: ProspectRelationshipRole;
  primaryActivity?: string;
  whyWorthApproaching?: string;
  organizationTypes?: string[];
  qualificationStatus?: QualificationStatus;
  rejectionReason?: string;
  serviceOpportunities?: ProspectServiceOpportunity[];
  decisionMakers?: ProspectDecisionMaker[];
  fullName: string;
  firstName: string;
  lastName: string;
  role: string;
  email: string;
  phone?: string;
  emailConfidence: EmailConfidenceLevel;
  emailEvidence: {
    foundOnUrl: string;
    contactType: 'personal' | 'role_based' | 'snippet_only' | 'none';
    verificationNote: string;
  };
  emailVerification?: ProspectEmailVerification;
  fieldEvidence?: ProspectFieldEvidence;
  evidenceConfidence?: EvidenceConfidenceTier;
  relevanceScore?: number;
  relevanceBreakdown?: RelevanceBreakdown;
  sourceUrls: string[];
  linkedinUrl: string;
  socialLinks?: ProspectSocialLinks;
  sourceAdapter?: string;
  enrichmentModeUsed?: ResearchEnrichmentMode;
  channelMeta?: ResearchCandidateChannelMeta;
  relevanceNotes: string;
  duplicateStatus: {
    isDuplicate: boolean;
    matchType: 'none' | 'email' | 'website_domain' | 'company_and_location' | 'suppressed';
    existingLeadId?: string;
    existingLeadName?: string;
    existingLeadEmail?: string;
    reason: string;
  };
  reviewStatus: ProspectReviewStatus;
  importedLeadId?: mongoose.Types.ObjectId;
  draftEmail?: ResearchProspectDraftEmail | null;
}

export interface LeadResearchJobDocument extends Document {
  query: {
    industry: string;
    location: string;
    locations?: string[];
    isGlobal?: boolean;
    selectedServiceIds?: string[];
    targetOrgTypes?: string[];
    opportunitySignals?: string[];
    customServices?: Array<Record<string, unknown>>;
    targetRoles: string[];
    desiredCount: number;
    notes: string;
    enrichmentMode?: ResearchEnrichmentMode;
    category?: DiscoveryCategory;
  };
  status: ResearchJobStatus;
  progress: {
    totalTarget: number;
    discoveredCount: number;
    companiesDiscoveredCount: number;
    organizationsIdentified?: number;
    organizationsRejected?: number;
    organizationsNeedsReview?: number;
    qualifiedOrganizationsCount?: number;
    serviceOpportunitiesCount?: number;
    publicContactsCount?: number;
    decisionMakersFoundCount: number;
    verifiedEmailCount: number;
    importedCount: number;
    searchedQueriesCount: number;
    crawledSitesCount: number;
    topUpRounds: number;
    maxSearchBudget: number;
    batchSize: number;
    currentBatch: number;
    processedCandidateCount: number;
    totalCandidatesQueued: number;
    lastStepMessage: string;
  };
  searchQueriesExecuted: string[];
  rawCandidates: ResearchCandidateEntry[];
  prospects: ResearchProspectSubdoc[];
  lastError?: {
    code: string;
    message: string;
    retryAfterSeconds?: number;
    at: Date;
  } | null;
  resumeAfter?: Date | null;
  workerLease?: {
    owner?: string;
    expiresAt?: Date;
  };
  startedAt?: Date;
  pausedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ResearchChannelMetaSchema = new Schema<ResearchCandidateChannelMeta>(
  {
    platform: { type: String, default: '' },
    channelId: { type: String, default: '' },
    channelUrl: { type: String, default: '' },
    customUrl: { type: String, default: '' },
    subscriberCount: { type: Number, default: null },
    country: { type: String, default: '' },
    externalLinks: { type: [String], default: [] },
    descriptionEmails: { type: [String], default: [] },
  },
  { _id: false }
);

const ResearchCandidateSchema = new Schema<ResearchCandidateEntry>(
  {
    company: { type: String, default: '', trim: true },
    domain: { type: String, default: '', trim: true, lowercase: true },
    website: { type: String, default: '', trim: true },
    title: { type: String, default: '', trim: true },
    snippet: { type: String, default: '', trim: true },
    searchSourceUrl: { type: String, default: '', trim: true },
    sourceAdapter: { type: String, default: '' },
    category: { type: String, enum: DISCOVERY_CATEGORIES, default: 'businesses' },
    location: { type: String, default: '' },
    channelMeta: { type: ResearchChannelMetaSchema, default: undefined },
    processed: { type: Boolean, default: false },
  },
  { _id: false }
);

const FieldEvidenceEntrySchema = new Schema<FieldEvidenceEntry>(
  {
    status: {
      type: String,
      enum: FIELD_EVIDENCE_STATUSES,
      default: 'not_found',
    },
    registryStatus: {
      type: String,
      enum: REGISTRY_FIELD_STATUSES,
      default: 'not_found',
    },
    sourceUrl: { type: String, default: '', trim: true, maxlength: 500 },
    extractionMethod: { type: String, default: '', trim: true, maxlength: 120 },
    extractedAt: { type: Date },
    note: { type: String, default: '', trim: true, maxlength: 300 },
  },
  { _id: false }
);

const ProspectOpportunitySignalSchema = new Schema<ProspectOpportunitySignal>(
  {
    signalId: { type: String, default: '' },
    label: { type: String, default: '' },
    evidenceSnippet: { type: String, default: '' },
    sourceUrl: { type: String, default: '' },
    matchedTerms: { type: [String], default: [] },
    sourceType: { type: String, default: '' },
    detectedDate: { type: String, default: '' },
    confidenceLevel: { type: String, enum: SIGNAL_CONFIDENCE_LEVELS, default: 'medium' },
    whyItIndicatesOpportunity: { type: String, default: '' },
  },
  { _id: false }
);

const ServiceOpportunityScoreBreakdownSchema = new Schema<ServiceOpportunityScoreBreakdown>(
  {
    orgFit: { type: Number, default: 0 },
    serviceRelevance: { type: Number, default: 0 },
    opportunityEvidence: { type: Number, default: 0 },
    decisionMakerRelevance: { type: Number, default: 0 },
    contactConfidence: { type: Number, default: 0 },
  },
  { _id: false }
);

const ProspectServiceOpportunitySchema = new Schema<ProspectServiceOpportunity>(
  {
    serviceId: { type: String, default: '' },
    serviceName: { type: String, default: '' },
    categoryId: { type: String, default: '' },
    categoryName: { type: String, default: '' },
    qualificationStatus: { type: String, enum: QUALIFICATION_STATUSES, default: 'needs_review' },
    relationshipRole: {
      type: String,
      enum: PROSPECT_RELATIONSHIP_ROLES,
      default: 'potential_buyer',
    },
    fitScore: { type: Number, default: 0 },
    commercialScore: { type: Number, default: 0 },
    evidenceConfidenceScore: { type: Number, default: 0 },
    scoreBreakdown: { type: ServiceOpportunityScoreBreakdownSchema, default: undefined },
    fitReason: { type: String, default: '' },
    explanation: { type: String, default: '' },
    opportunitySignals: { type: [ProspectOpportunitySignalSchema], default: [] },
    matchedRoles: { type: [String], default: [] },
    priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
  },
  { _id: false }
);

const ProspectDecisionMakerSchema = new Schema<ProspectDecisionMaker>(
  {
    fullName: { type: String, default: '' },
    firstName: { type: String, default: '' },
    lastName: { type: String, default: '' },
    role: { type: String, default: '' },
    email: { type: String, default: '' },
    emailConfidence: { type: String, enum: EMAIL_CONFIDENCE_LEVELS, default: 'not_found' },
    phone: { type: String, default: '' },
    linkedinUrl: { type: String, default: '' },
    sourceUrl: { type: String, default: '' },
    extractionMethod: { type: String, default: '' },
    matchedServiceIds: { type: [String], default: [] },
  },
  { _id: false }
);

const ResearchProspectSchema = new Schema<ResearchProspectSubdoc>(
  {
    company: { type: String, required: true, trim: true, maxlength: 160 },
    domain: { type: String, default: '', trim: true, lowercase: true, maxlength: 200 },
    industry: { type: String, default: '', trim: true, maxlength: 120 },
    location: { type: String, default: '', trim: true, maxlength: 160 },
    website: { type: String, default: '', trim: true, maxlength: 500 },
    businessSummary: { type: String, default: '', trim: true, maxlength: 1000 },
    prospectCategory: {
      type: String,
      enum: PROSPECT_CATEGORIES,
      default: 'organization',
    },
    relationshipRole: {
      type: String,
      enum: PROSPECT_RELATIONSHIP_ROLES,
      default: 'potential_buyer',
    },
    primaryActivity: { type: String, default: '', trim: true, maxlength: 500 },
    whyWorthApproaching: { type: String, default: '', trim: true, maxlength: 600 },
    organizationTypes: { type: [String], default: [] },
    qualificationStatus: { type: String, enum: QUALIFICATION_STATUSES, default: 'qualified' },
    rejectionReason: { type: String, default: '', trim: true, maxlength: 400 },
    serviceOpportunities: { type: [ProspectServiceOpportunitySchema], default: [] },
    decisionMakers: { type: [ProspectDecisionMakerSchema], default: [] },
    fullName: { type: String, default: '', trim: true, maxlength: 160 },
    firstName: { type: String, default: '', trim: true, maxlength: 80 },
    lastName: { type: String, default: '', trim: true, maxlength: 80 },
    role: { type: String, default: '', trim: true, maxlength: 160 },
    email: { type: String, default: '', trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, default: '', trim: true, maxlength: 60 },
    emailConfidence: {
      type: String,
      enum: EMAIL_CONFIDENCE_LEVELS,
      default: 'not_found',
    },
    emailEvidence: {
      foundOnUrl: { type: String, default: '', trim: true },
      contactType: {
        type: String,
        enum: ['personal', 'role_based', 'snippet_only', 'none'],
        default: 'none',
      },
      verificationNote: { type: String, default: '', trim: true },
    },
    emailVerification: {
      type: {
        status: {
          type: String,
          enum: ['published', 'extracted', 'invalid', 'unverified', 'unavailable'],
          default: 'unavailable',
        },
        domain: { type: String, default: '' },
        syntaxValid: { type: Boolean, default: false },
        isDisposable: { type: Boolean, default: false },
        isRoleBased: { type: Boolean, default: false },
        dnsStatus: { type: String, default: 'not_checked' },
        hasMx: { type: Boolean, default: false },
        mxHosts: { type: [String], default: [] },
        note: { type: String, default: '' },
      },
      default: undefined,
    },
    fieldEvidence: {
      fullName: { type: FieldEvidenceEntrySchema, default: () => ({ status: 'not_found', sourceUrl: '', note: '' }) },
      role: { type: FieldEvidenceEntrySchema, default: () => ({ status: 'not_found', sourceUrl: '', note: '' }) },
      email: { type: FieldEvidenceEntrySchema, default: () => ({ status: 'not_found', sourceUrl: '', note: '' }) },
      linkedinUrl: { type: FieldEvidenceEntrySchema, default: () => ({ status: 'not_found', sourceUrl: '', note: '' }) },
      businessSummary: { type: FieldEvidenceEntrySchema, default: () => ({ status: 'not_found', sourceUrl: '', note: '' }) },
      location: { type: FieldEvidenceEntrySchema, default: () => ({ status: 'not_found', sourceUrl: '', note: '' }) },
    },
    evidenceConfidence: {
      type: String,
      enum: EVIDENCE_CONFIDENCE_TIERS,
      default: 'none',
    },
    relevanceScore: { type: Number, default: 0, min: 0, max: 100 },
    relevanceBreakdown: {
      industry: { type: Number, default: 0, min: 0, max: 100 },
      geography: { type: Number, default: 0, min: 0, max: 100 },
      partnership: { type: Number, default: 0, min: 0, max: 100 },
      decisionMaker: { type: Number, default: 0, min: 0, max: 100 },
      evidence: { type: Number, default: 0, min: 0, max: 100 },
    },
    sourceUrls: { type: [String], default: [] },
    linkedinUrl: { type: String, default: '', trim: true, maxlength: 500 },
    socialLinks: {
      linkedin: { type: String, default: '' },
      youtube: { type: String, default: '' },
      twitter: { type: String, default: '' },
      instagram: { type: String, default: '' },
      github: { type: String, default: '' },
      other: { type: [String], default: [] },
    },
    sourceAdapter: { type: String, default: '' },
    enrichmentModeUsed: { type: String, enum: RESEARCH_ENRICHMENT_MODES, default: 'deterministic' },
    channelMeta: { type: ResearchChannelMetaSchema, default: undefined },
    relevanceNotes: { type: String, default: '', trim: true, maxlength: 600 },
    duplicateStatus: {
      isDuplicate: { type: Boolean, default: false },
      matchType: {
        type: String,
        enum: ['none', 'email', 'website_domain', 'company_and_location', 'suppressed'],
        default: 'none',
      },
      existingLeadId: { type: String, default: undefined },
      existingLeadName: { type: String, default: undefined },
      existingLeadEmail: { type: String, default: undefined },
      reason: { type: String, default: '' },
    },
    reviewStatus: {
      type: String,
      enum: PROSPECT_REVIEW_STATUSES,
      default: 'pending',
    },
    importedLeadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
    draftEmail: {
      type: {
        subject: { type: String, default: '', trim: true, maxlength: 250 },
        text: { type: String, default: '', maxlength: 15000 },
        html: { type: String, default: '', maxlength: 30000 },
        personalizationNotes: { type: [String], default: [] },
        missingInformation: { type: [String], default: [] },
        generatedAt: { type: Date },
        model: { type: String, default: '' },
        senderProfileUsed: { type: Boolean, default: false },
        edited: { type: Boolean, default: false },
      },
      default: null,
    },
  },
  { _id: true }
);

const LeadResearchJobSchema = new Schema<LeadResearchJobDocument>(
  {
    query: {
      industry: { type: String, required: true, trim: true, maxlength: 120 },
      location: { type: String, required: true, trim: true, maxlength: 120 },
      locations: { type: [String], default: [] },
      isGlobal: { type: Boolean, default: false },
      selectedServiceIds: { type: [String], default: [] },
      targetOrgTypes: { type: [String], default: [] },
      opportunitySignals: { type: [String], default: [] },
      customServices: { type: [Schema.Types.Mixed], default: [] },
      targetRoles: { type: [String], default: [] },
      desiredCount: { type: Number, required: true, min: 1, max: 30 },
      notes: { type: String, default: '', trim: true, maxlength: 400 },
      enrichmentMode: { type: String, enum: RESEARCH_ENRICHMENT_MODES, default: 'deterministic' },
      category: { type: String, enum: DISCOVERY_CATEGORIES, default: 'businesses' },
    },
    status: {
      type: String,
      enum: RESEARCH_JOB_STATUSES,
      default: 'Pending',
      index: true,
    },
    progress: {
      totalTarget: { type: Number, default: 10, min: 1 },
      discoveredCount: { type: Number, default: 0, min: 0 },
      companiesDiscoveredCount: { type: Number, default: 0, min: 0 },
      organizationsIdentified: { type: Number, default: 0, min: 0 },
      organizationsRejected: { type: Number, default: 0, min: 0 },
      organizationsNeedsReview: { type: Number, default: 0, min: 0 },
      qualifiedOrganizationsCount: { type: Number, default: 0, min: 0 },
      serviceOpportunitiesCount: { type: Number, default: 0, min: 0 },
      publicContactsCount: { type: Number, default: 0, min: 0 },
      decisionMakersFoundCount: { type: Number, default: 0, min: 0 },
      verifiedEmailCount: { type: Number, default: 0, min: 0 },
      importedCount: { type: Number, default: 0, min: 0 },
      searchedQueriesCount: { type: Number, default: 0, min: 0 },
      crawledSitesCount: { type: Number, default: 0, min: 0 },
      topUpRounds: { type: Number, default: 0, min: 0 },
      maxSearchBudget: { type: Number, default: 8, min: 1 },
      batchSize: { type: Number, default: 3, min: 1 },
      currentBatch: { type: Number, default: 0, min: 0 },
      processedCandidateCount: { type: Number, default: 0, min: 0 },
      totalCandidatesQueued: { type: Number, default: 0, min: 0 },
      lastStepMessage: { type: String, default: 'Queued for research' },
    },
    searchQueriesExecuted: { type: [String], default: [] },
    rawCandidates: { type: [ResearchCandidateSchema], default: [] },
    prospects: { type: [ResearchProspectSchema], default: [] },
    lastError: {
      type: {
        code: { type: String, default: '' },
        message: { type: String, default: '' },
        retryAfterSeconds: { type: Number },
        at: { type: Date },
      },
      default: null,
    },
    resumeAfter: { type: Date, default: null },
    workerLease: {
      owner: { type: String },
      expiresAt: { type: Date },
    },
    startedAt: { type: Date },
    pausedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

LeadResearchJobSchema.index({ createdAt: -1 });
LeadResearchJobSchema.index({ status: 1, updatedAt: -1 });

export const LeadResearchJob: Model<LeadResearchJobDocument> =
  mongoose.models.LeadResearchJob ||
  mongoose.model<LeadResearchJobDocument>('LeadResearchJob', LeadResearchJobSchema);
