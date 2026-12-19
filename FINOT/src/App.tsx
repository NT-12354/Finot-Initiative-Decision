import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import {
  accessApplication,
  downloadLetter,
  normalizeName,
  restoreSession,
  revealDecision,
  unavailable,
  type Letter,
} from "./admissions";
import { fireFinotCelebration, stopCelebration } from "./celebrate";
import { assetUrl } from "./assets";

type Stage = 0 | 1 | 2 | 3;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const stageHashes = ["", "#identify", "#review", "#letter"] as const;

function Arrow() {
  return (
    <svg
      width="24"
      height="15"
      viewBox="0 0 25 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
    >
      <path d="M0 8h23m-7-7 7 7-7 7" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M12 3v12m-5-5 5 5 5-5M4 20h16" />
    </svg>
  );
}

function Sound() {
  const audio = useRef<AudioContext | null>(null);
  const [on, setOn] = useState(false);

  function toggle() {
    if (audio.current) {
      void audio.current.close();
      audio.current = null;
      setOn(false);
      return;
    }
    const context = (audio.current = new AudioContext());
    [130.81, 196, 261.63, 329.63, 392].forEach((frequency, index) => {
      const tone = context.createOscillator();
      const volume = context.createGain();
      const pulse = context.createOscillator();
      const depth = context.createGain();
      tone.type = "sine";
      tone.frequency.value = frequency;
      volume.gain.value = 0.018 / (index + 1);
      pulse.frequency.value = 0.055 + index * 0.018;
      depth.gain.value = 0.014 / (index + 1);
      pulse.connect(depth).connect(volume.gain);
      tone.connect(volume).connect(context.destination);
      pulse.start();
      tone.start();
    });
    setOn(true);
  }

  return (
    <button className="sound label" onClick={toggle} aria-pressed={on}>
      <span className="wave" aria-hidden="true">
        {[7, 14, 21, 11, 16, 7].map((height, index) => (
          <i
            key={index}
            style={{ height, animationDelay: `-${index * 0.31}s` }}
          />
        ))}
      </span>
      Sound {on ? "on" : "off"}
    </button>
  );
}

function BootSequence() {
  return (
    <div className="boot" aria-hidden="true">
      <div className="boot-aura" />
      <img className="boot-logo" src={assetUrl("finot.svg")} alt="" />
      <div className="boot-word">FINOT INITIATIVE</div>
      <div className="label boot-label">Student Contributor Program</div>
      <div className="boot-progress">
        <i />
      </div>
    </div>
  );
}

function Intro({ next }: { next: () => void }) {
  return (
    <section className="intro" aria-labelledby="intro-title">
      <div className="intro-cycle label">
        <span />
        2026 Recruitment Cycle
        <span />
      </div>
      <h1 id="intro-title">
        <span className="line-mask">
          <b>
            Every journey <span className="wide">begins</span>
          </b>
        </span>
        <span className="line-mask mobile-break">
          <b>begins with</b>
        </span>
        <span className="line-mask">
          <b>
            <span className="wide">with </span>
            <em>a decision.</em>
          </b>
        </span>
      </h1>
      <p className="intro-copy">
        Your application brought you here. Take a moment to continue.
      </p>
      <button className="cta cta-brand intro-cta" onClick={next}>
        Continue
        <Arrow />
      </button>
      <div className="intro-note label">A private admissions experience</div>
    </section>
  );
}

