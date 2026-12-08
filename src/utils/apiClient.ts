export interface ParsedApiOutcome<T> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
  isHtmlResponse?: boolean;
}

export interface ServerHealthStatus {
  ok: boolean;
  hasServerKey: boolean;
  hasKey: boolean;
  model?: string;
  fallbackModel?: string;
}

export class ApiClientError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
  }
}

const GEMINI_KEY_STORAGE = 'verbahuman_gemini_api_key_v1';
const API_BASE_URL_STORAGE = 'verbahuman_api_base_url_v1';

export function getStoredGeminiKey(): string {
  try {
    return typeof window !== 'undefined' ? (window.localStorage.getItem(GEMINI_KEY_STORAGE) ?? '').trim() : '';
  } catch {
    return '';
  }
}

export function setStoredGeminiKey(key: string): void {
  try {
    if (typeof window === 'undefined') return;
    const clean = key.trim();
    if (clean) {
      window.localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    } else {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {
    // Ignore storage issues
  }
}

export function getStoredApiBaseUrl(): string {
  try {
    return typeof window !== 'undefined'
      ? (window.localStorage.getItem(API_BASE_URL_STORAGE) ?? '').trim().replace(/\/+$/, '')
      : '';
  } catch {
    return '';
  }
}

export function setStoredApiBaseUrl(url: string): void {
  try {
    if (typeof window === 'undefined') return;
    const clean = url.trim().replace(/\/+$/, '');
    if (clean) {
      window.localStorage.setItem(API_BASE_URL_STORAGE, clean);
    } else {
      window.localStorage.removeItem(API_BASE_URL_STORAGE);
    }
  } catch {
    // Ignore storage issues
  }
}

export function buildApiUrl(path: string): string {
  const base = getStoredApiBaseUrl();
  if (!base) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export function isStaticClientOnlyHost(): boolean {
  if (typeof window === 'undefined') return false;
  if (getStoredApiBaseUrl()) return false;
  if (!navigator.onLine) return true;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('github.io') || window.location.protocol === 'file:';
}

export function extractCleanErrorMessage(rawError: unknown, fallback: string): string {
  if (typeof rawError !== 'string' || !rawError.trim()) {
    return fallback;
  }

  const trimmed = rawError.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const nested = JSON.parse(trimmed) as {
        error?: { message?: string; status?: string } | string;
        message?: string;
      };
      if (typeof nested.error === 'string' && nested.error.trim()) {
        return nested.error.trim();
      }
      if (nested.error && typeof nested.error === 'object' && typeof nested.error.message === 'string') {
        return nested.error.message.trim();
      }
      if (typeof nested.message === 'string' && nested.message.trim()) {
        return nested.message.trim();
      }
    } catch {
      return trimmed;
    }
  }

  return trimmed;
}

export function looksLikeHtml(rawText: string, contentType: string | null): boolean {
  const ct = (contentType ?? '').toLowerCase();
  if (ct.includes('text/html')) {
    return true;
  }
  const sample = rawText.trimStart().slice(0, 120).toLowerCase();
  return sample.startsWith('<!doctype') || sample.startsWith('<html') || sample.startsWith('<head');
}

export function parseApiResponseText<T>(
  rawText: string,
  status: number,
  ok: boolean,
  contentType: string | null,
  redirected = false,
  inIframe = false
): ParsedApiOutcome<T> {
  const fallbackError =
    status >= 500
      ? 'The server is temporarily busy or waking up. Wait a moment and try again.'
      : 'Could not complete the request right now.';

  if (looksLikeHtml(rawText, contentType)) {
    if (redirected || status === 401 || status === 403) {
      return {
        ok: false,
        isHtmlResponse: true,
        error: 'Your preview session expired. Open the Web Link URL directly in a new tab or refresh the page.',
      };
    }
    if (status >= 500) {
      return {
        ok: false,
        isHtmlResponse: true,
        error: 'The humanizer server is waking up or temporarily busy. Wait a few seconds and click Try Again.',
      };
    }
    if (inIframe) {
      return {
        ok: false,
        isHtmlResponse: true,
        error:
          'Your browser blocked session cookies inside the embedded preview frame. Open the app directly in its own browser tab (via the Open in New Tab button or Web Link URL) and it will connect cleanly.',
      };
    }
    return {
      ok: false,
      isHtmlResponse: true,
      error:
        'The backend API returned a web page instead of JSON. Refresh the page or open the app directly in a new tab to reconnect.',
    };
  }

  if (!rawText.trim()) {
    return {
      ok: false,
      error: fallbackError,
    };
  }

  try {
    const parsed = JSON.parse(rawText) as T & { error?: unknown; message?: unknown; code?: string };
    if (!ok) {
      return {
        ok: false,
        error: extractCleanErrorMessage(parsed.error ?? parsed.message, fallbackError),
        code: typeof parsed.code === 'string' ? parsed.code : undefined,
      };
    }
    return { ok: true, data: parsed };
  } catch {
    return {
      ok: false,
      error: fallbackError,
    };
  }
}

function isRunningInIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...extra,
  };
  const apiKey = getStoredGeminiKey();
  if (apiKey) {
    headers['X-Gemini-Api-Key'] = apiKey;
  }
  return headers;
}

export async function checkServerHealth(): Promise<ServerHealthStatus> {
  const targetUrl = buildApiUrl('/api/health');
  const isCustomOrigin = Boolean(getStoredApiBaseUrl());
  const response = await fetch(targetUrl, {
    method: 'GET',
    headers: buildHeaders(),
    credentials: isCustomOrigin ? 'omit' : 'include',
    cache: 'no-store',
  });
  const rawText = await response.text();
  const parsed = parseApiResponseText<ServerHealthStatus>(
    rawText,
    response.status,
    response.ok,
    response.headers.get('content-type'),
    response.redirected,
    isRunningInIframe()
  );
  if (!parsed.ok || !parsed.data) {
    throw new ApiClientError(parsed.error ?? 'Server unavailable', parsed.code, response.status);
  }
  return parsed.data;
}

export async function postJson<T>(url: string, payload: unknown): Promise<T> {
  let lastError = 'Network error while contacting the server.';
  let lastCode: string | undefined;
  let lastStatus: number | undefined;
  const inIframe = isRunningInIframe();
  const targetUrl = buildApiUrl(url);
  const isCustomOrigin = Boolean(getStoredApiBaseUrl());

  for (let attempt = 1; attempt <= 2; attempt++) {
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      credentials: isCustomOrigin ? 'omit' : 'include',
      cache: 'no-store',
      body: JSON.stringify(payload),
    });

    const rawText = await response.text();
    const parsed = parseApiResponseText<T>(
      rawText,
      response.status,
      response.ok,
      response.headers.get('content-type'),
      response.redirected,
      inIframe
    );

    if (parsed.ok && parsed.data !== undefined) {
      return parsed.data;
    }

    lastError = parsed.error ?? lastError;
    lastCode = parsed.code;
    lastStatus = response.status;

    // Retry once automatically when a waking server or proxy briefly returns HTML or 502/504
    const shouldRetry =
      attempt === 1 && (parsed.isHtmlResponse || response.status === 502 || response.status === 504);
    if (!shouldRetry) {
      throw new ApiClientError(lastError, lastCode, lastStatus);
    }

    await new Promise((resolve) => setTimeout(resolve, 900));
  }

  throw new ApiClientError(lastError, lastCode, lastStatus);
}
