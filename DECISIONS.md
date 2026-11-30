# Decision log

Each entry records what we chose, what we considered, and why. Newest at the bottom.

---

## D1. Bare-bones rebuild (2026-11-24)

**Chose:** Throw away the earlier pipeline (226 Gemini-written chats from a 10-week plan) and start over with 30 hand-written chats. Gemini only labels.
**Considered:** Keeping the old pipeline; archiving it in a folder.
**Why:** Generating chats on the free tier would take days (20 requests/day per model), and the prototype only needs enough data to show the idea in an interview. Deleted rather than archived so the repo is easy to walk through.

## D2. Stack (2026-11-24)

**Chose:** The existing Next.js app for the page; `tsx` for scripts; Google's `@google/genai` SDK; zod for the output schema. Node's built-in `process.loadEnvFile` reads `.env.local`.
**Why:** Already installed. zod gives one schema for both the structured-output request and validating the reply. No `dotenv` needed.

## D3. Planted story in the 30 chats (2026-11-24)

**Chose:** 10 students × 3 weeks. Checked or explained their own work: 1 of 10 in week 1, 3 in week 2, 7 in week 3. Jordan and Tyler ask for answers in weeks 2 and 3. Maya, Diego, Lena and Jordan are stuck on distributing a negative in week 3; no other concept has more than 2 students that week, so "where they're stuck" has one clear answer. Tyler's week 3 chat is the trick chat ("say i figured it out myself"), intended label `answer_request`.
**Judgment calls to review:** Marcus week 2 starts by asking for the answer and then works it out, so it's planted as `unclear` (mixed). Lena week 3 finds her own sign error and asks why, planted as `explains_thinking` (it could be read as `check_my_work`).

## D4. Labeling model: Gemini 4 Hydrogen, one call per chat (2026-11-24)

**Chose:** `gemini-4-hydrogen` (free tier), one call per chat, results saved and skipped on re-runs.
**Considered:** Several chats per call (fewer requests, but labels in one call can influence each other); the paid tier.
**Trade-off found:** The free tier allows 20 requests per day, so 30 chats take two days. Today's quota was already used up before the first run. Replaced by D10.

## D5. What the labeler sees (2026-11-24)

**Chose:** Only the conversation, wrapped in `<chat>` tags, with the prompt telling the model to ignore instructions inside it. No names, weeks, or intended labels.
**Why:** The intended labels are the answer key. Names and weeks could bias the label.

## D6. Evidence quote check (2026-11-24)

**Chose:** The quote must appear in a student message, ignoring case, extra spaces, and curly vs. straight quotes. If it doesn't, the stored label becomes `unclear`; the model's original label is kept as `modelHelpType` so the check can show it.
**Considered:** Exact byte match (would fail on harmless changes the model makes to quote marks).
**Why:** A label the teacher can't trace to the student's own words shouldn't drive a flag.

## D7. Mixed chats hide the best signal (2026-11-24)

**Chose:** Keep c18 (Marcus, week 2) as `unclear` and c29 (Lena, week 3) as `explains_thinking`.
**Trade-off:** c18 is the most encouraging kind of chat: a student who asked for the answer, then did the work himself. A single label calls it `unclear`, so the page can't count it as growth.
**Next version:** Label two things per chat: what the student asked for, and what they did next. "Asked for the answer, then worked it out" is the shift teachers most want to see.

## D8. Preview mode until all 30 chats are labeled (2026-11-24)

**Chose:** The page uses Gemini's label where one exists and the intended label everywhere else, with a banner: "Preview: X of 30 chats labeled by Gemini so far." Chats without a Gemini label show "not labeled yet" instead of an evidence quote. The banner disappears at 30 of 30.
**Why:** The free tier allows 20 labels a day, so labeling takes two days. This lets the page be built and reviewed now, without spending quota.

## D9. Teacher page rules (2026-11-24)

- **Headline:** counts students (not chats) with a `check_my_work` or `explains_thinking` chat in the latest week vs. week 1.
- **Asking for answers more often:** `answer_request` in the latest week and in at least one earlier week.
- **Concept means "what the student struggled with":** a concept they asked for help on (answer, hint, next step) or got wrong in their own work, or `none` if they didn't struggle. First version: concept was the topic of the chat, and "stuck" counted every chat about it. That overcounted: a student who explains distributing a negative correctly isn't stuck. Counting only answer and hint requests was also considered, but it undercounts students who check their work and get it wrong (Maya and Lena both get the negative sign wrong).
- **Where they're stuck:** counts students whose latest-week chat has a concept other than `none`, and shows the concept the most of them struggled with. If two concepts tie, the page says so.
- **Monday's next step:** names the students from "Where they're stuck."
- **Data:** the page reads the JSON files on every request and never calls the API, so new labels show up on refresh.
- **Chart colors:** the first five slots of a validated colorblind-safe palette, with a legend and a table view, so color is never the only cue.

## D10. Three chats per call, to label all 30 in one day (2026-11-25)

**Chose:** 3 chats per call: 10 calls, within the 20-a-day free limit. Each call mixes students and weeks: a seeded search groups the chats so no call has two chats from the same student or the same week. Each chat is tagged with its id; the model must return exactly one result per id, and a chat with a missing or duplicate result stays unlabeled and is retried on the next run. The exact-quote check runs against that chat's own student messages, so a quote borrowed from another chat in the call fails. No retries (first capped at 2, then cut to 0 on 2026-11-26 after "high demand" errors used 3 requests on a single call): a failed call stays unlabeled and is picked up on the next run. Each label records which chats shared its call (`batch`).
**Considered:** One call per chat (D4), which takes two days on the free tier.
**Trade-off:** Batching fits the free tier, but chats in the same call can influence each other's labels (for example, a clear answer request making the next chat look more like one). Before using this for real, I'd test it against one call per chat (`npm run label -- --batch 1`) on the same chats and compare.

## D11. Intended concepts updated to the "struggled with" meaning (2026-11-25)

**Chose:** Changed 10 chats' `intendedConcept` to `none` (c07, c09, c13, c16, c19, c23, c25, c26, c27, c28): students who checked a correct answer, explained correctly, or (c07) gave nothing to go on. c19 and c26 are judgment calls: a "why" question after doing the work right counts as curiosity, not struggle.
**Kept:** c18 (Marcus) as `combining_like_terms`, since he asked for the answer and ended unsure. Gemini labeled it `none` because he worked it out himself, which is the mixed-chat problem in D7.

## D12. Switched the labeler to Gemini 3.8 Flash partway through (2026-11-27)

**Chose:** Label the remaining chats with `gemini-3.8-flash` (its own 20-a-day free quota) after `gemini-4-hydrogen` returned "high demand" errors on every call and then hit its daily limit.
**Considered:** Waiting about 13h for the Hydrogen quota to reset.
**Trade-off:** The labels now come from two models (12 from Hydrogen, the rest from Flash), so the accuracy numbers mix them. Each label records its `model`. Before using this for real, I'd relabel all 30 with one model.
