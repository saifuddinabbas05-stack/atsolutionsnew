// Single source of truth for the month-end close report card: questions, weights,
// grade bands and the score() function. Both the browser (ReportCard.tsx) and the
// server (Netlify function, when added) import this so there is one copy of the rules.
//
// Ported from the reference implementation in /Downloads/handoff/close-report-card.html.
// Do not change points, weights, copy or grade bands without checking against
// test-cases.json first — scoring must match every case there exactly.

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
  o: string[];
  /** Points out of 4 per option index. Absent means this question isn't scored. */
  s?: number[];
  /** Whether this question offers a "Not sure" option. */
  ns?: boolean;
  /** [headline, body] shown when this is a top weak area. */
  fix?: [string, string];
}

export const QUESTIONS: Question[] = [
  { id: "role", for: "fo", q: "What's your role?", o: ["Owner, principal or CEO", "CFO or controller", "Accounting or finance team", "Outside accountant or advisor"] },
  { id: "ent", for: "fo", q: "How many entities do you close each month?", h: "Count each property LLC, plus corporate.", o: ["1", "2 to 10", "11 to 25", "26 or more"] },
  { id: "days", for: "f", cat: "Speed", w: 18, q: "How long does your close usually take?", h: "Business days from month-end until the books are final.", o: ["5 days or fewer", "6 to 7 days", "8 to 10 days", "11 to 15 days", "16 days or more"], s: [4, 2.7, 1.8, 0.8, 0], ns: true,
    fix: ["Find your slowest step", "Write down the date each step finishes for one close. Most of the delay usually sits in one or two handoffs. Move those earlier in the month before you change anything else."] },
  { id: "rep", for: "fo", cat: "Speed", w: 12, wo: 35, q: "When do owners, lenders or investors get the monthly numbers?", h: "Business days after month-end.", o: ["Within 5 days", "6 to 10 days", "11 to 15 days", "16 to 20 days", "Later, or there's no set date"], s: [4, 3, 2, 1, 0], ns: true,
    fix: ["Set a delivery date for the numbers", "Pick one business day when leadership gets a one-page summary, even if a few small entries are still open. A fixed date shows you which steps hold it up."] },
  { id: "now", for: "o", cat: "Visibility", wo: 20, q: "Think of your last big decision. How current were the numbers you used?", o: ["This month's", "Last month's", "Two months old", "Older than that"], s: [4, 2.9, 1.6, 0], ns: true,
    fix: ["Ask for the three numbers you use most", "You rarely need the full package to decide. Ask for cash, collections and net operating income by property first, on a set date, and let the rest follow."] },
  { id: "stat", for: "o", cat: "Visibility", wo: 15, q: "Mid-close, can you tell what's done and what's holding things up?", o: ["Yes, I can look it up myself", "Yes, if I ask someone", "Only when something goes wrong", "No"], s: [4, 2.9, 1.6, 0], ns: true,
    fix: ["Make close status visible", "Put every close task in one shared list with an owner, a due date and a done box. You'll see delays without having to ask."] },
  { id: "bank", for: "f", cat: "Bank recs", w: 14, q: "How do bank transactions get matched to your books?", o: ["Software matches most of them and we review the rest", "A bank feed helps, but we match many by hand", "We export to Excel and match there", "Line by line, from statements"], s: [4, 2.9, 1.6, 0], ns: true,
    fix: ["Stop matching the easy transactions by hand", "Most bank lines are routine: rent, utilities, loan payments. Match those by rule and keep people on the exceptions. This is often the easiest part of a close to automate."] },
  { id: "exc", for: "f", cat: "Bank recs", w: 8, q: "When a payment doesn't match, what happens?", o: ["It's flagged within days, during the month", "We find it at month-end and clear it quickly", "We find it at month-end and it takes days of emails", "It often carries into the next month"], s: [4, 2.9, 1.6, 0], ns: true,
    fix: ["Catch unmatched payments weekly", "A 15-minute weekly check of unmatched items beats a month-end hunt, because people still remember what the payment was for."] },
  { id: "inv", for: "f", cat: "Invoices", w: 14, q: "At month-end, how much time goes into chasing invoices?", h: "Getting them uploaded, approved and coded to the right month.", o: ["Almost none", "A few hours", "A day or two", "Several days, every month"], s: [4, 3, 1.6, 0], ns: true,
    fix: ["Move the invoice cutoff earlier", "Set a cutoff two business days before month-end, and accrue anything missing from last month's amount. Chase only invoices above a dollar limit you choose."] },
  { id: "ent2", for: "f", cat: "Entries", w: 14, q: "How are recurring entries and schedules prepared?", h: "Accruals, prepaids, depreciation, loan interest, intercompany.", o: ["The system creates them and we approve", "Mostly templates, with some manual work", "Excel files rolled forward by hand each month", "Built mostly from scratch"], s: [4, 2.9, 1.6, 0], ns: true,
    fix: ["Get recurring entries out of Excel", "List every entry you repeat each month. Set up the fixed ones as recurring entries in your accounting system first. That removes work and the risk of a broken formula."] },
  { id: "sign", for: "fo", cat: "Review", w: 10, wo: 10, q: "How does the close get reviewed and signed off?", o: ["In a system that shows who approved what", "A shared checklist", "Email and PDF attachments", "No formal sign-off"], s: [4, 3.1, 1.6, 0], ns: true,
    fix: ["Track sign-off in one place", "Replace emailed PDFs with one checklist showing who prepared and who approved each step. It saves follow-up now and searching at audit time."] },
  { id: "corr", for: "fo", cat: "Review", w: 10, wo: 20, q: "In the past year, how often were numbers corrected after the close?", o: ["Never", "Once or twice", "Three to six times", "Most months"], s: [4, 3, 1.6, 0], ns: true,
    fix: ["Find out why numbers get corrected", "Log each correction for three months with its cause. If the same cause shows up twice, add one check for it before the books are final."] },
  { id: "hrs", for: "f", q: "Roughly how many hours does your whole team put into each close?", h: "Add everyone up, including outside bookkeepers.", o: ["Under 40", "40 to 100", "100 to 200", "200 to 300", "More than 300"], ns: true },
  { id: "sys", for: "fo", q: "Which accounting system do you use?", o: ["Yardi Voyager", "Yardi Breeze", "MRI", "AppFolio", "QuickBooks", "Something else"], ns: true },
];

/** Display order for category bars/skyline. */
export const CATEGORY_ORDER: Record<string, number> = {
  Speed: 0,
  Visibility: 1,
  "Bank recs": 2,
  Invoices: 3,
  Entries: 4,
  Review: 5,
};

/** Sample answers used for "See a sample report". */
export const SAMPLE_ANSWERS: Record<string, number> = {
  role: 1, ent: 1, days: 2, rep: 2, bank: 2, exc: 2, inv: 1, ent2: 2, sign: 1, corr: 1, hrs: 2, sys: 0,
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
function pointsFor(q: Question, value: number, answers: Answers): number {
  if (q.id === "days" && answers.ent >= 2) {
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
