// Labels the chats in data/chats.json with Gemini and saves to data/labels.json.
// Sends 3 chats per call by default (fits the 20-requests-a-day free tier). Chats that already
// have a label are skipped, so re-running only fills gaps.
//   npm run label                 3 chats per call
//   npm run label -- --batch 1    one chat per call (to test whether batching changes labels)
//   npm run label -- --dry-run    print the batches without calling Gemini
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { z } from "zod";
import { CONCEPTS, HELP_TYPES, type Chat, type Label } from "@/lib/types";
import { env, generateJsonText, toGeminiSchema, totalUsage } from "./lib/gemini";

const LABELS_PATH = "data/labels.json";
const batchArg = process.argv.indexOf("--batch");
const BATCH_SIZE = batchArg > -1 ? Math.max(1, Number(process.argv[batchArg + 1])) : 3;
// No retries: every attempt counts against the 20-a-day quota, even failed ones.
// A failed batch stays unlabeled and is picked up on the next run.
const MAX_RETRIES = 0;

const model = env("GEMINI_MODEL");
const system = readFileSync("prompts/label.md", "utf8");
const chats: Chat[] = JSON.parse(readFileSync("data/chats.json", "utf8"));
const labels: Label[] = existsSync(LABELS_PATH) ? JSON.parse(readFileSync(LABELS_PATH, "utf8")) : [];
const done = new Set(labels.map((l) => l.chatId));

const Result = z.object({
  chatId: z.string(),
  helpType: z.enum(HELP_TYPES),
  concept: z.enum(CONCEPTS),
  evidenceQuote: z.string(),
  confidence: z.enum(["high", "medium", "low"]),
  reason: z.string(),
});
const Output = z.object({ labels: z.array(Result) });
const schema = toGeminiSchema(Output);

// Only the conversation and an opaque id go to the model: no names, weeks, or intended labels.
const render = (c: Chat) =>
  `<chat id="${c.id}">\n${c.turns.map((t) => `${t.role === "student" ? "STUDENT" : "TUTOR"}: ${t.text}`).join("\n")}\n</chat>`;

// "Word for word", but forgiving about case, spacing and curly quotes, which models sometimes change.
// Checked against the chat the label is for, so a quote borrowed from another chat in the batch fails.
const norm = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
const quoteInStudentTurns = (quote: string, c: Chat) =>
  norm(quote).length > 0 && c.turns.some((t) => t.role === "student" && norm(t.text).includes(norm(quote)));

/**
 * Groups chats so each batch mixes students and weeks. Tries many seeded shuffles and keeps the one
 * with the fewest same-student pairs (worst) and same-week pairs in a batch. Seeded, so it's repeatable.
 */
function makeBatches(list: Chat[], size: number): Chat[][] {
  let seed = 20261125;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const split = (xs: Chat[]) => Array.from({ length: Math.ceil(xs.length / size) }, (_, i) => xs.slice(i * size, (i + 1) * size));
  const cost = (batches: Chat[][]) =>
    batches.reduce((sum, b) => {
      for (let i = 0; i < b.length; i++)
        for (let j = i + 1; j < b.length; j++) sum += (b[i].student === b[j].student ? 100 : 0) + (b[i].week === b[j].week ? 1 : 0);
      return sum;
    }, 0);

  let best = split(list);
  for (let t = 0; t < 2000 && cost(best) > 0; t++) {
    const xs = [...list];
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [xs[i], xs[j]] = [xs[j], xs[i]];
    }
    const candidate = split(xs);
    if (cost(candidate) < cost(best)) best = candidate;
  }
  // Then swap chats between batches while that lowers the cost.
  for (let t = 0; t < 5000 && cost(best) > 0; t++) {
    const a = Math.floor(rand() * best.length), b = Math.floor(rand() * best.length);
    const i = Math.floor(rand() * best[a].length), j = Math.floor(rand() * best[b].length);
    if (a === b) continue;
    const before = cost([best[a], best[b]]);
    [best[a][i], best[b][j]] = [best[b][j], best[a][i]];
    if (cost([best[a], best[b]]) > before) [best[a][i], best[b][j]] = [best[b][j], best[a][i]];
  }
  return best;
}

const save = () => {
  const order = new Map(chats.map((c, i) => [c.id, i]));
  labels.sort((a, b) => order.get(a.chatId)! - order.get(b.chatId)!);
  writeFileSync(LABELS_PATH, JSON.stringify(labels, null, 2) + "\n");
};

async function main() {
  const todo = chats.filter((c) => !done.has(c.id));
  const batches = makeBatches(todo, BATCH_SIZE);
  console.log(`${model}: ${labels.length} already labeled, ${todo.length} to go in ${batches.length} calls of up to ${BATCH_SIZE}.`);
  if (process.argv.includes("--dry-run")) {
    for (const b of batches) console.log("  " + b.map((c) => `${c.id} ${c.student} wk${c.week}`).join("  |  "));
    return;
  }

  let failed = 0;
  for (const batch of batches) {
    const ids = batch.map((c) => c.id);
    try {
      const input =
        `Label each of these ${batch.length} chats on its own. Return exactly one result per chat id: ${ids.join(", ")}.\n\n` +
        batch.map(render).join("\n\n");
      const { text } = await generateJsonText({ model, system, input, jsonSchema: schema, maxRetries: MAX_RETRIES });
      const out = Output.parse(JSON.parse(text));

      for (const chat of batch) {
        const results = out.labels.filter((r) => r.chatId === chat.id);
        if (results.length !== 1) {
          failed++;
          console.error(`  ${chat.id} failed: got ${results.length} results for it (need exactly 1); it'll be retried next run.`);
          continue;
        }
        const r = results[0];
        const quoteVerified = quoteInStudentTurns(r.evidenceQuote, chat);
        labels.push({
          chatId: chat.id,
          helpType: quoteVerified ? r.helpType : "unclear",
          modelHelpType: r.helpType,
          concept: r.concept,
          evidenceQuote: r.evidenceQuote,
          quoteVerified,
          confidence: r.confidence,
          reason: r.reason,
          model,
          batch: ids,
        });
        console.log(`  ${chat.id} ${r.helpType}${quoteVerified ? "" : " -> unclear (quote not found)"}`);
      }
      const extra = out.labels.filter((r) => !ids.includes(r.chatId)).map((r) => r.chatId);
      if (extra.length) console.warn(`  ignored results for ids not in this batch: ${extra.join(", ")}`);
      save();
    } catch (err) {
      failed += batch.length;
      const msg = String((err as Error).message ?? err);
      console.error(`  batch ${ids.join(",")} failed: ${msg.slice(0, 300)}`);
      if (/^Daily free-tier quota/.test(msg)) {
        console.error("  Stopping: no point trying the rest today.");
        break;
      }
    }
  }

  console.log(`\n${labels.length}/${chats.length} labeled. Tokens: ${totalUsage.inputTokens} in, ${totalUsage.outputTokens} out.`);
  const remaining = chats.length - labels.length;
  if (failed || remaining) console.log(`${remaining} chats still unlabeled. Run \`npm run label\` again to label them.`);
}

main();
