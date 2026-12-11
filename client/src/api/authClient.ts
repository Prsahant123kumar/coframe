import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || '/api';

// Plain client with no interceptors: used for login, register, refresh and logout.
export const authClient = axios.create({ baseURL: API_URL, withCredentials: true });