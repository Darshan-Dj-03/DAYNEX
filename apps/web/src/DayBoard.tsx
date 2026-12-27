import { motion } from 'framer-motion';
import { Check, Sunrise, Sun, Moon, MoreHorizontal, Plus } from 'lucide-react';
import { clockTime, type Day, type Node } from './types';

const periods = [
  { name: 'Morning', caption: 'Before 12 PM', icon: Sunrise },
  { name: 'Afternoon', caption: '12 – 6 PM', icon: Sun },
  { name: 'Evening', caption: 'After 6 PM', icon: Moon },
];

export function formatDuration(start: string, end: string) {
  const s = Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5));
  const e = Number(end.slice(0, 2)) * 60 + Number(end.slice(3, 5));
  const diff = Math.max(0, e - s);
  if (!diff) return '';
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

export function DayBoard({
  day,
  currentId,
  onEdit,
  onToggle,
  onAdd,
}: {
  day: Day;
  currentId?: string;
  onEdit: (n: Node) => void;
  onToggle: (n: Node) => void;
  onAdd: () => void;
}) {
  const sorted = [...day.nodes].sort((a, b) => a.start.localeCompare(b.start));

  return (
    <div className="day-board">
      {periods.map(({ name, caption, icon: Icon }, i) => {
        const items = sorted.filter((n) => {
          const hour = Number(n.start.slice(0, 2));
          return (hour < 12 ? 0 : hour < 18 ? 1 : 2) === i;
        });

        return (
          <motion.section
            className={'board-column period-' + i}
            key={name}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, delay: i * 0.055, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="board-column-head">
              <div className="board-period-icon">
                <Icon size={17} strokeWidth={1.8} />
              </div>
              <div>
                <h3>{name}</h3>
                <small>{caption}</small>
              </div>
              <span className="board-count">{items.length}</span>
            </header>

            <div className="board-items">
              {items.map((n, idx) => {
                const dur = formatDuration(n.start, n.end);
                const isNow = n.id === currentId && !n.completed;
                return (
                  <motion.div
                    layout
                    key={n.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: Math.min(idx * 0.04, 0.2), ease: [0.22, 1, 0.36, 1] }}
                    className={
                      'board-item ' +
                      (n.completed ? 'board-done ' : '') +
                      (isNow ? 'is-now' : '')
                    }
                  >
                    <motion.button
                      whileTap={{ scale: 0.85 }}
                      className={'board-check ' + (n.completed ? 'checked' : '')}
                      aria-label={'Toggle ' + n.title}
                      onClick={() => onToggle(n)}
                    >
                      {n.completed && (
                        <motion.span
                          initial={{ scale: 0, rotate: -18 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                          style={{ display: 'grid', placeItems: 'center' }}
                        >
                          <Check size={12} strokeWidth={2.8} />
                        </motion.span>
                      )}
                    </motion.button>

                    <button className="board-item-copy" onClick={() => onEdit(n)}>
                      <div className="board-item-title">
                        <strong>{n.title}</strong>
                        {isNow && <span className="live-chip">Now</span>}
                      </div>
                      <div className="board-item-meta">
                        <span>
                          {clockTime(n.start)} – {clockTime(n.end)}
                        </span>
                        {dur && <span className="duration-pill">{dur}</span>}
                      </div>
                      <small className="cat-tag">{n.category}</small>
                    </button>

                    <button
                      className="board-more"
                      aria-label={'Edit ' + n.title}
                      onClick={() => onEdit(n)}
                    >
                      <MoreHorizontal size={15} />
                    </button>
                  </motion.div>
                );
              })}

              {!items.length && (
                <div className="board-empty">
                  <span>Open {name.toLowerCase()}</span>
                  <button type="button" onClick={onAdd}>
                    <Plus size={13} /> Plan activity
                  </button>
                </div>
              )}
            </div>
          </motion.section>
        );
      })}
    </div>
  );
}
