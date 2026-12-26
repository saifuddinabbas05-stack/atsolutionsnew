import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, RefObject } from "react";
import { ArrowRight, Clock, Sparkles } from "lucide-react";
import { SiteLayout } from "@/components/SiteLayout";
import "@/styles/report-card.css";
import {
  QUESTIONS,
  SAMPLE_ANSWERS,
  CATEGORY_ORDER,
  NOT_SURE,
  isOwner,
  questionPath,
  letterGrade,
  pointsFor,
  score,
  type Answers,
  type Grade,
  type Question,
  type ScoreResult,
} from "@shared/report-card";

const STORAGE_KEY = "at-report-card-state";
const NS_LABEL = "Not sure";
const BOOKING_URL = "/book";
// Same Web3Forms account BookingForm.tsx already submits to -- this just notifies
// the team by email, the same as a /book submission. No database, no saved-report
// page, no server-side grade recalculation: all explicitly out of scope for now.
const WEB3FORMS_ACCESS_KEY = "37b74794-2641-4778-81d7-07e137208dd4";

type View = "quiz" | "result";

interface RCState {
  answers: Answers;
  index: number;
  view: View;
  open: boolean;
  sample: boolean;
}

const INITIAL_STATE: RCState = { answers: {}, index: 0, view: "quiz", open: false, sample: false };

function loadStoredState(): RCState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // A sample report is a one-off preview, not progress worth resuming -- restoring
    // it on a fresh visit (e.g. nav back to /quiz after "Back to home") is exactly what
    // got reported as "there's no way to actually take the quiz, it just shows the
    // sample again." Start fresh instead whenever the stored state was a sample.
    if (parsed && typeof parsed === "object" && parsed.answers && !parsed.sample) {
      return { ...INITIAL_STATE, ...parsed };
    }
  } catch {
    // Corrupt or unavailable storage (e.g. private browsing) — start fresh.
  }
  return null;
}

// Manrope's left side-bearing isn't uniform across glyphs — at the hero's 200px+ font
// size, straight-stroke letters (B/D/F) render their visible ink further right of the
// text box edge than rounder ones (A/C), and "?" differs again. That's invisible at
// body-text sizes but very visible at this scale, and made the huge grade letter look
// indented compared to the flush-left headline below it. Measured by pixel-scanning
// actual rendered screenshots for each glyph's true ink column (not font metrics) at
// the clamp's 210px max, then expressed in em so it scales with the responsive
// font-size. Re-measured after a user report that it still looked off: the previous
// table (A:-0.02, B:-0.07, C:-0.03, D:-0.07, F:-0.07, ?:-0.05) undercorrected every
// letter by a consistent few px against the headline below it -- these values are
// the re-measured ones, confirmed to bring each glyph's actual ink flush with the
// headline's, not just the bounding box.
const GRADE_OPTICAL_OFFSET: Record<Grade | "?", string> = {
  A: "-0.011em",
  B: "-0.051em",
  C: "-0.016em",
  D: "-0.051em",
  F: "-0.051em",
  "?": "0.007em",
};

const BLURB: Record<Grade, [string, string]> = {
  A: ["Your close is in great shape.", "Most of the routine work runs itself. The gains left are small and specific."],
  B: ["Your close is solid, with room to speed up.", "The basics work. One or two manual steps are likely setting your pace."],
  C: ["Your close works, but it leans on manual effort.", "Your team gets it done each month by hand. That gets harder with every property you add."],
  D: ["Your close is slowed down by manual work.", "The process depends on a few people doing the same tasks every month. A couple of fixes would show up quickly."],
  F: ["Your close needs attention.", "The numbers arrive late and take a lot of effort. The upside is that the first fix usually makes a visible difference."],
};

