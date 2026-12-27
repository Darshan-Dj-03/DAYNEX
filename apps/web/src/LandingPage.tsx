import { useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  Feather,
  GitBranch,
  Moon,
  ShieldCheck,
  Sun,
  Sunrise,
  Timer,
} from 'lucide-react';
import './landing.css';

type ThemeId = 'Daylight' | 'Linen' | 'Midnight';

type DemoItem = {
  id: string;
  period: 0 | 1 | 2;
  title: string;
  time: string;
  done: boolean;
};

const initialDemo: DemoItem[] = [
  { id: '1', period: 0, title: 'Morning walk & coffee', time: '7:30 – 8:15 AM', done: true },
  { id: '2', period: 0, title: 'Plan top 3 priorities', time: '8:30 – 9:00 AM', done: true },
  { id: '3', period: 1, title: 'Deep work sprint', time: '1:00 – 2:30 PM', done: false },
  { id: '4', period: 1, title: 'Review project notes', time: '3:00 – 3:45 PM', done: false },
  { id: '5', period: 2, title: 'Evening reading', time: '8:30 – 9:15 PM', done: false },
];

export function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function BrandMark() {
  return (
    <div className="brand-mark" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.2M12 19.3v2.2M4.8 4.8l1.6 1.6M17.6 17.6l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6" />
      </svg>
    </div>
  );
}

