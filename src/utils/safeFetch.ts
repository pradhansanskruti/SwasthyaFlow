export interface StructuredApiError {
  ok: false;
  status: number;
  code:
    | 'NETWORK_ERROR'
    | 'TIMEOUT'
    | 'HTML_RESPONSE'
    | 'INVALID_JSON'
    | 'EMPTY_RESPONSE'
    | 'HTTP_ERROR';
  message: string;
  rawSnippet?: string;
}

export interface StructuredApiSuccess<T> {
  ok: true;
  status: number;
  data: T;
}

export type SafeApiResult<T> = StructuredApiSuccess<T> | StructuredApiError;

export interface SafeJsonFetchOptions extends RequestInit {
  timeoutMs?: number;
}

export async function safeJsonFetch<T>(
  url: string,
  options: SafeJsonFetchOptions = {}
): Promise<SafeApiResult<T>> {
  const { timeoutMs = 45000, ...fetchInit } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...fetchInit,
      signal: fetchInit.signal ?? controller.signal,
    });

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const rawBody = await response.text();
    const trimmed = rawBody.trim();

    if (!trimmed) {
      return {
        ok: false,
        status: response.status,
        code: response.ok ? 'EMPTY_RESPONSE' : 'HTTP_ERROR',
        message: response.ok
          ? 'The server returned an empty response instead of structured JSON.'
          : `Server returned HTTP ${response.status} (${response.statusText || 'Error'}) with an empty body.`,
      };
    }

    const looksLikeHtml =
      contentType.includes('text/html') ||
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<!DOCTYPE') ||
      trimmed.startsWith('<html');

    if (looksLikeHtml) {
      return {
        ok: false,
        status: response.status,
        code: 'HTML_RESPONSE',
        message: `Server returned an HTML error page (HTTP ${response.status}) instead of a JSON API response. Check server logs or request size.`,
        rawSnippet: trimmed.slice(0, 180),
      };
    }

    if (contentType && !contentType.includes('application/json') && !contentType.includes('+json')) {
      return {
        ok: false,
        status: response.status,
        code: 'INVALID_JSON',
        message: `Expected application/json response but received "${contentType}" (HTTP ${response.status}).`,
        rawSnippet: trimmed.slice(0, 180),
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return {
        ok: false,
        status: response.status,
        code: 'INVALID_JSON',
        message: `The server response was not valid JSON (HTTP ${response.status}).`,
        rawSnippet: trimmed.slice(0, 180),
      };
    }

    if (!response.ok) {
      const errObj = parsed as { error?: string; message?: string } | null;
      return {
        ok: false,
        status: response.status,
        code: 'HTTP_ERROR',
        message:
          errObj?.error ||
          errObj?.message ||
          `Request failed with HTTP ${response.status}.`,
      };
    }

    return {
      ok: true,
      status: response.status,
      data: parsed as T,
    };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        status: 408,
        code: 'TIMEOUT',
        message: `Request timed out after ${Math.round(timeoutMs / 1000)} seconds. Please try a smaller file or retry.`,
      };
    }
    return {
      ok: false,
      status: 0,
      code: 'NETWORK_ERROR',
      message:
        err instanceof Error
          ? `Network failure while contacting server: ${err.message}`
          : 'Network failure while contacting server.',
    };
  } finally {
    clearTimeout(timer);
  }
}
