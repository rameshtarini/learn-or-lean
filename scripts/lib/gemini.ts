// Thin wrapper around Google's Gen AI SDK (Interactions API) for structured JSON calls.
// Handles: env loading, rate limiting (max concurrency + min spacing), backoff on 429/5xx.
import { existsSync } from "node:fs";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name}. Copy .env.example to .env.local and fill it in.`);
  return v;
}

let client: GoogleGenAI | null = null;
const getClient = () => (client ??= new GoogleGenAI({ apiKey: env("GEMINI_API_KEY") }));

// --- Rate limiting: at most MAX_CONCURRENCY in flight, starts spaced MIN_INTERVAL_MS apart.
const MAX_CONCURRENCY = Number(process.env.GEMINI_MAX_CONCURRENCY ?? 2);
const MIN_INTERVAL_MS = Number(process.env.GEMINI_MIN_INTERVAL_MS ?? 6500); // ~9 requests/min
let inFlight = 0;
let lastStart = 0;
const waiters: (() => void)[] = [];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function acquire() {
  while (inFlight >= MAX_CONCURRENCY) await new Promise<void>((r) => waiters.push(r));
  inFlight++;
  const wait = lastStart + MIN_INTERVAL_MS - Date.now();
  lastStart = Math.max(Date.now(), lastStart + MIN_INTERVAL_MS);
  if (wait > 0) await sleep(wait);
}
function release() {
  inFlight--;
  waiters.shift()?.();
}

// A request that hasn't answered by then is abandoned and retried (quota-exhausted calls can hang instead of failing).
const REQUEST_TIMEOUT_MS = Number(process.env.GEMINI_REQUEST_TIMEOUT_MS ?? 180_000);

/** Parses delays like "11h24m53.1s", "37s", or retryDelay: "37s" into ms. */
function parseRetryDelay(msg: string): number | undefined {
  const m = msg.match(/retry(?:Delay| in)["':\s]*((?:\d+h)?(?:\d+m(?!s))?(?:[\d.]+s)?)/i)?.[1];
  if (!m) return undefined;
  const h = Number(m.match(/(\d+)h/)?.[1] ?? 0);
  const min = Number(m.match(/(\d+)m(?!s)/)?.[1] ?? 0);
  const s = Number(m.match(/([\d.]+)s/)?.[1] ?? 0);
  const ms = Math.ceil(((h * 60 + min) * 60 + s) * 1000);
  return ms > 0 ? ms : undefined;
}

function retryInfo(err: unknown): { retryable: boolean; delayMs?: number } {
  const e = err as { status?: number; message?: string };
  const msg = String(e?.message ?? err);
  const status = e?.status ?? Number(msg.match(/\b(429|500|502|503|504)\b/)?.[1]);
  const retryable =
    [429, 500, 502, 503, 504].includes(status) || /ECONNRESET|ETIMEDOUT|fetch failed|request timeout/i.test(msg);
  return { retryable, delayMs: parseRetryDelay(msg) };
}

/** True when the error is a daily free-tier cap: retrying today only burns more attempts. */
const isDailyQuota = (msg: string) => /per ?day|PerDay/i.test(msg);

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: NodeJS.Timeout;
  return Promise.race([
    p,
    new Promise<never>((_, rej) => (t = setTimeout(() => rej(new Error(`request timeout after ${ms / 1000}s`)), ms))),
  ]).finally(() => clearTimeout(t));
}

export interface Usage { inputTokens: number; outputTokens: number }
export const totalUsage: Usage = { inputTokens: 0, outputTokens: 0 };

/** Call the model and return raw JSON text plus token usage. Retries rate limits/server errors with backoff. */
export async function generateJsonText(opts: {
  model: string;
  system: string;
  input: string;
  jsonSchema: object;
  temperature?: number;
  maxRetries?: number;
}): Promise<{ text: string; usage: Usage }> {
  const maxRetries = opts.maxRetries ?? 6;
  for (let attempt = 0; ; attempt++) {
    await acquire();
    try {
      const res = await withTimeout(
        getClient().interactions.create({
          model: opts.model,
          system_instruction: opts.system,
          input: opts.input,
          response_format: { type: "text", mime_type: "application/json", schema: opts.jsonSchema },
          ...(opts.temperature !== undefined ? { generation_config: { temperature: opts.temperature } } : {}),
        } as Parameters<GoogleGenAI["interactions"]["create"]>[0]),
        REQUEST_TIMEOUT_MS,
      );
      const r = res as { output_text?: string; usage?: { total_input_tokens?: number; total_output_tokens?: number } };
      const usage = { inputTokens: r.usage?.total_input_tokens ?? 0, outputTokens: r.usage?.total_output_tokens ?? 0 };
      totalUsage.inputTokens += usage.inputTokens;
      totalUsage.outputTokens += usage.outputTokens;
      return { text: r.output_text ?? "", usage };
    } catch (err) {
      const msg = String((err as { message?: string })?.message ?? err);
      if (isDailyQuota(msg)) {
        const wait = parseRetryDelay(msg);
        throw new Error(
          `Daily free-tier quota for ${opts.model} is used up${wait ? `; it resets in about ${Math.ceil(wait / 3_600_000)}h` : ""}. ` +
            `Progress is saved; re-run later to continue.\n${msg.slice(0, 300)}`,
        );
      }
      const { retryable, delayMs } = retryInfo(err);
      if (!retryable || attempt >= maxRetries) throw err;
      if (delayMs && delayMs > 5 * 60_000) throw err; // server says wait > 5 min: stop rather than sit idle
      const backoff = delayMs ?? Math.min(60_000, 2000 * 2 ** attempt) + Math.random() * 1000;
      console.warn(`  rate-limited/server error, retry ${attempt + 1}/${maxRetries} in ${Math.round(backoff / 1000)}s`);
      await sleep(backoff);
    } finally {
      release();
    }
  }
}

/** JSON Schema from a zod schema, trimmed to what the Gemini schema field accepts. */
export function toGeminiSchema(schema: z.ZodType): object {
  const { $schema: _drop, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return rest;
}
