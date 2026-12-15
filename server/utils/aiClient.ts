import { getEnvConfig } from '../config/env.ts';
import type { AiErrorCategory, AiProvider } from '../models/index.ts';

export interface AiChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiCompletionOptions {
  messages: AiChatMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  responseFormat?: 'json_object' | 'text';
  retryOnBlankJson?: boolean;
  signal?: AbortSignal;
  apiKey?: string;
  baseUrl?: string;
  fetchFn?: typeof fetch;
}

export interface AiUsage {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
}

export interface AiCompletionResult {
  content: string;
  model: string;
  usage: AiUsage;
  finishReason: string | null;
  durationMs: number;
}

export class AiClientError extends Error {
  code: string;
  httpStatus: number;
  category: AiErrorCategory;
  retryAfterSeconds?: number;

  constructor(
    message: string,
    code: string,
    httpStatus: number,
    category: AiErrorCategory,
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'AiClientError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.category = category;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function redactSecret(text: string, secret: string): string {
  if (!text) return '';
  if (!secret) return text;
  return text.split(secret).join('[REDACTED]');
}

function parseUpstreamErrorMessage(rawBody: string, apiKey: string): string {
  if (!rawBody) return '';
  try {
    const parsed = JSON.parse(rawBody) as {
      error?: { message?: unknown; type?: unknown; code?: unknown };
      message?: unknown;
    };
    const msg =
      typeof parsed?.error?.message === 'string'
        ? parsed.error.message
        : typeof parsed?.message === 'string'
          ? parsed.message
          : '';
    return redactSecret(msg, apiKey).slice(0, 300);
  } catch {
    return redactSecret(rawBody, apiKey).slice(0, 200);
  }
}

function validateBaseUrl(rawBaseUrl: string): string {
  const cleaned = rawBaseUrl.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new AiClientError(
      'AI_BASE_URL is not a valid URL.',
      'AI_CONFIG_INVALID',
      500,
      'upstream_error'
    );
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new AiClientError(
      'AI_BASE_URL must use HTTPS.',
      'AI_CONFIG_INVALID',
      500,
      'upstream_error'
    );
  }

  return cleaned;
}

function resolveProviderFromUrl(baseUrl: string): AiProvider {
  if (baseUrl.includes('groq.com')) return 'groq';
  if (baseUrl.includes('freeai.com')) return 'freeai';
  return 'openai_compatible';
}

function getProviderLabel(provider: AiProvider): string {
  if (provider === 'groq') return 'Groq';
  if (provider === 'freeai') return 'FreeAI';
  return 'AI API';
}

function tryExtractValidJsonString(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object') return trimmed;
  } catch {
    // Fall through to fence/brace extraction
  }

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    const candidate = fenceMatch[1].trim();
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object') return candidate;
    } catch {
      // Ignore
    }
  }

  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    const slice = trimmed.slice(start, end + 1);
    try {
      const parsed = JSON.parse(slice);
      if (parsed && typeof parsed === 'object') return slice;
    } catch {
      // Ignore
    }
  }
  return '';
}

function extractMessageTextParts(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (!Array.isArray(value)) return '';
  const chunks: string[] = [];
  for (const part of value) {
    if (typeof part === 'string') {
      if (part.trim()) chunks.push(part);
      continue;
    }
    if (part && typeof part === 'object') {
      const record = part as { type?: unknown; text?: unknown; content?: unknown };
      if (typeof record.text === 'string' && record.text.trim()) {
        chunks.push(record.text);
      } else if (typeof record.content === 'string' && record.content.trim()) {
        chunks.push(record.content);
      }
    }
  }
  return chunks.join('\n').trim();
}

function extractCompletionText(
  choice:
    | {
        message?: {
          content?: unknown;
          reasoning_content?: unknown;
          reasoning?: unknown;
          tool_calls?: Array<{ function?: { arguments?: unknown } }>;
        };
        text?: unknown;
      }
    | undefined,
  responseFormat: AiCompletionOptions['responseFormat']
): string {
  if (!choice) return '';

  const contentText = extractMessageTextParts(choice.message?.content);
  if (contentText) return contentText;

  if (typeof choice.text === 'string' && choice.text.trim()) {
    return choice.text.trim();
  }

  if (responseFormat === 'json_object') {
    const toolArgs = choice.message?.tool_calls?.[0]?.function?.arguments;
    if (typeof toolArgs === 'string') {
      const validToolJson = tryExtractValidJsonString(toolArgs);
      if (validToolJson) return validToolJson;
    }

    const reasoningRaw =
      typeof choice.message?.reasoning_content === 'string'
        ? choice.message.reasoning_content
        : typeof choice.message?.reasoning === 'string'
          ? choice.message.reasoning
          : '';
    if (reasoningRaw) {
      const validReasoningJson = tryExtractValidJsonString(reasoningRaw);
      if (validReasoningJson) return validReasoningJson;
    }
  }

  return '';
}

