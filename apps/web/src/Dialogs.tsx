import { useEffect, type ReactNode, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { X, Trash2 } from 'lucide-react';
import { type Node, type Task } from './types';

export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [onClose]);

  return (
    <motion.div
      className="overlay"
      onMouseDown={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="dialog-head">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            <X size={19} />
          </button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

export function Editor({
  kind,
  item,
  parents,
  onSave,
  onDelete,
  onClose,
}: {
  kind: 'node' | 'task';
  item?: Node | Task;
  parents: Node[];
  onSave: (data: Record<string, unknown>) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const n = kind === 'node' ? (item as Node | undefined) : undefined;
  const t = kind === 'task' ? (item as Task | undefined) : undefined;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const base = {
      title: String(f.get('title')).trim(),
      description: String(f.get('description')),
      category: String(f.get('category')),
      priority: String(f.get('priority')),
    };
    if (kind === 'node') {
      onSave({
        ...base,
        start: f.get('start'),
        end: f.get('end'),
        color: f.get('color'),
        parentId: f.get('parentId') || null,
        recurring: f.get('recurring') === 'on',
      });
    } else {
      const due = String(f.get('due') || '');
      const remind = String(f.get('remind') || '');
      onSave({
        ...base,
        dueAt: due ? new Date(due).toISOString() : null,
        remindAt: remind ? new Date(remind).toISOString() : null,
        recurrence: f.get('recurrence'),
        activityId: f.get('activityId') || null,
        tags: String(f.get('tags'))
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
    }
  }

  const local = (s: string | null | undefined) => {
    if (!s) return '';
    const d = new Date(s);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };

  return (
    <Modal title={(item ? 'Edit ' : 'New ') + (kind === 'node' ? 'activity' : 'task')} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <label className="full">
          Title
          <input
            name="title"
            required
            maxLength={120}
            defaultValue={item?.title}
            autoFocus
            placeholder={kind === 'node' ? 'e.g. Deep work session' : 'What needs doing?'}
          />
        </label>
        <label className="full">
          Description
          <textarea name="description" defaultValue={item?.description} placeholder="Add a short note or intention" />
        </label>
        <label>
          Category
          <select name="category" defaultValue={item?.category ?? 'Personal'}>
            {['Personal', 'Morning', 'Study', 'Coding', 'College', 'Work', 'Health', 'Rest'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Priority
          <select name="priority" defaultValue={item?.priority ?? 'Medium'}>
            {['Low', 'Medium', 'High'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {kind === 'node' ? (
          <>
            <label>
              Start
              <input type="time" name="start" required defaultValue={n?.start ?? '09:00'} />
            </label>
            <label>
              End
              <input type="time" name="end" required defaultValue={n?.end ?? '10:00'} />
            </label>
            <label>
              Color accent
              <select name="color" defaultValue={n?.color ?? 'green'}>
                {['green', 'blue', 'amber', 'violet', 'pink'].map((x) => (
                  <option key={x} value={x}>
                    {x.charAt(0).toUpperCase() + x.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Branch from
              <select name="parentId" defaultValue={n?.parentId ?? ''}>
                <option value="">My Day</option>
                {parents
                  .filter((p) => p.id !== n?.id)
                  .map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.title}
                    </option>
                  ))}
              </select>
            </label>
            <label className="full inline">
              <input type="checkbox" name="recurring" defaultChecked={n?.recurring} /> Recurring activity
            </label>
          </>
        ) : (
          <>
            <label>
              Due date &amp; time
              <input type="datetime-local" name="due" defaultValue={local(t?.dueAt)} />
            </label>
            <label>
              Remind at
              <input type="datetime-local" name="remind" defaultValue={local(t?.remindAt)} />
            </label>
            <label className="full">
              Linked activity
              <select name="activityId" defaultValue={t?.activityId ?? ''}>
                <option value="">None</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Repeat
              <select name="recurrence" defaultValue={t?.recurrence ?? 'None'}>
                {['None', 'Daily', 'Weekly'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Tags
              <input name="tags" defaultValue={t?.tags.join(', ')} placeholder="study, personal" />
            </label>
          </>
        )}
        <div className="form-actions full">
          {onDelete && (
            <button type="button" className="danger" onClick={onDelete}>
              <Trash2 size={15} /> Delete
            </button>
          )}
          <span />
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" type="submit">
            Save {kind === 'node' ? 'activity' : 'task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
