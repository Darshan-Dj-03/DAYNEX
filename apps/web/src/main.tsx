import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  Sun,
  Sunrise,
  Moon,
  Feather,
  CalendarDays,
  CheckSquare2,
  Timer,
  Gift,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Calendar,
  Check,
  Leaf,
  LogOut,
  Layers,
  Download,
} from 'lucide-react';
import { AuthProvider, useAuth } from './AuthGate';
import { Planner } from './Planner';
import { TemplatesModal } from './Templates';
import { Editor, Modal } from './Dialogs';
import { NotificationChannels } from './NotificationChannels';
import { api, type Boot, type Day, type Node, type Task, dateLabel, shift, clockTime } from './types';
import './theme.css';
import './style.css';

const WeekView = lazy(() => import('./Views').then((m) => ({ default: m.WeekView })));
const TasksView = lazy(() => import('./Views').then((m) => ({ default: m.TasksView })));
const FocusView = lazy(() => import('./FocusView').then((m) => ({ default: m.FocusView })));
const RewardsView = lazy(() => import('./Views').then((m) => ({ default: m.RewardsView })));
const AnalyticsView = lazy(() => import('./Views').then((m) => ({ default: m.AnalyticsView })));

const nav = [
  ['My Day', Sun],
  ['Weekly Planner', CalendarDays],
  ['Tasks & Reminders', CheckSquare2],
  ['Focus Studio', Timer],
  ['Rewards & Quests', Gift],
  ['Analytics', BarChart3],
  ['Settings', Settings],
] as const;

type Page = (typeof nav)[number][0];
type Edit = { kind: 'node' | 'task'; item?: Node | Task };
type ThemeId = 'Daylight' | 'Linen' | 'Midnight';

function normalizeTheme(raw: unknown): ThemeId {
  if (raw === 'Midnight') return 'Midnight';
  if (raw === 'Linen') return 'Linen';
  return 'Daylight';
}

function greetingFor(timeText: string) {
  const hour = Number(timeText.slice(0, 2));
  if (hour < 12) return { text: 'Good morning', Icon: Sunrise };
  if (hour < 17) return { text: 'Good afternoon', Icon: Sun };
  return { text: 'Good evening', Icon: Moon };
}

