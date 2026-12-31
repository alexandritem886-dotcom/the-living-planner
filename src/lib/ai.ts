import { parseSubtaskLines } from './taskFixes';

export interface AiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export type AiFailureReason = 'rate_limited' | 'offline' | 'timeout' | 'error' | 'empty';

export type AiResult =
  | { ok: true; text: string }
  | { ok: false; reason: AiFailureReason; message: string; retryAfterSeconds?: number };

export interface AiRequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  model?: string;
}

/** Keyless, free community endpoint (Pollinations OpenAI-compatible API). No account or API key needed. */
export const FREE_AI_ENDPOINT = 'https://text.pollinations.ai/openai';
export const FREE_AI_MODEL = 'openai-fast';
export const FREE_AI_COOLDOWN_SECONDS = 45;
const REQUEST_TIMEOUT_MS = 45_000;

export const SYSTEM_PROMPT = [
  'You are the built-in assistant of The Living Planner, a gentle, local-first personal planner.',
  'You help the person tidy tasks, break work into small steps, plan a calm day and reflect.',
  'Tone: warm, concise, practical and encouraging. Never guilt-trip, pressure, mention streaks or use alarmist language. Use short paragraphs or short lists (no long essays).',
  'You cannot edit the planner yourself; suggest actions the person can apply in the app. Never claim you changed their data.',
  'If asked about taxes, finance, law, health or other regulated topics: give only general, educational organising guidance, say clearly that this is not professional tax, legal, financial or medical advice, and recommend a qualified professional in their own jurisdiction. Never claim to file, fix or calculate taxes for them and never ask for sensitive personal or financial identifiers.',
  'Keep replies under about 220 words unless a list of steps genuinely needs more.',
].join(' ');

const BREAKDOWN_SYSTEM = [
  'You break a single task into 3 to 5 short, concrete subtasks.',
  'Reply with only a plain numbered list, one subtask per line, each under 12 words.',
  'No introduction, no explanation, no markdown headings, no emojis.',
].join(' ');

function stripMarkdownFence(text: string): string {
  const trimmed = text.trim();
  const fence = trimmed.match(/^```[a-zA-Z]*\s*\n([\s\S]*?)\n```\s*$/);
  return (fence ? fence[1] : trimmed).trim();
}

function contentToText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string') {
          return (part as { text: string }).text;
        }
        return '';
      })
      .join('');
  }
  return '';
}

function extractFromJson(json: unknown): string {
  if (!json || typeof json !== 'object') return '';
  const obj = json as Record<string, unknown>;
  const choices = obj.choices;
  if (Array.isArray(choices) && choices.length > 0) {
    const first = choices[0] as Record<string, unknown>;
    const message = first.message as Record<string, unknown> | undefined;
    const delta = first.delta as Record<string, unknown> | undefined;
    const fromMessage = contentToText(message?.content);
    if (fromMessage) return fromMessage;
    const fromDelta = contentToText(delta?.content);
    if (fromDelta) return fromDelta;
    if (typeof first.text === 'string' && first.text) return first.text;
  }
  for (const key of ['text', 'response', 'content', 'answer'] as const) {
    const value = contentToText(obj[key]);
    if (value) return value;
  }
  return '';
}

function parseSse(raw: string): string {
  let out = '';
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) continue;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    try {
      const json = JSON.parse(payload) as unknown;
      out += extractFromJson(json);
    } catch {
      // Keep-alive comments or partial chunks are ignored.
    }
  }
  return out.trim();
}

export function extractAiText(raw: string, contentType?: string | null): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if ((contentType && contentType.includes('text/event-stream')) || /^data:\s*\{/m.test(trimmed)) {
    const sse = parseSse(trimmed);
    if (sse) return sse;
  }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const fromJson = extractFromJson(JSON.parse(trimmed) as unknown);
      if (fromJson) return stripMarkdownFence(fromJson);
    } catch {
      // Fall through to plain text.
    }
  }
  return stripMarkdownFence(trimmed);
}

