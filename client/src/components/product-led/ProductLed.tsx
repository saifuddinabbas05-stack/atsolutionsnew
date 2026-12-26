import { useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, FileText, Menu, Sparkles, X } from "lucide-react";
import { Link } from "wouter";
import saifPortrait from "@assets/saif_no_bg.webp";
import huzefaPortrait from "@assets/huzefa_no_bg.webp";
import "./ProductLed.css";

const team = [
  {
    name: "Saif Abbas",
    bio: "Experience in AI, data, and financial workflows at Replit, BBH Advisory, and Andrena.",
    image: saifPortrait,
    email: "mailto:saif@atsolutionsai.com",
  },
  {
    name: "Huzefa Tapya",
    bio: "Experience building AI systems and internal tools at Walmart Global Tech, Johnson & Johnson, and Atlassian.",
    image: huzefaPortrait,
    email: "mailto:huzefa@atsolutionsai.com",
  },
];

function BookLink({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <Link className="ac-button" href="/book">
      Book a call
      {!compact && (light ? <ArrowUpRight aria-hidden="true" /> : <ArrowRight aria-hidden="true" />)}
    </Link>
  );
}

function GradeLink() {
  return (
    <Link className="ac-grade-link" href="/quiz">
      Take our quiz
    </Link>
  );
}

function HeroVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  return (
    <figure className="ac-video-card">
      <div className="ac-video-wrap">
        <video
          ref={videoRef}
          className="ac-video"
          preload="none"
          controls={started}
          playsInline
        >
          <source src="/videos/at-solutions-demo.mp4" type="video/mp4" />
        </video>
        {!started && (
          <button
            type="button"
            className="ac-video-poster"
            aria-label="Play video: watch the overview, 53 seconds"
            onClick={() => {
              setStarted(true);
              videoRef.current?.play();
            }}
          >
            <img src="/videos/at-solutions-demo-poster.webp" alt="" width={1280} height={720} />
          </button>
        )}
      </div>
    </figure>
  );
}

