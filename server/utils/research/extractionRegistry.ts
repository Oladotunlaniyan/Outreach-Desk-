import type { FieldEvidenceEntry, FieldEvidenceStatus, ProspectFieldEvidence } from '../../models/index.ts';

export const EXTRACTED_FIELD_STATUSES = [
  'verified_published',
  'structured_data',
  'page_extracted',
  'snippet',
  'not_found',
] as const;

export type ExtractedFieldStatus = (typeof EXTRACTED_FIELD_STATUSES)[number];

export interface ExtractedField<T> {
  value: T | null;
  status: ExtractedFieldStatus;
  sourceUrl: string | null;
  extractionMethod: string | null;
  extractedAt: Date;
}

const STATUS_PRECEDENCE: Record<ExtractedFieldStatus, number> = {
  verified_published: 5,
  structured_data: 4,
  page_extracted: 3,
  snippet: 2,
  not_found: 0,
};

function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export function createNotFoundField<T>(extractedAt: Date = new Date()): ExtractedField<T> {
  return {
    value: null,
    status: 'not_found',
    sourceUrl: null,
    extractionMethod: null,
    extractedAt,
  };
}

export function createExtractedField<T>(
  value: T | null | undefined,
  status: ExtractedFieldStatus,
  sourceUrl: string | null,
  extractionMethod: string | null,
  extractedAt: Date = new Date()
): ExtractedField<T> {
  if (isEmptyValue(value) || status === 'not_found') {
    return createNotFoundField<T>(extractedAt);
  }
  const normalizedValue = typeof value === 'string' ? (value.trim() as unknown as T) : (value as T);
  return {
    value: normalizedValue,
    status,
    sourceUrl: sourceUrl && sourceUrl.trim() ? sourceUrl.trim() : null,
    extractionMethod: extractionMethod && extractionMethod.trim() ? extractionMethod.trim() : null,
    extractedAt,
  };
}

export function getExtractedStatusRank(status: ExtractedFieldStatus): number {
  return STATUS_PRECEDENCE[status] ?? 0;
}

export function isDeterministicStatus(status: ExtractedFieldStatus): boolean {
  return (
    status === 'verified_published' ||
    status === 'structured_data' ||
    status === 'page_extracted'
  );
}

/**
 * Ensures stronger deterministic evidence is NEVER overwritten by weaker or AI-inferred values.
 */
export function preferStrongerExtractedField<T>(
  current: ExtractedField<T>,
  candidate: ExtractedField<T>
): ExtractedField<T> {
  if (isEmptyValue(candidate.value) || candidate.status === 'not_found') {
    return current;
  }
  if (isEmptyValue(current.value) || current.status === 'not_found') {
    return candidate;
  }

  const currentRank = getExtractedStatusRank(current.status);
  const candidateRank = getExtractedStatusRank(candidate.status);
  if (candidateRank > currentRank) {
    return candidate;
  }
  return current;
}

export function mapRegistryStatusToLegacyFieldStatus(
  status: ExtractedFieldStatus
): FieldEvidenceStatus {
  switch (status) {
    case 'verified_published':
    case 'structured_data':
    case 'page_extracted':
      return 'published';
    case 'snippet':
      return 'search_result';
    case 'not_found':
    default:
      return 'not_found';
  }
}

export function toFieldEvidenceEntry(
  field: ExtractedField<string>,
  note: string,
  legacyStatusOverride?: FieldEvidenceStatus
): FieldEvidenceEntry {
  if (isEmptyValue(field.value) || field.status === 'not_found') {
    return {
      status: 'not_found',
      registryStatus: 'not_found',
      sourceUrl: '',
      extractionMethod: '',
      extractedAt: field.extractedAt,
      note,
    };
  }

  return {
    status: legacyStatusOverride ?? mapRegistryStatusToLegacyFieldStatus(field.status),
    registryStatus: field.status,
    sourceUrl: field.sourceUrl || '',
    extractionMethod: field.extractionMethod || '',
    extractedAt: field.extractedAt,
    note,
  };
}

export interface ProspectExtractionRegistry {
  company: ExtractedField<string>;
  website: ExtractedField<string>;
  fullName: ExtractedField<string>;
  role: ExtractedField<string>;
  email: ExtractedField<string>;
  phone: ExtractedField<string>;
  linkedinUrl: ExtractedField<string>;
  location: ExtractedField<string>;
  businessSummary: ExtractedField<string>;
}

export function createEmptyExtractionRegistry(now: Date = new Date()): ProspectExtractionRegistry {
  return {
    company: createNotFoundField<string>(now),
    website: createNotFoundField<string>(now),
    fullName: createNotFoundField<string>(now),
    role: createNotFoundField<string>(now),
    email: createNotFoundField<string>(now),
    phone: createNotFoundField<string>(now),
    linkedinUrl: createNotFoundField<string>(now),
    location: createNotFoundField<string>(now),
    businessSummary: createNotFoundField<string>(now),
  };
}

export function mergeRegistryField<K extends keyof ProspectExtractionRegistry>(
  registry: ProspectExtractionRegistry,
  key: K,
  candidate: ExtractedField<string>
): void {
  registry[key] = preferStrongerExtractedField(registry[key], candidate);
}

export function buildFieldEvidenceFromRegistry(
  registry: ProspectExtractionRegistry,
  notes: Partial<Record<keyof ProspectFieldEvidence, string>> = {}
): ProspectFieldEvidence {
  return {
    fullName: toFieldEvidenceEntry(
      registry.fullName,
      notes.fullName ||
        (registry.fullName.value
          ? `Extracted via ${registry.fullName.extractionMethod || 'deterministic parser'}.`
          : 'No named decision-maker found in source material.')
    ),
    role: toFieldEvidenceEntry(
      registry.role,
      notes.role ||
        (registry.role.value
          ? `Extracted via ${registry.role.extractionMethod || 'deterministic parser'}.`
          : 'No job title established from source material.')
    ),
    email: toFieldEvidenceEntry(
      registry.email,
      notes.email ||
        (registry.email.value
          ? `Extracted via ${registry.email.extractionMethod || 'deterministic parser'}.`
          : 'No publicly published email found on searched pages.')
    ),
    linkedinUrl: toFieldEvidenceEntry(
      registry.linkedinUrl,
      notes.linkedinUrl ||
        (registry.linkedinUrl.value
          ? `Extracted via ${registry.linkedinUrl.extractionMethod || 'deterministic parser'}.`
          : 'No verified LinkedIn profile URL found.')
    ),
    businessSummary: toFieldEvidenceEntry(
      registry.businessSummary,
      notes.businessSummary ||
        (registry.businessSummary.value
          ? `Extracted via ${registry.businessSummary.extractionMethod || 'extractive summary'}.`
          : 'No company description established.')
    ),
    location: toFieldEvidenceEntry(
      registry.location,
      notes.location ||
        (registry.location.value
          ? `Extracted via ${registry.location.extractionMethod || 'deterministic parser'}.`
          : 'Company location was not established from source material.')
    ),
  };
}
