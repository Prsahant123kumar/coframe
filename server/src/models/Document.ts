import { HydratedDocument, Schema, Types, model } from 'mongoose';

export const VISIBILITIES = ['private', 'link', 'public'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export interface IDocument {
  title: string;
  ownerId: Types.ObjectId;
  visibility: Visibility;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocument>(
  {
    title: { type: String, required: true, trim: true, maxlength: 120, default: 'Untitled design' },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    visibility: { type: String, enum: VISIBILITIES, default: 'private' },
  },
  { timestamps: true },
);

export const DocumentModel = model<IDocument>('Document', documentSchema);
export type DocumentDoc = HydratedDocument<IDocument>;