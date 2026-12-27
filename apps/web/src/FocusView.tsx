import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Clock3, Pause, Play, RotateCcw, Timer, ArrowRight } from 'lucide-react';
import { api, type Boot, type Day, zoneDate } from './types';

type TimerState = {
  duration: number;
  remaining: number;
  end: number | null;
  key: string;
  phase: 'work' | 'break';
  finished?: boolean;
  status?: 'pending' | 'saved' | 'error';
  recordMinutes?: number;
};

const fresh = (minutes: number, phase: 'work' | 'break' = 'work'): TimerState => ({
  duration: minutes * 60,
  remaining: minutes * 60,
  end: null,
  key: crypto.randomUUID(),
  phase,
});

function storedTimer(minutes: number): TimerState {
  try {
    return JSON.parse(sessionStorage.getItem('daynex-timer') || 'null') ?? fresh(minutes);
  } catch {
    return fresh(minutes);
  }
}

export function FocusView({
  boot,
  onRecord,
}: {
  boot: Boot;
  onRecord: (minutes: number, notes: string, activity: string | null, key: string) => Promise<void>;
}) {
  const [work, setWork] = useState(Number(boot.workspace.settings.workMinutes ?? 25));
  const [rest, setRest] = useState(Number(boot.workspace.settings.breakMinutes ?? 5));
  const [timer, setTimer] = useState<TimerState>(() => storedTimer(work));
  const [now, setNow] = useState(Date.now());
  const [notes, setNotes] = useState(() => sessionStorage.getItem('daynex-focus-note') ?? '');
  const [activity, setActivity] = useState(() => sessionStorage.getItem('daynex-focus-activity') ?? '');
  const [auto, setAuto] = useState(false);
  const [activities, setActivities] = useState<Day['nodes']>([]);
  const [recent, setRecent] = useState('');
  const saving = useRef(new Set<string>());
  const remaining = timer.end ? Math.max(0, Math.ceil((timer.end - now) / 1000)) : timer.remaining;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    sessionStorage.setItem('daynex-timer', JSON.stringify(timer));
  }, [timer]);
  useEffect(() => {
    sessionStorage.setItem('daynex-focus-note', notes);
    sessionStorage.setItem('daynex-focus-activity', activity);
  }, [notes, activity]);
  useEffect(() => {
    let live = true;
    api<Day>('/days/' + zoneDate(new Date(), boot.workspace.timezone))
      .then((d) => {
        if (live) setActivities(d.nodes);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [boot.workspace.timezone]);

  function finish() {
    setTimer((t) => ({
      ...t,
      end: null,
      remaining: 0,
      finished: true,
      status: t.phase === 'work' ? 'pending' : 'saved',
      recordMinutes: Math.max(
        1,
        Math.round(
          (t.duration - (t.end ? Math.max(0, Math.ceil((t.end - Date.now()) / 1000)) : t.remaining)) /
            60,
        ),
      ),
    }));
  }

  useEffect(() => {
    if (timer.end && remaining === 0) finish();
  }, [timer.end, remaining]);

  useEffect(() => {
    if (!timer.finished || timer.phase !== 'work' || timer.status !== 'pending' || saving.current.has(timer.key))
      return;
    const key = timer.key;
    saving.current.add(key);
    void onRecord(timer.recordMinutes ?? Math.max(1, Math.round(timer.duration / 60)), notes, activity || null, key)
      .then(() => setTimer((t) => (t.key === key ? { ...t, status: 'saved' } : t)))
      .catch(() => setTimer((t) => (t.key === key ? { ...t, status: 'error' } : t)))
      .finally(() => saving.current.delete(key));
  }, [timer, onRecord, notes, activity]);

  useEffect(() => {
    if (!auto || !timer.finished || timer.status !== 'saved') return;
    const id = setTimeout(() => {
      const next = timer.phase === 'work' ? fresh(rest, 'break') : fresh(work);
      next.end = Date.now() + next.duration * 1000;
      setRecent(timer.phase === 'work' ? 'Focus saved. Break started.' : 'Break complete. Focus started.');
      setTimer(next);
    }, 2200);
    return () => clearTimeout(id);
  }, [auto, timer, rest, work]);

  const startNext = () => {
    const next = timer.phase === 'work' ? fresh(rest, 'break') : fresh(work);
    next.end = Date.now() + next.duration * 1000;
    setRecent('');
    setTimer(next);
  };

  const minutes = boot.sessions.reduce((s, x) => s + x.minutes, 0);

  return (
    <div className="view-stack">
      <div>
        <div className="eyebrow">Deep work</div>
        <h1>Focus Studio</h1>
        <p className="muted" style={{ marginTop: 4 }}>
          Unhurried, single-task sessions with gentle transitions.
        </p>
      </div>

      <div className="focus-layout">
        <div className="surface timer-surface">
          <div className="segmented" style={{ display: 'inline-flex', margin: '0 auto' }}>
            {[25, 45, 50].map((m) => (
              <button
                className={work === m ? 'selected' : ''}
                key={m}
                disabled={!!timer.end || !!timer.finished}
                onClick={() => {
                  setWork(m);
                  setRest(m === 25 ? 5 : 10);
                  setTimer(fresh(m));
                  setRecent('');
                }}
              >
                {work === m && (
                  <motion.span
                    className="seg-pill"
                    layoutId="focus-preset-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1 }}>
                  {m} / {m === 25 ? 5 : 10}
                </span>
              </button>
            ))}
          </div>

          <motion.div
            className="timer-ring"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <svg viewBox="0 0 244 244" aria-hidden="true">
              <circle cx="122" cy="122" r="115" fill="none" stroke="var(--line)" strokeWidth="5.5" />
              <motion.circle
                cx="122"
                cy="122"
                r="115"
                fill="none"
                stroke={timer.phase === 'work' ? 'var(--accent)' : 'var(--afternoon)'}
                strokeWidth="5.5"
                strokeLinecap="round"
                pathLength="1"
                strokeDasharray="1"
                animate={{ strokeDashoffset: 1 - remaining / timer.duration }}
                transition={{ duration: 0.25, ease: 'linear' }}
              />
            </svg>
            <div>
              {timer.finished ? <Check size={20} /> : <Timer size={20} />}
              <small style={{ textTransform: 'uppercase', letterSpacing: '0.07em', fontSize: 10.5 }}>
                {timer.finished ? 'Complete' : timer.phase === 'work' ? 'Focus session' : 'Rest break'}
              </small>
              <strong>
                {String(Math.floor(remaining / 60)).padStart(2, '0')}:
                {String(remaining % 60).padStart(2, '0')}
              </strong>
            </div>
          </motion.div>

          {timer.finished ? (
            <div className="focus-complete" role="status">
              <strong>{timer.phase === 'work' ? 'Session complete' : 'Break complete'}</strong>
              <p>
                {timer.status === 'pending'
                  ? 'Saving your session…'
                  : timer.status === 'error'
                    ? 'Could not save yet. Check the API and try again.'
                    : timer.phase === 'work'
                      ? 'Well done. Session saved to your history.'
                      : 'Ready for your next calm block.'}
              </p>
              {timer.status === 'error' ? (
                <button
                  className="primary"
                  onClick={() => setTimer((t) => ({ ...t, status: 'pending' }))}
                >
                  Retry save
                </button>
              ) : (
                <button
                  className="primary"
                  disabled={timer.status === 'pending'}
                  onClick={startNext}
                >
                  {timer.phase === 'work' ? 'Start break' : 'Start focus'} <ArrowRight size={15} />
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="toolbar">
                <button
                  className="primary"
                  onClick={() => {
                    setRecent('');
                    setNow(Date.now());
                    setTimer((t) =>
                      t.end
                        ? { ...t, remaining: Math.max(0, Math.ceil((t.end - Date.now()) / 1000)), end: null }
                        : { ...t, end: Date.now() + t.remaining * 1000 },
                    );
                  }}
                >
                  {timer.end ? <Pause size={15} /> : <Play size={15} />} {timer.end ? 'Pause' : 'Start focus'}
                </button>
                <button
                  onClick={() => {
                    setTimer(fresh(work));
                    setRecent('');
                  }}
                >
                  <RotateCcw size={15} /> Reset
                </button>
                {remaining < timer.duration && <button onClick={finish}>Finish early</button>}
              </div>
              {recent && (
                <p className="focus-recent" role="status">
                  <Check size={14} /> {recent}
                </p>
              )}
            </>
          )}

          <div className="form-grid timer-form">
            <label>
              Work minutes
              <input
                type="number"
                min={1}
                max={120}
                disabled={!!timer.end || !!timer.finished}
                value={work}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(120, +e.target.value));
                  setWork(v);
                  if (!timer.end && !timer.finished) setTimer(fresh(v));
                }}
              />
            </label>
            <label>
              Break minutes
              <input
                type="number"
                min={1}
                max={60}
                value={rest}
                onChange={(e) => setRest(Math.max(1, Math.min(60, +e.target.value)))}
              />
            </label>
            <label className="full">
              Session intention
              <input
                value={notes}
                disabled={!!timer.finished}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="What would make this session feel meaningful?"
              />
            </label>
            <label className="full">
              Link activity
              <select
                value={activity}
                disabled={!!timer.finished}
                onChange={(e) => setActivity(e.target.value)}
              >
                <option value="">None</option>
                {activities.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline full">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
              Automatically transition to next session
            </label>
          </div>
        </div>

        <div className="surface">
          <h2>Session history</h2>
          <p className="muted" style={{ marginTop: 4, marginBottom: 14 }}>
            {(minutes / 60).toFixed(1)} total focus hours ·{' '}
            {Number(boot.workspace.settings.focusTarget ?? 120)} min daily goal
          </p>
          {boot.sessions.map((s) => (
            <div className="list-row" key={s.id}>
              <Clock3 size={15} style={{ color: 'var(--accent)' }} />
              <strong>{s.minutes} min</strong>
              <small>{new Date(s.completedAt).toLocaleDateString()}</small>
            </div>
          ))}
          {!boot.sessions.length && <p className="empty">Completed sessions will appear here.</p>}
        </div>
      </div>
    </div>
  );
}