function Identify({
  value,
  onChange,
  onSubmit,
  error,
  onBack,
}: {
  value: string;
  onChange: Dispatch<SetStateAction<string>>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  error: string;
  onBack: () => void;
}) {
  return (
    <section className="identify" aria-labelledby="identify-title">
      <div className="identify-card">
        <aside className="identify-visual">
          <img
            src={assetUrl("community.jpg")}
            alt="Finot volunteers supporting children during a creative learning session"
          />
          <div className="visual-shade" />
          <img
            className="visual-badge"
            src={assetUrl("umbrella.svg")}
            alt="Finot community umbrella emblem"
          />
          <div className="visual-copy">
            <span className="label">Finot Initiative</span>
            <h2>Creativity in community.</h2>
            <p>Every contribution opens a new possibility.</p>
          </div>
        </aside>
        <div className="identify-form-wrap">
          <div className="eyebrow label">Applicant identification</div>
          <h1 id="identify-title">Let’s find your application.</h1>
          <p>Please enter your full name as provided in your application.</p>
          <form onSubmit={onSubmit} noValidate={false}>
            <label htmlFor="fullName">Full Name</label>
            <input
              id="fullName"
              name="name"
              type="text"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              placeholder="Enter your full name"
              autoComplete="name"
              autoCapitalize="words"
              spellCheck={false}
              required
              maxLength={150}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "name-error" : undefined}
            />
            {error && (
              <p id="name-error" className="field-error" role="alert">
                {error}
              </p>
            )}
            <button className="cta cta-brand" type="submit">
              Access my application
              <Arrow />
            </button>
          </form>
          <button className="back label" onClick={onBack}>
            ← Back to introduction
          </button>
        </div>
      </div>
    </section>
  );
}

function LoadingState({ message }: { message: string }) {
  return (
    <section className="loading" role="status" aria-live="polite">
      <div className="locator" aria-hidden="true">
        <span className="puzzle puzzle-blue" />
        <span className="puzzle puzzle-yellow" />
        <span className="puzzle puzzle-red" />
        <span className="puzzle puzzle-green" />
        <img src={assetUrl("finot.svg")} alt="" />
      </div>
      <h2 key={message}>{message}</h2>
      <p className="label">Finot Admissions Committee</p>
    </section>
  );
}

