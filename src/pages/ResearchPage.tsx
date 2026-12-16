import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Edit3,
  ExternalLink,
  Globe,
  Layers,
  Mail,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { ApiError, apiFetch } from '../lib/api';
import type {
  AiEmailLength,
  AiStatusResponse,
  AiWritingTone,
  DiscoveryCategory,
  EmailConfidenceLevel,
  EvidenceConfidenceTier,
  FieldEvidenceStatus,
  MailboxItem,
  MailboxesListResponse,
  QualificationStatus,
  ResearchEnrichmentMode,
  ResearchGenerateEmailsResponse,
  ResearchImportResponse,
  ResearchJobItem,
  ResearchJobResponse,
  ResearchJobsListResponse,
  ResearchProspectItem,
  ResearchServiceDefinitionItem,
  ResearchServicesCatalogResponse,
  SenderProfileResponse,
} from '../types/outreach';

interface ResearchPageProps {
  refreshSignal?: number;
  onNavigateToLeads: () => void;
  onNavigateToCampaigns: () => void;
  onNavigateToSettings: () => void;
  onImported?: () => void;
}

function safeHttpUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function confidenceBadgeMeta(confidence: EmailConfidenceLevel): {
  label: string;
  classes: string;
} {
  switch (confidence) {
    case 'verified_published':
      return {
        label: 'Verified published',
        classes:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900',
      };
    case 'published_generic':
      return {
        label: 'Published generic',
        classes:
          'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900',
      };
    case 'inferred_unverified':
      return {
        label: 'Unverified / snippet',
        classes:
          'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900',
      };
    case 'not_found':
    default:
      return {
        label: 'No email found',
        classes:
          'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
      };
  }
}

function qualificationBadgeMeta(status: QualificationStatus | undefined): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'qualified':
      return {
        label: 'Qualified',
        classes:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900',
      };
    case 'needs_review':
      return {
        label: 'Needs review',
        classes:
          'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        classes:
          'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900',
      };
    default:
      return {
        label: 'Qualified',
        classes:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900',
      };
  }
}

function jobStatusClasses(status: ResearchJobItem['status']): string {
  switch (status) {
    case 'Running':
    case 'Pending':
      return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900';
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900';
    case 'Paused':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900';
    case 'Failed':
      return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900';
    case 'Cancelled':
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
  }
}

function duplicateBadgeLabel(p: ResearchProspectItem): string | null {
  if (!p.duplicateStatus?.isDuplicate) return null;
  switch (p.duplicateStatus.matchType) {
    case 'suppressed':
      return 'Suppressed';
    case 'email':
      return 'Email in Leads';
    case 'website_domain':
      return 'Domain in Leads';
    case 'company_and_location':
      return 'Company in Leads';
    default:
      return 'Duplicate';
  }
}

function evidenceTierBadgeMeta(tier: EvidenceConfidenceTier): {
  label: string;
  classes: string;
} {
  switch (tier) {
    case 'high':
      return {
        label: 'High evidence',
        classes:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900',
      };
    case 'medium':
      return {
        label: 'Medium evidence',
        classes:
          'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900',
      };
    case 'low':
      return {
        label: 'Low evidence',
        classes:
          'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900',
      };
    case 'none':
    default:
      return {
        label: 'Unverified',
        classes:
          'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
      };
  }
}

function fieldEvidenceLabel(status: FieldEvidenceStatus): string {
  switch (status) {
    case 'published':
      return 'Published';
    case 'search_result':
      return 'Search snippet';
    case 'ai_inferred':
      return 'AI inferred';
    case 'not_found':
    default:
      return 'Not found';
  }
}

function prospectCategoryLabel(category?: string): string {
  switch (category) {
    case 'creator':
      return 'Creator';
    case 'individual':
      return 'Individual';
    case 'organization':
    default:
      return 'Organization';
  }
}

function relationshipRoleLabel(role?: string): string {
  switch (role) {
    case 'partner_collaborator':
      return 'Partner / Collaborator';
    case 'sponsor_funder':
      return 'Sponsor / Funder';
    case 'referral_source':
      return 'Referral source';
    case 'competitor_provider':
      return 'Competitor';
    case 'irrelevant':
      return 'Irrelevant';
    case 'potential_buyer':
    default:
      return 'Potential buyer';
  }
}

function signalSourceLabel(sourceType?: string): string {
  switch (sourceType) {
    case 'docs_portal':
      return 'Docs portal';
    case 'careers_page':
      return 'Careers';
    case 'events_page':
      return 'Events / CFP';
    case 'announcement_blog':
      return 'Blog / Changelog';
    case 'product_page':
      return 'Product page';
    case 'creator_channel':
      return 'Creator channel';
    case 'company_homepage':
      return 'Homepage';
    case 'search_snippet':
      return 'Search snippet';
    default:
      return 'Web source';
  }
}