export function ProductLed() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="at-close" id="top">

      <header className="ac-nav ac-container">
        <a className="ac-logo" href="#top" aria-label="A and T Solutions home">
          <span className="ac-logo-mark">
            a<span>&</span>t
          </span>
          <span className="ac-logo-copy">A&T Solutions</span>
        </a>
        <button
          className="ac-menu"
          type="button"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          aria-controls="ac-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <nav
          className={`ac-nav-links${menuOpen ? " is-open" : ""}`}
          id="ac-navigation"
          aria-label="Main navigation"
          onKeyDown={event => {
            if (event.key === "Escape") setMenuOpen(false);
          }}
        >
          {[
            ["How it works", "#how"],
            ["Results", "#results"],
            ["Team", "#team"],
          ].map(([label, href]) => (
            <a key={href} href={href} onClick={() => setMenuOpen(false)}>
              {label}
            </a>
          ))}
          <GradeLink />
          <BookLink compact />
        </nav>
      </header>

      <main>
        <section className="ac-hero ac-container" aria-labelledby="ac-hero-heading">
          <div className="ac-hero-copy">
            <div className="ac-eyebrow">For commercial real estate investment firms</div>
            <h1 id="ac-hero-heading">
              Save your accounting team <span>23 hours per property,</span> every month-end close.
            </h1>
            <p className="ac-hero-note">
              Estimate based on our assessment of a commercial real estate firm’s month-end close.
              Results vary by portfolio.
            </p>
            <p>
              We interview your team to learn how long your close takes and where the hours go, then
              build AI and custom software that takes the manual work off your team’s plate.
            </p>
            <div className="ac-hero-cta">
              <Link className="ac-button" href="/quiz">
                Take our month-end close quiz
                <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="ac-hero-video">
            <HeroVideo />
          </div>
        </section>

        <section className="ac-how ac-container" id="how" aria-labelledby="ac-how-heading">
          <div className="ac-section-heading">
            <h2 id="ac-how-heading">How we get you there</h2>
            <p>Two steps. No platform to adopt, no ERP to replace.</p>
          </div>
          <div className="ac-two-col">
            <article className="ac-step">
              <div className="ac-step-label">
                <span>1</span> UNDERSTAND
              </div>
              <h3>
                We interview
                <br />
                your team
              </h3>
              <p>
                We talk with the finance and accounting people who run your close. We measure how
                long each step takes, find where the manual hours pile up, and estimate how many
                hours AI and automation can save.
              </p>
            </article>
            <article className="ac-step ac-step--build">
              <div className="ac-step-label">
                <span>2</span> BUILD
              </div>
              <h3>
                We build AI software
                <br />
                that cuts your close
              </h3>
              <p>
                We turn what we learned into software built for your workflow. It handles close
                work such as bank reconciliations, tenant ledgers and AR, accruals, CAM and recovery
                prep, property financial packages and variance commentary, so your team gets those
                hours back every month.
              </p>
            </article>
          </div>
          <ul className="ac-how-trust">
            <li>
              <Check aria-hidden="true" />
              Your current software stays. No ERP to replace.
            </li>
            <li>
              <Check aria-hidden="true" />
              Your team reviews and approves everything before it posts.
            </li>
            <li>
              <Check aria-hidden="true" />
              We work with Yardi, MRI, AppFolio and others, across every entity.
            </li>
          </ul>
        </section>

        <section className="ac-results" id="results" aria-labelledby="ac-results-heading">
          <div className="ac-container ac-results-grid">
            <div className="ac-section-heading">
              <h2 id="ac-results-heading">Past Results</h2>
              <p>
                We work with a Chicago real estate company that owns neighborhood shopping centers.
                We sat with their accounting team, learned how their bank reconciliation actually
                runs in Yardi, and built software that saves their team 20 hours every month.
              </p>
            </div>
            <figure
              className="ac-flow-card"
              aria-label="Monthly close workflow: Monthly files go into A and T software, then the team reviews and posts in Yardi."
            >
              <div className="ac-flow-step">
                <span className="ac-flow-icon">
                  <FileText aria-hidden="true" />
                </span>
                <span>Monthly files</span>
              </div>
              <div className="ac-flow-arrow" aria-hidden="true">
                <ArrowDown />
              </div>
              <div className="ac-flow-step ac-flow-step--active">
                <span className="ac-flow-icon">
                  <Sparkles aria-hidden="true" />
                </span>
                <span>A&T software</span>
              </div>
              <div className="ac-flow-arrow" aria-hidden="true">
                <ArrowDown />
              </div>
              <div className="ac-flow-step ac-flow-step--done">
                <span className="ac-flow-icon">
                  <Check aria-hidden="true" />
                </span>
                <span>Review &amp; post in Yardi</span>
              </div>
            </figure>
          </div>
        </section>

        <section className="ac-team ac-container" id="team" aria-labelledby="ac-team-heading">
          <div className="ac-section-heading">
            <h2 id="ac-team-heading">Leadership team</h2>
          </div>
          <div className="ac-two-col">
            {team.map(person => (
              <article className="ac-person" key={person.name}>
                <div className="ac-portrait">
                  <img
                    src={person.image}
                    alt={`${person.name}, Co-Founder & Co-Owner of A&T Solutions`}
                    width={480}
                    height={570}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div>
                  <h3>{person.name}</h3>
                  <span className="ac-person-role">Co-Founder &amp; Co-Owner</span>
                  <p>{person.bio}</p>
                  <div className="ac-person-links">
                    <a href={person.email} aria-label={`Email ${person.name}`}>
                      Email <ArrowUpRight aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="ac-final ac-container" aria-labelledby="ac-final-heading">
          <h2 id="ac-final-heading">How many hours does your close take today?</h2>
          <p>Book a free call. We’ll show you where the hours are going and how many we can save.</p>
          <div className="ac-cta-row">
            <BookLink light />
            <GradeLink />
          </div>
          <small className="ac-final-note">No commitment. Start with one conversation.</small>
        </section>
      </main>

      <footer className="ac-footer ac-container">
        <span>© {new Date().getFullYear()} A&T Solutions</span>
        <div>
          {["Privacy", "Security", "Terms"].map(label => (
            <Link key={label} href={`/${label.toLowerCase()}`}>
              {label}
            </Link>
          ))}
        </div>
      </footer>
    </div>
  );
}
