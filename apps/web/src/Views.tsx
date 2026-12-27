import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Clock3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Target,
  Gift,
  Plus,
  Leaf,
  CalendarDays,
  Layers,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { api, type Boot, type Day, type Task, dateLabel, shift, zoneDate, clockTime } from './types';

export function WeekView({
  today,
  refreshKey = 0,
  onOpen,
  onTemplate,
}: {
  today: string;
  refreshKey?: number;
  onOpen: (date: string) => void;
  onTemplate: (date: string) => void;
}) {
  const monday = shift(today, -((new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7));
  const [offset, setOffset] = useState(0);
  const [expanded, setExpanded] = useState<Set<string>>(new Set([today]));
  const [days, setDays] = useState<Day[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all(Array.from({ length: 7 }, (_, i) => api<Day>('/days/' + shift(monday, offset * 7 + i))))
      .then((d) => {
        if (active) setDays(d);
      })
      .catch((e) => setError(e.message));
    return () => {
      active = false;
    };
  }, [monday, offset, refreshKey]);

  const toggle = (d: string) =>
    setExpanded((old) => {
      const s = new Set(old);
      s.has(d) ? s.delete(d) : s.add(d);
      return s;
    });

  return (
    <div className="view-stack">
      <div className="section-bar">
        <div>
          <div className="eyebrow">Schedule</div>
          <h1>Weekly planner</h1>
        </div>
        <div className="date-picker">
          <button onClick={() => setOffset((o) => o - 1)} aria-label="Previous week">
            <ChevronLeft size={15} />
          </button>
          <span>
            {dateLabel(shift(monday, offset * 7), { month: 'short', day: 'numeric' })} –{' '}
            {dateLabel(shift(monday, offset * 7 + 6), { month: 'short', day: 'numeric' })}
          </span>
          <button onClick={() => setOffset((o) => o + 1)} aria-label="Next week">
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="toolbar">
        <button onClick={() => setExpanded(new Set(days.map((d) => d.date)))}>Expand all</button>
        <button onClick={() => setExpanded(new Set())}>Collapse all</button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {days.map((d) => (
        <div className="week-card" key={d.date}>
          <button className="week-head" onClick={() => toggle(d.date)}>
            <CalendarDays size={18} />
            <strong>{dateLabel(d.date)}</strong>
            {d.date === today && <span className="badge">Today</span>}
            <small>
              {d.nodes.length} {d.nodes.length === 1 ? 'activity' : 'activities'}
            </small>
            <ChevronDown
              size={17}
              style={{ transform: expanded.has(d.date) ? 'rotate(180deg)' : '' }}
            />
          </button>
          <AnimatePresence initial={false}>
            {expanded.has(d.date) && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="week-body"
              >
                {d.nodes.map((n) => (
                  <div className="list-row" key={n.id}>
                    <Clock3 size={14} style={{ color: 'var(--accent)' }} />
                    <strong style={n.completed ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>
                      {n.title}
                    </strong>
                    <small>
                      {clockTime(n.start)} – {clockTime(n.end)}
                    </small>
                  </div>
                ))}
                {!d.nodes.length && (
                  <p className="muted" style={{ padding: '6px 0' }}>
                    Nothing scheduled for this day yet.
                  </p>
                )}
                <div className="toolbar">
                  <button className="primary" onClick={() => onOpen(d.date)}>
                    Open day
                  </button>
                  <button onClick={() => onTemplate(d.date)}>
                    <Layers size={14} /> Templates
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}

export function TasksView({
  tasks,
  onEdit,
  onToggle,
  onAdd,
}: {
  tasks: Task[];
  onEdit: (t: Task) => void;
  onToggle: (t: Task) => void;
  onAdd: () => void;
}) {
  const [filter, setFilter] = useState('Today');
  const now = new Date();
  const today = now.toLocaleDateString('en-CA');
  const filtered = tasks.filter((t) => {
    const d = t.dueAt ? new Date(t.dueAt) : null;
    const isToday = d?.toLocaleDateString('en-CA') === today;
    return filter === 'Completed'
      ? t.completed
      : t.completed
        ? false
        : filter === 'Today'
          ? isToday
          : filter === 'Upcoming'
            ? !!d && d > now && !isToday
            : filter === 'Overdue'
              ? !!d && d < now && !isToday
              : filter === 'No date'
                ? !d
                : true;
  });

  return (
    <div className="view-stack">
      <div className="section-bar">
        <div>
          <div className="eyebrow">Capture &amp; organize</div>
          <h1>Tasks &amp; reminders</h1>
        </div>
        <button className="primary" onClick={onAdd}>
          <Plus size={15} /> New task
        </button>
      </div>

      <div className="segmented" style={{ alignSelf: 'flex-start', flexWrap: 'wrap' }}>
        {['Today', 'Upcoming', 'Overdue', 'Completed', 'No date', 'All'].map((f) => (
          <button
            className={filter === f ? 'selected' : ''}
            onClick={() => setFilter(f)}
            key={f}
          >
            {filter === f && (
              <motion.span
                className="seg-pill"
                layoutId="task-filter-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
              />
            )}
            <span style={{ position: 'relative', zIndex: 1 }}>{f}</span>
          </button>
        ))}
      </div>

      <div className="surface" style={{ padding: '6px 22px' }}>
        {filtered.map((t) => (
          <div className="list-row" key={t.id}>
            <motion.button
              whileTap={{ scale: 0.85 }}
              className={'circle-check ' + (t.completed ? 'checked' : '')}
              onClick={() => onToggle(t)}
            >
              {t.completed && <Check size={12} strokeWidth={2.8} />}
            </motion.button>
            <button className="text-button" onClick={() => onEdit(t)}>
              <strong style={t.completed ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>
                {t.title}
              </strong>
              <small>
                {t.category} · {t.dueAt ? new Date(t.dueAt).toLocaleString() : 'No due date'}
              </small>
            </button>
            <span className="badge">{t.priority}</span>
          </div>
        ))}
        {!filtered.length && <p className="empty">No tasks in this view.</p>}
      </div>
    </div>
  );
}

type Quest = {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  claimed: boolean;
  reward: number;
};

export function RewardsView({
  boot,
  onAdd,
  onRedeem,
  onClaim,
}: {
  boot: Boot;
  onAdd: () => void;
  onRedeem: (id: string) => void;
  onClaim: (id: string) => void;
}) {
  const [quests, setQuests] = useState<Quest[]>([]);
  useEffect(() => {
    api<Quest[]>('/quests')
      .then(setQuests)
      .catch(() => {});
  }, [boot.xp]);

  const activeDays = new Set(
    boot.xp.filter((x) => x.source.startsWith('consistency:')).map((x) => x.source.slice(12)),
  );
  let streak = 0;
  let cursor = activeDays.has(boot.today) ? boot.today : shift(boot.today, -1);
  while (activeDays.has(cursor)) {
    streak++;
    cursor = shift(cursor, -1);
  }
  const xp = boot.xp.reduce((s, x) => s + x.amount, 0);
  const earned = boot.xp.filter((x) => x.amount > 0).reduce((s, x) => s + x.amount, 0);
  const focus = boot.sessions.length;
  const tasks = boot.xp.filter((x) => x.source.startsWith('task:')).length;

  return (
    <div className="view-stack">
      <div>
        <div className="eyebrow">Your rhythm</div>
        <h1>Rewards &amp; milestones</h1>
      </div>

      <div className="tile-grid">
        <div className="surface" style={{ gridColumn: 'span 2' }}>
          <div className="eyebrow">
            <Leaf size={13} /> Level {Math.floor(earned / 100) + 1}
          </div>
          <h2>{xp} available points</h2>
          <div className="progress" style={{ height: 7, margin: '14px 0 8px' }}>
            <i style={{ width: (earned % 100) + '%' }} />
          </div>
          <p className="muted">{earned % 100} / 100 points toward your next milestone</p>
        </div>

        <div className="surface metric">
          <div className="eyebrow">
            <Leaf size={13} /> Consistency
          </div>
          <strong>
            {streak} {streak === 1 ? 'day' : 'days'}
          </strong>
          <small>Active planning streak</small>
        </div>
      </div>

      <h2>Daily quests</h2>
      <div className="tile-grid">
        {quests.map((q) => (
          <div className="surface achievement" key={q.id}>
            <Target size={20} />
            <strong>{q.title}</strong>
            <small>{q.description}</small>
            <div className="progress">
              <i style={{ width: Math.min(100, (q.progress / q.target) * 100) + '%' }} />
            </div>
            <small>
              {Math.min(q.progress, q.target)} / {q.target}
            </small>
            <button
              className={!q.claimed && q.progress >= q.target ? 'primary' : undefined}
              disabled={q.claimed || q.progress < q.target}
              onClick={() => onClaim(q.id)}
            >
              {q.claimed ? 'Claimed' : 'Claim ' + q.reward + ' pts'}
            </button>
          </div>
        ))}
      </div>

      <h2>Milestones</h2>
      <div className="tile-grid">
        {[
          { name: 'First Focus', ok: focus >= 1 },
          { name: 'Deep Work', ok: focus >= 10 },
          { name: 'Task Finisher', ok: tasks >= 5 },
          { name: 'Seven-Day Rhythm', ok: streak >= 7 },
        ].map((a) => (
          <div className="surface achievement" key={a.name}>
            <Target size={20} style={{ opacity: a.ok ? 1 : 0.4 }} />
            <strong>{a.name}</strong>
            <small style={a.ok ? { color: 'var(--accent-ink)', fontWeight: 600 } : undefined}>
              {a.ok ? 'Unlocked' : 'In progress'}
            </small>
          </div>
        ))}
      </div>

      <div className="section-bar">
        <h2>Personal rewards</h2>
        <button onClick={onAdd}>
          <Plus size={15} /> Add reward
        </button>
      </div>
      <div className="tile-grid">
        {boot.rewards.map((r) => (
          <div className="surface achievement" key={r.id}>
            <Gift size={20} />
            <strong>{r.title}</strong>
            <small>{r.cost} pts</small>
            <button
              className={!r.redeemedAt && xp >= r.cost ? 'primary' : undefined}
              disabled={!!r.redeemedAt || xp < r.cost}
              onClick={() => onRedeem(r.id)}
            >
              {r.redeemedAt ? 'Redeemed' : 'Redeem'}
            </button>
          </div>
        ))}
      </div>
      {!boot.rewards.length && (
        <p className="muted">Create a thoughtful reward for yourself to celebrate consistency.</p>
      )}
    </div>
  );
}

const pigmentPalette = [
  'var(--accent)',
  'var(--pigment-blue)',
  'var(--pigment-amber)',
  'var(--pigment-pink)',
  'var(--pigment-violet)',
];

export function AnalyticsView() {
  type Stats = {
    today: string;
    timezone: string;
    focusTarget: number;
    days: Day[];
    sessions: { minutes: number; completedAt: string }[];
    tasks: Task[];
  };
  const [stats, setStats] = useState<Stats>();
  const [error, setError] = useState('');

  useEffect(() => {
    api<Stats>('/analytics')
      .then(setStats)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="error-banner">{error}</div>;
  if (!stats) return <p className="empty">Loading insights…</p>;

  const minutes = (n: Day['nodes'][number]) =>
    Math.max(
      0,
      Number(n.end.slice(0, 2)) * 60 +
        Number(n.end.slice(3)) -
        Number(n.start.slice(0, 2)) * 60 -
        Number(n.start.slice(3)),
    );
  const byCategory = new Map<string, number>();
  for (const d of stats.days) {
    for (const n of d.nodes) {
      if (n.completed) byCategory.set(n.category, (byCategory.get(n.category) ?? 0) + minutes(n));
    }
  }
  const chart = [...byCategory].map(([name, m]) => ({ name, minutes: m }));
  const total = stats.sessions.reduce((s, x) => s + x.minutes, 0);
  const nodes = stats.days.flatMap((d) => d.nodes);
  const complete = nodes.filter((n) => n.completed).length;
  const recent = Array.from({ length: 28 }, (_, i) => {
    const date = shift(stats.today, i - 27);
    const ns = stats.days.find((d) => d.date === date)?.nodes ?? [];
    return {
      date,
      count: ns.filter((n) => n.completed).length,
      total: ns.length,
      minutes: ns.filter((n) => n.completed).reduce((s, n) => s + minutes(n), 0),
    };
  });
  const weekly = (start: number, end: number) => {
    const ds = recent.slice(start, end);
    const count = ds.reduce((s, d) => s + d.count, 0);
    const all = ds.reduce((s, d) => s + d.total, 0);
    return all ? Math.round((count / all) * 100) : 0;
  };
  const todayNodes = stats.days.find((d) => d.date === stats.today)?.nodes ?? [];
  const todayFocus = stats.sessions
    .filter((s) => zoneDate(new Date(s.completedAt), stats.timezone) === stats.today)
    .reduce((s, x) => s + x.minutes, 0);
  const focusScore = Math.min(1, todayFocus / Math.max(1, stats.focusTarget));
  const score = Math.round(
    100 *
      (todayNodes.length
        ? (0.7 * todayNodes.filter((n) => n.completed).length) / todayNodes.length + 0.3 * focusScore
        : focusScore),
  );
  const overdue = stats.tasks.filter((t) => !t.completed && t.dueAt && new Date(t.dueAt) < new Date()).length;

  return (
    <div className="view-stack">
      <div>
        <div className="eyebrow">Reflections</div>
        <h1>Analytics</h1>
      </div>

      <div className="tile-grid">
        {[
          ['Daily rhythm score', score + ' / 100'],
          ['Focus hours', (total / 60).toFixed(1)],
          ['Activities done', complete],
          ['Completion rate', nodes.length ? Math.round((complete / nodes.length) * 100) + '%' : '0%'],
          ['Overdue tasks', overdue],
          ['Coding hours', ((byCategory.get('Coding') ?? 0) / 60).toFixed(1)],
          ['Study hours', ((byCategory.get('Study') ?? 0) / 60).toFixed(1)],
        ].map(([k, v]) => (
          <div className="surface metric" key={String(k)}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>

      <div className="surface">
        <h2>Consistency heatmap</h2>
        <p className="muted">Last 28 days · completed activities</p>
        <div className="heatmap">
          {recent.map((d) => (
            <div
              key={d.date}
              title={d.date + ' · ' + d.count + ' completed'}
              style={{
                background: d.count
                  ? `color-mix(in srgb, var(--accent) ${Math.min(100, 28 + d.count * 18)}%, var(--heat-empty))`
                  : 'var(--heat-empty)',
              }}
            />
          ))}
        </div>
        <p className="muted">
          Last 7 days: <strong>{weekly(21, 28)}%</strong> · Previous 7 days: <strong>{weekly(14, 21)}%</strong>
        </p>
      </div>

      <div className="surface">
        <h2>Daily activity time</h2>
        <p className="muted">Completed minutes over the last 14 days</p>
        <div style={{ height: 250, marginTop: 14 }}>
          <ResponsiveContainer>
            <BarChart data={recent.slice(-14)}>
              <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(v) => String(v).slice(5)}
                stroke="var(--chart-axis)"
                tick={{ fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                stroke="var(--chart-axis)"
                tick={{ fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'var(--surface)' }}
                contentStyle={{
                  background: 'var(--panel)',
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  color: 'var(--text)',
                  boxShadow: 'var(--shadow-md)',
                }}
              />
              <Bar dataKey="minutes" fill="var(--accent)" radius={[7, 7, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="surface">
        <h2>Time by category</h2>
        <p className="muted">Minutes in completed activities</p>
        <div style={{ height: 250, marginTop: 14 }}>
          <ResponsiveContainer>
            <BarChart data={chart}>
              <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
              <XAxis
                dataKey="name"
                stroke="var(--chart-axis)"
                tick={{ fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                stroke="var(--chart-axis)"
                tick={{ fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'var(--surface)' }}
                contentStyle={{
                  background: 'var(--panel)',
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  color: 'var(--text)',
                  boxShadow: 'var(--shadow-md)',
                }}
              />
              <Bar dataKey="minutes" radius={[7, 7, 0, 0]}>
                {chart.map((c, i) => (
                  <Cell key={c.name} fill={pigmentPalette[i % pigmentPalette.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
