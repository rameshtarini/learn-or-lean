// Turns chats + labels into what the teacher page shows. Pure functions, no I/O.
import { HELP_TYPES, type Chat, type Concept, type HelpType, type Label } from "./types";

export const HELP_TYPE_NAMES: Record<HelpType, string> = {
  answer_request: "Asked for the answer",
  hint_request: "Asked for a hint",
  check_my_work: "Checked own work",
  explains_thinking: "Explained own thinking",
  unclear: "Unclear",
};

export const CONCEPT_NAMES: Record<Concept, string> = {
  two_step_equations: "two-step equations",
  combining_like_terms: "combining like terms",
  variables_both_sides: "variables on both sides",
  distributing_negative: "distributing a negative",
  other: "something else",
  none: "no struggle",
};

const OWN_WORK: HelpType[] = ["check_my_work", "explains_thinking"];

/** A chat with the label the page uses: Gemini's if it exists, otherwise the intended one (preview). */
export interface ViewChat extends Chat {
  helpType: HelpType;
  concept: Concept;
  label?: Label;
}

export function buildView(chats: Chat[], labels: Label[]) {
  const byId = new Map(labels.map((l) => [l.chatId, l]));
  const view: ViewChat[] = chats.map((c) => {
    const label = byId.get(c.id);
    return { ...c, helpType: label?.helpType ?? c.intendedLabel, concept: label?.concept ?? c.intendedConcept, label };
  });

  const weeks = [...new Set(view.map((c) => c.week))].sort((a, b) => a - b);
  const firstWeek = weeks[0];
  const thisWeek = weeks[weeks.length - 1];
  const students = [...new Set(view.map((c) => c.student))];
  const inWeek = (w: number) => view.filter((c) => c.week === w);

  const ownWorkStudents = (w: number) =>
    new Set(inWeek(w).filter((c) => OWN_WORK.includes(c.helpType)).map((c) => c.student)).size;

  const weekly = weeks.map((w) => ({
    week: w,
    total: inWeek(w).length,
    counts: Object.fromEntries(HELP_TYPES.map((h) => [h, inWeek(w).filter((c) => c.helpType === h).length])) as Record<HelpType, number>,
  }));

  // Answer request this week and in at least one earlier week.
  const moreAnswers = students.filter((s) => {
    const mine = view.filter((c) => c.student === s && c.helpType === "answer_request");
    return mine.some((c) => c.week === thisWeek) && mine.some((c) => c.week < thisWeek);
  });

  // Students who struggled this week (concept other than "none"), grouped by what they struggled with.
  const struggled = new Set(inWeek(thisWeek).filter((c) => c.concept !== "none").map((c) => c.student));
  const conceptStudents = new Map<Concept, string[]>();
  for (const c of inWeek(thisWeek)) {
    if (c.concept === "none") continue;
    const list = conceptStudents.get(c.concept) ?? [];
    if (!list.includes(c.student)) list.push(c.student);
    conceptStudents.set(c.concept, list);
  }
  const ranked = [...conceptStudents.entries()].sort((a, b) => b[1].length - a[1].length);
  const stuck = ranked.length ? { concept: ranked[0][0], students: ranked[0][1], tied: ranked[1]?.[1].length === ranked[0][1].length } : null;

  return {
    view,
    weeks,
    firstWeek,
    thisWeek,
    students,
    ownWorkThisWeek: ownWorkStudents(thisWeek),
    ownWorkFirstWeek: ownWorkStudents(firstWeek),
    weekly,
    moreAnswers,
    stuck,
    struggledCount: struggled.size,
    labeledCount: view.filter((c) => c.label).length,
  };
}

/** "A, B and C" */
export const listNames = (names: string[]) =>
  names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