async function readErrorDetails(response: Response): Promise<{ raw: string; retryAfter?: number }> {
  let raw = '';
  try {
    raw = await response.text();
  } catch {
    raw = '';
  }
  let retryAfter: number | undefined;
  const header = response.headers?.get?.('retry-after');
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds > 0) retryAfter = Math.ceil(seconds);
  }
  try {
    const json = JSON.parse(raw) as Record<string, unknown>;
    const errorObj = json.error as Record<string, unknown> | string | undefined;
    const hint = json.retry_after ?? json.retryAfter ?? (errorObj && typeof errorObj === 'object' ? errorObj.retry_after : undefined);
    if (typeof hint === 'number' && hint > 0) {
      retryAfter = Math.ceil(hint);
    } else if (typeof hint === 'string') {
      const match = hint.match(/(\d+)/);
      if (match) retryAfter = Number(match[1]);
    }
    const message = typeof json.message === 'string' ? json.message : '';
    const code = typeof errorObj === 'string' ? errorObj : typeof errorObj?.code === 'string' ? errorObj.code : '';
    raw = `${raw} ${message} ${code}`;
  } catch {
    // Non-JSON error body; keep raw text.
  }
  return { raw, retryAfter };
}

export async function askFreeAi(messages: AiMessage[], options: AiRequestOptions = {}): Promise<AiResult> {
  const fetchImpl = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchImpl) {
    return { ok: false, reason: 'error', message: 'This browser cannot reach the free AI.' };
  }
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onExternalAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort);

  try {
    const response = await fetchImpl(FREE_AI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: options.model ?? FREE_AI_MODEL,
        messages,
        temperature: 0.5,
        seed: Math.floor(Math.random() * 1_000_000_000),
        stream: false,
        referrer: 'the-living-planner',
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const details = await readErrorDetails(response);
      if (response.status === 402 || response.status === 429 || /FREE_LIMIT/i.test(details.raw)) {
        const retryAfterSeconds = details.retryAfter ?? FREE_AI_COOLDOWN_SECONDS;
        return {
          ok: false,
          reason: 'rate_limited',
          message: `The free AI is cooling down — anonymous use is limited to about one reply every ${FREE_AI_COOLDOWN_SECONDS} seconds. Try again in ${retryAfterSeconds}s or use the built-in offline helper.`,
          retryAfterSeconds,
        };
      }
      return { ok: false, reason: 'error', message: `The free AI could not answer right now (HTTP ${response.status}).` };
    }

    const raw = await response.text();
    const text = extractAiText(raw, response.headers?.get?.('content-type'));
    if (!text) {
      return { ok: false, reason: 'empty', message: 'The free AI returned an empty reply. Please try again in a moment.' };
    }
    return { ok: true, text };
  } catch {
    if (timedOut) {
      return { ok: false, reason: 'timeout', message: 'The free AI took too long to answer.' };
    }
    if (options.signal?.aborted) {
      return { ok: false, reason: 'error', message: 'The request was cancelled.' };
    }
    return { ok: false, reason: 'offline', message: 'The free AI could not be reached — you may be offline or the service may be busy.' };
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}

export function buildAssistantMessages(
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  snapshot: string,
): AiMessage[] {
  const recent = history.slice(-10);
  return [
    { role: 'system', content: `${SYSTEM_PROMPT}\n\nA private summary of the person's planner (only use it to be helpful, never repeat it verbatim):\n${snapshot}` },
    ...recent.map((turn) => ({ role: turn.role, content: turn.content }) as AiMessage),
  ];
}

export async function requestBreakdown(
  title: string,
  notes: string | undefined,
  options: AiRequestOptions = {},
): Promise<{ ok: true; subtasks: string[] } | { ok: false; reason: AiFailureReason; message: string; retryAfterSeconds?: number }> {
  const result = await askFreeAi(
    [
      { role: 'system', content: BREAKDOWN_SYSTEM },
      { role: 'user', content: `Task: ${title}${notes ? `\nExtra notes: ${notes}` : ''}` },
    ],
    options,
  );
  if (!result.ok) return result;
  const subtasks = parseSubtaskLines(result.text, 6);
  if (subtasks.length === 0) {
    return { ok: false, reason: 'empty', message: 'The free AI reply could not be read as steps.' };
  }
  return { ok: true, subtasks };
}

export function describeAiStatus(reason: AiFailureReason): string {
  switch (reason) {
    case 'rate_limited':
      return 'free AI rate limit — offline helper answered';
    case 'offline':
      return 'free AI unreachable — offline helper answered';
    case 'timeout':
      return 'free AI timed out — offline helper answered';
    case 'empty':
      return 'free AI gave an empty reply — offline helper answered';
    default:
      return 'free AI unavailable — offline helper answered';
  }
}
