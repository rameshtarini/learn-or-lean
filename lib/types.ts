export const HELP_TYPES = ["answer_request", "hint_request", "check_my_work", "explains_thinking", "unclear"] as const;
/** The concept the student struggled with (asked for help on, or got wrong); "none" if they didn't struggle. */
export const CONCEPTS = ["two_step_equations", "combining_like_terms", "variables_both_sides", "distributing_negative", "other", "none"] as const;

export type HelpType = (typeof HELP_TYPES)[number];
export type Concept = (typeof CONCEPTS)[number];

export interface Chat {
  id: string;
  student: string;
  week: number;
  intendedLabel: HelpType;
  intendedConcept: Concept;
  turns: { role: "student" | "tutor"; text: string }[];
}

export interface Label {
  chatId: string;
  /** Final label. Forced to "unclear" if the evidence quote isn't in a student message. */
  helpType: HelpType;
  /** What the model said before the quote check. */
  modelHelpType: HelpType;
  concept: Concept;
  evidenceQuote: string;
  quoteVerified: boolean;
  confidence: "high" | "medium" | "low";
  reason: string;
  model: string;
  /** Chat ids sent in the same call (including this one). */
  batch?: string[];
}