async function runSingleCompletionAttempt(params: {
  baseUrl: string;
  apiKey: string;
  provider: AiProvider;
  providerLabel: string;
  model: string;
  messages: AiChatMessage[];
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  responseFormat?: 'json_object' | 'text';
  omitResponseFormat: boolean;
  signal?: AbortSignal;
  fetchImpl: typeof fetch;
}): Promise<{ result?: AiCompletionResult; retryReason?: 'blank' | 'bad_request_format'; finishReason?: string | null }> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, params.timeoutMs);

  const onExternalAbort = () => {
    controller.abort();
  };

  if (params.signal) {
    if (params.signal.aborted) {
      clearTimeout(timer);
      throw new AiClientError(
        'AI email generation was cancelled.',
        'AI_CANCELLED',
        499,
        'cancelled'
      );
    }
    params.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const startedAt = Date.now();

  try {
    const requestBody: Record<string, unknown> = {
      model: params.model,
      messages: params.messages,
      temperature: params.temperature,
      max_tokens: params.maxTokens,
      stream: false,
    };

    if (params.responseFormat === 'json_object' && !params.omitResponseFormat) {
      requestBody.response_format = { type: 'json_object' };
    }

    const response = await params.fetchImpl(`${params.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    const durationMs = Date.now() - startedAt;

    if (!response.ok) {
      const rawErrorText = await response.text().catch(() => '');
      const upstreamMsg = parseUpstreamErrorMessage(rawErrorText, params.apiKey).toLowerCase();

      if (response.status === 401 || response.status === 403) {
        throw new AiClientError(
          `${params.providerLabel} API key was rejected. Verify your configured API key on the server.`,
          'AI_INVALID_CREDENTIALS',
          502,
          'auth_error'
        );
      }

      if (response.status === 402) {
        throw new AiClientError(
          `${params.providerLabel} account has insufficient balance or quota.`,
          'AI_INSUFFICIENT_BALANCE',
          402,
          'insufficient_balance'
        );
      }

      if (response.status === 429) {
        const retryHeader = response.headers.get('retry-after');
        const retryAfterSeconds = retryHeader ? Number(retryHeader) || 15 : 15;
        throw new AiClientError(
          `${params.providerLabel} rate limit reached. Wait a moment before retrying.`,
          'AI_RATE_LIMITED',
          429,
          'rate_limit',
          retryAfterSeconds
        );
      }

      const isModelError =
        response.status === 404 ||
        (response.status === 400 &&
          (upstreamMsg.includes('model') || upstreamMsg.includes('not exist')));

      if (isModelError) {
        throw new AiClientError(
          `Configured AI model "${params.model}" is unavailable or unsupported.`,
          'AI_MODEL_UNAVAILABLE',
          502,
          'model_unavailable'
        );
      }

      if (
        response.status === 400 &&
        params.responseFormat === 'json_object' &&
        !params.omitResponseFormat &&
        !controller.signal.aborted
      ) {
        return { retryReason: 'bad_request_format' };
      }

      if (response.status >= 500) {
        throw new AiClientError(
          `${params.providerLabel} service is temporarily unavailable. Please try again shortly.`,
          'AI_UPSTREAM_ERROR',
          502,
          'upstream_error'
        );
      }

      throw new AiClientError(
        'AI request could not be completed. Check your prompt inputs and try again.',
        'AI_REQUEST_FAILED',
        502,
        'upstream_error'
      );
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new AiClientError(
        `${params.providerLabel} returned an unreadable response.`,
        'AI_MALFORMED_RESPONSE',
        502,
        'invalid_response'
      );
    }

    const data = json as {
      model?: unknown;
      choices?: Array<{
        message?: {
          content?: unknown;
          reasoning_content?: unknown;
          reasoning?: unknown;
          tool_calls?: Array<{ function?: { arguments?: unknown } }>;
        };
        text?: unknown;
        finish_reason?: unknown;
      }>;
      usage?: {
        prompt_tokens?: unknown;
        completion_tokens?: unknown;
        total_tokens?: unknown;
      };
    };

    const choice = data?.choices?.[0];
    const finishReason =
      typeof choice?.finish_reason === 'string' ? choice.finish_reason : null;
    const rawContent = extractCompletionText(choice, params.responseFormat);
    if (!rawContent) {
      return { retryReason: 'blank', finishReason };
    }

    const usage: AiUsage = {
      promptTokens:
        typeof data?.usage?.prompt_tokens === 'number' ? data.usage.prompt_tokens : null,
      completionTokens:
        typeof data?.usage?.completion_tokens === 'number'
          ? data.usage.completion_tokens
          : null,
      totalTokens:
        typeof data?.usage?.total_tokens === 'number' ? data.usage.total_tokens : null,
    };

    return {
      result: {
        content: rawContent,
        model:
          typeof data?.model === 'string' && data.model.trim()
            ? data.model.trim()
            : params.model,
        usage,
        finishReason,
        durationMs,
      },
    };
  } catch (err) {
    if (err instanceof AiClientError) {
      throw err;
    }

    if (timedOut) {
      throw new AiClientError(
        `${params.providerLabel} request timed out. Please try again.`,
        'AI_TIMEOUT',
        504,
        'timeout'
      );
    }

    if (params.signal?.aborted) {
      throw new AiClientError(
        'AI email generation was cancelled.',
        'AI_CANCELLED',
        499,
        'cancelled'
      );
    }

    throw new AiClientError(
      `Unable to reach the ${params.providerLabel} service.`,
      'AI_UPSTREAM_ERROR',
      502,
      'upstream_error'
    );
  } finally {
    clearTimeout(timer);
    if (params.signal) {
      params.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function createAiChatCompletion(
  options: AiCompletionOptions
): Promise<AiCompletionResult> {
  const env = getEnvConfig();
  const apiKey = (options.apiKey ?? env.aiApiKey).trim();
  const model = (options.model ?? env.aiModel).trim() || 'auto/coding:free';
  const baseUrl = validateBaseUrl(options.baseUrl ?? env.aiBaseUrl);
  const provider = resolveProviderFromUrl(baseUrl);
  const providerLabel = getProviderLabel(provider);
  const temperature =
    typeof options.temperature === 'number'
      ? Math.min(2.0, Math.max(0, options.temperature))
      : 0.75;
  const maxTokens =
    typeof options.maxTokens === 'number'
      ? Math.min(4000, Math.max(64, Math.round(options.maxTokens)))
      : 1200;
  const timeoutMs =
    typeof options.timeoutMs === 'number'
      ? Math.min(60000, Math.max(1000, options.timeoutMs))
      : env.aiTimeoutMs;

  if (!apiKey) {
    throw new AiClientError(
      'AI API key is not configured on the server. Set FREEAI_API_KEY in environment secrets to enable AI drafting and lead research.',
      'AI_NOT_CONFIGURED',
      503,
      'missing_api_key'
    );
  }

  const fetchImpl = options.fetchFn ?? fetch;
  const allowRetry = options.retryOnBlankJson !== false;
  const maxAttempts = !allowRetry
    ? 1
    : provider === 'freeai' && model === 'auto/coding:free'
      ? 3
      : 2;

  let currentModel = model;
  let currentMaxTokens = maxTokens;
  let omitResponseFormat = false;
  let primaryError: AiClientError | null = null;

  try {
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const outcome = await runSingleCompletionAttempt({
        baseUrl,
        apiKey,
        provider,
        providerLabel,
        model: currentModel,
        messages: options.messages,
        temperature,
        maxTokens: currentMaxTokens,
        timeoutMs,
        responseFormat: options.responseFormat,
        omitResponseFormat,
        signal: options.signal,
        fetchImpl,
      });

      if (outcome.result) {
        return outcome.result;
      }

      if (attempt + 1 >= maxAttempts || options.signal?.aborted) {
        break;
      }

      if (options.responseFormat === 'json_object') {
        omitResponseFormat = true;
      }
      if (outcome.finishReason === 'length') {
        currentMaxTokens = Math.min(4000, Math.max(currentMaxTokens + 800, 2400));
      }
      if (
        outcome.retryReason === 'blank' &&
        attempt >= 1 &&
        provider === 'freeai' &&
        currentModel === 'auto/coding:free'
      ) {
        currentModel = 'auto:free';
        currentMaxTokens = Math.min(4000, Math.max(currentMaxTokens, 2400));
      }
    }

    primaryError = new AiClientError(
      `${providerLabel} returned an empty completion. Try adjusting your instructions and regenerating.`,
      'AI_MALFORMED_RESPONSE',
      502,
      'invalid_response'
    );
  } catch (err) {
    if (err instanceof AiClientError) {
      primaryError = err;
    } else {
      primaryError = new AiClientError(
        `Unable to reach the ${providerLabel} service.`,
        'AI_UPSTREAM_ERROR',
        502,
        'upstream_error'
      );
    }
  }

  const canFailOverToGroq =
    provider === 'freeai' &&
    Boolean(env.groqApiKey) &&
    !options.baseUrl &&
    !options.apiKey &&
    !options.fetchFn &&
    !options.signal?.aborted &&
    primaryError &&
    (primaryError.category === 'invalid_response' ||
      primaryError.category === 'rate_limit' ||
      primaryError.category === 'upstream_error' ||
      primaryError.category === 'timeout');

  if (canFailOverToGroq) {
    try {
      const groqOutcome = await runSingleCompletionAttempt({
        baseUrl: 'https://api.groq.com/openai/v1',
        apiKey: env.groqApiKey,
        provider: 'groq',
        providerLabel: 'Groq',
        model: 'llama-3.3-70b-versatile',
        messages: options.messages,
        temperature,
        maxTokens: currentMaxTokens,
        timeoutMs,
        responseFormat: options.responseFormat,
        omitResponseFormat: false,
        signal: options.signal,
        fetchImpl,
      });
      if (groqOutcome.result) {
        return groqOutcome.result;
      }
    } catch {
      // Fall through to primaryError if failover fails
    }
  }

  throw primaryError;
}

export interface AiStatusResult {
  provider: AiProvider;
  configured: boolean;
  available: boolean;
  model: string;
  baseUrl: string;
  status: 'ready' | 'configured' | 'missing_api_key' | 'invalid_credentials' | 'unreachable';
  message: string;
}

export async function getAiStatus(options?: {
  probe?: boolean;
  fetchFn?: typeof fetch;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
}): Promise<AiStatusResult> {
  const env = getEnvConfig();
  const apiKey = (options?.apiKey ?? env.aiApiKey).trim();
  const model = (options?.model ?? env.aiModel).trim() || 'auto/coding:free';
  const baseUrl = (options?.baseUrl ?? env.aiBaseUrl).trim().replace(/\/+$/, '');
  const provider = resolveProviderFromUrl(baseUrl);
  const providerLabel = getProviderLabel(provider);

  if (!apiKey) {
    return {
      provider,
      configured: false,
      available: false,
      model,
      baseUrl,
      status: 'missing_api_key',
      message:
        'FREEAI_API_KEY is not configured. Add it to your server secrets to enable AI drafting and lead research.',
    };
  }

  if (!options?.probe) {
    return {
      provider,
      configured: true,
      available: true,
      model,
      baseUrl,
      status: 'configured',
      message: `${providerLabel} is configured (model: ${model}).`,
    };
  }

  const fetchImpl = options?.fetchFn ?? fetch;
  try {
    const validatedUrl = validateBaseUrl(baseUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetchImpl(`${validatedUrl}/models`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
      });

      if (res.status === 401 || res.status === 403) {
        return {
          provider,
          configured: true,
          available: false,
          model,
          baseUrl,
          status: 'invalid_credentials',
          message: `${providerLabel} rejected the configured API key.`,
        };
      }

      if (!res.ok) {
        return {
          provider,
          configured: true,
          available: false,
          model,
          baseUrl,
          status: 'unreachable',
          message: `${providerLabel} connectivity check returned HTTP ${res.status}.`,
        };
      }

      return {
        provider,
        configured: true,
        available: true,
        model,
        baseUrl,
        status: 'ready',
        message: `${providerLabel} API is reachable and authenticated (model: ${model}).`,
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return {
      provider,
      configured: true,
      available: false,
      model,
      baseUrl,
      status: 'unreachable',
      message: `Could not reach the ${providerLabel} API endpoint.`,
    };
  }
}
