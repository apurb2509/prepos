import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let csrfTokenCache: string | null = null;

export function setCsrfToken(token: string | null): void {
  csrfTokenCache = token;
}

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export async function ensureCsrfToken(): Promise<string | null> {
  const fromCookie = readCookie('prepos_csrf');
  if (fromCookie) {
    csrfTokenCache = fromCookie;
    return fromCookie;
  }
  if (csrfTokenCache) {
    return csrfTokenCache;
  }
  try {
    const res = await api.get('/auth/csrf');
    const token = res.data?.data?.csrf_token ?? null;
    csrfTokenCache = token;
    return token;
  } catch {
    return null;
  }
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  const storedToken = localStorage.getItem('prepos_token');
  if (storedToken) {
    config.headers.Authorization = `Bearer ${storedToken}`;
  }

  if (config.data instanceof FormData && config.headers) {
    delete config.headers['Content-Type'];
  }

  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const csrf = csrfTokenCache || readCookie('prepos_csrf') || (await ensureCsrfToken());
    if (csrf) {
      config.headers['X-CSRF-Token'] = csrf;
    }
  }
  return config;
});

