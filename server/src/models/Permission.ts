import { Schema, Types, model } from 'mongoose';

export const ROLES = ['owner', 'editor', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

export interface IPermission {
  docId: Types.ObjectId;
  userId: Types.ObjectId;
  role: Role;
}

const permissionSchema = new Schema<IPermission>(
  {
    docId: { type: Schema.Types.ObjectId, ref: 'Document', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ROLES, required: true },
  },
  { timestamps: true },
);

// One role per user per document.
permissionSchema.index({ docId: 1, userId: 1 }, { unique: true });

export const Permission = model<IPermission>('Permission', permissionSchema);