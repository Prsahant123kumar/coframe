import { Schema, Types, model } from 'mongoose';

export interface IAsset {
  docId: Types.ObjectId;
  ownerId: Types.ObjectId;
  key: string; // file name in storage
  url: string; // what the design stores
  mimeType: string;
  size: number; // bytes
  createdAt: Date;
}

const assetSchema = new Schema<IAsset>(
  {
    docId: { type: Schema.Types.ObjectId, ref: 'Document', required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    key: { type: String, required: true },
    url: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Asset = model<IAsset>('Asset', assetSchema);