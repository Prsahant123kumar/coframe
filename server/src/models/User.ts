import { HydratedDocument, Schema, model } from 'mongoose';

export interface IUser {
  email: string;
  passwordHash: string;
  name: string;
  color: string; // collaborator colour used for cursors and avatars
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    color: { type: String, required: true },
  },
  { timestamps: true },
);

export const User = model<IUser>('User', userSchema);
export type UserDoc = HydratedDocument<IUser>;

export const publicUser = (u: UserDoc) => ({
  id: u.id as string,
  name: u.name,
  email: u.email,
  color: u.color,
});