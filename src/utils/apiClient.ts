export interface ParsedApiOutcome<T> {
  ok: boolean;
  data?: T;
  error?: string;
  isHtmlResponse?: boolean;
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
    const parsed = JSON.parse(rawText) as T & { error?: unknown; message?: unknown };
    if (!ok) {
      return {
        ok: false,
        error: extractCleanErrorMessage(parsed.error ?? parsed.message, fallbackError),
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

export async function postJson<T>(url: string, payload: unknown): Promise<T> {
  let lastError = 'Network error while contacting the server.';
  const inIframe = isRunningInIframe();

  for (let attempt = 1; attempt <= 2; attempt++) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      credentials: 'include',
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

    // Retry once automatically when a waking server or proxy briefly returns HTML or 502/504
    const shouldRetry =
      attempt === 1 && (parsed.isHtmlResponse || response.status === 502 || response.status === 504);
    if (!shouldRetry) {
      throw new Error(lastError);
    }

    await new Promise((resolve) => setTimeout(resolve, 900));
  }

  throw new Error(lastError);
}
