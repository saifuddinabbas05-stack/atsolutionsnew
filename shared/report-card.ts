// Single source of truth for the month-end close report card: questions, weights,
// grade bands and the score() function. Both the browser (ReportCard.tsx) and the
// server (Netlify function, when added) import this so there is one copy of the rules.
//
// Based on the reference implementation in /Downloads/handoff/close-report-card.html,
// but deliberately diverges from it, at the user's request. History, newest first:
//   - Removed "bank"/"exc" (the "Reconciliation" category) entirely from the controller
//     path -- too narrowly tied to one specific part of the close and it read as an odd,
//     overly-specific category sitting next to broader ones like Speed. In their place,
//     restored "inv" (Invoices) and "entr" (Entries) -- present in the original reference
//     but dropped early in this project to shorten the quiz -- and restored "sign"/"corr"
//     (Review) to the controller path too (they'd been made owner-only; the reference
//     always had them on both paths, `for:"fo"`). Controller now grades 4 categories
//     (Speed, Invoices, Entries, Review) instead of the too-thin 2 it had briefly. Note
//     this was not a weight-neutral swap: controller's `w` total is 78 (Speed 30,
//     Invoices 14, Entries 14, Review 20), not the clean 100 the owner path's `wo`
//     totals to. That's intentional-by-omission rather than designed -- score() divides
//     by its own max so percentages are unaffected either way -- but flagging it here so
//     it doesn't look like an oversight if you go looking for why the totals differ.
//   - (Earlier, now-reversed step) controller path had been cut to 5 then 4 graded
//     questions, dropping Invoices/Entries and then "corr", to shorten the quiz.
// The owner path's graded questions are untouched throughout this history -- still
// exactly 5 (Speed, Visibility, Review). "hrs" (unscored, drives the cost-of-manual-work
// section) was finance-only until it became clear owners never saw that section at all
// since they're never asked their team's hours -- now `for:"fo"`, asked on both paths.
// report-card.test-cases.json was rewritten by hand to match this version; it is
// no longer a copy of the reference's test-cases.json.

/** "Not sure" is stored as this sentinel and excluded from scoring. */
export const NOT_SURE = -1;

export type Role = "owner" | "finance";

export interface Question {
  id: string;
  /** Which path(s) this question appears on: "f" = finance/controller, "o" = owner. */
  for: string;
  /** Category used for the per-area grade breakdown. Absent for unscored questions. */
  cat?: string;
  /** Weight on the finance path. */
  w?: number;
  /** Weight on the owner path (falls back to `w` semantics are path-specific, not shared). */
  wo?: number;
  q: string;
  h?: string;
  /** Multiple-choice options. Absent for `input: "number"` questions. */
  o?: string[];
  /** Points out of 4 per option index. Absent means this question isn't scored. */
  s?: number[];
  /** Whether this question offers a "Not sure" option. */
  ns?: boolean;
  /** Renders a free-text numeric field instead of `o` as buttons. */
  input?: "number";
  /** Valid range for `input: "number"` questions. */
  min?: number;
  max?: number;
  /** [headline, manual-fix body, automation body] shown when this is a top weak area. */
  fix?: [string, string, string];
}

