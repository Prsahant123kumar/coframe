import { isValidObjectId } from 'mongoose';
import { User } from '../models/User';
import type { PresenceUser } from './presence';
import { Permission, type Role } from '../models/Permission';

// "What is this user allowed to do in this design?" (null = nothing).
// The same permission records that protect the REST routes protect the live connection.
export type AccessCheck = (userId: string, docId: string) => Promise<Role | null>;

export const checkDocumentAccess: AccessCheck = async (userId, docId) => {
  if (!isValidObjectId(docId)) return null;
  const permission = await Permission.findOne({ docId, userId });
  return permission ? permission.role : null;
};
export type UserLoader = (userId: string) => Promise<PresenceUser | null>;

export const loadPresenceUser: UserLoader = async (userId) => {
  if (!isValidObjectId(userId)) return null;
  const user = await User.findById(userId).select('name color');
  return user ? { id: user.id as string, name: user.name, color: user.color } : null;
};