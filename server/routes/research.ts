import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { getDatabaseStatus } from '../config/db.ts';
import { requireAuth } from '../middleware/auth.ts';
import { CustomResearchService, LeadResearchJob } from '../models/index.ts';
import { textToBasicEmailHtml } from '../utils/htmlSanitizer.ts';
import {
  annotateProspectDuplicates,
  createLeadResearchJob,
  createResearchJobSchema,
  generateResearchDraftEmails,
  importApprovedResearchProspects,
  recomputeJobCounts,
  runResearchJobUntilStop,
  serializeResearchJob,
  triggerResearchJobWorker,
  updateProspectSchema,
} from '../utils/leadResearcher.ts';
import {
  buildCatalogResponse,
  createCustomServiceSchema,
  customDocToServiceDefinition,
  deriveCustomServiceBlueprint,
} from '../utils/research/serviceCatalogue.ts';

export const researchRouter = Router();

researchRouter.use(requireAuth);

researchRouter.get('/services', async (_req, res) => {
  try {
    let customServices = [] as ReturnType<typeof customDocToServiceDefinition>[];
    if (getDatabaseStatus().connected) {
      const docs = await CustomResearchService.find({}).sort({ createdAt: -1 }).lean();
      customServices = docs.map((doc) => customDocToServiceDefinition(doc));
    }
    res.json(buildCatalogResponse(customServices));
  } catch (err) {
    console.error('[Outreach Desk] Failed to load service catalogue:', err);
    res.status(500).json({
      error: 'Failed to load service catalogue.',
      code: 'SERVICES_LOAD_FAILED',
    });
  }
});

researchRouter.use((_req: Request, res: Response, next: NextFunction) => {
  const db = getDatabaseStatus();
  if (!db.connected) {
    res.status(503).json({
      error: db.lastError || 'MongoDB Atlas is not connected.',
      code: 'DB_UNAVAILABLE',
    });
    return;
  }
  next();
});

researchRouter.post('/services', async (req, res) => {
  const parsed = createCustomServiceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid custom service payload.',
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  try {
    const data = parsed.data;
    const slugBase = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    const serviceId =
      data.serviceId?.trim() ||
      `custom-${slugBase || 'service'}-${crypto.randomUUID().slice(0, 6)}`;

    const blueprint = deriveCustomServiceBlueprint({
      name: data.name,
      description: data.description,
      deliverables: data.deliverables,
      idealCustomerProfile: data.idealCustomerProfile,
      targetOrgTypes: data.targetOrgTypes,
      relevantIndustries: data.relevantIndustries,
      decisionMakerRoles: data.decisionMakerRoles,
      opportunitySignals: data.opportunitySignals,
      exclusionCriteria: data.exclusionCriteria,
      queryTemplates: data.queryTemplates,
    });

    const created = await CustomResearchService.create({
      serviceId,
      name: data.name,
      categoryId: data.categoryId || 'custom_services',
      categoryName: data.categoryName || 'Custom Services',
      description: data.description,
      deliverables: data.deliverables,
      idealCustomerProfile: data.idealCustomerProfile || blueprint.idealCustomerProfile,
      targetOrgTypes:
        data.targetOrgTypes.length > 0 ? data.targetOrgTypes : blueprint.targetOrgTypes,
      relevantIndustries:
        data.relevantIndustries.length > 0
          ? data.relevantIndustries
          : blueprint.relevantIndustries,
      decisionMakerRoles:
        data.decisionMakerRoles.length > 0
          ? data.decisionMakerRoles
          : blueprint.decisionMakerRoles,
      opportunitySignals:
        data.opportunitySignals.length > 0
          ? data.opportunitySignals
          : blueprint.opportunitySignals.map((sig) => sig.label),
      exclusionCriteria:
        data.exclusionCriteria.length > 0
          ? data.exclusionCriteria
          : blueprint.exclusionCriteria,
      queryTemplates:
        data.queryTemplates.length > 0 ? data.queryTemplates : blueprint.queryTemplates,
    });

    res.status(201).json({
      service: customDocToServiceDefinition(created),
    });
  } catch (err) {
    console.error('[Outreach Desk] Failed to create custom service:', err);
    res.status(500).json({
      error: 'Failed to create custom service.',
      code: 'CUSTOM_SERVICE_CREATE_FAILED',
    });
  }
});

