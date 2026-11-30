import { readFileSync, existsSync } from "node:fs";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { HELP_TYPES, type Chat, type Label } from "@/lib/types";
import { buildView, CONCEPT_NAMES, HELP_TYPE_NAMES, listNames, type ViewChat } from "@/lib/insights";

// Reads the JSON files on every request (so new labels show up on refresh). Never calls the API.
async function loadData() {
  await connection();
  const chats: Chat[] = JSON.parse(readFileSync("data/chats.json", "utf8"));
  const labels: Label[] = existsSync("data/labels.json") ? JSON.parse(readFileSync("data/labels.json", "utf8")) : [];
  return buildView(chats, labels);
}

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
      <footer className="mt-12 border-t border-line pt-4 text-sm text-muted">
        Independent concept prototype. All students and chats are made up. Not for grading or discipline.
      </footer>
    </div>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const d = await loadData();
  const selectedParam = (await searchParams).student;
  const selected = typeof selectedParam === "string" && d.students.includes(selectedParam) ? selectedParam : null;
  const total = d.view.length;
  const n = d.students.length;
  const change =
    d.ownWorkThisWeek > d.ownWorkFirstWeek ? "up from" : d.ownWorkThisWeek < d.ownWorkFirstWeek ? "down from" : "the same as";

  return (
    <main className="space-y-10">
      {d.labeledCount < total && (
        <p role="status" className="rounded-lg bg-banner px-4 py-3 text-sm text-banner-ink">
          <strong>Preview:</strong> {d.labeledCount} of {total} chats labeled by Gemini so far. The rest show their intended
          labels.
        </p>
      )}

      <header className="space-y-2">
        <p className="text-sm font-medium text-muted">Learn or Lean · Algebra 1: linear equations · Week {d.thisWeek}</p>
        <h1 className="text-2xl font-semibold leading-snug sm:text-3xl">
          This week, {d.ownWorkThisWeek} of {n} students checked or explained their own work, {change}{" "}
          {d.ownWorkFirstWeek} in week {d.firstWeek}.
        </h1>
      </header>

      <WeeklyChart weekly={d.weekly} />

      <section className="grid gap-4 sm:grid-cols-2">
        <Card title="Asking for answers more often">
          {d.moreAnswers.length ? (
            <>
              <StudentLinks names={d.moreAnswers} />
              <p className="mt-2 text-sm text-muted">
                Asked for the answer in week {d.thisWeek} and in at least one earlier week.
              </p>
            </>
          ) : (
            <p className="text-muted">No one this week.</p>
          )}
        </Card>
        <Card title="Where they're stuck">
          {d.stuck ? (
            <>
              <p className="text-lg font-medium">{cap(CONCEPT_NAMES[d.stuck.concept])}</p>
              <p className="mt-1 text-sm text-muted">
                {d.stuck.students.length} of {n} students{d.stuck.tied ? " (tied with another concept)" : ""}:{" "}
                <StudentLinks names={d.stuck.students} inline />
              </p>
              <p className="mt-1 text-sm text-muted">
                {d.struggledCount} of {n} students struggled with something this week.
              </p>
            </>
          ) : (
            <p className="text-muted">No one struggled this week.</p>
          )}
        </Card>
      </section>

      {d.stuck && (
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Monday&apos;s next step</h2>
          <p className="mt-2 text-lg">
            Reteach {CONCEPT_NAMES[d.stuck.concept]} for 5 minutes, then pull {listNames(d.stuck.students)} into a small
            group.
          </p>
        </section>
      )}

      <section>
        <h2 className="text-lg font-semibold">Students</h2>
        <p className="text-sm text-muted">Pick a student to see their chats.</p>
        <nav className="mt-3 flex flex-wrap gap-2">
          {d.students.map((s) => (
            <Link
              key={s}
              href={s === selected ? "/" : `/?student=${encodeURIComponent(s)}#chats`}
              scroll={false}
              className={`rounded-full border px-3 py-1 text-sm ${
                s === selected ? "border-foreground bg-foreground text-background" : "border-line hover:border-foreground"
              }`}
            >
              {s}
            </Link>
          ))}
        </nav>
        {selected && <StudentChats name={selected} chats={d.view.filter((c) => c.student === selected)} />}
      </section>
    </main>
  );
}

