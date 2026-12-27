import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, Check, Copy, Layers, Plus, Sparkles, Sun, Trash2 } from 'lucide-react';
import { api, dateLabel, type Boot } from './types';

const WEEKDAYS = [
  { index: 1, short: 'Mon', label: 'Monday' },
  { index: 2, short: 'Tue', label: 'Tuesday' },
  { index: 3, short: 'Wed', label: 'Wednesday' },
  { index: 4, short: 'Thu', label: 'Thursday' },
  { index: 5, short: 'Fri', label: 'Friday' },
  { index: 6, short: 'Sat', label: 'Saturday' },
  { index: 0, short: 'Sun', label: 'Sunday' },
];

type Tab = 'apply' | 'rules' | 'manage';

function formatAssignedDays(templateId: string, assignments: Record<string, string>) {
  const days = WEEKDAYS.filter((w) => assignments[String(w.index)] === templateId);
  if (!days.length) return '';
  if (days.length === 7) return 'Every day';
  const indices = new Set(days.map((d) => d.index));
  const monToSat = [1, 2, 3, 4, 5, 6].every((i) => indices.has(i));
  if (monToSat && !indices.has(0)) return 'Mon–Sat';
  const monToFri = [1, 2, 3, 4, 5].every((i) => indices.has(i));
  if (monToFri && !indices.has(6) && !indices.has(0)) return 'Mon–Fri';
  return days.map((d) => d.short).join(', ');
}

