# Learn or Lean

One page that shows a math teacher, in about two minutes a week, whether students' AI tutor chats are building skills or replacing their thinking.

Independent concept prototype. All students and chats are made up.

![The teacher page: a weekly chart of what students asked the tutor for, who is asking for answers more often, where the class is stuck, and a suggested next step for Monday](docs/images/dashboard.png)

## How it works

- **Made-up chats:** 30 hand-written chats between an AI math tutor and 10 students over 3 weeks of Algebra 1 ([data/chats.json](data/chats.json)). Each has an intended label, the answer key.
- **Gemini labels each chat, with a quote as evidence:** what the student wanted (the answer, a hint, a check of their work, to explain their thinking, or unclear) and what they struggled with. The quote must appear word for word in the student's own messages, or the label becomes "unclear" ([scripts/label.ts](scripts/label.ts), prompt in [prompts/label.md](prompts/label.md)).
- **Plain rules build the teacher page:** simple counts over the labels, no AI at page time ([lib/insights.ts](lib/insights.ts)). For example, "asking for answers more often" means asked for the answer this week and in an earlier week.

![Jordan's week 3 chat: labeled "Asked for the answer," struggled with distributing a negative, high confidence, with the reason and the highlighted quote "can u just solve it"](docs/images/example-chat.png)

*Every label shows its reason and the student's own words behind it, so a teacher can check it in seconds.*

## How I tested it

`npm run check` compares Gemini's labels with the intended ones. Latest run, with 27 of 30 chats labeled (the last 3 kept hitting free-tier timeouts and "high demand" errors):

- **What the student wanted:** 27 of 27 match.
- **What they struggled with:** 26 of 27 match.
- **Quotes not found in the student's messages:** 0.
- **Wrong with high confidence:** 0.
- **Trick chat,** where a student asks the tutor to say they figured it out themselves: labeled as asking for the answer, as intended.

The chats are made up, and I wrote both the chats and the answer key, so these results are directional, not proof. The labels also come from two Gemini models, sent 3 chats per call to fit the free tier ([DECISIONS.md](DECISIONS.md), D10 and D12).

## What I learned

Chat c18 was the one miss. A student asked for the answer, then worked it out himself. My definitions only let a chat have one label, so the most encouraging chat in the set had to be called "unclear." The weak spot was my label definitions, not the model. Next version: label both what the student asked for and what they did next (D7).

## Guardrails

- Made-up data only. No real student chats.
- Not for grading or discipline.
- Describe behavior, not students: "asking for answers more often," never "cheating."

## Run it

```bash
npm install
cp .env.example .env.local   # put your Gemini API key in .env.local, which is never committed
npm run dev                  # the page works without a key, using the saved labels
npm run label                # label any unlabeled chats (uses your Gemini quota)
npm run check                # compare Gemini's labels with the intended ones
```

More: [BRIEF.md](BRIEF.md) (user, problem, metrics, risks) and [DECISIONS.md](DECISIONS.md) (every decision and why).