function WeeklyChart({ weekly }: { weekly: ReturnType<typeof buildView>["weekly"] }) {
  return (
    <section aria-labelledby="chart-title">
      <h2 id="chart-title" className="text-lg font-semibold">
        What students asked the tutor for, by week
      </h2>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        {HELP_TYPES.map((h) => (
          <li key={h} className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm" style={{ background: `var(--${h})` }} />
            {HELP_TYPE_NAMES[h]}
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-3">
        {weekly.map((w) => (
          <div key={w.week} className="flex items-center gap-3">
            <span className="w-16 shrink-0 text-sm text-muted">Week {w.week}</span>
            <div className="flex h-7 flex-1 gap-0.5">
              {HELP_TYPES.filter((h) => w.counts[h] > 0).map((h) => (
                <div
                  key={h}
                  title={`Week ${w.week}: ${HELP_TYPE_NAMES[h]}, ${w.counts[h]} of ${w.total} chats`}
                  className="h-full first:rounded-l last:rounded-r"
                  style={{ width: `${(100 * w.counts[h]) / w.total}%`, background: `var(--${h})` }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted">Show as a table</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-1 pr-3 font-medium">Week</th>
                {HELP_TYPES.map((h) => (
                  <th key={h} className="py-1 pr-3 font-medium">
                    {HELP_TYPE_NAMES[h]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weekly.map((w) => (
                <tr key={w.week} className="border-b border-line">
                  <td className="py-1 pr-3">{w.week}</td>
                  {HELP_TYPES.map((h) => (
                    <td key={h} className="py-1 pr-3 tabular-nums">
                      {w.counts[h]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function StudentChats({ name, chats }: { name: string; chats: ViewChat[] }) {
  return (
    <div id="chats" className="mt-6 space-y-4">
      <h3 className="text-lg font-semibold">{name}&apos;s chats</h3>
      {chats
        .sort((a, b) => a.week - b.week)
        .map((c) => (
          <article key={c.id} className="rounded-xl border border-line bg-card p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium">Week {c.week}</span>
              <span className="flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: `var(--${c.helpType})` }} />
                {HELP_TYPE_NAMES[c.helpType]}
              </span>
              <span className="text-muted">
                {c.concept === "none" ? "No struggle" : `Struggled with ${CONCEPT_NAMES[c.concept]}`}
              </span>
              {c.label ? (
                <span className="text-muted">· {c.label.confidence} confidence</span>
              ) : (
                <span className="text-muted">· intended label (preview)</span>
              )}
            </div>

            {c.label ? (
              <div className="mt-2 space-y-1 text-sm">
                <p>
                  <span className="text-muted">Why: </span>
                  {c.label.reason}
                </p>
                <p>
                  <span className="text-muted">Evidence: </span>
                  {c.label.quoteVerified ? (
                    <>&ldquo;{c.label.evidenceQuote}&rdquo;</>
                  ) : (
                    <>quote not found in the chat, so this is marked Unclear</>
                  )}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">Evidence: not labeled yet</p>
            )}

            <ol className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
              {c.turns.map((t, i) => (
                <li key={i} className="flex gap-3">
                  <span className="w-16 shrink-0 text-xs font-semibold uppercase tracking-wide text-muted">
                    {t.role === "student" ? name : "Tutor"}
                  </span>
                  <span className={t.role === "tutor" ? "text-muted" : ""}>
                    {t.role === "student" && c.label?.quoteVerified ? highlight(t.text, c.label.evidenceQuote) : t.text}
                  </span>
                </li>
              ))}
            </ol>
          </article>
        ))}
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-card p-5">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{title}</h2>
      {children}
    </section>
  );
}

function StudentLinks({ names, inline }: { names: string[]; inline?: boolean }) {
  const links = names.map((s, i) => (
    <span key={s}>
      {i > 0 && (i === names.length - 1 ? " and " : ", ")}
      <Link href={`/?student=${encodeURIComponent(s)}#chats`} scroll={false} className="underline underline-offset-2">
        {s}
      </Link>
    </span>
  ));
  return inline ? <>{links}</> : <p className="text-lg font-medium">{links}</p>;
}

/** Wraps the first case-insensitive match of the quote in <mark>. */
function highlight(text: string, quote: string) {
  const i = text.toLowerCase().indexOf(quote.toLowerCase().trim());
  if (i < 0 || !quote.trim()) return text;
  const end = i + quote.trim().length;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, end)}</mark>
      {text.slice(end)}
    </>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
