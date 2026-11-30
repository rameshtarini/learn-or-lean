# Learn or Lean: Brief

**One line:** Learn or Lean shows a teacher, in two minutes a week, whether students' AI help is building their skills or replacing their thinking.

**Status:** concept prototype on 30 made-up chats. Due to Gemini API constraints, 27 of 30 are labeled.

## User
- **Primary:** a middle or high school math teacher with about 120 students across five periods, whose students use an AI tutor for homework. They have about two minutes a week for this.
- **Which segment, and why:** teachers who feel threatened by AI, starting with math. AI can do the core skill they teach, so the fear that students are outsourcing their thinking is sharpest here. Math chats are also the easiest to label, which makes math the right first test.
- **Secondary:** a district leader deciding whether to turn AI tutoring on. They need evidence that AI builds skills, not just usage numbers, to defend the decision to their school board and parents.
- **Not designing for yet:** students and parents. Both views come after teachers trust the labels.

## Problem
Teachers can't tell whether a student used AI to learn or to skip the learning, and no teacher has time to read every chat. So the teacher who most needs to know which students are leaning on AI finds out from the unit test, when it's too late to help.

What I know so far:
- A former Google director: students use AI either to outsource their thinking or to build skills, and teachers whose core skill AI can do may feel threatened.
- A teacher I know: Classroom was "remarkably user friendly" during COVID. Still to ask: how students using AI has changed his teaching.

## Why now
- In October 2026, Classroom started giving teachers Gemini summaries of students' chats with assigned notebooks: common questions, strengths, and where students need support. Those summaries cover one assigned notebook at a time. Learn or Lean asks a different question: is each student relying on AI less over the weeks?
- In November 2026, some of the largest US districts considered switching search engines because they couldn't turn off AI in Google Search. Districts will turn AI on only when they can see what it's doing for students.

## Goal and success metrics
- **Goal:** teachers act on what they see. Teachers come first because a district only keeps AI on if its teachers find it useful.
- **Success metric:** share of pilot teachers who take at least one suggested action in a week (reteach, small group, or check-in). Target: 50% by week 4 of a 20-teacher pilot.
- **Outcome to watch:** share of chats where students check or explain their own work, rising from week 1 to week 4 in pilot classes.
- **Long term:** pilot districts keep AI tutoring on the next semester.

## Guardrail metric
- **Wrong flags:** share of flagged students whom teachers mark as wrongly flagged. Stop and fix it if it's above 1 in 10.

## Scope
- **In:** one class, one unit, 30 made-up chats, Gemini labels, one teacher page.
- **Out:**
  - Real student data, because student privacy laws (FERPA, COPPA) apply and this is a prototype.
  - Grading and discipline, because labels aren't accurate enough to judge a student, and students would hide their AI use.
  - A student or parent view, because teachers need to trust the labels first.
  - Other subjects, because writing is harder to label; it's next.

## Key trade-off
We chose to flag fewer students, more accurately, over catching every student who might need help, because a wrong flag about a kid costs more than a missed insight: it breaks a teacher's trust in the tool and a student's trust in the teacher. We'd change our minds if teachers tell us they're missing students who needed help.

## Assumptions to test
1. **Asking for hints instead of answers means a student is learning.** Test: compare each student's trend with a short quiz taken without AI. If they don't move together, the metric is wrong.
2. **Teachers will act on a weekly view.** Test: show a teacher I know and ask, "Would you open this every week? What would you do differently on Monday after seeing it?"
3. **Gemini's labels are accurate enough to show teachers.** Test: Gemini vs. my labels on 30 chats. Bar: at least 27 of 30 match, with no student flagged because of a wrong label.

## Risks
| Risk | What I'd do about it |
|---|---|
| Students feel watched | Show class patterns first, describe behavior instead of judging students, tell students how it works, and never use it for grades. |
| A wrong label about a kid | Show the quote behind every label, let teachers correct it, and mark mixed chats unclear instead of guessing. |
| Students learn to game it (typing "is it 4?" instead of "just tell me") | Label what the student did next, not just what they asked. And if gaming it means proposing an answer first, that's partly the behavior we want. |
| Teachers don't have time for another dashboard | One page, two minutes, one suggested action. Later, put it where teachers already look. |

## What I'd build next
- **Track what students did next.** In chat c18, Marcus asked for the answer, then did the work himself. That's a success the current labels hide.
- **One click from insight to action:** turn "4 students are stuck on distributing a negative" into a short practice set for just those four.
- **A weekly note for families,** since districts answer to parents.
- **Moonshot:** close the loop. When a student starts leaning on answers, the tutor itself asks them to explain their thinking first, and the teacher sees whether it worked.

## Results
Due to Gemini API constraints, I could only label 27 of 30 chats. On those 27, Gemini matched my labels on what the student wanted in 27 and on what they struggled with in 26. The one miss is chat c18, a mixed chat where a student asked for the answer and then worked it out himself.