function Review({
  name,
  leaving,
  error,
  onReveal,
}: {
  name: string;
  leaving: boolean;
  error: string;
  onReveal: () => void;
}) {
  return (
    <section className="review" aria-labelledby="review-title">
      <div className="suspense-art" aria-hidden="true">
        <div className="suspense-halo" />
        <span className="puzzle suspense-piece suspense-blue puzzle-blue" />
        <span className="puzzle suspense-piece suspense-yellow puzzle-yellow" />
        <span className="puzzle suspense-piece suspense-red puzzle-red" />
        <span className="puzzle suspense-piece suspense-green puzzle-green" />
        <img className="suspense-seal" src={assetUrl("finot.svg")} alt="" />
      </div>
      <div className="eyebrow label review-eyebrow">
        Finot Initiative · Admissions Committee
      </div>
      <p className="review-reviewed">Your application has been reviewed.</p>
      <h1 id="review-title">The moment you’ve been waiting for.</h1>
      <div className="applicant-name" aria-label={`Applicant ${name}`}>
        {name}
      </div>
      <div className="decision-hint label">
        <span />
        Your decision is sealed
        <span />
      </div>
      <button
        className="cta cta-light reveal-button"
        onClick={onReveal}
        disabled={leaving}
      >
        {leaving ? "Opening your decision…" : "Reveal my decision"}
        <Arrow />
      </button>
      {error && (
        <p className="review-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function LetterSheet({ data }: { data: Letter }) {
  return (
    <article className="letter-sheet" id="acceptance-letter">
      <div className="sheet-head">
        <img className="sheet-logo" src={assetUrl("finot.svg")} alt="Finot Initiative emblem" />
        <div>
          <h2>FINOT INITIATIVE</h2>
          <div className="label">Office of Student Admissions</div>
        </div>
        <img
          className="sheet-umbrella"
          src={assetUrl("umbrella.svg")}
          alt="Finot community umbrella emblem"
        />
      </div>
      <div className="brand-bar" aria-hidden="true">
        <i className="bar-blue" />
        <i className="bar-yellow" />
        <i className="bar-red" />
        <i className="bar-green" />
      </div>
      <div className="sheet-meta label">
        <span>2026 Recruitment Cycle</span>
        <span>Admission Decision</span>
      </div>
      <p className="applicant-line">Applicant: {data.name}</p>
      <div className="accepted-stamp">
        <span>✓</span> ACCEPTED
      </div>
      <h3 className="letter-headline">{data.headline}</h3>
      <p className="letter-announcement label">{data.announcement}</p>
      <div className="letter-copy">
        {data.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <div className="welcome">WELCOME TO FINOT!</div>
      <div className="sheet-rule" />
      <div className="signature">
        <img src={assetUrl("finot.svg")} alt="" />
        <div className="label">Finot Initiative</div>
        <em>Admissions Committee</em>
      </div>
    </article>
  );
}

function BrandFlutter() {
  const marks = [
    { src: assetUrl("finot.svg"), className: "mark-one" },
    { src: assetUrl("umbrella.svg"), className: "mark-two" },
    { src: assetUrl("finot.svg"), className: "mark-three" },
    { src: assetUrl("umbrella.svg"), className: "mark-four" },
  ];
  return (
    <div className="brand-flutter" aria-hidden="true">
      {marks.map((mark, index) => (
        <span className={mark.className} key={index}>
          <img src={mark.src} alt="" />
        </span>
      ))}
      <i className="float-piece piece-blue" />
      <i className="float-piece piece-yellow" />
      <i className="float-piece piece-red" />
      <i className="float-piece piece-green" />
    </div>
  );
}

function Result({ data, replay }: { data: Letter; replay: () => void }) {
  const [downloadError, setDownloadError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(fireFinotCelebration, 620);
    return () => {
      window.clearTimeout(timer);
      stopCelebration();
    };
  }, []);

  return (
    <section className="result" aria-labelledby="result-headline">
      <BrandFlutter />
      <div className="reveal-hero">
        <img className="reveal-seal" src={assetUrl("finot.svg")} alt="Finot Initiative emblem" />
        <div className="label reveal-office">
          Finot Initiative · Office of Student Admissions
        </div>
        <div className="label reveal-cycle">2026 Recruitment Cycle</div>
        <h2 className="reveal-congrats">{data.headline}</h2>
        <h1 className="accepted-reveal" id="result-headline">
          <span>You’ve been</span>
          Accepted!
        </h1>
      </div>
      <LetterSheet data={data} />
      <div className="result-actions">
        <button
          className="cta cta-brand download-button"
          onClick={() =>
            void downloadLetter(data).catch(() =>
              setDownloadError(
                "Your PDF could not be created. Use Print a copy to save the letter.",
              ),
            )
          }
        >
          Download my acceptance letter
          <DownloadIcon />
        </button>
        <button className="replay-button label" onClick={replay}>
          <span>↻</span> Replay the reveal
        </button>
        <button className="print-button" onClick={() => window.print()}>
          Print a copy
        </button>
      </div>
      {downloadError && (
        <p className="download-error" role="alert">
          {downloadError}
        </p>
      )}
    </section>
  );
}

export default function App() {
  const initialHash = window.location.hash;
  const [step, setStep] = useState<Stage>(
    initialHash === "#identify"
      ? 1
      : initialHash === "#review" || initialHash === "#letter"
        ? 1
        : 0,
  );
  const [boot, setBoot] = useState(true);
  const [input, setInput] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState("");
  const [letter, setLetter] = useState<Letter>();
  const [play, setPlay] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const version = useRef(0);
  const main = useRef<HTMLElement>(null);

  const go = (next: Stage, replace = false) => {
    version.current += 1;
    setError("");
    setLoading("");
    setLeaving(false);
    setStep(next);
    if (next < 2) {
      setName("");
      setLetter(undefined);
    }
    window.history[replace ? "replaceState" : "pushState"](
      null,
      "",
      window.location.pathname + stageHashes[next],
    );
    window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
  };

  useEffect(() => {
    const timer = window.setTimeout(
      () => setBoot(false),
      reduced() ? 80 : 2150,
    );
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreFromHistory() {
      const hash = window.location.hash;
      if (hash !== "#review" && hash !== "#letter") {
        go(hash === "#identify" ? 1 : 0, true);
        return;
      }
      setLoading("Locating your application...");
      const restored = await restoreSession();
      if (!active) return;
      if (!restored) {
        setLoading("");
        go(1, true);
        return;
      }
      setName(restored.name);
      if (hash === "#letter") {
        try {
          const fullLetter = await revealDecision(restored.name);
          if (!active) return;
          setLetter(fullLetter);
          go(3, true);
        } catch {
          if (active) go(1, true);
        }
      } else {
        setLoading("");
        go(2, true);
      }
    }
    void restoreFromHistory();
    window.addEventListener("popstate", restoreFromHistory);
    return () => {
      active = false;
      window.removeEventListener("popstate", restoreFromHistory);
    };
  }, []);

  useEffect(() => {
    if (step > 0) main.current?.focus({ preventScroll: true });
  }, [step, loading]);

  async function handleIdentify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!normalizeName(input)) {
      setError("Please enter your full name as provided in your application.");
      return;
    }
    const requestVersion = ++version.current;
    setError("");
    setLoading("Locating your application...");
    try {
      const [verified] = await Promise.all([
        accessApplication(input),
        wait(reduced() ? 0 : 900),
      ]);
      if (requestVersion !== version.current) return;
      setName(verified.name);
      setLoading("Preparing your application update...");
      await wait(reduced() ? 0 : 850);
      if (requestVersion === version.current) {
        setLoading("");
        go(2);
      }
    } catch (caught) {
      await wait(360);
      if (requestVersion === version.current) {
        setLoading("");
        setError(caught instanceof Error ? caught.message : unavailable);
      }
    }
  }

  async function handleReveal() {
    const requestVersion = ++version.current;
    setLeaving(true);
    setError("");
    try {
      const [verifiedLetter] = await Promise.all([
        revealDecision(name),
        wait(reduced() ? 0 : 820),
      ]);
      if (requestVersion !== version.current) return;
      setLetter(verifiedLetter);
      go(3);
    } catch {
      if (requestVersion === version.current) {
        go(1, true);
        setError("Your session has expired. Please enter your name again.");
      }
    }
  }

  return (
    <div
      className={`portal stage-${step} ${boot ? "is-booting" : "is-ready"} ${
        leaving ? "is-leaving" : ""
      }`}
    >
      <div className="brand-backdrop" aria-hidden="true">
        <img className="backdrop-photo" src={assetUrl("community.jpg")} alt="" />
        <img className="backdrop-umbrella" src={assetUrl("umbrella.svg")} alt="" />
      </div>
      <div className="backdrop-vignette" />
      {boot && <BootSequence />}

      <header className="site-header">
        <div className="brand-lockup">
          <img className="header-logo" src={assetUrl("finot.svg")} alt="Finot Initiative emblem" />
          <div className="brand-name">
            FINOT INITIATIVE
            <small className="label">Student Contributor Program</small>
          </div>
        </div>
        <Sound />
      </header>

      <main className="experience" ref={main} tabIndex={-1}>
        {step === 0 && (
          <Intro
            next={() => {
              const introVersion = version.current;
              setLeaving(true);
              window.setTimeout(
                () => {
                  if (introVersion === version.current) go(1);
                },
                reduced() ? 0 : 460,
              );
            }}
          />
        )}

        {step === 1 &&
          (loading ? (
            <LoadingState message={loading} />
          ) : (
            <Identify
              value={input}
              onChange={setInput}
              onSubmit={handleIdentify}
              error={error}
              onBack={() => go(0)}
            />
          ))}

        {step === 2 && (
          <Review
            name={name}
            leaving={leaving}
            error={error}
            onReveal={() => void handleReveal()}
          />
        )}

        {step === 3 && letter && (
          <Result
            key={play}
            data={letter}
            replay={() => {
              setPlay((value) => value + 1);
              window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
            }}
          />
        )}
      </main>

      <footer className="site-footer">
        <span>FINOT INITIATIVE © 2026</span>
        <i className="footer-dot" />
        <span>STUDENT CONTRIBUTOR ADMISSIONS</span>
      </footer>
    </div>
  );
}