function App() {
  const { user, signOut, configured, signIn } = useAuth();
  const [boot, setBoot] = useState<Boot>();
  const [day, setDay] = useState<Day>();
  const [date, setDate] = useState('');
  const [page, setPage] = useState<Page>('My Day');
  const [collapsed, setCollapsed] = useState(false);
  const [mode, setMode] = useState<'auto' | 'free'>('auto');
  const [theme, setTheme] = useState<ThemeId>('Daylight');
  const [edit, setEdit] = useState<Edit>();
  const [dialog, setDialog] = useState<'reward' | 'templates' | null>(null);
  const [templateDate, setTemplateDate] = useState('');
  const [weekRefresh, setWeekRefresh] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(new Date());
  const [installEvent, setInstallEvent] = useState<
    (Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }) | null
  >(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> });
    };
    const onInstalled = () => setInstallEvent(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const refresh = useCallback(async () => {
    const b = await api<Boot>('/bootstrap');
    setBoot(b);
    return b;
  }, []);

  useEffect(() => {
    refresh()
      .then((b) => {
        setDate(b.today);
        setMode(b.workspace.settings.layout === 'free' ? 'free' : 'auto');
        setTheme(normalizeTheme(b.workspace.settings.theme));
      })
      .catch((e) => setError(e.message));
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, [refresh]);

  const loadDay = useCallback(async () => {
    if (date) {
      const d = await api<Day>('/days/' + date);
      setDay(d);
    }
  }, [date]);

  useEffect(() => {
    let active = true;
    if (date) {
      api<Day>('/days/' + date)
        .then((d) => {
          if (active) setDay(d);
        })
        .catch((e) => setError(e.message));
    }
    return () => {
      active = false;
    };
  }, [date]);

  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(''), 3000);
      return () => clearTimeout(t);
    }
  }, [notice]);

  const run = useCallback(
    async (fn: () => Promise<unknown>, message?: string) => {
      try {
        setError('');
        await fn();
        await Promise.all([refresh(), loadDay()]);
        if (message) setNotice(message);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Something went wrong');
      }
    },
    [refresh, loadDay],
  );

  const switchTheme = useCallback(
    (next: ThemeId) => {
      setTheme(next);
      void api('/settings', 'PATCH', { settings: { theme: next } }).catch(() => {});
    },
    [],
  );

  const editNode = useCallback((n: Node) => setEdit({ kind: 'node', item: n }), []);
  const toggleNode = useCallback(
    (n: Node) => {
      void run(
        () => api('/nodes/' + n.id, 'PATCH', { completed: !n.completed }),
        !n.completed ? 'Activity completed' : undefined,
      );
    },
    [run],
  );
  const position = useCallback(
    (n: Node, x: number, y: number) => {
      void run(() => api('/nodes/' + n.id, 'PATCH', { x, y }));
    },
    [run],
  );
  const connect = useCallback(
    (id: string, parent: string) => {
      void run(() => api('/nodes/' + id, 'PATCH', { parentId: parent === 'root' ? null : parent }));
    },
    [run],
  );
  const toggleTask = (t: Task) =>
    void run(
      () => api('/tasks/' + t.id, 'PATCH', { completed: !t.completed }),
      !t.completed ? 'Task completed' : undefined,
    );

  const record = useCallback(
    async (minutes: number, notes: string, activityId: string | null, sessionKey: string) => {
      try {
        await api('/focus', 'POST', { minutes, notes, activityId, sessionKey });
        await refresh();
        setNotice('Focus session saved');
      } catch (e) {
        setError((e as Error).message);
        throw e;
      }
    },
    [refresh],
  );

  function save(data: Record<string, unknown>) {
    if (!edit) return;
    const { kind, item } = edit;
    void run(async () => {
      await api(
        item
          ? '/' + (kind === 'node' ? 'nodes' : 'tasks') + '/' + item.id
          : kind === 'node'
            ? '/days/' + date + '/nodes'
            : '/tasks',
        item ? 'PATCH' : 'POST',
        data,
      );
      setEdit(undefined);
    }, 'Saved');
  }

  function remove() {
    if (!edit?.item) return;
    const { kind, item } = edit;
    void run(async () => {
      await api('/' + (kind === 'node' ? 'nodes' : 'tasks') + '/' + item.id, 'DELETE');
      setEdit(undefined);
    }, 'Deleted');
  }

  function openDay(d: string) {
    setDate(d);
    setPage('My Day');
  }

  function openTemplates(d: string) {
    setTemplateDate(d);
    setDialog('templates');
  }


  const today = boot?.today ?? date;
  const timeText = now.toLocaleTimeString('en-GB', {
    timeZone: boot?.workspace.timezone ?? 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const greeting = greetingFor(timeText);
  const GreetIcon = greeting.Icon;

  const sorted = [...(day?.nodes ?? [])].sort((a, b) => a.start.localeCompare(b.start));
  const current =
    date === today ? sorted.find((n) => n.start <= timeText && n.end > timeText && !n.completed) : undefined;
  const upcoming = sorted.filter((n) => !n.completed && (date !== today || n.start > timeText));
  const completed = sorted.filter((n) => n.completed).length;
  const percent = sorted.length ? Math.round((completed / sorted.length) * 100) : 0;
  const xp = boot?.xp.filter((x) => x.amount > 0).reduce((s, x) => s + x.amount, 0) ?? 0;

  const ringRadius = 28;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const themeClass =
    theme === 'Midnight' ? 'theme-midnight' : theme === 'Linen' ? 'theme-linen' : 'theme-daylight';

  return (
    <div className={'app-shell ' + themeClass + (collapsed ? ' collapsed' : '')}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true"><img src="/daynex-mark.svg" alt="" width="37" height="37" /></div>
          {!collapsed && (
            <div className="brand-wordmark">
              <strong>Daynex</strong>
              <span>Calm daily rhythm</span>
            </div>
          )}
        </div>

        <div className="nav-caption">{collapsed ? '···' : 'Workspace'}</div>

        <nav aria-label="Primary navigation">
          {nav.map(([name, Icon]) => (
            <button
              key={name}
              title={name}
              className={'nav-item ' + (page === name ? 'active' : '')}
              onClick={() => setPage(name)}
            >
              {page === name && (
                <motion.span
                  className="nav-pill"
                  layoutId="nav-pill"
                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                />
              )}
              <Icon size={17} strokeWidth={1.75} style={{ position: 'relative' }} />
              {!collapsed && <span>{name}</span>}
            </button>
          ))}
        </nav>

        <div className="side-bottom">
          {!collapsed && (
            <div className="rhythm-card">
              <div className="rhythm-line">
                <span>
                  <Leaf size={14} /> Rhythm · Lvl {Math.floor(xp / 100) + 1}
                </span>
                <strong>{xp % 100} / 100</strong>
              </div>
              <div className="progress">
                <i style={{ width: (xp % 100) + '%' }} />
              </div>
              <small>Steady progress adds up</small>
            </div>
          )}

          <button className="profile" onClick={() => setPage('Settings')}>
            {user?.photoURL ? (
              <img className="avatar avatar-img" src={user.photoURL} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span className="avatar">
                {(user?.displayName ?? boot?.workspace.name ?? 'M').slice(0, 1).toUpperCase()}
              </span>
            )}
            {!collapsed && (
              <span className="profile-copy">
                <strong>{user?.displayName ?? boot?.workspace.name ?? 'My workspace'}</strong>
                <small>{user?.email ?? 'Local workspace'}</small>
              </span>
            )}
          </button>

          {installEvent && !collapsed && (
            <button
              className="collapse-button"
              onClick={() => {
                void installEvent.prompt().then(() => setInstallEvent(null)).catch(() => {});
              }}
            >
              <Download size={15} /> Install app
            </button>
          )}

          {user && !collapsed && (
            <button className="collapse-button signout-btn" onClick={() => void signOut()}>
              <LogOut size={15} /> Sign out
            </button>
          )}

          <button className="collapse-button" onClick={() => setCollapsed((v) => !v)}>
            {collapsed ? (
              <PanelLeftOpen size={17} />
            ) : (
              <>
                <PanelLeftClose size={16} /> Collapse
              </>
            )}
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{page}</strong>
          </div>

          <div className="top-actions">
            <span className="local-indicator">
              <i /> {user ? 'Google synced' : 'Local workspace'}
            </span>

            <div className="theme-pills" role="group" aria-label="Appearance theme">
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
                  onClick={() => switchTheme(id)}
                >
                  {theme === id && (
                    <motion.span
                      className="theme-pill-bg"
                      layoutId="theme-pill-bg"
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    />
                  )}
                  <Icon size={13} />
                </button>
              ))}
            </div>

            <button className="primary" onClick={() => setEdit({ kind: 'task' })}>
              <Plus size={15} /> Quick capture
            </button>
          </div>
        </header>

        <div className="content">
          {error && (
            <div className="error-banner">
              <span>{error}</span>
              <button onClick={() => setError('')}>Dismiss</button>
            </div>
          )}

          <AnimatePresence>
            {notice && (
              <motion.div
                className="toast"
                role="status"
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Check size={15} strokeWidth={2.5} />
                <span>{notice}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {!boot ? (
            <div className="empty">
              {error ? 'Connect PostgreSQL and start the local API to continue. See README.md.' : 'Opening your workspace…'}
            </div>
          ) : (
            <Suspense fallback={<div className="empty">Loading view…</div>}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={page}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  {page === 'My Day' && (
                    <>
                      <motion.div
                        className="day-hero"
                        initial="hidden"
                        animate="show"
                        variants={{
                          hidden: { opacity: 0 },
                          show: { opacity: 1, transition: { staggerChildren: 0.05 } },
                        }}
                      >
                        <motion.div
                          variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                        >
                          <div className="date-kicker">
                            <GreetIcon size={14} />
                            <span>
                              {greeting.text} ·{' '}
                              {dateLabel(date || today, {
                                weekday: 'long',
                                month: 'long',
                                day: 'numeric',
                              })}
                            </span>
                          </div>
                          <h1>My Day</h1>
                          <p>
                            {date === today
                              ? sorted.length
                                ? `${sorted.length - completed === 0 ? 'Everything scheduled is complete — enjoy your calm.' : `${sorted.length - completed} ${sorted.length - completed === 1 ? 'activity' : 'activities'} left in your day.`}`
                                : 'A blank page. Shape your day at your own pace.'
                              : 'Planning ahead for ' +
                                dateLabel(date || today, { month: 'long', day: 'numeric' }) +
                                '.'}
                          </p>
                        </motion.div>

                        <motion.div
                          className="hero-actions"
                          variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                        >
                          <div className="date-picker">
                            <button
                              onClick={() => setDate((d) => shift(d, -1))}
                              aria-label="Previous day"
                            >
                              <ChevronLeft size={15} />
                            </button>
                            <span>
                              <Calendar size={14} />
                              {dateLabel(date || today, { month: 'short', day: 'numeric' })}
                            </span>
                            <button
                              onClick={() => setDate((d) => shift(d, 1))}
                              aria-label="Next day"
                            >
                              <ChevronRight size={15} />
                            </button>
                          </div>
                          {date !== today && <button onClick={() => setDate(today)}>Today</button>}
                          <button
                            type="button"
                            onClick={() => openTemplates(date || today)}
                            title="Schedule templates & weekly rules"
                          >
                            <Layers size={14} /> Templates
                          </button>
                        </motion.div>
                      </motion.div>

                      <div className="workspace-grid">
                        <div className="workspace-main">
                          <div className={'now-strip ' + (!current ? 'is-idle' : '')}>
                            <div className="now-indicator">
                              <span className="now-dot" />
                            </div>
                            <div className="now-copy">
                              <small>
                                {current
                                  ? 'In progress right now'
                                  : upcoming[0]
                                    ? 'Coming up next'
                                    : 'Right now'}
                              </small>
                              <strong>
                                {current?.title ??
                                  upcoming[0]?.title ??
                                  (sorted.length ? 'Open breathing room' : 'Nothing scheduled yet')}
                              </strong>
                            </div>
                            {current ? (
                              <span className="now-time">
                                {clockTime(current.start)} – {clockTime(current.end)}
                              </span>
                            ) : (
                              upcoming[0] && (
                                <span className="now-time">{clockTime(upcoming[0].start)}</span>
                              )
                            )}
                          </div>

                          {day && day.date === date ? (
                            <Planner
                              day={day}
                              currentId={current?.id}
                              mode={mode}
                              onMode={(m) => {
                                setMode(m);
                                void api('/settings', 'PATCH', { settings: { layout: m } });
                              }}
                              onEdit={editNode}
                              onToggle={toggleNode}
                              onPosition={position}
                              onConnect={connect}
                              onAdd={() => setEdit({ kind: 'node' })}
                            />
                          ) : (
                            <div className="surface">Loading day…</div>
                          )}
                        </div>

                        <motion.aside
                          className="day-brief"
                          initial={{ opacity: 0, x: 10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.36, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <div className="brief-title">
                            <h2>Day brief</h2>
                            <span>{date === today ? 'Today' : dateLabel(date, { weekday: 'short' })}</span>
                          </div>

                          <div className="brief-section">
                            <div className="brief-label">Completion</div>
                            <div className="brief-ring-row">
                              <div className="brief-ring">
                                <svg viewBox="0 0 68 68" aria-hidden="true">
                                  <circle
                                    cx="34"
                                    cy="34"
                                    r={ringRadius}
                                    fill="none"
                                    stroke="var(--line)"
                                    strokeWidth="5"
                                  />
                                  <motion.circle
                                    cx="34"
                                    cy="34"
                                    r={ringRadius}
                                    fill="none"
                                    stroke="var(--accent)"
                                    strokeWidth="5"
                                    strokeLinecap="round"
                                    strokeDasharray={ringCircumference}
                                    initial={{ strokeDashoffset: ringCircumference }}
                                    animate={{
                                      strokeDashoffset:
                                        ringCircumference - (ringCircumference * percent) / 100,
                                    }}
                                    transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                                  />
                                </svg>
                                <strong>{percent}%</strong>
                              </div>
                              <div className="brief-ring-copy">
                                <strong>
                                  {sorted.length === 0
                                    ? 'Unscheduled'
                                    : percent === 100
                                      ? 'All clear'
                                      : percent >= 50
                                        ? 'Steady pace'
                                        : 'Getting started'}
                                </strong>
                                <span>
                                  {completed} of {sorted.length} complete
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="brief-section">
                            <div className="brief-label">Coming up</div>
                            <div className="brief-timeline">
                              {upcoming.slice(0, 4).map((n) => (
                                <button
                                  className="brief-event"
                                  key={n.id}
                                  onClick={() => editNode(n)}
                                >
                                  <i data-color={n.color} />
                                  <span>
                                    <strong>{n.title}</strong>
                                    <small>{clockTime(n.start)}</small>
                                  </span>
                                </button>
                              ))}
                            </div>
                            {!upcoming.length && (
                              <p className="muted" style={{ fontSize: 12.5 }}>
                                No upcoming activities left.
                              </p>
                            )}
                          </div>

                          <div className="brief-section">
                            <div className="brief-label">Task inbox</div>
                            {boot.tasks
                              .filter((t) => !t.completed)
                              .slice(0, 4)
                              .map((t) => (
                                <div className="inbox-row" key={t.id}>
                                  <motion.button
                                    whileTap={{ scale: 0.85 }}
                                    className="circle-check"
                                    aria-label={'Complete ' + t.title}
                                    onClick={() => toggleTask(t)}
                                  />
                                  <button
                                    className="text-button"
                                    onClick={() => setEdit({ kind: 'task', item: t })}
                                  >
                                    {t.title}
                                  </button>
                                </div>
                              ))}
                            {!boot.tasks.some((t) => !t.completed) && (
                              <p className="muted" style={{ fontSize: 12.5 }}>
                                Your inbox is clear.
                              </p>
                            )}
                            <button
                              className="card-link"
                              onClick={() => setPage('Tasks & Reminders')}
                            >
                              View all tasks <ArrowUpRight size={14} />
                            </button>
                          </div>
                        </motion.aside>
                      </div>
                    </>
                  )}

                  {page === 'Weekly Planner' && (
                    <WeekView
                      today={today}
                      refreshKey={weekRefresh}
                      onOpen={openDay}
                      onTemplate={openTemplates}
                    />
                  )}
                  {page === 'Tasks & Reminders' && (
                    <TasksView
                      tasks={boot.tasks}
                      onEdit={(t) => setEdit({ kind: 'task', item: t })}
                      onToggle={toggleTask}
                      onAdd={() => setEdit({ kind: 'task' })}
                    />
                  )}
                  {page === 'Rewards & Quests' && (
                    <RewardsView
                      boot={boot}
                      onClaim={(id) =>
                        void run(() => api('/quests/' + id + '/claim', 'POST', {}), 'Quest claimed')
                      }
                      onAdd={() => setDialog('reward')}
                      onRedeem={(id) =>
                        void run(
                          () => api('/rewards/' + id + '/redeem', 'POST', {}),
                          'Reward redeemed',
                        )
                      }
                    />
                  )}
                  {page === 'Analytics' && <AnalyticsView />}
                  {page === 'Settings' && (
                    <SettingsView
                      boot={boot}
                      theme={theme}
                      onTheme={switchTheme}
                      user={user}
                      configured={configured}
                      onSignIn={() => void signIn()}
                      onSignOut={() => void signOut()}
                      onSave={(data) =>
                        void run(() => api('/settings', 'PATCH', data), 'Settings saved')
                      }
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </Suspense>
          )}

          <Suspense fallback={page === 'Focus Studio' ? <p className="empty">Loading focus studio…</p> : null}>
            {boot && (
              <div hidden={page !== 'Focus Studio'}>
                <FocusView boot={boot} onRecord={record} />
              </div>
            )}
          </Suspense>
        </div>
      </main>

      <AnimatePresence>
        {edit && (
          <Editor
            kind={edit.kind}
            item={edit.item}
            parents={day?.nodes ?? []}
            onSave={save}
            onDelete={edit.item ? remove : undefined}
            onClose={() => setEdit(undefined)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {dialog && (
          <Modal
            title={dialog === 'templates' ? 'Schedule templates' : 'Create reward'}
            onClose={() => setDialog(null)}
          >
            {dialog === 'templates' && boot && (
              <TemplatesModal
                boot={boot}
                date={templateDate || date || today}
                onClose={() => setDialog(null)}
                onAction={(fn, msg, closeAfter) => {
                  void run(async () => {
                    await fn();
                    setWeekRefresh((k) => k + 1);
                    if (closeAfter) setDialog(null);
                  }, msg);
                }}
              />
            )}
            {dialog === 'reward' && (
              <form
                className="form-grid"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void run(async () => {
                    await api('/rewards', 'POST', {
                      title: f.get('title'),
                      cost: Number(f.get('cost')),
                    });
                    setDialog(null);
                  }, 'Reward created');
                }}
              >
                <label className="full">
                  Reward name
                  <input name="title" required placeholder="e.g. Slow coffee walk" />
                </label>
                <label>
                  Points cost
                  <input name="cost" type="number" min="1" required defaultValue="50" />
                </label>
                <button className="primary">Create reward</button>
              </form>
            )}
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

function SettingsView({
  boot,
  theme,
  onTheme,
  user,
  configured,
  onSignIn,
  onSignOut,
  onSave,
}: {
  boot: Boot;
  theme: ThemeId;
  onTheme: (t: ThemeId) => void;
  user: { displayName: string | null; email: string | null; photoURL: string | null } | null;
  configured: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSave: (data: unknown) => void;
}) {
  return (
    <div className="view-stack">
      <div>
        <div className="eyebrow">Personalize</div>
        <h1>Settings</h1>
      </div>

      <section className="surface account-card">
        <div className="account-card-info">
          {user?.photoURL ? (
            <img className="avatar avatar-img avatar-lg" src={user.photoURL} alt="" referrerPolicy="no-referrer" />
          ) : (
            <span className="avatar avatar-lg">
              {(user?.displayName ?? boot.workspace.name ?? 'M').slice(0, 1).toUpperCase()}
            </span>
          )}
          <div>
            <h3>{user ? user.displayName ?? 'Google account' : 'Local workspace'}</h3>
            <small>
              {user
                ? user.email ?? 'Signed in with Google (Firebase Auth)'
                : configured
                  ? 'Not signed in yet — sign in to sync across sessions'
                  : 'Add VITE_FIREBASE_* keys to apps/web/.env to enable Google Sign-In'}
            </small>
          </div>
        </div>
        {user ? (
          <button onClick={onSignOut}>
            <LogOut size={15} /> Sign out
          </button>
        ) : (
          configured && (
            <button className="primary" onClick={onSignIn}>
              Sign in with Google
            </button>
          )
        )}
      </section>
      <form
        className="surface form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const nextTheme = normalizeTheme(f.get('theme'));
          onTheme(nextTheme);
          onSave({
            name: f.get('name'),
            timezone: f.get('timezone'),
            settings: {
              focusTarget: Number(f.get('target')),
              theme: nextTheme,
              workMinutes: Number(f.get('work')),
              breakMinutes: Number(f.get('break')),
              pushEnabled: f.get('push') === 'on',
              telegramEnabled: f.get('telegram') === 'on',
              windowsEnabled: f.get('windows') === 'on',
            },
          });
        }}
      >
        <label>
          Workspace name
          <input name="name" required defaultValue={boot.workspace.name} />
        </label>
        <label>
          Time zone
          <input name="timezone" required defaultValue={boot.workspace.timezone} />
        </label>
        <label>
          Daily focus target (minutes)
          <input
            name="target"
            type="number"
            min="1"
            defaultValue={Number(boot.workspace.settings.focusTarget ?? 120)}
          />
        </label>
        <label>
          Appearance theme
          <select
            name="theme"
            value={theme}
            onChange={(e) => onTheme(normalizeTheme(e.target.value))}
          >
            <option value="Daylight">Daylight — Warm Paper</option>
            <option value="Linen">Linen — Soft Porcelain</option>
            <option value="Midnight">Midnight — Candlelit Evening</option>
          </select>
        </label>
        <label>
          Default focus minutes
          <input
            name="work"
            type="number"
            min="1"
            max="120"
            defaultValue={Number(boot.workspace.settings.workMinutes ?? 25)}
          />
        </label>
        <label>
          Default break minutes
          <input
            name="break"
            type="number"
            min="1"
            max="60"
            defaultValue={Number(boot.workspace.settings.breakMinutes ?? 5)}
          />
        </label>
        <label className="inline">
          <input
            type="checkbox"
            name="push"
            defaultChecked={boot.workspace.settings.pushEnabled !== false}
          />{' '}
          Mobile / browser push notifications
        </label>
        <label className="inline">
          <input
            type="checkbox"
            name="telegram"
            defaultChecked={boot.workspace.settings.telegramEnabled !== false}
          />{' '}
          Telegram notifications
        </label>
        <label className="inline">
          <input
            type="checkbox"
            name="windows"
            defaultChecked={boot.workspace.settings.windowsEnabled !== false}
          />{' '}
          Windows notifications
        </label>
        <div className="full">
          <button className="primary">Save settings</button>
        </div>
      </form>
      <NotificationChannels />
    </div>
  );
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <AuthProvider>
      <App />
    </AuthProvider>
  </MotionConfig>,
);