export function LandingPage({
  configured,
  serverRequiresAuth,
  signingIn,
  error,
  onSignIn,
  onContinueLocal,
}: {
  configured: boolean;
  serverRequiresAuth: boolean;
  signingIn: boolean;
  error: string;
  onSignIn: () => void;
  onContinueLocal: () => void;
}) {
  const [theme, setTheme] = useState<ThemeId>('Daylight');
  const [demo, setDemo] = useState<DemoItem[]>(initialDemo);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const previewRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: previewScroll } = useScroll({
    target: previewRef,
    offset: ['start end', 'end start'],
  });
  const previewY = useTransform(previewScroll, [0, 0.5, 1], [36, 0, -24]);
  const previewScale = useTransform(previewScroll, [0, 0.45], [0.955, 1]);

  const doneCount = demo.filter((d) => d.done).length;
  const pct = Math.round((doneCount / demo.length) * 100);
  const r = 32;
  const circ = 2 * Math.PI * r;

  const themeClass =
    theme === 'Midnight' ? 'theme-midnight' : theme === 'Linen' ? 'theme-linen' : 'theme-daylight';

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleDemo = (id: string) => {
    setDemo((prev) => prev.map((d) => (d.id === id ? { ...d, done: !d.done } : d)));
  };

  const primaryAction = configured
    ? onSignIn
    : () => scrollTo('signin');

  return (
    <div id="top" className={'landing ' + themeClass}>
      <motion.div className="landing-progress" style={{ scaleX: smoothProgress }} />

      <header className="landing-nav">
        <a
          href="#top"
          className="landing-nav-brand"
          onClick={(e) => {
            e.preventDefault();
            scrollTo('top');
          }}
        >
          <BrandMark />
          <strong>Daynex</strong>
        </a>

        <nav className="landing-nav-links" aria-label="Page sections">
          <a href="#rhythm" onClick={(e) => { e.preventDefault(); scrollTo('rhythm'); }}>
            Rhythm
          </a>
          <a href="#map" onClick={(e) => { e.preventDefault(); scrollTo('map'); }}>
            Day Map
          </a>
          <a href="#focus" onClick={(e) => { e.preventDefault(); scrollTo('focus'); }}>
            Moods &amp; Focus
          </a>
          <a href="#philosophy" onClick={(e) => { e.preventDefault(); scrollTo('philosophy'); }}>
            Philosophy
          </a>
        </nav>

        <div className="landing-nav-actions">
          <div className="theme-pills" role="group" aria-label="Preview theme">
            {(
              [
                { id: 'Daylight', label: 'Warm Daylight', Icon: Sun },
                { id: 'Linen', label: 'Soft Linen', Icon: Feather },
                { id: 'Midnight', label: 'Candlelit Evening', Icon: Moon },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={theme === id}
                className={'theme-pill ' + (theme === id ? 'active' : '')}
                onClick={() => setTheme(id)}
              >
                {theme === id && (
                  <motion.span
                    className="theme-pill-bg"
                    layoutId="landing-nav-theme"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  />
                )}
                <Icon size={13} />
              </button>
            ))}
          </div>

          <button className="primary" onClick={primaryAction} disabled={signingIn}>
            {configured ? 'Sign in' : 'Get started'}
          </button>
        </div>
      </header>

      <main className="landing-container">
        {/* ---------- Hero ---------- */}
        <section className="landing-hero">
          <motion.div
            className="landing-kicker"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <i />
            <span>Calm daily planning, reimagined</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.68, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          >
            Plan your day with <em>quiet clarity.</em>
          </motion.h1>

          <motion.p
            className="landing-subtitle"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
          >
            A serene personal planner combining morning-to-evening rhythm, an organic visual day map, and unhurried focus sessions — designed to calm your mind, not crowd it.
          </motion.p>

          <motion.div
            className="landing-hero-cta"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {configured ? (
              <motion.button
                whileTap={{ scale: 0.98 }}
                className="landing-cta-primary"
                onClick={onSignIn}
                disabled={signingIn}
              >
                <GoogleMark />
                <span>{signingIn ? 'Connecting to Google…' : 'Continue with Google'}</span>
              </motion.button>
            ) : (
              <button className="primary" onClick={() => scrollTo('signin')}>
                Get started <ArrowRight size={15} />
              </button>
            )}

            <a
              href="#rhythm"
              className="landing-cta-secondary"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('rhythm');
              }}
            >
              Explore how it works <ArrowDown size={15} />
            </a>
          </motion.div>

          <motion.div
            className="landing-trust"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.34 }}
          >
            <span>
              <CheckCircle2 size={14} /> Private per-account workspace
            </span>
            <span>
              <CheckCircle2 size={14} /> Secured with Firebase Auth
            </span>
            <span>
              <CheckCircle2 size={14} /> 3 calming themes
            </span>
          </motion.div>

          {/* Interactive Scroll-Parallax Preview */}
          <div className="preview-stage" ref={previewRef}>
            <motion.div
              className="preview-window"
              style={{ y: previewY, scale: previewScale }}
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="preview-bar">
                <div className="preview-dots">
                  <i />
                  <i />
                  <i />
                </div>
                <small>Daynex · My Day</small>
                <small>Interactive preview</small>
              </div>

              <div className="preview-body">
                <div className="preview-cols">
                  {[
                    { name: 'Morning', Icon: Sunrise, cls: '', idx: 0 },
                    { name: 'Afternoon', Icon: Sun, cls: 'p1', idx: 1 },
                    { name: 'Evening', Icon: Moon, cls: 'p2', idx: 2 },
                  ].map(({ name, Icon, cls, idx }) => (
                    <div className={'preview-col ' + cls} key={name}>
                      <div className="preview-col-head">
                        <Icon size={15} />
                        <span>{name}</span>
                      </div>
                      <div className="preview-col-items">
                        {demo
                          .filter((item) => item.period === idx)
                          .map((item) => (
                            <motion.button
                              key={item.id}
                              type="button"
                              whileTap={{ scale: 0.97 }}
                              className={'preview-task ' + (item.done ? 'is-done' : '')}
                              onClick={() => toggleDemo(item.id)}
                            >
                              <span className="preview-check">
                                {item.done && <Check size={11} strokeWidth={3} />}
                              </span>
                              <span>
                                <strong>{item.title}</strong>
                                <small>{item.time}</small>
                              </span>
                            </motion.button>
                          ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="preview-rail">
                  <div className="preview-rail-ring">
                    <svg viewBox="0 0 78 78" aria-hidden="true">
                      <circle cx="39" cy="39" r={r} fill="none" stroke="var(--line)" strokeWidth="5" />
                      <motion.circle
                        cx="39"
                        cy="39"
                        r={r}
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={circ}
                        animate={{ strokeDashoffset: circ - (circ * pct) / 100 }}
                        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </svg>
                    <strong>{pct}%</strong>
                  </div>
                  <span>
                    {doneCount} of {demo.length} complete
                  </span>
                  <span className="preview-hint">Try checking a task</span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ---------- Three Pillars ---------- */}
        <section id="rhythm" className="landing-section">
          <motion.div
            className="landing-section-head"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="eyebrow">Thoughtful structure</span>
            <h2>Built for how your mind actually moves through a day</h2>
            <p>
              Instead of endless frantic checklists, Daynex organizes your energy gently from morning light to evening wind-down.
            </p>
          </motion.div>

          <div className="pillar-grid">
            {[
              {
                Icon: Sunrise,
                title: 'Circadian Rhythm',
                body: 'Soft dawn, daylight, and dusk bands separate Morning, Afternoon, and Evening so your priorities stay calm and scannable.',
              },
              {
                Icon: GitBranch,
                title: 'Organic Day Map',
                body: 'See how activities connect on a serene visual canvas. Switch between auto-arranged clarity and free-form dragging anytime.',
              },
              {
                Icon: Timer,
                title: 'Unhurried Focus',
                body: 'Pair any activity with a quiet circular Pomodoro timer. Completed sessions flow straight into your analytics and streak.',
              },
            ].map(({ Icon, title, body }, i) => (
              <motion.article
                key={title}
                className="pillar-card"
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.55, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="pillar-icon">
                  <Icon size={20} strokeWidth={1.75} />
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
              </motion.article>
            ))}
          </div>
        </section>

        {/* ---------- Day Map Showcase ---------- */}
        <section id="map" className="landing-section">
          <div className="showcase-split">
            <motion.div
              className="showcase-copy"
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="eyebrow">Visual clarity</span>
              <h2>Your whole day, flowing cleanly at a glance</h2>
              <p>
                When lists feel overwhelming, step back into the Day Map. Activities branch gently from the center with muted mineral pigments and smooth curves — no cluttered wires or harsh neon.
              </p>
              <ul className="showcase-list">
                <li>
                  <CheckCircle2 size={16} /> Toggle seamlessly between Board, Map, and List
                </li>
                <li>
                  <CheckCircle2 size={16} /> Collapse or expand nested branches with one click
                </li>
                <li>
                  <CheckCircle2 size={16} /> Live completion ring anchored right at the center
                </li>
              </ul>
            </motion.div>

            <motion.div
              className="map-showcase-card"
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
            >
              <svg viewBox="0 0 540 280" className="map-showcase-svg" aria-label="Day map illustration">
                {/* Animated organic bezier branches */}
                <motion.path
                  d="M270 140 C 200 140, 195 66, 138 66"
                  fill="none"
                  stroke="var(--morning)"
                  strokeWidth="2"
                  strokeOpacity="0.65"
                  initial={{ pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                />
                <motion.path
                  d="M270 140 C 200 140, 195 214, 138 214"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2"
                  strokeOpacity="0.7"
                  initial={{ pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.85, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                />
                <motion.path
                  d="M270 140 C 340 140, 345 78, 402 78"
                  fill="none"
                  stroke="var(--afternoon)"
                  strokeWidth="2"
                  strokeOpacity="0.65"
                  initial={{ pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.85, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                />
                <motion.path
                  d="M270 140 C 340 140, 345 204, 402 204"
                  fill="none"
                  stroke="var(--evening)"
                  strokeWidth="2"
                  strokeOpacity="0.65"
                  initial={{ pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.85, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                />

                {/* Left top node */}
                <g transform="translate(18, 38)">
                  <rect width="128" height="56" rx="13" fill="var(--panel)" stroke="var(--line)" />
                  <rect x="0" y="10" width="3.5" height="36" rx="2" fill="var(--morning)" />
                  <text x="16" y="26" fill="var(--text)" fontSize="12" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">Morning Walk</text>
                  <text x="16" y="42" fill="var(--muted)" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">7:30 – 8:15 AM</text>
                </g>

                {/* Left bottom node */}
                <g transform="translate(18, 186)">
                  <rect width="128" height="56" rx="13" fill="var(--panel)" stroke="var(--line)" />
                  <rect x="0" y="10" width="3.5" height="36" rx="2" fill="var(--accent)" />
                  <text x="16" y="26" fill="var(--text)" fontSize="12" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">Plan Priorities</text>
                  <text x="16" y="42" fill="var(--muted)" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">8:30 – 9:00 AM</text>
                </g>

                {/* Right top node */}
                <g transform="translate(394, 50)">
                  <rect width="128" height="56" rx="13" fill="var(--panel)" stroke="var(--line)" />
                  <rect x="0" y="10" width="3.5" height="36" rx="2" fill="var(--afternoon)" />
                  <text x="16" y="26" fill="var(--text)" fontSize="12" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">Deep Work</text>
                  <text x="16" y="42" fill="var(--muted)" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">1:00 – 2:30 PM</text>
                </g>

                {/* Right bottom node */}
                <g transform="translate(394, 176)">
                  <rect width="128" height="56" rx="13" fill="var(--panel)" stroke="var(--line)" />
                  <rect x="0" y="10" width="3.5" height="36" rx="2" fill="var(--evening)" />
                  <text x="16" y="26" fill="var(--text)" fontSize="12" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">Evening Read</text>
                  <text x="16" y="42" fill="var(--muted)" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">8:30 – 9:15 PM</text>
                </g>

                {/* Center root card */}
                <g transform="translate(206, 86)">
                  <rect width="128" height="108" rx="20" fill="var(--panel)" stroke="var(--map-root-border)" strokeWidth="1.2" />
                  <circle cx="64" cy="40" r="20" fill="none" stroke="var(--line)" strokeWidth="3.5" />
                  <motion.circle
                    cx="64"
                    cy="40"
                    r="20"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={125.6}
                    initial={{ strokeDashoffset: 125.6 }}
                    whileInView={{ strokeDashoffset: 42 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
                    transform="rotate(-90 64 40)"
                  />
                  <text x="64" y="44" textAnchor="middle" fill="var(--accent-ink)" fontSize="11" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">67%</text>
                  <text x="64" y="79" textAnchor="middle" fill="var(--text)" fontSize="16" fontWeight="500" fontFamily="Newsreader, Georgia, serif">My Day</text>
                  <text x="64" y="95" textAnchor="middle" fill="var(--muted)" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">4 activities</text>
                </g>
              </svg>
            </motion.div>
          </div>
        </section>

        {/* ---------- Theme Moods & Focus Showcase ---------- */}
        <section id="focus" className="landing-section">
          <div className="showcase-split reverse">
            <motion.div
              className="mood-card"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mood-ring">
                <svg viewBox="0 0 168 168" aria-hidden="true">
                  <circle cx="84" cy="84" r="76" fill="none" stroke="var(--line)" strokeWidth="6" />
                  <motion.circle
                    cx="84"
                    cy="84"
                    r="76"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={477.5}
                    initial={{ strokeDashoffset: 477.5 }}
                    whileInView={{ strokeDashoffset: 132 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1] }}
                  />
                </svg>
                <div>
                  <strong>25:00</strong>
                  <span>Deep focus</span>
                </div>
              </div>

              <div className="mood-switcher" role="group" aria-label="Switch landing theme">
                {(['Daylight', 'Linen', 'Midnight'] as ThemeId[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={'mood-btn ' + (theme === t ? 'active' : '')}
                    onClick={() => setTheme(t)}
                  >
                    {theme === t && (
                      <motion.span
                        className="mood-btn-pill"
                        layoutId="mood-btn-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      />
                    )}
                    <span>{t}</span>
                  </button>
                ))}
              </div>

              <small style={{ textAlign: 'center' }}>
                {theme === 'Daylight'
                  ? 'Warm archival paper & forest sage — calm morning clarity'
                  : theme === 'Linen'
                    ? 'Soft cool porcelain & slate indigo — crisp minimal focus'
                    : 'Candlelit espresso-charcoal & muted sage — easy on evening eyes'}
              </small>
            </motion.div>

            <motion.div
              className="showcase-copy"
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="eyebrow">Atmosphere matters</span>
              <h2>Three moods tuned for morning, afternoon, and night</h2>
              <p>
                Every theme avoids harsh neon contrast in favor of grounded paper tones, generous breathing room, and serif-sans editorial balance. Switch right here to feel the page shift.
              </p>
              <ul className="showcase-list">
                <li>
                  <CheckCircle2 size={16} /> Warm Daylight for calm, focused mornings
                </li>
                <li>
                  <CheckCircle2 size={16} /> Soft Linen for crisp, minimal deep work
                </li>
                <li>
                  <CheckCircle2 size={16} /> Candlelit Midnight for restful late-night reviews
                </li>
              </ul>
            </motion.div>
          </div>
        </section>

        {/* ---------- Philosophy ---------- */}
        <section id="philosophy" className="landing-section philosophy-section">
          <motion.blockquote
            className="philosophy-quote"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            &ldquo;Good tools don&rsquo;t shout for your attention. They give it back.&rdquo;
          </motion.blockquote>

          <div className="principle-row">
            {[
              {
                num: '01',
                title: 'Calm by design',
                body: 'Low-cortisol color harmony and gentle motion make opening your planner feel grounding, never urgent.',
              },
              {
                num: '02',
                title: 'Private by default',
                body: 'Every Google account gets its own isolated workspace — your days, tasks, and notes stay strictly yours.',
              },
              {
                num: '03',
                title: 'Steady rhythm',
                body: 'Track focus hours, consistency heatmaps, and gentle daily milestones without noisy gamification.',
              },
            ].map((p, i) => (
              <motion.div
                key={p.num}
                className="principle-item"
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.5, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              >
                <span>{p.num}</span>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ---------- Sign In Section ---------- */}
        <section id="signin" className="signin-section">
          <motion.div
            className="auth-card"
            initial={{ opacity: 0, y: 22, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="auth-brand">
              <BrandMark />
              <div className="brand-wordmark">
                <strong>Daynex</strong>
                <span>Calm daily rhythm</span>
              </div>
            </div>

            <h1>Ready for a calmer day?</h1>
            <p className="auth-lead">
              Sign in with Google to open your private workspace and keep your schedule, day map, and tasks in sync.
            </p>

            <AnimatePresence>
              {error && (
                <motion.div
                  className="auth-error"
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {configured ? (
              <motion.button
                whileTap={{ scale: 0.985 }}
                className="google-btn"
                onClick={onSignIn}
                disabled={signingIn}
              >
                <GoogleMark />
                <span>{signingIn ? 'Connecting to Google…' : 'Continue with Google'}</span>
              </motion.button>
            ) : (
              <div className="auth-setup-box">
                <div className="auth-setup-title">
                  <ShieldCheck size={16} />
                  <strong>Connect your Firebase project</strong>
                </div>
                <p>
                  Add your web app config to <code>apps/web/.env</code> and restart Vite to enable Google Sign-In:
                </p>
                <pre>{`VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_APP_ID=...`}</pre>
                {!serverRequiresAuth && (
                  <button className="auth-local-btn" onClick={onContinueLocal}>
                    Continue in local workspace <ArrowRight size={14} />
                  </button>
                )}
              </div>
            )}

            <div className="auth-features">
              <span>
                <CheckCircle2 size={14} /> Secured by Firebase Auth
              </span>
              <span>
                <CheckCircle2 size={14} /> Private personal workspace
              </span>
            </div>
          </motion.div>
        </section>
      </main>

      <footer className="landing-footer">
        <span>DAYNEX — Calm daily planning &amp; visual rhythm</span>
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            scrollTo('top');
          }}
        >
          Back to top ↑
        </a>
      </footer>
    </div>
  );
}