export function TemplatesModal({
  boot,
  date,
  onAction,
  onClose,
}: {
  boot: Boot;
  date: string;
  onAction: (fn: () => Promise<unknown>, message: string, closeAfter?: boolean) => void;
  onClose: () => void;
}) {
  const savedAssignments = useMemo(
    () => ((boot.workspace.settings?.assignments as Record<string, string>) ?? {}),
    [boot.workspace.settings],
  );

  const [tab, setTab] = useState<Tab>(boot.templates.length ? 'apply' : 'manage');
  const [name, setName] = useState('');
  const [fromDate, setFromDate] = useState(date);
  const [quickTpl, setQuickTpl] = useState(boot.templates[0]?.id ?? '');
  const [draftRules, setDraftRules] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const w of WEEKDAYS) init[String(w.index)] = savedAssignments[String(w.index)] ?? '';
    return init;
  });

  const dayLabel = dateLabel(date, { weekday: 'short', month: 'short', day: 'numeric' });

  const applyShortcut = (indices: number[]) => {
    if (!quickTpl) return;
    setDraftRules((prev) => {
      const next = { ...prev };
      for (const i of indices) next[String(i)] = quickTpl;
      return next;
    });
  };

  const tabs: { id: Tab; label: string; Icon: typeof Layers }[] = [
    { id: 'apply', label: 'Apply', Icon: Sparkles },
    { id: 'rules', label: 'Weekly rules', Icon: CalendarDays },
    { id: 'manage', label: 'Save & manage', Icon: Layers },
  ];

  return (
    <div className="tpl-modal">
      <div className="tpl-target">
        <CalendarDays size={14} />
        <span>
          Selected day: <strong>{dayLabel}</strong>
        </span>
      </div>

      <div className="segmented tpl-tabs" role="tablist" aria-label="Template actions">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'selected' : ''}
            onClick={() => setTab(id)}
          >
            {tab === id && (
              <motion.span
                className="seg-pill"
                layoutId="tpl-tab-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
              />
            )}
            <Icon size={13} style={{ position: 'relative', zIndex: 1 }} />
            <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="tpl-body"
        >
          {tab === 'apply' && (
            <>
              {boot.templates.length ? (
                <div className="tpl-list">
                  {boot.templates.map((t) => {
                    const assigned = formatAssignedDays(t.id, savedAssignments);
                    return (
                      <div className="tpl-row" key={t.id}>
                        <div className="tpl-row-info">
                          <div className="tpl-row-title">
                            <strong>{t.name}</strong>
                            {assigned && <span className="badge">{assigned}</span>}
                          </div>
                          <small>
                            {t.nodes.length} {t.nodes.length === 1 ? 'activity' : 'activities'}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="primary tpl-apply-btn"
                          onClick={() =>
                            onAction(
                              () => api('/days/' + date + '/copy', 'POST', { templateId: t.id }),
                              `Applied "${t.name}" to ${dayLabel}`,
                              true,
                            )
                          }
                        >
                          Apply
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="tpl-empty">
                  <Layers size={22} />
                  <p>No saved schedules yet.</p>
                  <small>Plan one day, then save it as a template like &ldquo;Weekday&rdquo; or &ldquo;Sunday&rdquo;.</small>
                  <button type="button" className="primary" onClick={() => setTab('manage')}>
                    <Plus size={14} /> Create first template
                  </button>
                </div>
              )}

              <div className="tpl-divider" />

              <div className="tpl-quick-row">
                <label style={{ flex: 1 }}>
                  Copy from another date
                  <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                </label>
                <button
                  type="button"
                  disabled={!fromDate}
                  onClick={() =>
                    onAction(
                      () => api('/days/' + date + '/copy', 'POST', { from: fromDate }),
                      `Copied schedule to ${dayLabel}`,
                      true,
                    )
                  }
                >
                  <Copy size={14} /> Copy day
                </button>
              </div>

              <div className="tpl-holiday-bar">
                <div>
                  <strong>Clear day (holiday)</strong>
                  <small>Remove all activities on {dayLabel} without deleting templates.</small>
                </div>
                <button
                  type="button"
                  className="danger"
                  onClick={() =>
                    onAction(
                      () => api('/days/' + date + '/copy', 'POST', {}),
                      `Cleared ${dayLabel}`,
                      true,
                    )
                  }
                >
                  <Sun size={14} /> Clear
                </button>
              </div>
            </>
          )}

          {tab === 'rules' && (
            <>
              <p className="muted tpl-intro">
                Assign a template to each weekday. Any new day you open automatically loads its matching schedule — and you can still override holidays from the Apply tab.
              </p>

              {boot.templates.length ? (
                <>
                  <div className="tpl-shortcuts">
                    <select
                      aria-label="Template for quick assign"
                      value={quickTpl || boot.templates[0].id}
                      onChange={(e) => setQuickTpl(e.target.value)}
                    >
                      {boot.templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <button type="button" onClick={() => applyShortcut([1, 2, 3, 4, 5, 6])}>
                      Set Mon–Sat
                    </button>
                    <button type="button" onClick={() => applyShortcut([0])}>
                      Set Sun
                    </button>
                  </div>

                  <div className="tpl-rules-list">
                    {WEEKDAYS.map((w) => (
                      <div className="tpl-rule-row" key={w.index}>
                        <span className={'tpl-day-label ' + (w.index === 0 ? 'is-sun' : '')}>
                          {w.label}
                        </span>
                        <select
                          aria-label={`Template for ${w.label}`}
                          value={draftRules[String(w.index)] ?? ''}
                          onChange={(e) =>
                            setDraftRules((prev) => ({ ...prev, [String(w.index)]: e.target.value }))
                          }
                        >
                          <option value="">Default (recurring items)</option>
                          {boot.templates.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} ({t.nodes.length})
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  <div className="form-actions" style={{ paddingTop: 6 }}>
                    <span />
                    <button type="button" onClick={onClose}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="primary"
                      onClick={() => {
                        const map: Record<string, string | null> = {};
                        for (const w of WEEKDAYS) {
                          map[String(w.index)] = draftRules[String(w.index)] || null;
                        }
                        onAction(
                          () => api('/assignments', 'POST', { map }),
                          'Weekly template rules saved',
                          false,
                        );
                      }}
                    >
                      <Check size={14} /> Save weekly rules
                    </button>
                  </div>
                </>
              ) : (
                <div className="tpl-empty">
                  <CalendarDays size={22} />
                  <p>Save a template first to set weekly rules.</p>
                  <button type="button" className="primary" onClick={() => setTab('manage')}>
                    <Plus size={14} /> Go to Save &amp; manage
                  </button>
                </div>
              )}
            </>
          )}

          {tab === 'manage' && (
            <>
              <form
                className="tpl-save-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = name.trim();
                  if (!trimmed) return;
                  onAction(
                    async () => {
                      await api('/templates', 'POST', { name: trimmed, date });
                      setName('');
                    },
                    `Saved "${trimmed}" from ${dayLabel}`,
                    false,
                  );
                }}
              >
                <label>
                  Save <strong>{dayLabel}</strong> as a new template
                  <div className="tpl-save-row">
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      maxLength={80}
                      placeholder="e.g. Weekday Routine, Sunday Schedule"
                    />
                    <button type="submit" className="primary">
                      <Plus size={14} /> Save
                    </button>
                  </div>
                </label>
              </form>

              <div className="tpl-divider" />

              {boot.templates.length ? (
                <div className="tpl-list">
                  {boot.templates.map((t) => {
                    const assigned = formatAssignedDays(t.id, savedAssignments);
                    return (
                      <div className="tpl-row" key={t.id}>
                        <div className="tpl-row-info">
                          <div className="tpl-row-title">
                            <strong>{t.name}</strong>
                            {assigned && <span className="badge">{assigned}</span>}
                          </div>
                          <small>
                            {t.nodes.length} {t.nodes.length === 1 ? 'activity' : 'activities'}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="icon-button tpl-delete-btn"
                          aria-label={`Delete ${t.name}`}
                          title={`Delete ${t.name}`}
                          onClick={() =>
                            onAction(
                              () => api('/templates/' + t.id, 'DELETE'),
                              `Deleted "${t.name}"`,
                              false,
                            )
                          }
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="empty" style={{ padding: '14px 0' }}>
                  Your saved templates will appear here.
                </p>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
