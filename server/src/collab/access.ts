import { isValidObjectId } from 'mongoose';
import { Permission, type Role } from '../models/Permission';

// "What is this user allowed to do in this design?" (null = nothing).
// The same permission records that protect the REST routes protect the live connection.
export type AccessCheck = (userId: string, docId: string) => Promise<Role | null>;

export const checkDocumentAccess: AccessCheck = async (userId, docId) => {
  if (!isValidObjectId(docId)) return null;
  const permission = await Permission.findOne({ docId, userId });
  return permission ? permission.role : null;
};