export const QUESTIONS: Question[] = [
  { id: "role", for: "fo", q: "What's your role?", o: ["Owner, principal or CEO", "CFO or controller", "Accounting or finance team", "Outside accountant or advisor"] },
  { id: "ent", for: "fo", q: "How many entities do you close each month?", h: "Count each property LLC, plus corporate.", input: "number", min: 1, max: 500 },
  { id: "days", for: "f", cat: "Speed", w: 18, q: "How long does your close usually take?", h: "Business days from month-end until the books are final.", o: ["5 days or fewer", "6 to 7 days", "8 to 10 days", "11 to 15 days", "16 days or more"], s: [4, 2.7, 1.8, 0.8, 0], ns: true,
    fix: ["Find your slowest step", "Write down the date each step finishes for one close. Most of the delay usually sits in one or two handoffs. Move those earlier in the month before you change anything else.", "Close-management software flags whichever entity or handoff is running behind, as it happens. You find the bottleneck a week before month-end instead of piecing it together afterward from everyone's inbox."] },
  { id: "rep", for: "fo", cat: "Speed", w: 12, wo: 35, q: "When do owners, lenders or investors get the monthly numbers?", h: "Business days after month-end.", o: ["Within 5 days", "6 to 10 days", "11 to 15 days", "16 to 20 days", "Later, or there's no set date"], s: [4, 3, 2, 1, 0], ns: true,
    fix: ["Set a delivery date for the numbers", "Pick one business day when leadership gets a one-page summary, even if a few small entries are still open. A fixed date shows you which steps hold it up.", "Automated reporting pulls cash, collections and NOI straight from your systems on a set schedule and sends the summary itself. Nobody has to build a deck by hand, so the date stops depending on who's free that week."] },
  { id: "now", for: "o", cat: "Visibility", wo: 20, q: "Think of your last big decision. How current were the numbers you used?", o: ["This month's", "Last month's", "Two months old", "Older than that"], s: [4, 2.9, 1.6, 0], ns: true,
    fix: ["Ask for the three numbers you use most", "You rarely need the full package to decide. Ask for cash, collections and net operating income by property first, on a set date, and let the rest follow.", "A live dashboard keeps cash, collections and NOI current as transactions post. You're looking at this week's numbers, not waiting on someone to compile last month's."] },
  { id: "stat", for: "o", cat: "Visibility", wo: 15, q: "Mid-close, can you tell what's done and what's holding things up?", o: ["Yes, I can look it up myself", "Yes, if I ask someone", "Only when something goes wrong", "No"], s: [4, 2.9, 1.6, 0], ns: true,
    fix: ["Make close status visible", "Put every close task in one shared list with an owner, a due date and a done box. You'll see delays without having to ask.", "Workflow software tracks who owns each task and what's overdue as the work happens, so the status board updates itself. You get the answer without pinging anyone."] },
  { id: "inv", for: "f", cat: "Invoices", w: 14, q: "At month-end, how much time goes into chasing invoices?", h: "Getting them uploaded, approved and coded to the right month.", o: ["Almost none", "A few hours", "A day or two", "Several days, every month"], s: [4, 3, 1.6, 0], ns: true,
    fix: ["Move the invoice cutoff earlier", "Set a cutoff two business days before month-end, and accrue anything missing from last month's amount. Chase only invoices above a dollar limit you choose.", "Software can route invoices for coding and approval as they arrive, so most are already posted by the time the cutoff hits. You're chasing a short list of outliers, not the whole inbox."] },
  { id: "entr", for: "f", cat: "Entries", w: 14, q: "How are recurring entries and schedules prepared?", h: "Accruals, prepaids, depreciation, loan interest, intercompany.", o: ["The system creates them and we approve", "Mostly templates, with some manual work", "Excel files rolled forward by hand each month", "Built mostly from scratch"], s: [4, 2.9, 1.6, 0], ns: true,
    fix: ["Get recurring entries out of Excel", "List every entry you repeat each month. Set up the fixed ones as recurring entries in your accounting system first. That removes work and the risk of a broken formula.", "Recurring entries, accruals and intercompany allocations can post themselves on a set schedule, with the same formula every time. Nobody rebuilds a spreadsheet from scratch each month."] },
  { id: "sign", for: "fo", cat: "Review", w: 10, wo: 10, q: "How does the close get reviewed and signed off?", o: ["In a system that shows who approved what", "A shared checklist", "Email and PDF attachments", "No formal sign-off"], s: [4, 3.1, 1.6, 0], ns: true,
    fix: ["Track sign-off in one place", "Replace emailed PDFs with one checklist showing who prepared and who approved each step. It saves follow-up now and searching at audit time.", "A system records who prepared and approved each step as the work happens. By the time the close is finished, the sign-off trail already exists, no emailed PDFs to track down later."] },
  { id: "corr", for: "fo", cat: "Review", w: 10, wo: 20, q: "In the past year, how often were numbers corrected after the close?", o: ["Never", "Once or twice", "Three to six times", "Most months"], s: [4, 3, 1.6, 0], ns: true,
    fix: ["Find out why numbers get corrected", "Log each correction for three months with its cause. If the same cause shows up twice, add one check for it before the books are final.", "Automated checks catch the usual causes, duplicate entries, mismatched vendor names, a transaction posted twice, before the close is finalized. The same mistake stops showing up three months running."] },
  { id: "hrs", for: "fo", q: "Roughly how many hours does your whole team put into each close?", h: "Add everyone up, including outside bookkeepers.", input: "number", min: 1, max: 20000, ns: true },
  { id: "sys", for: "fo", q: "Which accounting system do you use?", o: ["Yardi Voyager", "Yardi Breeze", "MRI", "AppFolio", "QuickBooks", "Something else"], ns: true },
];

