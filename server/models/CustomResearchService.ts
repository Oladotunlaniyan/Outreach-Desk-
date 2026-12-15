import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface CustomResearchServiceDocument extends Document {
  serviceId: string;
  name: string;
  categoryId: string;
  categoryName: string;
  description: string;
  deliverables: string[];
  idealCustomerProfile: string;
  targetOrgTypes: string[];
  relevantIndustries: string[];
  decisionMakerRoles: string[];
  opportunitySignals: string[];
  exclusionCriteria: string[];
  queryTemplates: string[];
  createdAt: Date;
  updatedAt: Date;
}

const CustomResearchServiceSchema = new Schema<CustomResearchServiceDocument>(
  {
    serviceId: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    categoryId: { type: String, default: 'custom', trim: true, maxlength: 80 },
    categoryName: { type: String, default: 'Custom Services', trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 800 },
    deliverables: { type: [String], default: [] },
    idealCustomerProfile: { type: String, default: '', trim: true, maxlength: 600 },
    targetOrgTypes: { type: [String], default: [] },
    relevantIndustries: { type: [String], default: [] },
    decisionMakerRoles: { type: [String], default: [] },
    opportunitySignals: { type: [String], default: [] },
    exclusionCriteria: { type: [String], default: [] },
    queryTemplates: { type: [String], default: [] },
  },
  { timestamps: true }
);

CustomResearchServiceSchema.index({ createdAt: -1 });

export const CustomResearchService: Model<CustomResearchServiceDocument> =
  mongoose.models.CustomResearchService ||
  mongoose.model<CustomResearchServiceDocument>('CustomResearchService', CustomResearchServiceSchema);
