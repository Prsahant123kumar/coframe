import { http } from './http';

export type Role = 'owner' | 'editor' | 'viewer';

export interface Design {
  id: string;
  title: string;
  visibility: 'private' | 'link' | 'public';
  role: Role;
  createdAt: string;
  updatedAt: string;
}

export const listDesigns = async () =>
  (await http.get<{ documents: Design[] }>('/documents')).data.documents;

export const createDesign = async (title?: string) =>
  (await http.post<{ document: Design }>('/documents', { title })).data.document;

export const getDesign = async (id: string) =>
  (await http.get<{ document: Design }>(`/documents/${id}`)).data.document;

export const renameDesign = async (id: string, title: string) =>
  (await http.patch<{ document: Design }>(`/documents/${id}`, { title })).data.document;

export const deleteDesign = async (id: string) => {
  await http.delete(`/documents/${id}`);
};