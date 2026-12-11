// Shared between client and server. Used from Milestone 2 onward
// (element schema) and Milestone 7 (roles).
export const ROLES = ['owner', 'editor', 'viewer'] as const;
export type Role = (typeof ROLES)[number];