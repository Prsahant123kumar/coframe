import axios, { type InternalAxiosRequestConfig } from 'axios';
import { useAuth } from '../store/auth';
import { API_URL } from './authClient';

// Client for authenticated API calls. It attaches the access token and, on a
// 401, refreshes the token once and retries the request.
export const http = axios.create({ baseURL: API_URL, withCredentials: true });

http.interceptors.request.use((config) => {
  const token = useAuth.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing: Promise<string | null> | null = null;

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    if (error.response?.status === 401 && original && !original._retried) {
      original._retried = true;
      // Several requests can fail together: share one refresh call.
      refreshing ??= useAuth.getState().refresh().finally(() => {
        refreshing = null;
      });
      const token = await refreshing;
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return http(original);
      }
    }
    return Promise.reject(error);
  },
);