const DAYS_LABELS = ["5 days or fewer", "6 to 7 days", "8 to 10 days", "11 to 15 days", "16 days or more"];
const DAYS_TOP = [5, 7, 10, 15, 20];
const BLENDED_HOURLY_RATE = 45;
const SOURCE_NOTE =
  "Sources: Agora and Talker Research, 200 commercial real estate professionals, 2026 report. Vena Solutions, over 600 finance professionals in all industries, 2026. Your bar shows the top of the range you picked.";

function emailValid(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** `key={question.id}` on the call site remounts this fresh per question, so its
    local state never bleeds between questions without a manual reset effect. */
function NumberQuestion({
  question,
  existing,
  onSubmit,
  onSkip,
}: {
  question: Question;
  existing: number | undefined;
  onSubmit: (n: number) => void;
  onSkip: () => void;
}) {
  const [value, setValue] = useState(existing != null && existing >= 0 ? String(existing) : "");
  const [error, setError] = useState("");
  const min = question.min ?? 1;
  const max = question.max ?? 500;

  function handleSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const n = Number(value.trim());
    if (!value.trim() || !Number.isInteger(n) || n < min || n > max) {
      setError(`Enter a whole number between ${min} and ${max.toLocaleString()}.`);
      return;
    }
    setError("");
    onSubmit(n);
  }

  return (
    <form className="rc-num" noValidate onSubmit={handleSubmit}>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="e.g. 100"
        aria-label={question.q}
        autoFocus
      />
      <span className="rc-err" role="alert">
        {error}
      </span>
      <button className="rc-btn" type="submit">
        Continue
      </button>
      {question.ns && (
        <button type="button" className="rc-link" onClick={onSkip}>
          {NS_LABEL}
        </button>
      )}
    </form>
  );
}

function buildCopyText(r: ScoreResult): string {
  const lines = [`Month-end close report card: ${r.letter} (${r.pct}/100)`, ...r.cats.map((c) => `${c.n}: ${letterGrade(c.p)}`)];
  if (r.weak[0]) lines.push(`Fix first: ${r.weak[0].q.fix![0]}`);
  return lines.join("\n");
}

/** Readable email payload for the team, sent via the same Web3Forms account /book uses. */
function buildEmailPayload(
  name: string,
  email: string,
  answers: Answers,
  path: Question[],
  r: ScoreResult,
  source: string,
) {
  const roleLabel = QUESTIONS.find((q) => q.id === "role")!.o![answers.role];
  const answerLines = path
    .map((q) => {
      const v = answers[q.id];
      const text = v < 0 ? NS_LABEL : q.input === "number" ? String(v) : q.o![v];
      return `${q.q} ${text}`;
    })
    .join("\n");
  const areasLine = r.cats.map((c) => `${c.n}: ${letterGrade(c.p)}`).join(", ");
  const fixesLine = r.weak.slice(0, 2).map((w) => w.q.fix![0]).join(" | ") || "None";

  return {
    access_key: WEB3FORMS_ACCESS_KEY,
    subject: `Report card ${r.letter} (${roleLabel}) — ${name}`,
    from_name: "Report Card",
    name,
    email,
    grade: `${r.letter} (${r.pct}/100)`,
    role: roleLabel,
    weakest_area: r.weak[0]?.q.cat ?? "None",
    areas: areasLine,
    fixes: fixesLine,
    source,
    answers: answerLines,
  };
}

