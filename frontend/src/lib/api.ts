import axios, { AxiosError } from 'axios';

export const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api';

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 20000,
  withCredentials: false,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('dp_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ success?: boolean; error?: { code?: string; message?: string; details?: unknown } }>) => {
    const status = error.response?.status;
    const payload = error.response?.data;
    const message =
      payload?.error?.message ||
      error.message ||
      (status ? `Error ${status}` : 'Error de conexión con el servidor');

    if (status === 401) {
      localStorage.removeItem('dp_token');
      localStorage.removeItem('dp_user');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }

    const normalized = new Error(message) as Error & {
      status?: number;
      code?: string;
      details?: unknown;
    };
    normalized.status = status;
    normalized.code = payload?.error?.code;
    normalized.details = payload?.error?.details;
    return Promise.reject(normalized);
  },
);

export function unwrap<T>(response: { data: { success: boolean; data: T; message?: string; meta?: unknown } }): T {
  return response.data.data;
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return 'Ocurrió un error inesperado';
}