function parseCommaList(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

function parseSignalList(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[;\n|]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

export function ResearchPage({
  refreshSignal = 0,
  onNavigateToLeads,
  onNavigateToCampaigns,
  onNavigateToSettings,
  onImported,
}: ResearchPageProps) {
  // Service catalogue & custom services
  const [catalog, setCatalog] = useState<ResearchServicesCatalogResponse | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>('software_engineering');
  const [selectedServiceIds, setSelectedServiceIds] = useState<Set<string>>(new Set());
  const [showAdvancedConfig, setShowAdvancedConfig] = useState(false);

  // Custom Service Modal state
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customDescription, setCustomDescription] = useState('');
  const [customDeliverables, setCustomDeliverables] = useState('');
  const [customIcp, setCustomIcp] = useState('');
  const [customOrgTypesInput, setCustomOrgTypesInput] = useState('');
  const [customIndustriesInput, setCustomIndustriesInput] = useState('');
  const [customRolesInput, setCustomRolesInput] = useState('');
  const [customSignalsInput, setCustomSignalsInput] = useState('');
  const [customExclusionsInput, setCustomExclusionsInput] = useState('');
  const [savingCustomService, setSavingCustomService] = useState(false);

  // Search criteria form
  const [industry, setIndustry] = useState('');
  const [location, setLocation] = useState('');
  const [isGlobal, setIsGlobal] = useState(false);
  const [selectedOrgTypes, setSelectedOrgTypes] = useState<Set<string>>(new Set());
  const [customOrgTypesFreeform, setCustomOrgTypesFreeform] = useState('');
  const [rolesInput, setRolesInput] = useState('');
  const [rolesManuallyEdited, setRolesManuallyEdited] = useState(false);
  const [signalsInput, setSignalsInput] = useState('');
  const [desiredCount, setDesiredCount] = useState(10);
  const [category, setCategory] = useState<DiscoveryCategory>('businesses');
  const [enrichmentMode, setEnrichmentMode] = useState<'' | ResearchEnrichmentMode>('');
  const [notes, setNotes] = useState('');
  const [startingJob, setStartingJob] = useState(false);

  // Jobs & environment readiness
  const [jobs, setJobs] = useState<ResearchJobItem[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);
  const [senderReady, setSenderReady] = useState<boolean | null>(null);
  const [mailboxes, setMailboxes] = useState<MailboxItem[]>([]);
  const [qualificationFilter, setQualificationFilter] = useState<
    'all' | 'qualified' | 'needs_review'
  >('all');

  // Feedback / errors
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [jobActionBusy, setJobActionBusy] = useState(false);

  // Selection for drafts & import
  const [selectedProspectIds, setSelectedProspectIds] = useState<Set<string>>(new Set());

  // Inline contact editor
  const [editingProspectId, setEditingProspectId] = useState<string | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [savingProspect, setSavingProspect] = useState(false);

  // Draft viewer/editor modal
  const [activeDraftProspectId, setActiveDraftProspectId] = useState<string | null>(null);
  const [draftSubjectInput, setDraftSubjectInput] = useState('');
  const [draftBodyInput, setDraftBodyInput] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);

  // First-touch generation controls
  const [draftTone, setDraftTone] = useState<AiWritingTone>('professional');
  const [draftLength, setDraftLength] = useState<AiEmailLength>('short');
  const [draftObjective, setDraftObjective] = useState('');
  const [generatingDrafts, setGeneratingDrafts] = useState(false);

  // Import controls
  const [allowInferredEmails, setAllowInferredEmails] = useState(false);
  const [createDraftCampaign, setCreateDraftCampaign] = useState(false);
  const [campaignName, setCampaignName] = useState('');
  const [selectedMailboxId, setSelectedMailboxId] = useState('');
  const [importingProspects, setImportingProspects] = useState(false);
  const [lastImportResult, setLastImportResult] = useState<ResearchImportResponse | null>(null);

  const activeJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) || jobs[0] || null,
    [jobs, selectedJobId]
  );

  const activeDraftProspect = useMemo(
    () => activeJob?.prospects.find((p) => p.id === activeDraftProspectId) || null,
    [activeJob, activeDraftProspectId]
  );

  const selectedServicesList = useMemo(() => {
    if (!catalog) return [] as ResearchServiceDefinitionItem[];
    return catalog.services.filter((s) => selectedServiceIds.has(s.id));
  }, [catalog, selectedServiceIds]);

  const suggestedRolesFromServices = useMemo(() => {
    const roles = new Set<string>();
    for (const svc of selectedServicesList) {
      for (const r of svc.decisionMakerRoles) roles.add(r);
    }
    return Array.from(roles).slice(0, 10);
  }, [selectedServicesList]);

  const suggestedOrgTypesFromServices = useMemo(() => {
    const ids = new Set<string>();
    for (const svc of selectedServicesList) {
      for (const ot of svc.targetOrgTypes) ids.add(ot);
    }
    return Array.from(ids);
  }, [selectedServicesList]);

  const suggestedSignalsFromServices = useMemo(() => {
    const sigs = new Set<string>();
    for (const svc of selectedServicesList) {
      for (const s of svc.opportunitySignals) sigs.add(s.label);
    }
    return Array.from(sigs).slice(0, 10);
  }, [selectedServicesList]);

  // Keep decision-maker roles synchronized with selected services unless user manually edited
  useEffect(() => {
    if (rolesManuallyEdited) return;
    if (suggestedRolesFromServices.length > 0) {
      setRolesInput(suggestedRolesFromServices.slice(0, 6).join(', '));
    }
  }, [suggestedRolesFromServices, rolesManuallyEdited]);

  const orgTypeLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const opt of catalog?.organizationTypes || []) {
      map.set(opt.id, opt.label);
    }
    return map;
  }, [catalog]);

  const serviceNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of catalog?.services || []) {
      map.set(s.id, s.name);
    }
    return map;
  }, [catalog]);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const res = await apiFetch<ResearchServicesCatalogResponse>('/api/research/services');
      setCatalog(res);
      if (res.categories.length > 0) {
        setActiveCategoryTab((prev) =>
          res.categories.some((c) => c.id === prev) ? prev : res.categories[0].id
        );
      }
    } catch {
      // Non-blocking fallback handled cleanly
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadJobs = useCallback(async () => {
    try {
      const res = await apiFetch<ResearchJobsListResponse>('/api/research/jobs');
      setJobs(res.jobs);
      setSelectedJobId((prev) => {
        if (prev && res.jobs.some((j) => j.id === prev)) return prev;
        return res.jobs[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load lead research jobs.');
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  const loadEnvironmentStatus = useCallback(async () => {
    try {
      const [aiRes, senderRes, mailboxRes] = await Promise.allSettled([
        apiFetch<AiStatusResponse>('/api/ai/status'),
        apiFetch<SenderProfileResponse>('/api/sender-profile'),
        apiFetch<MailboxesListResponse>('/api/mailboxes'),
      ]);
      if (aiRes.status === 'fulfilled') {
        setAiStatus(aiRes.value);
      }
      if (senderRes.status === 'fulfilled') {
        setSenderReady(Boolean(senderRes.value.profile.completion.hasMeaningfulProfile));
      }
      if (mailboxRes.status === 'fulfilled') {
        const active = mailboxRes.value.mailboxes.filter((m) => !m.archived && m.enabled);
        setMailboxes(active);
        setSelectedMailboxId((prev) => prev || active[0]?.id || '');
      }
    } catch {
      // Non-blocking environment check
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
    void loadJobs();
    void loadEnvironmentStatus();
  }, [loadCatalog, loadJobs, loadEnvironmentStatus, refreshSignal]);

  const pollBusyRef = useRef(false);

  // Poll or explicitly step active job while Pending/Running
  useEffect(() => {
    if (!activeJob) return;
    if (activeJob.status !== 'Running' && activeJob.status !== 'Pending') return;

    const jobId = activeJob.id;
    const needsExplicitStep =
      activeJob.status === 'Pending' || activeJob.workerActive === false;

    const tick = async () => {
      if (pollBusyRef.current) return;
      pollBusyRef.current = true;
      try {
        const res = needsExplicitStep
          ? await apiFetch<ResearchJobResponse>(`/api/research/jobs/${jobId}/step`, {
              method: 'POST',
            })
          : await apiFetch<ResearchJobResponse>(`/api/research/jobs/${jobId}`);
        setJobs((prev) => prev.map((j) => (j.id === res.job.id ? res.job : j)));
      } catch {
        // Ignore transient polling hiccup
      } finally {
        pollBusyRef.current = false;
      }
    };

    if (needsExplicitStep) {
      void tick();
    }

    const timer = window.setInterval(() => {
      void tick();
    }, needsExplicitStep ? 1500 : 2500);

    return () => window.clearInterval(timer);
  }, [activeJob?.id, activeJob?.status, activeJob?.workerActive]);

  // Clear selection when switching jobs
  useEffect(() => {
    setSelectedProspectIds(new Set());
    setEditingProspectId(null);
    setActiveDraftProspectId(null);
    setLastImportResult(null);
    setQualificationFilter('all');
  }, [selectedJobId]);

  function replaceJobInState(updated: ResearchJobItem) {
    setJobs((prev) => {
      const exists = prev.some((j) => j.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((j) => (j.id === updated.id ? updated : j));
    });
  }

  function toggleServiceSelection(serviceId: string) {
    setSelectedServiceIds((prev) => {
      const next = new Set(prev);
      if (next.has(serviceId)) next.delete(serviceId);
      else next.add(serviceId);
      return next;
    });
  }

  function selectAllInCategory(categoryId: string) {
    if (!catalog) return;
    const inCat = catalog.services.filter((s) => s.categoryId === categoryId);
    setSelectedServiceIds((prev) => {
      const next = new Set(prev);
      const allSelected = inCat.length > 0 && inCat.every((s) => next.has(s.id));
      for (const s of inCat) {
        if (allSelected) next.delete(s.id);
        else next.add(s.id);
      }
      return next;
    });
  }

  function toggleOrgType(orgTypeId: string) {
    setSelectedOrgTypes((prev) => {
      const next = new Set(prev);
      if (next.has(orgTypeId)) next.delete(orgTypeId);
      else next.add(orgTypeId);
      return next;
    });
  }

  function applySuggestedOrgTypes() {
    setSelectedOrgTypes((prev) => {
      const next = new Set(prev);
      for (const id of suggestedOrgTypesFromServices) next.add(id);
      return next;
    });
  }

  function toggleSuggestedSignal(label: string) {
    const existing = parseSignalList(signalsInput);
    const exists = existing.some((s) => s.toLowerCase() === label.toLowerCase());
    const updated = exists
      ? existing.filter((s) => s.toLowerCase() !== label.toLowerCase())
      : [...existing, label];
    setSignalsInput(updated.join('; '));
  }

  async function handleSaveCustomService(e: FormEvent) {
    e.preventDefault();
    if (!customName.trim()) {
      setError('Enter a custom service name.');
      return;
    }
    if (customDescription.trim().length < 5) {
      setError('Enter a short service description (at least 5 characters).');
      return;
    }
    setError(null);
    setSavingCustomService(true);
    try {
      const res = await apiFetch<{ service: ResearchServiceDefinitionItem }>(
        '/api/research/services',
        {
          method: 'POST',
          body: JSON.stringify({
            name: customName.trim(),
            categoryId: 'custom_services',
            categoryName: 'Custom Services',
            description: customDescription.trim(),
            deliverables: parseCommaList(customDeliverables),
            idealCustomerProfile: customIcp.trim(),
            targetOrgTypes: parseCommaList(customOrgTypesInput),
            relevantIndustries: parseCommaList(customIndustriesInput),
            decisionMakerRoles: parseCommaList(customRolesInput),
            opportunitySignals: parseCommaList(customSignalsInput),
            exclusionCriteria: parseCommaList(customExclusionsInput),
          }),
        }
      );
      await loadCatalog();
      setSelectedServiceIds((prev) => new Set([...prev, res.service.id]));
      setActiveCategoryTab('custom_services');
      setCustomModalOpen(false);
      setCustomName('');
      setCustomDescription('');
      setCustomDeliverables('');
      setCustomIcp('');
      setCustomOrgTypesInput('');
      setCustomIndustriesInput('');
      setCustomRolesInput('');
      setCustomSignalsInput('');
      setCustomExclusionsInput('');
      setFeedback(`Added custom service "${res.service.name}" and selected it for research.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save custom service.');
    } finally {
      setSavingCustomService(false);
    }
  }

  async function handleDeleteCustomService(serviceId: string, name: string) {
    setError(null);
    try {
      await apiFetch(`/api/research/services/${encodeURIComponent(serviceId)}`, {
        method: 'DELETE',
      });
      setSelectedServiceIds((prev) => {
        const next = new Set(prev);
        next.delete(serviceId);
        return next;
      });
      await loadCatalog();
      setFeedback(`Removed custom service "${name}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete custom service.');
    }
  }

  async function handleStartResearch(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setLastImportResult(null);

    const parsedLocations = isGlobal ? ['Global'] : parseCommaList(location);
    const combinedOrgTypes = Array.from(
      new Set([...Array.from(selectedOrgTypes), ...parseCommaList(customOrgTypesFreeform)])
    );

    if (
      selectedServiceIds.size === 0 &&
      !industry.trim() &&
      combinedOrgTypes.length === 0
    ) {
      setError('Select at least one service, target organization type, or enter an industry.');
      return;
    }

    if (!isGlobal && parsedLocations.length === 0) {
      setError('Enter one or more target locations, or select Global discovery.');
      return;
    }

    if (selectedServiceIds.size === 0 && !rolesInput.trim()) {
      setError('Enter target decision-maker roles or select a service.');
      return;
    }

    setStartingJob(true);
    try {
      const payload: Record<string, unknown> = {
        industry: industry.trim(),
        location: isGlobal ? 'Global' : parsedLocations.join(', '),
        locations: parsedLocations,
        isGlobal,
        selectedServiceIds: Array.from(selectedServiceIds),
        targetOrgTypes: combinedOrgTypes,
        opportunitySignals: parseSignalList(signalsInput),
        targetRoles: rolesInput.trim(),
        desiredCount,
        category,
        notes: notes.trim(),
      };
      if (enrichmentMode) {
        payload.enrichmentMode = enrichmentMode;
      }
      const res = await apiFetch<ResearchJobResponse>('/api/research/jobs', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      replaceJobInState(res.job);
      setSelectedJobId(res.job.id);
      setFeedback(
        'Lead research started. Qualified organizations and evidence-backed opportunities appear batch-by-batch below.'
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to start lead research.');
    } finally {
      setStartingJob(false);
    }
  }

  async function handleJobControl(action: 'pause' | 'resume' | 'cancel') {
    if (!activeJob) return;
    setError(null);
    setFeedback(null);
    setJobActionBusy(true);
    try {
      const res = await apiFetch<ResearchJobResponse>(
        `/api/research/jobs/${activeJob.id}/${action}`,
        { method: 'POST' }
      );
      replaceJobInState(res.job);
      if (action === 'resume') {
        setFeedback('Research resumed from saved checkpoint.');
      } else if (action === 'pause') {
        setFeedback('Research paused. Progress is saved.');
      } else {
        setFeedback('Research job cancelled.');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to ${action} research job.`);
    } finally {
      setJobActionBusy(false);
    }
  }

  async function handleDeleteJob(jobId: string) {
    setError(null);
    setFeedback(null);
    setJobActionBusy(true);
    try {
      await apiFetch(`/api/research/jobs/${jobId}`, { method: 'DELETE' });
      const remaining = jobs.filter((j) => j.id !== jobId);
      setJobs(remaining);
      setSelectedJobId(remaining[0]?.id ?? null);
      setFeedback('Research job deleted.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete research job.');
    } finally {
      setJobActionBusy(false);
    }
  }

  function toggleProspectSelection(id: string) {
    setSelectedProspectIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectReadyProspects() {
    if (!activeJob) return;
    const readyIds = activeJob.prospects
      .filter(
        (p) =>
          p.reviewStatus !== 'imported' &&
          !p.duplicateStatus.isDuplicate &&
          Boolean(p.email) &&
          (p.emailConfidence === 'verified_published' ||
            p.emailConfidence === 'published_generic' ||
            allowInferredEmails)
      )
      .map((p) => p.id);
    setSelectedProspectIds(new Set(readyIds));
  }

  function selectAllProspects() {
    if (!activeJob) return;
    setSelectedProspectIds(
      new Set(activeJob.prospects.filter((p) => p.reviewStatus !== 'imported').map((p) => p.id))
    );
  }

  function clearSelection() {
    setSelectedProspectIds(new Set());
  }

  function startEditingProspect(p: ResearchProspectItem) {
    setEditingProspectId(p.id);
    setEditFullName(p.fullName);
    setEditRole(p.role);
    setEditEmail(p.email);
  }

  async function saveProspectEdit(prospectId: string) {
    if (!activeJob) return;
    setError(null);
    setSavingProspect(true);
    try {
      const res = await apiFetch<ResearchJobResponse>(
        `/api/research/jobs/${activeJob.id}/prospects/${prospectId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: editFullName.trim(),
            role: editRole.trim(),
            email: editEmail.trim().toLowerCase(),
          }),
        }
      );
      replaceJobInState(res.job);
      setEditingProspectId(null);
      setFeedback('Prospect contact updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update prospect contact.');
    } finally {
      setSavingProspect(false);
    }
  }

  async function markProspectQualified(prospectId: string) {
    if (!activeJob) return;
    setError(null);
    try {
      const res = await apiFetch<ResearchJobResponse>(
        `/api/research/jobs/${activeJob.id}/prospects/${prospectId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ qualificationStatus: 'qualified' }),
        }
      );
      replaceJobInState(res.job);
      setFeedback('Organization promoted to Qualified.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update qualification status.');
    }
  }

  async function handleGenerateFirstTouchEmails(regenerate = false) {
    if (!activeJob || selectedProspectIds.size === 0) return;
    setError(null);
    setFeedback(null);
    setGeneratingDrafts(true);
    try {
      const res = await apiFetch<ResearchGenerateEmailsResponse>(
        `/api/research/jobs/${activeJob.id}/generate-emails`,
        {
          method: 'POST',
          body: JSON.stringify({
            prospectIds: Array.from(selectedProspectIds),
            tone: draftTone,
            length: draftLength,
            objective: draftObjective.trim(),
            useSenderProfile: true,
            includeWritingSamples: true,
            regenerate,
          }),
        }
      );
      replaceJobInState(res.job);
      if (res.warning) {
        setFeedback(res.warning);
      } else {
        setFeedback(
          `Generated ${res.generatedCount} first-touch draft(s)` +
            (res.skippedCount > 0 ? ` (${res.skippedCount} existing draft(s) kept).` : '.') +
            ' Review and edit before importing or sending.'
        );
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to generate first-touch emails.');
    } finally {
      setGeneratingDrafts(false);
    }
  }

  function openDraftEditor(p: ResearchProspectItem) {
    setActiveDraftProspectId(p.id);
    setDraftSubjectInput(p.draftEmail?.subject || '');
    setDraftBodyInput(p.draftEmail?.text || '');
  }

  async function saveDraftEdit(e: FormEvent) {
    e.preventDefault();
    if (!activeJob || !activeDraftProspect) return;
    setError(null);
    setSavingDraft(true);
    try {
      const res = await apiFetch<ResearchJobResponse>(
        `/api/research/jobs/${activeJob.id}/prospects/${activeDraftProspect.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            draftSubject: draftSubjectInput.trim(),
            draftText: draftBodyInput,
          }),
        }
      );
      replaceJobInState(res.job);
      setActiveDraftProspectId(null);
      setFeedback('Email draft saved. Nothing is sent automatically.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save email draft.');
    } finally {
      setSavingDraft(false);
    }
  }

  async function handleApproveAndImport() {
    if (!activeJob || selectedProspectIds.size === 0) return;
    setError(null);
    setFeedback(null);
    setLastImportResult(null);

    if (createDraftCampaign && !selectedMailboxId) {
      setError('Select a mailbox to create a Draft campaign, or uncheck Draft campaign creation.');
      return;
    }

    setImportingProspects(true);
    try {
      const res = await apiFetch<ResearchImportResponse>(
        `/api/research/jobs/${activeJob.id}/import`,
        {
          method: 'POST',
          body: JSON.stringify({
            prospectIds: Array.from(selectedProspectIds),
            allowInferredEmails,
            createDraftCampaign,
            campaignName: campaignName.trim(),
            mailboxId: createDraftCampaign ? selectedMailboxId : '',
          }),
        }
      );
      replaceJobInState(res.job);
      setLastImportResult(res);
      setSelectedProspectIds(new Set());
      onImported?.();
      setFeedback(
        `Imported ${res.summary.importedCount} prospect(s) into Leads` +
          (res.campaign ? ` and created Draft campaign "${res.campaign.name}".` : '.')
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to import approved prospects.');
    } finally {
      setImportingProspects(false);
    }
  }

  const filteredProspects = useMemo(() => {
    if (!activeJob) return [];
    if (qualificationFilter === 'all') return activeJob.prospects;
    return activeJob.prospects.filter((p) => (p.qualificationStatus || 'qualified') === qualificationFilter);
  }, [activeJob, qualificationFilter]);

  const activeCategoryServices = useMemo(() => {
    if (!catalog) return [];
    return catalog.services.filter((s) => s.categoryId === activeCategoryTab);
  }, [catalog, activeCategoryTab]);

  const progressPercent = useMemo(() => {
    if (!activeJob) return 0;
    const total = Math.max(1, activeJob.progress.totalCandidatesQueued || activeJob.progress.totalTarget);
    const done = activeJob.progress.processedCandidateCount;
    if (activeJob.status === 'Completed') return 100;
    return Math.min(98, Math.round((done / total) * 100));
  }, [activeJob]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Lead Research
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Select the services you want to sell, target organization types, locations, and
            decision-makers. Discovers real organizations with verified service opportunities,
            commercial signals, and public contacts.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setCustomModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors min-h-[36px]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Custom Service</span>
          </button>

          <button
            type="button"
            onClick={() => void loadJobs()}
            disabled={loadingJobs}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors min-h-[36px]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingJobs ? 'animate-spin' : ''}`} />
            <span>Refresh jobs</span>
          </button>
        </div>
      </div>

      {/* Environment Readiness Notices */}
      {aiStatus && !aiStatus.configured && (
        <div
          role="status"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
            <span>
              Deterministic Lead Research runs without an AI API key (server default:{' '}
              <code>{aiStatus.researchEnrichmentMode || 'deterministic'}</code>). Add{' '}
              <code>FREEAI_API_KEY</code> or <code>GROQ_API_KEY</code> in Settings only if you
              want Hybrid/AI fallback enrichment or AI email drafting.
            </span>
          </div>
          <button
            type="button"
            onClick={onNavigateToSettings}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
          >
            Open Settings
          </button>
        </div>
      )}

      {senderReady === false && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
          <span>
            Sender Intelligence profile is incomplete — fill in your sender voice & offerings in
            Settings for stronger personalized first-touch drafts.
          </span>
          <button
            type="button"
            onClick={onNavigateToSettings}
            className="text-blue-600 dark:text-blue-400 font-medium hover:underline shrink-0 text-left"
          >
            Configure Sender Intelligence
          </button>
        </div>
      )}

      {/* Feedback / Errors */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 px-4 py-3 flex items-start justify-between gap-3 text-sm text-red-700 dark:text-red-300"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 px-4 py-3 flex items-start justify-between gap-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss feedback"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {lastImportResult && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              Import Summary
            </div>
            <div className="font-mono tabular-nums flex flex-wrap gap-x-4 gap-y-1">
              <span>Imported: {lastImportResult.summary.importedCount}</span>
              <span>Skipped duplicates: {lastImportResult.summary.skippedExistingCount}</span>
              <span>Skipped suppressed: {lastImportResult.summary.skippedSuppressedCount}</span>
              <span>Skipped no email: {lastImportResult.summary.skippedNoEmailCount}</span>
              <span>Skipped unverified: {lastImportResult.summary.skippedUnverifiedCount}</span>
            </div>
            {lastImportResult.campaignWarning && (
              <p className="text-amber-700 dark:text-amber-300">{lastImportResult.campaignWarning}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onNavigateToLeads}
              className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 text-xs font-medium"
            >
              View in Leads
            </button>
            {lastImportResult.campaign && (
              <button
                type="button"
                onClick={onNavigateToCampaigns}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Open Draft Campaign
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top Grid: Multi-Service Criteria Form + Saved Research Jobs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Start Research Form */}
        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Multi-Service Lead Research Configuration
              </h3>
            </div>
            {selectedServiceIds.size > 0 && (
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs tabular-nums text-blue-600 dark:text-blue-400 font-medium">
                  {selectedServiceIds.size} service{selectedServiceIds.size > 1 ? 's' : ''} selected
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedServiceIds(new Set())}
                  className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleStartResearch} className="space-y-5">
            {/* Step 1: Service Catalogue Selector */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Layers className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>1. Service Catalogue (Categories A–H)</span>
                </div>
                {catalog?.portfolioSummary && (
                  <a
                    href={catalog.portfolioSummary.portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 inline-flex items-center gap-1"
                  >
                    <span>Grounded in portfolio</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {loadingCatalog ? (
                <div className="py-4 text-xs text-slate-500 flex items-center gap-2">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Loading service catalogue...</span>
                </div>
              ) : catalog ? (
                <>
                  {/* Category Tabs */}
                  <div className="flex flex-wrap gap-1.5">
                    {catalog.categories.map((cat) => {
                      const catServices = catalog.services.filter((s) => s.categoryId === cat.id);
                      const selectedInCat = catServices.filter((s) =>
                        selectedServiceIds.has(s.id)
                      ).length;
                      const isActive = activeCategoryTab === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setActiveCategoryTab(cat.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                            isActive
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="font-mono text-[10px] opacity-75">{cat.code}</span>
                          <span>{cat.name}</span>
                          {selectedInCat > 0 && (
                            <span className="font-mono text-[10px] tabular-nums font-semibold text-blue-600 dark:text-blue-400">
                              ({selectedInCat})
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Category Services Grid */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        {
                          catalog.categories.find((c) => c.id === activeCategoryTab)
                            ?.description
                        }
                      </span>
                      {activeCategoryServices.length > 0 && (
                        <button
                          type="button"
                          onClick={() => selectAllInCategory(activeCategoryTab)}
                          className="text-blue-600 dark:text-blue-400 font-medium hover:underline shrink-0 ml-2"
                        >
                          {activeCategoryServices.every((s) => selectedServiceIds.has(s.id))
                            ? 'Deselect category'
                            : 'Select all in category'}
                        </button>
                      )}
                    </div>

                    {activeCategoryServices.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500">
                        No services in this category yet.{' '}
                        <button
                          type="button"
                          onClick={() => setCustomModalOpen(true)}
                          className="text-blue-600 dark:text-blue-400 font-medium hover:underline"
                        >
                          Add a custom service
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[210px] overflow-y-auto pr-1">
                        {activeCategoryServices.map((svc) => {
                          const checked = selectedServiceIds.has(svc.id);
                          return (
                            <div
                              key={svc.id}
                              className={`rounded-lg border p-2.5 text-left transition-colors flex items-start gap-2.5 ${
                                checked
                                  ? 'border-blue-500 bg-blue-50/60 dark:border-blue-600 dark:bg-blue-950/25'
                                  : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60'
                              }`}
                            >
                              <input
                                id={`svc-${svc.id}`}
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleServiceSelection(svc.id)}
                                className="mt-0.5 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-600"
                              />
                              <label htmlFor={`svc-${svc.id}`} className="flex-1 min-w-0 cursor-pointer">
                                <div className="text-xs font-medium text-slate-900 dark:text-slate-100 leading-snug">
                                  {svc.name}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                                  {svc.description}
                                </div>
                              </label>
                              {svc.isCustom && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteCustomService(svc.id, svc.name)}
                                  aria-label={`Delete custom service ${svc.name}`}
                                  className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 p-0.5 shrink-0"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>

            {/* Step 2: Organization Types */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <Building2 className="h-3.5 w-3.5 text-slate-500" />
                  <span>2. Target Organization Types</span>
                </label>
                {suggestedOrgTypesFromServices.length > 0 && (
                  <button
                    type="button"
                    onClick={applySuggestedOrgTypes}
                    className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Apply {suggestedOrgTypesFromServices.length} suggested from selected services
                  </button>
                )}
              </div>

              {catalog && (
                <div className="flex flex-wrap gap-1.5">
                  {catalog.organizationTypes.map((opt) => {
                    const active = selectedOrgTypes.has(opt.id);
                    const suggested = suggestedOrgTypesFromServices.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleOrgType(opt.id)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                            : suggested
                              ? 'border-blue-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-blue-900/60 dark:bg-slate-900 dark:text-slate-200'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 3: Location / Global + Industry Focus */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="research-location"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    3. Target Location(s) {isGlobal ? '(Global)' : '*'}
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isGlobal}
                      onChange={(e) => setIsGlobal(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-600"
                    />
                    <Globe className="h-3 w-3 text-slate-500" />
                    <span>Global</span>
                  </label>
                </div>
                <input
                  id="research-location"
                  type="text"
                  disabled={isGlobal}
                  value={isGlobal ? 'Global (worldwide)' : location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. London, UK; Lagos, Nigeria; Remote / US"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="research-industry"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Industry / Sector Focus {selectedServiceIds.size > 0 ? '(optional)' : '*'}
                </label>
                <input
                  id="research-industry"
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g. Developer tools, Fintech, Web3, EdTech"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            {/* Step 4: Decision Makers & Desired Count */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-8">
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="research-roles"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    4. Target Decision-Makers
                  </label>
                  {rolesManuallyEdited && suggestedRolesFromServices.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRolesManuallyEdited(false);
                        setRolesInput(suggestedRolesFromServices.slice(0, 6).join(', '));
                      }}
                      className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Reset to suggested roles
                    </button>
                  )}
                </div>
                <input
                  id="research-roles"
                  type="text"
                  value={rolesInput}
                  onChange={(e) => {
                    setRolesManuallyEdited(true);
                    setRolesInput(e.target.value);
                  }}
                  placeholder="Head of Developer Relations, CTO, Head of Content, Community Lead"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="research-count"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Qualified Orgs (1–30)
                </label>
                <input
                  id="research-count"
                  type="number"
                  min={1}
                  max={30}
                  value={desiredCount}
                  onChange={(e) =>
                    setDesiredCount(Math.max(1, Math.min(30, Number(e.target.value) || 10)))
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            {/* Opportunity Signals & Focus Notes */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="research-signals"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Opportunity Signals (commercial intent indicators)
                </label>
                <button
                  type="button"
                  onClick={() => setShowAdvancedConfig((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  <span>{showAdvancedConfig ? 'Hide options' : 'Discovery & enrichment options'}</span>
                  {showAdvancedConfig ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {suggestedSignalsFromServices.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {suggestedSignalsFromServices.map((sigLabel) => {
                    const active = parseSignalList(signalsInput).some(
                      (s) => s.toLowerCase() === sigLabel.toLowerCase()
                    );
                    return (
                      <button
                        key={sigLabel}
                        type="button"
                        onClick={() => toggleSuggestedSignal(sigLabel)}
                        className={`rounded-md border px-2 py-0.5 text-[11px] transition-colors ${
                          active
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                        }`}
                      >
                        {sigLabel}
                      </button>
                    );
                  })}
                </div>
              )}

              <input
                id="research-signals"
                type="text"
                value={signalsInput}
                onChange={(e) => setSignalsInput(e.target.value)}
                placeholder="e.g. public API docs, developer portal, upcoming conference, call for speakers"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            {showAdvancedConfig && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <label
                    htmlFor="research-category"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Discovery Channel
                  </label>
                  <select
                    id="research-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DiscoveryCategory)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="businesses">Organizations &amp; Companies</option>
                    <option value="creators">Creators (YouTube &amp; Web)</option>
                    <option value="individuals">Individuals &amp; Consultants</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="research-mode"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Enrichment Mode
                  </label>
                  <select
                    id="research-mode"
                    value={enrichmentMode}
                    onChange={(e) =>
                      setEnrichmentMode(e.target.value as '' | ResearchEnrichmentMode)
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="">
                      Server default ({aiStatus?.researchEnrichmentMode || 'deterministic'})
                    </option>
                    <option value="deterministic">Deterministic only (No AI calls)</option>
                    <option value="hybrid">Hybrid (Deterministic + AI fallback)</option>
                    <option value="ai">AI enrichment mode</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="research-custom-org-types"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Custom Org Types
                  </label>
                  <input
                    id="research-custom-org-types"
                    type="text"
                    value={customOrgTypesFreeform}
                    onChange={(e) => setCustomOrgTypesFreeform(e.target.value)}
                    placeholder="e.g. Venture studio, L2 rollup"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="research-notes"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Custom Instructions &amp; Exclusions
              </label>
              <input
                id="research-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Focus on developer-first startups raising Seed–Series B; avoid agencies"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Counts unique qualified organizations toward target; verifies emails, roles, and
                commercial evidence with zero fabrication.
              </p>
              <button
                type="submit"
                disabled={startingJob}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-sm font-medium transition-colors min-h-[40px]"
              >
                <Search className="h-4 w-4" />
                <span>{startingJob ? 'Starting...' : 'Start Lead Research'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Recent Research Jobs */}
        <section className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Research Jobs
            </h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {jobs.length} saved
            </span>
          </div>

          {loadingJobs ? (
            <div className="flex-1 flex items-center justify-center py-10 text-xs text-slate-500">
              <RefreshCw className="h-4 w-4 animate-spin mr-2" />
              Loading research jobs...
            </div>
          ) : jobs.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No research jobs yet. Select services, organization types, and location to start.
            </div>
          ) : (
            <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
              {jobs.map((job) => {
                const isSelected = activeJob?.id === job.id;
                const svcCount = job.query.selectedServiceIds?.length || 0;
                const qualified =
                  job.progress.qualifiedOrganizationsCount ?? job.progress.discoveredCount;
                return (
                  <div
                    key={job.id}
                    onClick={() => setSelectedJobId(job.id)}
                    className={`rounded-lg border p-3 cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/50 dark:border-blue-600 dark:bg-blue-950/20'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {job.query.industry} · {job.query.location}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {svcCount > 0 ? `${svcCount} service(s) · ` : ''}
                          {job.query.targetRoles.slice(0, 3).join(', ')}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium shrink-0 ${jobStatusClasses(
                          job.status
                        )}`}
                      >
                        {job.status}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span>
                        {qualified}/{job.progress.totalTarget} qualified ·{' '}
                        {job.progress.verifiedEmailCount} verified
                      </span>
                      <span>{formatShortDate(job.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Active Job Progress & Prospects Table */}
      {activeJob && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {/* Job Progress Header */}
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    {activeJob.query.industry} ({activeJob.query.location})
                  </h3>
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${jobStatusClasses(
                      activeJob.status
                    )}`}
                  >
                    {activeJob.status}
                  </span>
                  <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                    {activeJob.query.enrichmentMode || 'deterministic'} ·{' '}
                    {activeJob.query.category || 'businesses'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {activeJob.progress.lastStepMessage}
                </p>
                {activeJob.query.selectedServiceIds &&
                  activeJob.query.selectedServiceIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {activeJob.query.selectedServiceIds.slice(0, 6).map((sid) => (
                        <span
                          key={sid}
                          className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300"
                        >
                          {serviceNameMap.get(sid) || sid}
                        </span>
                      ))}
                      {activeJob.query.selectedServiceIds.length > 6 && (
                        <span className="text-[11px] text-slate-400">
                          +{activeJob.query.selectedServiceIds.length - 6} more
                        </span>
                      )}
                    </div>
                  )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(activeJob.status === 'Running' || activeJob.status === 'Pending') && (
                  <button
                    type="button"
                    disabled={jobActionBusy}
                    onClick={() => void handleJobControl('pause')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    <span>Pause</span>
                  </button>
                )}

                {(activeJob.status === 'Paused' || activeJob.status === 'Failed') && (
                  <button
                    type="button"
                    disabled={jobActionBusy}
                    onClick={() => void handleJobControl('resume')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 text-xs font-medium"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Resume Research</span>
                  </button>
                )}

                {activeJob.status !== 'Completed' && activeJob.status !== 'Cancelled' && (
                  <button
                    type="button"
                    disabled={jobActionBusy}
                    onClick={() => void handleJobControl('cancel')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={jobActionBusy}
                  onClick={() => void handleDeleteJob(activeJob.id)}
                  aria-label="Delete research job"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Progress Bar & Counters */}
            <div className="space-y-2">
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                <span>
                  Batch {activeJob.progress.currentBatch} ({activeJob.progress.processedCandidateCount}/
                  {activeJob.progress.totalCandidatesQueued} candidates)
                </span>
                <span>
                  Identified: {activeJob.progress.organizationsIdentified ?? activeJob.progress.companiesDiscoveredCount}
                </span>
                <span className="text-emerald-700 dark:text-emerald-400">
                  Qualified:{' '}
                  {activeJob.progress.qualifiedOrganizationsCount ?? activeJob.progress.discoveredCount}/
                  {activeJob.progress.totalTarget}
                </span>
                <span>
                  Needs review: {activeJob.progress.organizationsNeedsReview ?? 0}
                </span>
                <span>
                  Rejected: {activeJob.progress.organizationsRejected ?? 0}
                </span>
                <span>
                  Service opportunities: {activeJob.progress.serviceOpportunitiesCount ?? 0}
                </span>
                <span>
                  Decision-makers: {activeJob.progress.decisionMakersFoundCount}
                </span>
                <span>
                  Verified emails: {activeJob.progress.verifiedEmailCount}
                </span>
                <span>Imported: {activeJob.progress.importedCount}</span>
              </div>
            </div>

            {activeJob.lastError && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-start justify-between gap-3">
                <div>
                  <span className="font-semibold">{activeJob.lastError.code}: </span>
                  <span>{activeJob.lastError.message}</span>
                </div>
                {activeJob.resumeAfter && (
                  <span className="font-mono shrink-0">
                    Retry after {formatShortDate(activeJob.resumeAfter)}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Selection, Filter, Draft Generation & Import Toolbar */}
          {activeJob.prospects.length > 0 && (
            <div className="px-5 py-4 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {/* Qualification filter */}
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 mr-2">
                    {(
                      [
                        ['all', `All (${activeJob.prospects.length})`],
                        [
                          'qualified',
                          `Qualified (${
                            activeJob.prospects.filter(
                              (p) => (p.qualificationStatus || 'qualified') === 'qualified'
                            ).length
                          })`,
                        ],
                        [
                          'needs_review',
                          `Needs review (${
                            activeJob.prospects.filter(
                              (p) => p.qualificationStatus === 'needs_review'
                            ).length
                          })`,
                        ],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setQualificationFilter(key)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          qualificationFilter === key
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                    {selectedProspectIds.size} selected
                  </span>
                  <button
                    type="button"
                    onClick={selectReadyProspects}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Select ready (new + email)
                  </button>
                  <button
                    type="button"
                    onClick={selectAllProspects}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Select all unimported
                  </button>
                  {selectedProspectIds.size > 0 && (
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 px-1.5"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* First-Touch Email Generation Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Draft tone"
                    value={draftTone}
                    onChange={(e) => setDraftTone(e.target.value as AiWritingTone)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="professional">Professional</option>
                    <option value="conversational">Conversational</option>
                    <option value="direct">Direct</option>
                    <option value="friendly">Friendly</option>
                    <option value="persuasive">Persuasive</option>
                    <option value="formal">Formal</option>
                  </select>

                  <select
                    aria-label="Draft length"
                    value={draftLength}
                    onChange={(e) => setDraftLength(e.target.value as AiEmailLength)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="short">Short</option>
                    <option value="medium">Medium</option>
                    <option value="detailed">Detailed</option>
                  </select>

                  <input
                    type="text"
                    value={draftObjective}
                    onChange={(e) => setDraftObjective(e.target.value)}
                    placeholder="Optional pitch goal..."
                    aria-label="Optional outreach objective"
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 w-44"
                  />

                  <button
                    type="button"
                    disabled={selectedProspectIds.size === 0 || generatingDrafts}
                    onClick={() => void handleGenerateFirstTouchEmails(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {generatingDrafts ? 'Generating...' : 'Generate First-Touch Drafts'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Approve & Import Bar */}
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowInferredEmails}
                      onChange={(e) => setAllowInferredEmails(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-600"
                    />
                    <span>Include unverified / manually edited emails</span>
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createDraftCampaign}
                      onChange={(e) => setCreateDraftCampaign(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-600"
                    />
                    <span>Also create Draft campaign (never auto-sent)</span>
                  </label>

                  {createDraftCampaign && (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Draft campaign mailbox"
                        value={selectedMailboxId}
                        onChange={(e) => setSelectedMailboxId(e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                      >
                        {mailboxes.length === 0 ? (
                          <option value="">No active mailboxes</option>
                        ) : (
                          mailboxes.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.senderEmail})
                            </option>
                          ))
                        )}
                      </select>

                      <input
                        type="text"
                        value={campaignName}
                        onChange={(e) => setCampaignName(e.target.value)}
                        placeholder="Campaign name (optional)"
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 w-48"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={selectedProspectIds.size === 0 || importingProspects}
                  onClick={() => void handleApproveAndImport()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-xs font-medium transition-colors min-h-[36px] shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {importingProspects ? 'Importing...' : 'Approve & Import Selected'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Discovered Prospects List */}
          {filteredProspects.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {activeJob.status === 'Running' || activeJob.status === 'Pending'
                ? 'Searching the web, evaluating service fit, and verifying published contacts...'
                : activeJob.prospects.length > 0
                  ? 'No prospects match the active qualification filter.'
                  : 'No qualified prospects recorded for this job yet.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredProspects.map((prospect) => {
                const isSelected = selectedProspectIds.has(prospect.id);
                const isEditing = editingProspectId === prospect.id;
                const badge = confidenceBadgeMeta(prospect.emailConfidence);
                const qualMeta = qualificationBadgeMeta(prospect.qualificationStatus);
                const dupLabel = duplicateBadgeLabel(prospect);
                const websiteHref = safeHttpUrl(prospect.website);
                const foundOnHref = safeHttpUrl(prospect.emailEvidence?.foundOnUrl);
                const linkedinHref = safeHttpUrl(prospect.linkedinUrl);
                const opportunities = prospect.serviceOpportunities || [];
                const decisionMakers = prospect.decisionMakers || [];
                const allSignals = opportunities.flatMap((op) =>
                  op.opportunitySignals.map((sig) => ({ ...sig, serviceName: op.serviceName }))
                );

                return (
                  <div
                    key={prospect.id}
                    className={`p-5 transition-colors ${
                      isSelected ? 'bg-blue-50/30 dark:bg-blue-950/10' : ''
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start gap-4">
                      {/* Checkbox + Main Details */}
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={prospect.reviewStatus === 'imported'}
                          onChange={() => toggleProspectSelection(prospect.id)}
                          aria-label={`Select ${prospect.company}`}
                          className="mt-1 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-600 disabled:opacity-40"
                        />

                        <div className="flex-1 min-w-0 space-y-3">
                          {/* Organization Header & Badges */}
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {prospect.company}
                            </span>

                            {websiteHref && (
                              <a
                                href={websiteHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                              >
                                <span>{prospect.domain || 'Website'}</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}

                            {prospect.location && (
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                · {prospect.location}
                              </span>
                            )}

                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${qualMeta.classes}`}
                            >
                              {qualMeta.label}
                            </span>

                            <span
                              title={`Industry: ${prospect.relevanceBreakdown?.industry ?? 0}/30 · Geo: ${prospect.relevanceBreakdown?.geography ?? 0}/20 · Fit: ${prospect.relevanceBreakdown?.partnership ?? 0}/20 · Role: ${prospect.relevanceBreakdown?.decisionMaker ?? 0}/15 · Evidence: ${prospect.relevanceBreakdown?.evidence ?? 0}/15`}
                              className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2 py-0.5 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300"
                            >
                              Fit {prospect.relevanceScore ?? 0}/100
                            </span>

                            {(() => {
                              const evMeta = evidenceTierBadgeMeta(
                                prospect.evidenceConfidence || 'none'
                              );
                              return (
                                <span
                                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${evMeta.classes}`}
                                >
                                  {evMeta.label}
                                </span>
                              );
                            })()}

                            {dupLabel && (
                              <span className="inline-flex items-center rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                                {dupLabel}
                              </span>
                            )}

                            {prospect.reviewStatus === 'imported' && (
                              <span className="inline-flex items-center rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                                Imported
                              </span>
                            )}
                            {prospect.prospectCategory && prospect.prospectCategory !== 'organization' && (
                              <span className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                                · {prospectCategoryLabel(prospect.prospectCategory)}
                              </span>
                            )}

                            {prospect.relationshipRole &&
                              prospect.relationshipRole !== 'potential_buyer' && (
                                <span className="text-[11px] font-medium text-teal-700 dark:text-teal-300">
                                  · {relationshipRoleLabel(prospect.relationshipRole)}
                                </span>
                              )}
                          </div>

                          {/* Organization Types */}
                          {prospect.organizationTypes && prospect.organizationTypes.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="text-slate-500 dark:text-slate-400">Profile:</span>
                              {prospect.organizationTypes.map((ot) => (
                                <span
                                  key={ot}
                                  className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-1.5 py-0.5 text-slate-700 dark:text-slate-300"
                                >
                                  {orgTypeLabelMap.get(ot) || ot}
                                </span>
                              ))}
                            </div>
                          )}

                          {(prospect.businessSummary || prospect.primaryActivity) && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                              {prospect.businessSummary || prospect.primaryActivity}
                            </p>
                          )}

                          {prospect.whyWorthApproaching && (
                            <p className="text-[11px] text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/40 border-l-2 border-blue-500 pl-2.5 py-1">
                              <span className="font-semibold">Why approach:</span>{' '}
                              {prospect.whyWorthApproaching}
                            </p>
                          )}

                          {prospect.qualificationStatus === 'needs_review' &&
                            prospect.rejectionReason && (
                              <div className="text-xs text-amber-700 dark:text-amber-300">
                                Review note: {prospect.rejectionReason}
                              </div>
                            )}

                          {/* 1. Services to Sell */}
                          {opportunities.length > 0 && (
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 space-y-2">
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                Matched Services ({opportunities.length})
                              </div>
                              <div className="space-y-2">
                                {opportunities.map((op) => {
                                  const opQual = qualificationBadgeMeta(op.qualificationStatus);
                                  const sb = op.scoreBreakdown;
                                  return (
                                    <div
                                      key={op.serviceId}
                                      className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 text-xs border-t first:border-t-0 border-slate-200/70 dark:border-slate-800/70 pt-2 first:pt-0"
                                    >
                                      <div className="space-y-0.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                                            {op.serviceName}
                                          </span>
                                          <span className="text-[11px] text-slate-500">
                                            ({op.categoryName})
                                          </span>
                                          <span
                                            className={`inline-flex items-center rounded border px-1.5 py-0 text-[10px] font-medium ${opQual.classes}`}
                                          >
                                            {opQual.label}
                                          </span>
                                          {op.relationshipRole &&
                                            op.relationshipRole !== 'potential_buyer' && (
                                              <span className="text-[10px] font-medium text-teal-700 dark:text-teal-300">
                                                {relationshipRoleLabel(op.relationshipRole)}
                                              </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                          {op.explanation || op.fitReason}
                                        </p>
                                      </div>
                                      <div className="text-right font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                                        <div>
                                          Score {op.commercialScore}/100 · Ev {op.evidenceConfidenceScore}%
                                        </div>
                                        {sb && (
                                          <div className="text-[10px] text-slate-400 dark:text-slate-500">
                                            Org {sb.orgFit} · Fit {sb.serviceRelevance} · Sig{' '}
                                            {sb.opportunityEvidence} · Buyer {sb.decisionMakerRelevance}{' '}
                                            · Contact {sb.contactConfidence}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 2. Grounded Opportunity Signals */}
                          {allSignals.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                Evidence of Opportunity
                              </div>
                              <div className="space-y-1.5">
                                {allSignals.slice(0, 4).map((sig, idx) => {
                                  const sigHref = safeHttpUrl(sig.sourceUrl);
                                  return (
                                    <div
                                      key={`${sig.signalId}-${idx}`}
                                      className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5"
                                    >
                                      <div className="flex flex-wrap items-baseline gap-x-2">
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                                          {sig.label}
                                        </span>
                                        {sig.sourceType && (
                                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                            [{signalSourceLabel(sig.sourceType)}
                                            {sig.confidenceLevel
                                              ? ` · ${sig.confidenceLevel} confidence`
                                              : ''}
                                            {sig.detectedDate ? ` · ${sig.detectedDate}` : ''}]
                                          </span>
                                        )}
                                        <span className="italic text-slate-600 dark:text-slate-400">
                                          &ldquo;{sig.evidenceSnippet}&rdquo;
                                        </span>
                                        {sigHref && (
                                          <a
                                            href={sigHref}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5"
                                          >
                                            <span>source</span>
                                            <ExternalLink className="h-2.5 w-2.5" />
                                          </a>
                                        )}
                                      </div>
                                      {sig.whyItIndicatesOpportunity && (
                                        <div className="text-[10px] text-slate-500 dark:text-slate-400 pl-2">
                                          Why it matters: {sig.whyItIndicatesOpportunity}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 3. Decision-Makers & Verified Contact Information */}
                          {isEditing ? (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 max-w-2xl">
                              <input
                                type="text"
                                value={editFullName}
                                onChange={(e) => setEditFullName(e.target.value)}
                                placeholder="Decision maker name"
                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                              />
                              <input
                                type="text"
                                value={editRole}
                                onChange={(e) => setEditRole(e.target.value)}
                                placeholder="Role / title"
                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                              />
                              <input
                                type="email"
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                                placeholder="Email address"
                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                              />
                              <div className="sm:col-span-3 flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={savingProspect}
                                  onClick={() => void saveProspectEdit(prospect.id)}
                                  className="rounded-md bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 text-xs font-medium"
                                >
                                  {savingProspect ? 'Saving...' : 'Save contact'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingProspectId(null)}
                                  className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1 text-xs text-slate-600 dark:text-slate-300"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {/* Primary Contact & Org Verification Row */}
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                                <span className="text-slate-800 dark:text-slate-200 font-medium inline-flex items-center gap-1.5">
                                  <Users className="h-3.5 w-3.5 text-slate-400" />
                                  <span>
                                    {prospect.fullName || 'Decision maker not named'}
                                    {prospect.role ? ` · ${prospect.role}` : ''}
                                  </span>
                                </span>

                                {linkedinHref && (
                                  <a
                                    href={linkedinHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                                  >
                                    <span>LinkedIn</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}

                                {safeHttpUrl(
                                  prospect.socialLinks?.youtube || prospect.channelMeta?.channelUrl
                                ) && (
                                  <a
                                    href={
                                      safeHttpUrl(
                                        prospect.socialLinks?.youtube ||
                                          prospect.channelMeta?.channelUrl
                                      )!
                                    }
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                                  >
                                    <span>
                                      YouTube
                                      {typeof prospect.channelMeta?.subscriberCount === 'number'
                                        ? ` (${prospect.channelMeta.subscriberCount.toLocaleString()} subs)`
                                        : ''}
                                    </span>
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}

                                {safeHttpUrl(prospect.socialLinks?.twitter) && (
                                  <a
                                    href={safeHttpUrl(prospect.socialLinks?.twitter)!}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                                  >
                                    <span>X</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}

                                {safeHttpUrl(prospect.socialLinks?.github) && (
                                  <a
                                    href={safeHttpUrl(prospect.socialLinks?.github)!}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                                  >
                                    <span>GitHub</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}

                                <span className="font-mono text-slate-900 dark:text-slate-100">
                                  {prospect.email || '—'}
                                </span>
                                {prospect.email &&
                                  prospect.emailConfidence === 'published_generic' &&
                                  prospect.fullName && (
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                      (Org inbox)
                                    </span>
                                  )}

                                {prospect.phone && (
                                  <span className="font-mono text-slate-600 dark:text-slate-300">
                                    {prospect.phone}
                                  </span>
                                )}

                                <span
                                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${badge.classes}`}
                                >
                                  {badge.label}
                                </span>

                                {prospect.emailVerification && prospect.email && (
                                  <span
                                    title={prospect.emailVerification.note}
                                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                                      prospect.emailVerification.hasMx &&
                                      !prospect.emailVerification.isDisposable &&
                                      prospect.emailVerification.syntaxValid
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
                                        : prospect.emailVerification.status === 'invalid' ||
                                            prospect.emailVerification.isDisposable
                                          ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900'
                                          : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                                    }`}
                                  >
                                    {prospect.emailVerification.isDisposable
                                      ? 'Disposable domain'
                                      : prospect.emailVerification.hasMx
                                        ? 'MX verified'
                                        : prospect.emailVerification.dnsStatus === 'nxdomain' ||
                                            prospect.emailVerification.dnsStatus === 'invalid_syntax'
                                          ? 'Invalid DNS/syntax'
                                          : 'DNS unverified'}
                                  </span>
                                )}
                              </div>

                              {/* Multi-Decision-Maker List when >1 person identified */}
                              {decisionMakers.length > 1 && (
                                <div className="pl-5 space-y-1 border-l border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
                                  <div className="font-medium text-slate-700 dark:text-slate-200">
                                    Additional decision-makers found ({decisionMakers.length}):
                                  </div>
                                  {decisionMakers.map((dm, idx) => {
                                    const dmLi = safeHttpUrl(dm.linkedinUrl);
                                    const dmSrc = safeHttpUrl(dm.sourceUrl);
                                    return (
                                      <div
                                        key={`${dm.fullName}-${idx}`}
                                        className="flex flex-wrap items-center gap-x-3 gap-y-0.5"
                                      >
                                        <span className="font-medium text-slate-800 dark:text-slate-200">
                                          {dm.fullName}
                                          {dm.role ? ` (${dm.role})` : ''}
                                        </span>
                                        {dm.email && (
                                          <span className="font-mono text-slate-700 dark:text-slate-300">
                                            {dm.email}
                                          </span>
                                        )}
                                        {dmLi && (
                                          <a
                                            href={dmLi}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-blue-600 dark:text-blue-400 hover:underline"
                                          >
                                            LinkedIn
                                          </a>
                                        )}
                                        {dmSrc && (
                                          <a
                                            href={dmSrc}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-slate-400 hover:text-blue-600 hover:underline"
                                          >
                                            evidence
                                          </a>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Evidence & Source URLs */}
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                            <div>
                              <span>{prospect.emailEvidence?.verificationNote}</span>
                              {foundOnHref && (
                                <>
                                  {' · '}
                                  <a
                                    href={foundOnHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    Evidence page
                                  </a>
                                </>
                              )}
                            </div>

                            {prospect.fieldEvidence && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                                <span title={prospect.fieldEvidence.fullName.extractionMethod || ''}>
                                  Name:{' '}
                                  {prospect.fieldEvidence.fullName.registryStatus ||
                                    fieldEvidenceLabel(prospect.fieldEvidence.fullName.status)}
                                </span>
                                <span title={prospect.fieldEvidence.role.extractionMethod || ''}>
                                  Title:{' '}
                                  {prospect.fieldEvidence.role.registryStatus ||
                                    fieldEvidenceLabel(prospect.fieldEvidence.role.status)}
                                </span>
                                <span title={prospect.fieldEvidence.location.extractionMethod || ''}>
                                  Location:{' '}
                                  {prospect.fieldEvidence.location.registryStatus ||
                                    fieldEvidenceLabel(prospect.fieldEvidence.location.status)}
                                </span>
                                <span
                                  title={
                                    prospect.fieldEvidence.businessSummary.extractionMethod || ''
                                  }
                                >
                                  Summary:{' '}
                                  {prospect.fieldEvidence.businessSummary.registryStatus ||
                                    fieldEvidenceLabel(
                                      prospect.fieldEvidence.businessSummary.status
                                    )}
                                </span>
                                {prospect.sourceAdapter && (
                                  <span className="font-mono text-slate-400 dark:text-slate-500">
                                    via {prospect.sourceAdapter}
                                  </span>
                                )}
                              </div>
                            )}

                            {prospect.sourceUrls.length > 0 && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span className="font-medium text-slate-600 dark:text-slate-300">
                                  Sources:
                                </span>
                                {prospect.sourceUrls.slice(0, 4).map((rawUrl) => {
                                  const safe = safeHttpUrl(rawUrl);
                                  if (!safe) return null;
                                  return (
                                    <a
                                      key={safe}
                                      href={safe}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-blue-600 dark:text-blue-400 hover:underline truncate max-w-[260px]"
                                    >
                                      {safe.replace(/^https?:\/\//, '')}
                                    </a>
                                  );
                                })}
                              </div>
                            )}

                            {prospect.duplicateStatus.isDuplicate &&
                              prospect.duplicateStatus.reason && (
                                <div className="text-amber-700 dark:text-amber-300">
                                  Duplicate check: {prospect.duplicateStatus.reason}
                                </div>
                              )}
                          </div>
                        </div>
                      </div>

                      {/* Right Actions: Qualify, Edit contact, View/Edit Draft */}
                      <div className="flex flex-wrap lg:flex-col items-end gap-2 shrink-0">
                        {prospect.qualificationStatus === 'needs_review' &&
                          prospect.reviewStatus !== 'imported' && (
                            <button
                              type="button"
                              onClick={() => void markProspectQualified(prospect.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/70"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Mark qualified</span>
                            </button>
                          )}

                        {prospect.reviewStatus !== 'imported' && !isEditing && (
                          <button
                            type="button"
                            onClick={() => startEditingProspect(prospect)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit contact</span>
                          </button>
                        )}

                        {prospect.draftEmail ? (
                          <button
                            type="button"
                            onClick={() => openDraftEditor(prospect)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-950/50"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            <span>
                              {prospect.draftEmail.edited ? 'Edit saved draft' : 'Review / Edit draft'}
                            </span>
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {/* Compact Draft Preview Snippet */}
                    {prospect.draftEmail && (
                      <div className="mt-3 ml-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-3.5 py-2.5 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            Draft Subject: {prospect.draftEmail.subject}
                          </span>
                          <span className="text-[11px] text-slate-500 shrink-0">
                            {prospect.draftEmail.senderProfileUsed
                              ? 'Sender Intelligence used'
                              : 'Standard draft'}{' '}
                            · Never auto-sent
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 line-clamp-2 whitespace-pre-line">
                          {prospect.draftEmail.text}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Custom Service Creation Modal */}
      {customModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-service-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
        >
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3
                  id="custom-service-modal-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Add Custom Service Offering
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Saved in Category H (Custom Services). Only Service Name and Description are
                  required — blank ICP, buyer categories, signals, exclusions, and queries are
                  automatically derived.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                aria-label="Close custom service modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomService} className="p-5 space-y-3.5 overflow-y-auto">
              <div>
                <label
                  htmlFor="custom-svc-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Service Name *
                </label>
                <input
                  id="custom-svc-name"
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. Technical Product Launch Readiness Audit"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="custom-svc-desc"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Description *
                </label>
                <input
                  id="custom-svc-desc"
                  type="text"
                  required
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  placeholder="What problem it solves, who benefits, and how it helps buyers"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="custom-svc-deliverables"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Deliverables (comma-separated)
                  </label>
                  <input
                    id="custom-svc-deliverables"
                    type="text"
                    value={customDeliverables}
                    onChange={(e) => setCustomDeliverables(e.target.value)}
                    placeholder="Audit report, onboarding guide, sample repo"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label
                    htmlFor="custom-svc-icp"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Ideal Customer Profile
                  </label>
                  <input
                    id="custom-svc-icp"
                    type="text"
                    value={customIcp}
                    onChange={(e) => setCustomIcp(e.target.value)}
                    placeholder="B2B developer SaaS preparing GA launch"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="custom-svc-org-types"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Target Org Types (comma-separated)
                  </label>
                  <input
                    id="custom-svc-org-types"
                    type="text"
                    value={customOrgTypesInput}
                    onChange={(e) => setCustomOrgTypesInput(e.target.value)}
                    placeholder="saas, devtool, startup"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label
                    htmlFor="custom-svc-industries"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Relevant Industries (comma-separated)
                  </label>
                  <input
                    id="custom-svc-industries"
                    type="text"
                    value={customIndustriesInput}
                    onChange={(e) => setCustomIndustriesInput(e.target.value)}
                    placeholder="Developer tools, Cloud, API platforms"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="custom-svc-roles"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Decision-Maker Roles (comma-separated)
                  </label>
                  <input
                    id="custom-svc-roles"
                    type="text"
                    value={customRolesInput}
                    onChange={(e) => setCustomRolesInput(e.target.value)}
                    placeholder="Head of DevRel, VP Product, CTO"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label
                    htmlFor="custom-svc-signals"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Opportunity Signals (comma-separated)
                  </label>
                  <input
                    id="custom-svc-signals"
                    type="text"
                    value={customSignalsInput}
                    onChange={(e) => setCustomSignalsInput(e.target.value)}
                    placeholder="public beta, developer docs, sdk release"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="custom-svc-exclusions"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Exclusion Criteria (comma-separated)
                </label>
                <input
                  id="custom-svc-exclusions"
                  type="text"
                  value={customExclusionsInput}
                  onChange={(e) => setCustomExclusionsInput(e.target.value)}
                  placeholder="job board, directory listing, coupon site"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCustomService}
                  className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-xs font-medium"
                >
                  {savingCustomService ? 'Saving...' : 'Save Custom Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Editable First-Touch Draft Modal */}
      {activeDraftProspect && activeDraftProspect.draftEmail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="research-draft-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
        >
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3
                  id="research-draft-modal-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Edit First-Touch Draft — {activeDraftProspect.company}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeDraftProspect.fullName || activeDraftProspect.company}
                  {activeDraftProspect.email ? ` (${activeDraftProspect.email})` : ''} · Saved as
                  editable draft only
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDraftProspectId(null)}
                aria-label="Close draft editor"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={saveDraftEdit} className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="draft-subject-edit"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Subject
                </label>
                <input
                  id="draft-subject-edit"
                  type="text"
                  required
                  value={draftSubjectInput}
                  onChange={(e) => setDraftSubjectInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="draft-body-edit"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Email Body
                </label>
                <textarea
                  id="draft-body-edit"
                  rows={9}
                  required
                  value={draftBodyInput}
                  onChange={(e) => setDraftBodyInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 leading-relaxed"
                />
              </div>

              {(activeDraftProspect.draftEmail.personalizationNotes.length > 0 ||
                activeDraftProspect.draftEmail.missingInformation.length > 0) && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 text-xs space-y-1.5">
                  {activeDraftProspect.draftEmail.personalizationNotes.length > 0 && (
                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Personalization used:{' '}
                      </span>
                      <span className="text-slate-600 dark:text-slate-400">
                        {activeDraftProspect.draftEmail.personalizationNotes.join(' · ')}
                      </span>
                    </div>
                  )}
                  {activeDraftProspect.draftEmail.missingInformation.length > 0 && (
                    <div>
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        Missing details:{' '}
                      </span>
                      <span className="text-slate-600 dark:text-slate-400">
                        {activeDraftProspect.draftEmail.missingInformation.join(' · ')}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveDraftProspectId(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDraft}
                  className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-xs font-medium"
                >
                  {savingDraft ? 'Saving...' : 'Save Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
