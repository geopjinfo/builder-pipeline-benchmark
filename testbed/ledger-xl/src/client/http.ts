import type { ErrorBody, ErrorCode } from '../shared/errors.js';

export interface HttpClientOptions {
  baseUrl: string;
  apiKey?: string;
  /** Injected for tests; defaults to the global fetch. */
  fetch?: typeof fetch;
  /** Milliseconds before a request is aborted. */
  timeoutMs?: number;
}

export interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** The error the client throws for a non-2xx reply. `code` is the catalogue key the server sent. */
export class ClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'network_error' | 'unknown',
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ClientError';
  }
}

export interface ClientResponse<T> {
  status: number;
  headers: Headers;
  body: T;
}

export class HttpClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: HttpClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetch ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<ClientResponse<T>> {
    const url = new URL(this.baseUrl + path);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    const headers: Record<string, string> = { accept: 'application/json', ...options.headers };
    if (this.apiKey) {
      headers['x-api-key'] = this.apiKey;
    }
    if (options.body !== undefined) {
      headers['content-type'] = 'application/json';
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    let response: Response;
    try {
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (options.body !== undefined) {
        init.body = JSON.stringify(options.body);
      }
      response = await this.fetchImpl(url, init);
    } catch (error) {
      throw new ClientError(0, 'network_error', error instanceof Error ? error.message : String(error));
    } finally {
      clearTimeout(timer);
    }
    const text = await response.text();
    const parsed: unknown = text.length > 0 && (response.headers.get('content-type') ?? '').includes('json') ? JSON.parse(text) : text;
    if (!response.ok) {
      const error = (parsed as Partial<ErrorBody>)?.error;
      throw new ClientError(response.status, error?.code ?? 'unknown', error?.message ?? `HTTP ${response.status}`, error?.details);
    }
    return { status: response.status, headers: response.headers, body: parsed as T };
  }

  get<T>(path: string, query?: RequestOptions['query']): Promise<T> {
    return this.request<T>('GET', path, query ? { query } : {}).then((r) => r.body);
  }

  post<T>(path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
    const options: RequestOptions = {};
    if (body !== undefined) options.body = body;
    if (headers) options.headers = headers;
    return this.request<T>('POST', path, options).then((r) => r.body);
  }

  patch<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>('PATCH', path, { body }).then((r) => r.body);
  }

  async delete(path: string): Promise<void> {
    await this.request<unknown>('DELETE', path);
  }
}
