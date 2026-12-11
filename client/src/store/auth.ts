import { create } from 'zustand';
import { authClient } from '../api/authClient';

export interface User {
  id: string;
  name: string;
  email: string;
  color: string;
}

interface Session {
  user: User;
  accessToken: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null; // kept in memory only, never in localStorage
  status: 'loading' | 'authed' | 'guest';
  init: () => Promise<void>;
  refresh: () => Promise<string | null>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set, get) => {
  const apply = (s: Session) => set({ user: s.user, accessToken: s.accessToken, status: 'authed' });

  return {
    user: null,
    accessToken: null,
    status: 'loading',

    // Called once on page load: the refresh cookie tells us if a session exists.
    init: async () => {
      await get().refresh();
    },

    refresh: async () => {
      try {
        const { data } = await authClient.post<Session>('/auth/refresh');
        apply(data);
        return data.accessToken;
      } catch {
        set({ user: null, accessToken: null, status: 'guest' });
        return null;
      }
    },

    login: async (email, password) => {
      const { data } = await authClient.post<Session>('/auth/login', { email, password });
      apply(data);
    },

    register: async (name, email, password) => {
      const { data } = await authClient.post<Session>('/auth/register', { name, email, password });
      apply(data);
    },

    logout: async () => {
      try {
        await authClient.post('/auth/logout');
      } finally {
        set({ user: null, accessToken: null, status: 'guest' });
      }
    },
  };
});