researchRouter.patch('/services/:serviceId', async (req, res) => {
  const { serviceId } = req.params;
  const parsed = createCustomServiceSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid custom service update.',
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  try {
    const updated = await CustomResearchService.findOneAndUpdate(
      { serviceId },
      { $set: parsed.data },
      { new: true }
    );
    if (!updated) {
      res.status(404).json({ error: 'Custom service not found.', code: 'NOT_FOUND' });
      return;
    }
    res.json({ service: customDocToServiceDefinition(updated) });
  } catch (err) {
    console.error('[Outreach Desk] Failed to update custom service:', err);
    res.status(500).json({
      error: 'Failed to update custom service.',
      code: 'CUSTOM_SERVICE_UPDATE_FAILED',
    });
  }
});

researchRouter.delete('/services/:serviceId', async (req, res) => {
  const { serviceId } = req.params;
  try {
    const deleted = await CustomResearchService.findOneAndDelete({ serviceId }).lean();
    if (!deleted) {
      res.status(404).json({ error: 'Custom service not found.', code: 'NOT_FOUND' });
      return;
    }
    res.json({ ok: true, serviceId });
  } catch (err) {
    console.error('[Outreach Desk] Failed to delete custom service:', err);
    res.status(500).json({
      error: 'Failed to delete custom service.',
      code: 'CUSTOM_SERVICE_DELETE_FAILED',
    });
  }
});

researchRouter.get('/jobs', async (_req, res) => {
  try {
    const jobs = await LeadResearchJob.find({})
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({
      jobs: jobs.map((job) => serializeResearchJob(job)),
    });
  } catch (err) {
    console.error('[Outreach Desk] Failed to list research jobs:', err);
    res.status(500).json({
      error: 'Failed to load AI lead research jobs.',
      code: 'RESEARCH_LIST_FAILED',
    });
  }
});

researchRouter.post('/jobs', async (req, res) => {
  const parsed = createResearchJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid lead research query.',
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  try {
    const job = await createLeadResearchJob(parsed.data);
    res.status(201).json({
      job: serializeResearchJob(job),
    });
  } catch (err) {
    console.error('[Outreach Desk] Failed to start research job:', err);
    res.status(500).json({
      error: 'Failed to create AI lead research job.',
      code: 'RESEARCH_CREATE_FAILED',
    });
  }
});

researchRouter.get('/jobs/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid research job ID.', code: 'INVALID_ID' });
    return;
  }

  try {
    const job = await LeadResearchJob.findById(id);
    if (!job) {
      res.status(404).json({ error: 'Research job not found.', code: 'NOT_FOUND' });
      return;
    }

    res.json({
      job: serializeResearchJob(job),
    });
  } catch (err) {
    console.error('[Outreach Desk] Failed to load research job:', err);
    res.status(500).json({
      error: 'Failed to load research job.',
      code: 'RESEARCH_FETCH_FAILED',
    });
  }
});

researchRouter.post('/jobs/:id/step', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid research job ID.', code: 'INVALID_ID' });
    return;
  }

  try {
    const existing = await LeadResearchJob.findById(id);
    if (!existing) {
      res.status(404).json({ error: 'Research job not found.', code: 'NOT_FOUND' });
      return;
    }

    if (
      existing.status === 'Completed' ||
      existing.status === 'Cancelled' ||
      existing.status === 'Paused' ||
      existing.status === 'Failed'
    ) {
      res.json({
        job: serializeResearchJob(existing),
        advanced: false,
      });
      return;
    }

    const leaseActive =
      existing.status === 'Running' &&
      Boolean(
        existing.workerLease?.expiresAt && new Date(existing.workerLease.expiresAt) > new Date()
      );
    if (leaseActive) {
      res.json({
        job: serializeResearchJob(existing),
        advanced: false,
        busy: true,
      });
      return;
    }

    const updated = (await runResearchJobUntilStop(id, { singleStep: true })) || existing;
    res.json({
      job: serializeResearchJob(updated),
      advanced: true,
    });
  } catch (err) {
    console.error('[Outreach Desk] Failed to step research job:', err);
    res.status(500).json({
      error: 'Failed to process research step.',
      code: 'RESEARCH_STEP_FAILED',
    });
  }
});

researchRouter.post('/jobs/:id/pause', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid research job ID.', code: 'INVALID_ID' });
    return;
  }

  try {
    const job = await LeadResearchJob.findById(id);
    if (!job) {
      res.status(404).json({ error: 'Research job not found.', code: 'NOT_FOUND' });
      return;
    }

    if (job.status === 'Running' || job.status === 'Pending') {
      job.status = 'Paused';
      job.pausedAt = new Date();
      job.progress.lastStepMessage = 'Paused by user — progress saved. Click Resume to continue.';
      await job.save();
    }

    res.json({ job: serializeResearchJob(job) });
  } catch (err) {
    console.error('[Outreach Desk] Failed to pause research job:', err);
    res.status(500).json({ error: 'Failed to pause research job.', code: 'RESEARCH_PAUSE_FAILED' });
  }
});