export function ReportCard() {
  const [state, setState] = useState<RCState>(INITIAL_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copiedText, setCopiedText] = useState("");
  const [focusTrigger, setFocusTrigger] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const skipFocus = useRef(true);
  const honeypotRef = useRef<HTMLInputElement>(null);

  // Restore after mount only, so the first client render matches the prerendered
  // HTML exactly (no hydration mismatch) and crawlers/first paint always see Q1.
  useEffect(() => {
    const restored = loadStoredState();
    if (restored) setState(restored);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore — e.g. private browsing with storage disabled
    }
  }, [state, hydrated]);

  useEffect(() => {
    if (skipFocus.current) {
      skipFocus.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    if (cardRef.current) {
      // Still in the quiz: keep the question card in view if it scrolled off-screen.
      const rect = cardRef.current.getBoundingClientRect();
      if (rect.top < 0) cardRef.current.scrollIntoView({ behavior: "instant" });
    } else {
      // Transitioned into the result view (quiz finished, "See a sample report", or
      // "Change my answers" bringing the quiz back) -- #rc-card no longer exists, so
      // nothing above keeps scroll position sane. Land at the very top (not just the
      // new heading -- that would crop off the grade letter above it) explicitly;
      // otherwise the browser's own scroll-anchoring guesses where to put you once a
      // much-taller chunk of content gets swapped out, which on mobile can leave you
      // anywhere on the page instead of at the top of what just appeared. Explicit
      // "instant" overrides this site's global `scroll-behavior: smooth` (index.css,
      // for the homepage's anchor-link nav) -- without it this correction animates
      // over a second or two instead of landing immediately, which looked like it was
      // scrolling to the wrong place rather than correcting itself.
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [focusTrigger]);

  const owner = isOwner(state.answers);
  const path = useMemo(() => questionPath(state.answers), [state.answers.role]);
  const current = path[state.index];
  const result = useMemo(() => (state.view === "result" ? score(state.answers) : null), [state.view, state.answers]);

  function bump() {
    setFocusTrigger((n) => n + 1);
  }

  function selectOption(q: Question, idx: number) {
    setState((s) => {
      const answers = { ...s.answers, [q.id]: idx };
      const nextPath = questionPath(answers);
      let index = s.index + 1;
      let view: View = s.view;
      if (index >= nextPath.length) {
        index = nextPath.length - 1;
        view = "result";
      }
      return { ...s, answers, index, view };
    });
    bump();
  }

  function back() {
    setState((s) => ({ ...s, index: Math.max(0, s.index - 1) }));
    bump();
  }

  function showSample() {
    setState({ answers: { ...SAMPLE_ANSWERS }, index: 0, view: "result", open: true, sample: true });
    bump();
  }

  function redo() {
    setState((s) => (s.sample ? { ...INITIAL_STATE } : { ...s, view: "quiz", index: 0 }));
    setFormError("");
    setCopiedText("");
    bump();
  }

  async function handleSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const trimmedEmail = email.trim();
    if (!emailValid(trimmedEmail)) {
      setFormError("Enter a work email, like name@company.com.");
      return;
    }
    if (honeypotRef.current?.value) {
      // Spam trap tripped (a human never fills this field) — pretend success,
      // don't tell the bot what went wrong, don't send anything.
      setState((s) => ({ ...s, open: true }));
      bump();
      return;
    }
    if (!result) return;
    setFormError("");
    setSubmitting(true);
    const source = new URLSearchParams(window.location.search).get("from") ?? "direct";
    const payload = buildEmailPayload(name.trim(), trimmedEmail, state.answers, path, result, source);
    try {
      const resp = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await resp.json();
      if (!resp.ok || !body.success) throw new Error(body.message || "submit failed");
      setState((s) => ({ ...s, open: true }));
      bump();
    } catch {
      setFormError("That didn't go through. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyResults() {
    if (!result) return;
    const text = buildCopyText(result);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText("Copied. Paste it into an email or message.");
    } catch {
      setCopiedText(text);
    }
  }

  const unsure = result ? !result.enough : false;

  return (
    <SiteLayout>
      <div className="at-report-card">
        {state.view === "quiz" && current && (
          <section className={`rc-quiz${state.index > 0 ? " rc-going" : ""}`}>
            <div className="rc-wrap rc-quiz-wrap">
              <div className="rc-intro">
                <h1>What grade does your month&#8209;end close get?</h1>
                <p>
                  Answer a few quick questions about how your team closes the books. You&rsquo;ll get an A to F
                  grade, a comparison with other firms, and the first thing worth fixing.
                </p>
                <p>About 3 minutes. No financial data needed.</p>
                <Skyline answers={state.answers} index={state.index} pathLength={path.length} />
              </div>
              <div>
                <div id="rc-card" ref={cardRef}>
                  <span id="rc-count" aria-live="polite">
                    {state.answers.role == null ? "Question 1" : `Question ${state.index + 1} of ${path.length}`}
                  </span>
                  <h2 ref={headingRef} tabIndex={-1}>
                    {current.q}
                  </h2>
                  <p className="rc-hint">{current.h || ""}</p>
                  {current.input === "number" ? (
                    <NumberQuestion
                      key={current.id}
                      question={current}
                      existing={state.answers[current.id]}
                      onSubmit={(n) => selectOption(current, n)}
                      onSkip={() => selectOption(current, NOT_SURE)}
                    />
                  ) : (
                    <div className="rc-opts">
                      {current.o!.map((text, idx) => (
                        <button
                          key={idx}
                          type="button"
                          aria-pressed={state.answers[current.id] === idx}
                          onClick={() => selectOption(current, idx)}
                        >
                          {text}
                        </button>
                      ))}
                      {current.ns && (
                        <button
                          type="button"
                          className="rc-ns"
                          aria-pressed={state.answers[current.id] === -1}
                          onClick={() => selectOption(current, -1)}
                        >
                          {NS_LABEL}
                        </button>
                      )}
                    </div>
                  )}
                  <div className="rc-nav">
                    <button
                      type="button"
                      className="rc-link"
                      style={{ visibility: state.index ? "visible" : "hidden" }}
                      onClick={back}
                    >
                      Back
                    </button>
                    {state.index === 0 && (
                      <button type="button" className="rc-link" onClick={showSample}>
                        See a sample report
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="rc-ground" />
          </section>
        )}

        {state.view === "result" && result && (
          <ResultSection
            result={result}
            state={state}
            owner={owner}
            unsure={unsure}
            headingRef={headingRef}
            onRedo={redo}
            email={email}
            name={name}
            onEmailChange={setEmail}
            onNameChange={setName}
            formError={formError}
            submitting={submitting}
            honeypotRef={honeypotRef}
            onSubmit={handleSubmit}
            onCopy={copyResults}
            copiedText={copiedText}
          />
        )}

        <About />
      </div>
    </SiteLayout>
  );
}

function Skyline({ answers, index, pathLength }: { answers: Answers; index: number; pathLength: number }) {
  const done = answers.role == null ? 0 : Math.min(index, pathLength);
  const lit = pathLength ? Math.round((done / pathLength) * 24) : 0;
  let k = 0;
  const sizes: Array<[number, string]> = [
    [3, ""],
    [5, "m"],
    [4, ""],
  ];
  return (
    <div className="rc-city" aria-hidden="true">
      {sizes.map(([rows, cls], bi) => {
        const windows = [];
        for (let i = 0; i < rows * 2; i++) {
          const on = k < lit;
          k++;
          windows.push(<i key={i} className={on ? "on" : undefined} />);
        }
        return (
          <div key={bi} className={cls ? `rc-bld ${cls}` : "rc-bld"}>
            {windows}
          </div>
        );
      })}
    </div>
  );
}

interface ResultSectionProps {
  result: ScoreResult;
  state: RCState;
  owner: boolean;
  unsure: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onRedo: () => void;
  email: string;
  name: string;
  onEmailChange: (v: string) => void;
  onNameChange: (v: string) => void;
  formError: string;
  submitting: boolean;
  honeypotRef: RefObject<HTMLInputElement | null>;
  onSubmit: (ev: FormEvent<HTMLFormElement>) => void;
  onCopy: () => void;
  copiedText: string;
}

function ResultSection({
  result: r,
  state,
  owner,
  unsure,
  headingRef,
  onRedo,
  email,
  name,
  onEmailChange,
  onNameChange,
  formError,
  submitting,
  honeypotRef,
  onSubmit,
  onCopy,
  copiedText,
}: ResultSectionProps) {
  const low = r.weak[0];
  const grade = unsure ? "?" : r.letter;
  const heading = unsure ? "There isn’t enough here for a fair grade." : BLURB[r.letter][0];
  const paragraph = unsure
    ? "You marked many answers “not sure.” The person who runs your close can finish this in about 3 minutes."
    : BLURB[r.letter][1] + (low ? ` You lost the most points on ${low.q.cat!.toLowerCase()}.` : "");
  const showGate = !state.open && !unsure;
  const showFull = state.open && !unsure;

  const hrs = state.answers.hrs;
  const ent = state.answers.ent;
  const annualCost =
    hrs != null && hrs >= 1 ? Math.round((hrs * BLENDED_HOURLY_RATE * 12) / 1000) * 1000 : null;
  const hoursPerProperty = hrs != null && hrs >= 1 && ent != null && ent >= 1 ? hrs / ent : null;
  const showPerProperty = hoursPerProperty != null && hoursPerProperty >= 1 && hoursPerProperty <= 30;
  const workWeeks = hrs != null && hrs >= 1 ? hrs / 40 : null;
  const workWeeksLabel = workWeeks != null && workWeeks < 1 ? "under 1" : workWeeks?.toFixed(1).replace(/\.0$/, "");
  const entLabel = ent != null && ent >= 1 ? String(ent) : null;

  return (
    <section>
      <div className="rc-top">
        <div className="rc-wrap">
          <div className="rc-grade-col">
            <div className="rc-grade" style={{ marginLeft: GRADE_OPTICAL_OFFSET[grade as Grade | "?"] ?? 0 }}>
              {grade}
            </div>
            {state.sample && <span className="rc-tag">Sample report</span>}
          </div>
          <div>
            <h1 ref={headingRef} tabIndex={-1}>
              {heading}
            </h1>
            <p>{paragraph}</p>
            <button type="button" className="rc-link" onClick={onRedo}>
              {state.sample ? "Take the quiz yourself" : "Change my answers"}
            </button>
          </div>
        </div>
      </div>

      {!unsure && annualCost != null && (
        <div className="rc-sec rc-cost">
          <div className="rc-wrap">
            <h2>What manual work is costing you</h2>
            <div className="rc-cost-figure">
              <span className="rc-cost-prefix">Up to</span>${annualCost.toLocaleString()}
              <span>/year</span>
            </div>
            <p>
              Your team puts in about {hrs} hours each close. That&rsquo;s {workWeeksLabel} full work{" "}
              {workWeeks! <= 1 ? "week" : "weeks"}, every month.
              {showPerProperty && entLabel && (
                <>
                  {" "}
                  That&rsquo;s about {Math.round(hoursPerProperty!)} hours per property each month, across the{" "}
                  {entLabel} {ent === 1 ? "property" : "properties"} you manage.
                </>
              )}
            </p>
            <p className="rc-small">
              Assuming ${BLENDED_HOURLY_RATE}/hour blended close-related labor cost. Adjust for your team&rsquo;s
              actual rates.
            </p>
          </div>
        </div>
      )}

      {showGate && (
        <div className="rc-gate">
          <div className="rc-wrap">
            <div>
              <h2>Get the full report</h2>
              <ul>
                <li>Your grade in each part of the close</li>
                <li>How your timing compares with other firms</li>
                <li>The first two things to fix, and how</li>
              </ul>
            </div>
            <form className="rc-form" noValidate onSubmit={onSubmit}>
              <label>
                First name
                <input
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
                  autoComplete="given-name"
                />
              </label>
              <label>
                Work email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => onEmailChange(e.target.value)}
                  autoComplete="email"
                  inputMode="email"
                />
              </label>
              {/* Spam trap: a real visitor never sees or fills this. Any value here
                  means a bot filled every field blindly, so the submit handler
                  silently no-ops instead of sending. */}
              <input
                ref={honeypotRef}
                type="text"
                name="botcheck"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
              />
              <span className="rc-err" role="alert">
                {formError}
              </span>
              <button className="rc-btn" type="submit" disabled={submitting}>
                {submitting ? "Sending…" : "Show my full report"}
              </button>
              <p className="rc-small">
                We&rsquo;ll pass this along to the team and may follow up about your results. You can opt out any
                time. We never share your answers with your firm&rsquo;s name attached.
              </p>
            </form>
          </div>
        </div>
      )}

      {showFull && <FullReport result={r} state={state} owner={owner} onCopy={onCopy} copiedText={copiedText} />}
    </section>
  );
}

function FullReport({
  result: r,
  state,
  owner,
  onCopy,
  copiedText,
}: {
  result: ScoreResult;
  state: RCState;
  owner: boolean;
  onCopy: () => void;
  copiedText: string;
}) {
  const ent = state.answers.ent;
  const days = state.answers.days;
  const peers: Array<{ label: string; days: number; text: string }> = [];
  if (days != null && days >= 0) {
    peers.push({ label: "You", days: DAYS_TOP[days], text: DAYS_LABELS[days] });
  }
  peers.push({ label: "Commercial real estate firms, average", days: 6.9, text: "6.9 days" });
  if (ent === 1) peers.push({ label: "Finance teams with one entity, average", days: 4.7, text: "4.7 days" });
  else if (ent != null && ent >= 11) peers.push({ label: "Finance teams with more than 10 entities, average", days: 8.3, text: "8.3 days" });
  else peers.push({ label: "Finance teams in all industries, average", days: 6.2, text: "6.2 days" });

  const fixes = r.weak.slice(0, 2);
  const moreFixes = r.weak.slice(2);
  const allCats = Array.from(
    new Set(questionPath(state.answers).map((q) => q.cat).filter((c): c is string => !!c)),
  ).sort((a, b) => CATEGORY_ORDER[a] - CATEGORY_ORDER[b]);
  const breakdown = questionPath(state.answers)
    .filter((q) => q.s)
    .map((q) => {
      const v = state.answers[q.id];
      if (v == null || v < 0) {
        return { q, answerText: v === NOT_SURE ? "Not sure" : "Skipped", grade: null as Grade | null };
      }
      return { q, answerText: q.o![v], grade: letterGrade((pointsFor(q, v, state.answers) / 4) * 100) };
    });
  const closingHeading = owner
    ? "Let's fix what's slowing this down"
    : r.letter === "A"
      ? "Want a second opinion on the last few steps?"
      : "See where the hours go";
  const closingParagraph = owner
    ? "In a free call, we’ll walk through your answers and show you exactly what we’d automate first. If it’s not worth it, we’ll say so."
    : "In a free review, we’ll go through your answers, look at your slowest step and tell you what’s worth automating. If it isn’t worth it, we’ll say so.";

  return (
    <>
      <div className="rc-sec">
        <div className="rc-wrap">
          <h2>Where your grade comes from</h2>
          <p>Taller is better. This grades the process, not the people running it.</p>
          <div className="rc-sky">
            {allCats.map((catName) => {
              const c = r.cats.find((x) => x.n === catName);
              if (!c) {
                return (
                  <div key={catName} className="rc-empty">
                    <div className="rc-track" />
                    <span className="rc-grade rc-grade-empty">Not enough answers</span>
                    <span className="rc-cat-name">{catName}</span>
                  </div>
                );
              }
              return (
                <div key={c.n} className={c.p < 55 ? "rc-low" : undefined}>
                  <div className="rc-track">
                    <i style={{ height: `${Math.max(8, c.p)}%` }} />
                  </div>
                  <span className="rc-grade">
                    {letterGrade(c.p)} <b>{c.p}%</b>
                  </span>
                  <span className="rc-cat-name">{catName}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="rc-sec rc-pale">
        <div className="rc-wrap">
          <h2>Your answers, question by question</h2>
          <p>Every scored answer, and the grade it earned on its own.</p>
          <div className="rc-breakdown">
            {breakdown.map(({ q, answerText, grade }) => (
              <div key={q.id} className="rc-row">
                <div>
                  <span className="rc-cat">{q.cat}</span>
                  <p>{q.q}</p>
                  <small>{answerText}</small>
                </div>
                <span className={"rc-pill" + (grade === "D" || grade === "F" ? " rc-low" : "")}>{grade ?? "—"}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="rc-sec">
        <div className="rc-wrap">
          <h2>{days != null && days >= 0 ? "How your timing compares" : "How long other firms take"}</h2>
          <p>Business days to finish the close.</p>
          <div className="rc-bars">
            {peers.map((p) => (
              <div key={p.label} className={p.label === "You" ? "rc-you" : undefined}>
                <span>{p.label}</span>
                <b>{p.text}</b>
                <i style={{ width: `${(p.days / 20) * 100}%` }} />
              </div>
            ))}
          </div>
          <p className="rc-small" style={{ marginTop: 18 }}>
            {SOURCE_NOTE}
          </p>
        </div>
      </div>
      <div className="rc-sec rc-pale">
        <div className="rc-wrap">
          <h2>What to fix first</h2>
          {fixes.length > 0 && <p>Two concrete fixes, and what changes once you automate them.</p>}
          <div className="rc-fix">
            {fixes.length ? (
              fixes.map((f, i) => (
                <div key={i}>
                  <h3>{f.q.fix![0]}</h3>
                  <div className="rc-compare">
                    <div className="rc-today">
                      <span>
                        <Clock size={16} /> Today
                      </span>
                      <p>{f.q.fix![1]}</p>
                    </div>
                    <div className="rc-automated">
                      <span>
                        <Sparkles size={16} /> Automated
                      </span>
                      <p>{f.q.fix![2]}</p>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p>Nothing stands out. Keep your checklist current as you add properties.</p>
            )}
          </div>
          {moreFixes.length > 0 && (
            <div className="rc-also">
              <h3>Also worth a look</h3>
              <ul>
                {moreFixes.map((f) => (
                  <li key={f.q.id}>
                    <ArrowRight size={16} />
                    {f.q.fix![0]}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      <div className="rc-sec">
        <div className="rc-wrap">
          <h2>{closingHeading}</h2>
          <p>{closingParagraph}</p>
          <div className="rc-act">
            <a className="rc-btn" href={BOOKING_URL}>
              Book a call
            </a>
            <button className="rc-btn alt" type="button" onClick={onCopy}>
              Copy my results
            </button>
          </div>
          <p className="rc-small" role="status">
            {copiedText}
          </p>
        </div>
      </div>
    </>
  );
}

function About() {
  return (
    <section className="rc-about">
      <div className="rc-wrap">
        <div>
          <h2>How grading works</h2>
          <p>
            Each answer earns points, and timing counts most. 85 and up is an A, 70 a B, 55 a
            C, 40 a D. The scale is our own judgment, not an industry standard.
          </p>
        </div>
        <div>
          <h2>Who made this</h2>
          <p>
            A&amp;T Solutions. We build software that takes manual work out of the month-end close, so yes,
            we&rsquo;d like to help. For one Chicago shopping-center owner, our bank reconciliation software saves
            the team 20 hours every month.
          </p>
        </div>
        <div>
          <h2>What we ask for</h2>
          <p>Only how your close works. Please don&rsquo;t send bank details, tenant names or financial statements.</p>
        </div>
      </div>
    </section>
  );
}
