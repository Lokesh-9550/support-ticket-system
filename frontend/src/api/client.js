import axios from 'axios';

/**
 * Axios instance for the Helpdesk API.
 *
 * - baseURL comes from VITE_API_BASE_URL, defaulting to "/api" (proxied in
 *   dev by Vite and in prod by nginx).
 * - A request interceptor attaches the stored access token.
 * - A response interceptor transparently refreshes an expired access token
 *   once on 401, retries the original request, and on failure clears tokens
 *   and sends the user to /login.
 *
 * NOTE: every backend path must end with a trailing slash.
 */

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

export const ACCESS_KEY = 'access';
export const REFRESH_KEY = 'refresh';

export function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY);
}

export function setTokens({ access, refresh } = {}) {
  if (access) localStorage.setItem(ACCESS_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});

// --- Request: attach bearer token -----------------------------------------
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// --- Response: refresh-once on 401 -----------------------------------------
// De-duplicate parallel refreshes so a burst of 401s triggers a single call.
let refreshPromise = null;

function handleAuthFailure() {
  clearTokens();
  if (window.location.pathname !== '/login') {
    window.location.assign('/login');
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { response, config } = error;
    if (!response || !config) return Promise.reject(error);

    const isRefreshCall =
      typeof config.url === 'string' && config.url.includes('/auth/refresh/');

    if (response.status === 401 && !config._retry && !isRefreshCall) {
      config._retry = true;
      const refresh = getRefreshToken();
      if (!refresh) {
        handleAuthFailure();
        return Promise.reject(error);
      }

      try {
        if (!refreshPromise) {
          // Use a bare axios call so this request skips the interceptors.
          refreshPromise = axios
            .post(`${baseURL}/auth/refresh/`, { refresh })
            .then((r) => r.data)
            .finally(() => {
              refreshPromise = null;
            });
        }
        const data = await refreshPromise;
        const newAccess = data && data.access;
        if (!newAccess) throw new Error('Refresh response had no access token');

        setTokens({ access: newAccess });
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${newAccess}`;
        return api(config); // retry the original request once
      } catch (refreshError) {
        handleAuthFailure();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

/**
 * Turn an axios error into a human-readable, action-oriented message.
 * Handles DRF shapes: {detail}, {non_field_errors:[...]}, and per-field errors.
 */
export function extractError(
  error,
  fallback = 'Something went wrong. Please try again.',
) {
  const data = error && error.response && error.response.data;

  if (!data) {
    if (error && error.message === 'Network Error') {
      return 'Cannot reach the server. Check your connection and try again.';
    }
    if (error && error.code === 'ECONNABORTED') {
      return 'The request timed out. Please try again.';
    }
    return fallback;
  }

  if (typeof data === 'string') return data;
  if (data.detail) return String(data.detail);
  if (Array.isArray(data.non_field_errors) && data.non_field_errors.length) {
    return String(data.non_field_errors[0]);
  }

  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const value = data[firstKey];
    const message = Array.isArray(value) ? value[0] : value;
    if (firstKey === 'detail' || firstKey === 'non_field_errors') {
      return String(message);
    }
    const label = firstKey.replace(/_/g, ' ');
    return `${label.charAt(0).toUpperCase()}${label.slice(1)}: ${message}`;
  }

  return fallback;
}

export default api;