researchRouter.post('/jobs/:id/resume', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid research job ID.', code: 'INVALID_ID' });
    return;
  }

  try {
    const job = await LeadResearchJob.findById(id);
    if (!job) {
      res.status(404).json({ error: 'Research job not found.', code: 'NOT_FOUND' });
      return;
    }

    if (job.status === 'Completed' || job.status === 'Cancelled') {
      res.status(400).json({
        error: `Cannot resume a job with status "${job.status}".`,
        code: 'INVALID_STATE',
      });
      return;
    }

    if (job.status !== 'Running') {
      job.status = 'Pending';
      job.lastError = null;
      job.resumeAfter = null;
      job.workerLease = undefined;
      job.progress.lastStepMessage = 'Resuming from saved checkpoint...';
      await job.save();
    }

    triggerResearchJobWorker(String(job._id));
    res.json({ job: serializeResearchJob(job) });
  } catch (err) {
    console.error('[Outreach Desk] Failed to resume research job:', err);
    res.status(500).json({ error: 'Failed to resume research job.', code: 'RESEARCH_RESUME_FAILED' });
  }
});

researchRouter.post('/jobs/:id/cancel', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid research job ID.', code: 'INVALID_ID' });
    return;
  }

  try {
    const job = await LeadResearchJob.findById(id);
    if (!job) {
      res.status(404).json({ error: 'Research job not found.', code: 'NOT_FOUND' });
      return;
    }

    if (job.status !== 'Completed') {
      job.status = 'Cancelled';
      job.workerLease = undefined;
      job.progress.lastStepMessage = 'Cancelled by user.';
      await job.save();
    }

    res.json({ job: serializeResearchJob(job) });
  } catch (err) {
    console.error('[Outreach Desk] Failed to cancel research job:', err);
    res.status(500).json({ error: 'Failed to cancel research job.', code: 'RESEARCH_CANCEL_FAILED' });
  }
});

researchRouter.delete('/jobs/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid research job ID.', code: 'INVALID_ID' });
    return;
  }

  try {
    const deleted = await LeadResearchJob.findByIdAndDelete(id).lean();
    if (!deleted) {
      res.status(404).json({ error: 'Research job not found.', code: 'NOT_FOUND' });
      return;
    }
    res.json({ ok: true, id });
  } catch (err) {
    console.error('[Outreach Desk] Failed to delete research job:', err);
    res.status(500).json({ error: 'Failed to delete research job.', code: 'RESEARCH_DELETE_FAILED' });
  }
});

