import axios from 'axios';
import { ENV } from '@/constants/env';
import { ROUTE_PATHS } from '@/constants/route-paths';

const BASE_URL = ENV.API_BASE_URL;

export const axiosInstance = axios.create({
    baseURL: BASE_URL,
    timeout: 0,
});

/**
 * Check whether the JWT token in localStorage has expired.
 * Returns true if token does not exist or has expired.
 */
export const isTokenExpired = (): boolean => {
    const token = localStorage.getItem('token');
    if (!token) return true;
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        // exp is Unix timestamp (seconds), Date.now() is milliseconds
        return payload.exp * 1000 < Date.now();
    } catch {
        return true;
    }
};

// Public pages may offer optional tools to users with a refreshable session.
export const hasSession = () => !isTokenExpired() || Boolean(localStorage.getItem('refreshToken'));

const clearSession = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('userId');
};

const redirectToLogin = () => {
    const loginPath = window.location.pathname.startsWith(ROUTE_PATHS.ADMIN_ROOT)
        ? ROUTE_PATHS.ADMIN_LOGIN
        : ROUTE_PATHS.LOGIN;
    const publicPaths = [
        ROUTE_PATHS.LOGIN,
        ROUTE_PATHS.ADMIN_LOGIN,
        ROUTE_PATHS.REGISTER,
        ROUTE_PATHS.FORGOT_PASSWORD,
        ROUTE_PATHS.RESET_PASSWORD,
    ];
    const isPublicPage = publicPaths.some(p => window.location.pathname.startsWith(p));
    if (!isPublicPage) {
        window.location.replace(loginPath);
    }
};

// Flag to prevent concurrent refresh requests (refresh only once)
let isRefreshing = false;
let pendingRequests: Array<(token: string) => void> = [];

const processPendingRequests = (token: string) => {
    pendingRequests.forEach(cb => cb(token));
    pendingRequests = [];
};

// Shared POST Idempotency-Key burst deduplication
const IDEMPOTENCY_BURST_WINDOW_MS = 5000;
const IDEMPOTENCY_EXCLUDED_PATHS = ['/auth/'];

interface IdempotencyEntry {
    key: string;
    inFlight: boolean;
    expiresAt: number;
}

const postIdempotencyStore = new Map<string, IdempotencyEntry>();

const generateIdempotencyKey = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
};

const serializePayloadForFingerprint = (data: unknown): string => {
    if (data == null) return '';
    if (typeof data === 'string') return data;
    if (typeof FormData !== 'undefined' && data instanceof FormData) {
        const parts: string[] = [];
        data.forEach((value, key) => {
            if (typeof File !== 'undefined' && value instanceof File) {
                parts.push(`${key}=file:${value.name}:${value.size}:${value.lastModified}`);
            } else {
                parts.push(`${key}=${String(value)}`);
            }
        });
        return parts.join('&');
    }
    try {
        return JSON.stringify(data);
    } catch {
        return String(data);
    }
};

const buildPostFingerprint = (url?: string, params?: unknown, data?: unknown): string => {
    const normalizedUrl = (url ?? '').toLowerCase();
    const serializedParams = params ? serializePayloadForFingerprint(params) : '';
    const serializedData = serializePayloadForFingerprint(data);
    return `${normalizedUrl}|${serializedParams}|${serializedData}`;
};

const isIdempotencyExcluded = (url?: string): boolean => {
    const normalizedUrl = (url ?? '').toLowerCase();
    return IDEMPOTENCY_EXCLUDED_PATHS.some((prefix) => normalizedUrl.includes(prefix));
};

const pruneExpiredIdempotencyEntries = (now: number) => {
    if (postIdempotencyStore.size <= 50) return;
    postIdempotencyStore.forEach((entry, fingerprint) => {
        if (!entry.inFlight && entry.expiresAt <= now) {
            postIdempotencyStore.delete(fingerprint);
        }
    });
};

axiosInstance.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (config.headers && token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        if (
            config.method?.toLowerCase() === 'post' &&
            config.headers &&
            !isIdempotencyExcluded(config.url) &&
            !config.headers['Idempotency-Key'] &&
            !config.headers['idempotency-key']
        ) {
            const now = Date.now();
            pruneExpiredIdempotencyEntries(now);

            const fingerprint = buildPostFingerprint(config.url, config.params, config.data);
            const existing = postIdempotencyStore.get(fingerprint);

            let key: string;
            if (existing && (existing.inFlight || existing.expiresAt > now)) {
                key = existing.key;
                existing.inFlight = true;
                existing.expiresAt = now + IDEMPOTENCY_BURST_WINDOW_MS;
            } else {
                key = generateIdempotencyKey();
                postIdempotencyStore.set(fingerprint, {
                    key,
                    inFlight: true,
                    expiresAt: now + IDEMPOTENCY_BURST_WINDOW_MS,
                });
            }

            config.headers['Idempotency-Key'] = key;
            (config as typeof config & { _idempotencyFingerprint?: string })._idempotencyFingerprint = fingerprint;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

axiosInstance.interceptors.response.use(
    (response) => {
        const fingerprint = (response.config as typeof response.config & { _idempotencyFingerprint?: string })?._idempotencyFingerprint;
        if (fingerprint) {
            const entry = postIdempotencyStore.get(fingerprint);
            if (entry) {
                entry.inFlight = false;
                entry.expiresAt = Date.now() + IDEMPOTENCY_BURST_WINDOW_MS;
            }
        }
        return response;
    },
    async (error) => {
        const originalRequest = error.config;

        // Skip if status is not 401 or if this is the refresh request itself
        if (error.response?.status !== 401 || originalRequest._isRetry) {
            const fingerprint = (originalRequest as { _idempotencyFingerprint?: string } | undefined)?._idempotencyFingerprint;
            if (fingerprint) {
                postIdempotencyStore.delete(fingerprint);
            }
            return Promise.reject(error);
        }

        const storedRefreshToken = localStorage.getItem('refreshToken');

        // No refresh token available -> logout directly
        if (!storedRefreshToken) {
            clearSession();
            redirectToLogin();
            return Promise.reject(error);
        }

        // If already refreshing, enqueue request to resolve queue
        if (isRefreshing) {
            return new Promise((resolve) => {
                pendingRequests.push((newToken: string) => {
                    originalRequest.headers.Authorization = `Bearer ${newToken}`;
                    resolve(axiosInstance(originalRequest));
                });
            });
        }

        // Start token refresh flow
        isRefreshing = true;
        originalRequest._isRetry = true;

        try {
            const response = await axios.post<{
                token: string;
                refreshToken: string;
                userId: string;
            }>(`${BASE_URL}/auth/refresh`, { refreshToken: storedRefreshToken });

            const { token: newToken, refreshToken: newRefreshToken } = response.data;

            // Update newly acquired tokens
            localStorage.setItem('token', newToken);
            localStorage.setItem('refreshToken', newRefreshToken);

            // Update default authorization header
            axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;

            // Resolve all queued requests
            processPendingRequests(newToken);

            // Retry initial request with new token
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return axiosInstance(originalRequest);
        } catch (refreshError) {
            // Refresh failed (expired or invalid refresh token) -> logout
            pendingRequests = [];
            clearSession();
            redirectToLogin();
            return Promise.reject(refreshError);
        } finally {
            isRefreshing = false;
        }
    }
);