/** Display order for category bars/skyline. */
export const CATEGORY_ORDER: Record<string, number> = {
  Speed: 0,
  Visibility: 1,
  Invoices: 2,
  Entries: 3,
  Review: 4,
};

/** Sample answers used for "See a sample report". */
export const SAMPLE_ANSWERS: Record<string, number> = {
  role: 1, ent: 6, days: 2, rep: 2, inv: 1, entr: 2, sign: 1, corr: 1, hrs: 200, sys: 0,
};

export type Grade = "A" | "B" | "C" | "D" | "F";

export function letterGrade(pct: number): Grade {
  if (pct >= 85) return "A";
  if (pct >= 70) return "B";
  if (pct >= 55) return "C";
  if (pct >= 40) return "D";
  return "F";
}

export type Answers = Record<string, number>;

export function isOwner(answers: Answers): boolean {
  return answers.role === 0;
}

/** Questions on the respondent's path (owner or finance/controller), in display order. */
export function questionPath(answers: Answers): Question[] {
  return QUESTIONS.filter((q) => q.for.includes(isOwner(answers) ? "o" : "f"));
}

function weightOf(q: Question, answers: Answers): number {
  return isOwner(answers) ? (q.wo ?? 0) : (q.w ?? 0);
}

/**
 * Firms with 11+ entities take longer on average (Vena: 8.3 vs 6.2 days), so their
 * timing is graded on a gentler curve.
 */
export function pointsFor(q: Question, value: number, answers: Answers): number {
  if (q.id === "days" && answers.ent >= 11) {
    return [4, 3.3, 2.6, 1.4, 0.4][value];
  }
  return q.s![value];
}

export interface WeakArea {
  q: Question;
  loss: number;
  p: number;
}

export interface CategoryScore {
  n: string;
  p: number;
}

export interface ScoreResult {
  pct: number;
  /** False when answered questions carry less than half the total weight — no fair grade. */
  enough: boolean;
  letter: Grade;
  /** Weakest areas first, filtered to meaningfully-lost points (p < 0.9). */
  weak: WeakArea[];
  cats: CategoryScore[];
}

export function score(answers: Answers): ScoreResult {
  let got = 0;
  let max = 0;
  let total = 0;
  const cats: Record<string, { g: number; m: number }> = {};
  const weak: WeakArea[] = [];

  for (const q of questionPath(answers)) {
    if (!q.s) continue;
    const w = weightOf(q, answers);
    const v = answers[q.id];
    total += w;
    if (v == null || v < 0) continue;
    const p = pointsFor(q, v, answers) / 4;
    got += p * w;
    max += w;
    const c = (cats[q.cat!] ??= { g: 0, m: 0 });
    c.g += p * w;
    c.m += w;
    weak.push({ q, loss: (1 - p) * w, p });
  }

  weak.sort((a, b) => b.loss - a.loss);
  const pct = max ? Math.round((got / max) * 100) : 0;

  return {
    pct,
    enough: max >= total / 2,
    letter: letterGrade(pct),
    weak: weak.filter((x) => x.p < 0.9),
    cats: Object.entries(cats)
      .map(([n, c]) => ({ n, p: Math.round((c.g / c.m) * 100) }))
      .sort((a, b) => CATEGORY_ORDER[a.n] - CATEGORY_ORDER[b.n]),
  };
}

/** Grade, or null when answered questions don't carry enough weight for a fair result. */
export function gradeOrNull(result: ScoreResult): Grade | null {
  return result.enough ? result.letter : null;
}