researchRouter.patch('/jobs/:id/prospects/:prospectId', async (req, res) => {
  const { id, prospectId } = req.params;
  if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(prospectId)) {
    res.status(400).json({ error: 'Invalid job or prospect ID.', code: 'INVALID_ID' });
    return;
  }

  const parsed = updateProspectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid prospect update payload.',
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  try {
    const job = await LeadResearchJob.findById(id);
    if (!job) {
      res.status(404).json({ error: 'Research job not found.', code: 'NOT_FOUND' });
      return;
    }

    const prospect = job.prospects.find((p) => String(p._id) === prospectId);
    if (!prospect) {
      res.status(404).json({ error: 'Prospect not found in this job.', code: 'NOT_FOUND' });
      return;
    }

    const updates = parsed.data;
    if (updates.fullName !== undefined) {
      prospect.fullName = updates.fullName;
      const parts = updates.fullName.trim().split(/\s+/).filter(Boolean);
      prospect.firstName = parts[0] || '';
      prospect.lastName = parts.slice(1).join(' ');
      if (prospect.fieldEvidence) {
        prospect.fieldEvidence.fullName = updates.fullName.trim()
          ? {
              status: 'ai_inferred',
              sourceUrl: prospect.website || '',
              note: 'Manually entered or edited by user.',
            }
          : {
              status: 'not_found',
              sourceUrl: '',
              note: 'Contact name cleared by user.',
            };
      }
    }
    if (updates.role !== undefined) {
      prospect.role = updates.role;
      if (prospect.fieldEvidence) {
        prospect.fieldEvidence.role = updates.role.trim()
          ? {
              status: 'ai_inferred',
              sourceUrl: prospect.website || '',
              note: 'Manually entered or edited by user.',
            }
          : {
              status: 'not_found',
              sourceUrl: '',
              note: 'Job title cleared by user.',
            };
      }
    }
    if (updates.email !== undefined && updates.email !== prospect.email) {
      prospect.email = updates.email;
      if (!updates.email) {
        prospect.emailConfidence = 'not_found';
        prospect.emailEvidence = {
          foundOnUrl: '',
          contactType: 'none',
          verificationNote: 'Email cleared by user.',
        };
        if (prospect.fieldEvidence) {
          prospect.fieldEvidence.email = {
            status: 'not_found',
            sourceUrl: '',
            note: 'Email cleared by user.',
          };
        }
      } else {
        prospect.emailConfidence = 'inferred_unverified';
        prospect.emailEvidence = {
          foundOnUrl: prospect.website || '',
          contactType: 'snippet_only',
          verificationNote: 'Manually entered or edited by user (requires manual verification).',
        };
        if (prospect.fieldEvidence) {
          prospect.fieldEvidence.email = {
            status: 'ai_inferred',
            sourceUrl: prospect.website || '',
            note: 'Manually entered or edited by user (requires manual verification).',
          };
        }
      }
      await annotateProspectDuplicates([prospect]);
    }
    if (updates.reviewStatus !== undefined && prospect.reviewStatus !== 'imported') {
      prospect.reviewStatus = updates.reviewStatus;
    }
    if (updates.qualificationStatus !== undefined) {
      prospect.qualificationStatus = updates.qualificationStatus;
      if (updates.qualificationStatus === 'qualified') {
        prospect.rejectionReason = '';
      }
    }
    if (updates.draftSubject !== undefined || updates.draftText !== undefined) {
      const nextSubject =
        updates.draftSubject !== undefined
          ? updates.draftSubject
          : prospect.draftEmail?.subject || '';
      const nextText =
        updates.draftText !== undefined ? updates.draftText : prospect.draftEmail?.text || '';
      prospect.draftEmail = {
        subject: nextSubject,
        text: nextText,
        html: textToBasicEmailHtml(nextText),
        personalizationNotes: prospect.draftEmail?.personalizationNotes || [],
        missingInformation: prospect.draftEmail?.missingInformation || [],
        generatedAt: prospect.draftEmail?.generatedAt || new Date(),
        model: prospect.draftEmail?.model || 'manual',
        senderProfileUsed: Boolean(prospect.draftEmail?.senderProfileUsed),
        edited: true,
      };
    }

    recomputeJobCounts(job);
    await job.save();
    res.json({ job: serializeResearchJob(job) });
  } catch (err) {
    console.error('[Outreach Desk] Failed to update research prospect:', err);
    res.status(500).json({ error: 'Failed to update prospect.', code: 'PROSPECT_UPDATE_FAILED' });
  }
});

researchRouter.post('/jobs/:id/generate-emails', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid research job ID.', code: 'INVALID_ID' });
    return;
  }

  try {
    const result = await generateResearchDraftEmails(id, req.body);
    res.json({
      ok: true,
      job: serializeResearchJob(result.job),
      generatedCount: result.generatedCount,
      skippedCount: result.skippedCount,
      pausedRateLimit: result.pausedRateLimit,
      ...(result.retryAfterSeconds ? { retryAfterSeconds: result.retryAfterSeconds } : {}),
      ...(result.warning ? { warning: result.warning } : {}),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to generate first-touch emails.';
    const status = message === 'Research job not found.' ? 404 : 400;
    res.status(status).json({
      error: message,
      code: status === 404 ? 'NOT_FOUND' : 'RESEARCH_DRAFT_FAILED',
    });
  }
});

researchRouter.post('/jobs/:id/import', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid research job ID.', code: 'INVALID_ID' });
    return;
  }

  try {
    const result = await importApprovedResearchProspects(id, req.body);
    res.json({
      ok: true,
      job: serializeResearchJob(result.job),
      summary: result.summary,
      ...(result.campaign ? { campaign: result.campaign } : {}),
      ...(result.campaignWarning ? { campaignWarning: result.campaignWarning } : {}),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to import approved prospects.';
    const status = message === 'Research job not found.' ? 404 : 400;
    res.status(status).json({
      error: message,
      code: status === 404 ? 'NOT_FOUND' : 'RESEARCH_IMPORT_FAILED',
    });
  }
});
