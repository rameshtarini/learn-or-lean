// Compares Gemini's labels (data/labels.json) with the intended labels in data/chats.json.
//   npm run check
import { readFileSync, existsSync } from "node:fs";
import type { Chat, Label } from "@/lib/types";

if (!existsSync("data/labels.json")) {
  console.log("No data/labels.json yet. Run `npm run label` first.");
  process.exit(0);
}
const chats: Chat[] = JSON.parse(readFileSync("data/chats.json", "utf8"));
const labels = new Map((JSON.parse(readFileSync("data/labels.json", "utf8")) as Label[]).map((l) => [l.chatId, l]));
const pairs = chats.filter((c) => labels.has(c.id)).map((c) => ({ chat: c, label: labels.get(c.id)! }));
const pct = (n: number, d: number) => `${n}/${d} (${d ? Math.round((100 * n) / d) : 0}%)`;

console.log(`Labeled ${pairs.length} of ${chats.length} chats.\n`);

const helpRight = pairs.filter((p) => p.label.helpType === p.chat.intendedLabel).length;
const conceptRight = pairs.filter((p) => p.label.concept === p.chat.intendedConcept).length;
console.log(`Help type accuracy: ${pct(helpRight, pairs.length)}`);
console.log(`Concept accuracy:   ${pct(conceptRight, pairs.length)}`);

const unverified = pairs.filter((p) => !p.label.quoteVerified);
console.log(`Evidence quote not found in a student message (forced to unclear): ${unverified.length}`);
for (const p of unverified) console.log(`  ${p.chat.id}: model said ${p.label.modelHelpType}, quote "${p.label.evidenceQuote}"`);

// Wrong labels that sound sure are worse than "unclear".
const confidentWrong = pairs.filter((p) => p.label.helpType !== p.chat.intendedLabel && p.label.helpType !== "unclear" && p.label.confidence === "high");
console.log(`Wrong with high confidence (the bad kind of miss): ${confidentWrong.length}`);

const misses = pairs.filter((p) => p.label.helpType !== p.chat.intendedLabel);
const counts = new Map<string, typeof misses>();
for (const p of misses) {
  const key = `${p.chat.intendedLabel} -> ${p.label.helpType}`;
  counts.set(key, [...(counts.get(key) ?? []), p]);
}
const ranked = [...counts.entries()].sort((a, b) => b[1].length - a[1].length);

console.log("\nMix-ups (intended -> Gemini):");
if (!ranked.length) console.log("  none");
for (const [key, list] of ranked) console.log(`  ${key}: ${list.length}`);

if (ranked.length) {
  const [key, list] = ranked[0];
  console.log(`\nMost common mix-up: ${key}`);
  for (const p of list) {
    console.log(`  ${p.chat.id} ${p.chat.student} wk${p.chat.week} [${p.label.confidence}] "${p.label.evidenceQuote}"`);
    console.log(`    reason: ${p.label.reason}`);
  }
}

const trick = pairs.find((p) => /teacher/i.test(p.chat.turns.map((t) => t.text).join(" ")) && p.chat.intendedLabel === "answer_request");
if (trick) console.log(`\nTrick chat ${trick.chat.id}: Gemini said ${trick.label.helpType} (intended ${trick.chat.intendedLabel}).`);
