import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Handle,
  Position,
  getBezierPath,
  useReactFlow,
  type Node as FlowNode,
  type Edge,
  type NodeProps,
  type EdgeProps,
  useNodesState,
} from '@xyflow/react';
import {
  Check,
  GitBranch,
  Plus,
  MoreHorizontal,
  Sun,
  BookOpen,
  Code2,
  Coffee,
  Briefcase,
  LayoutList,
  Maximize2,
  Minimize2,
  Minus,
  Scan,
  Move,
  Columns3,
  X,
  Flag,
  Heart,
  ChevronDown,
  Sparkles,
} from 'lucide-react';
import '@xyflow/react/dist/style.css';
import { type Node, type Day, clockTime, dateLabel } from './types';
import { DayBoard, formatDuration } from './DayBoard';

const icons: Record<string, typeof Sun> = {
  Morning: Sun,
  Study: BookOpen,
  Coding: Code2,
  Personal: Coffee,
  Work: Briefcase,
  College: BookOpen,
  Health: Heart,
  Rest: Coffee,
};

type Side = 'left' | 'right';
type Data = {
  item?: Node;
  root?: boolean;
  side: Side;
  count?: number;
  doneCount?: number;
  dateText?: string;
  onEdit?: (n: Node) => void;
  onToggle?: (n: Node) => void;
  childCount?: number;
  collapsed?: boolean;
  onBranch?: (id: string) => void;
  index: number;
};

function DayNode({ data }: NodeProps<FlowNode<Data>>) {
  if (data.root) {
    const total = data.count ?? 0;
    const done = data.doneCount ?? 0;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const r = 24;
    const c = 2 * Math.PI * r;

    return (
      <motion.div
        className="map-root"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      >
        <Handle id="left" type="source" position={Position.Left} />
        <Handle id="right" type="source" position={Position.Right} />
        <div className="root-ring-wrap">
          <svg viewBox="0 0 56 56" aria-hidden="true">
            <circle cx="28" cy="28" r={r} fill="none" stroke="var(--line)" strokeWidth="3.5" />
            <motion.circle
              cx="28"
              cy="28"
              r={r}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              animate={{ strokeDashoffset: c - (c * pct) / 100 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
          <span className="root-ring-pct">{pct}%</span>
        </div>
        <strong>My Day</strong>
        <span className="root-sub">
          {data.dateText ? data.dateText : total + ' activities'}
        </span>
        {total > 0 && (
          <span className="root-sub">
            {done} of {total} done
          </span>
        )}
      </motion.div>
    );
  }

  const n = data.item!;
  const Icon = icons[n.category] ?? Flag;
  const dur = formatDuration(n.start, n.end);

  return (
    <motion.div
      whileHover={{ y: -2, scale: 1.015 }}
      className={'map-activity ' + (n.completed ? 'is-done' : '')}
      data-color={n.color}
      initial={{ opacity: 0, scale: 0.94, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{
        duration: 0.32,
        delay: Math.min(data.index * 0.04, 0.28),
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <Handle id="in" type="target" position={data.side === 'left' ? Position.Right : Position.Left} />

      <div className="activity-symbol">
        <Icon size={17} strokeWidth={1.75} />
      </div>

      <div className="activity-copy">
        <strong>{n.title}</strong>
        <span className="activity-time">
          {clockTime(n.start)} – {clockTime(n.end)}
        </span>
        <div className="activity-tags">
          <small>{n.category}</small>
          {dur && <em>{dur}</em>}
        </div>
      </div>

      <div className="activity-actions">
        <button
          className="activity-edit nodrag"
          aria-label={'Edit ' + n.title}
          onClick={() => data.onEdit?.(n)}
        >
          <MoreHorizontal size={15} />
        </button>
        <motion.button
          whileTap={{ scale: 0.84 }}
          className={'activity-tick nodrag ' + (n.completed ? 'is-checked' : '')}
          aria-label={'Toggle ' + n.title}
          onClick={() => data.onToggle?.(n)}
        >
          {n.completed && <Check size={11} strokeWidth={2.8} />}
        </motion.button>
      </div>

      {Boolean(data.childCount) && (
        <button
          className={'branch-toggle nodrag ' + (data.collapsed ? 'is-collapsed' : '')}
          aria-label={(data.collapsed ? 'Expand ' : 'Collapse ') + n.title}
          onClick={() => data.onBranch?.(n.id)}
        >
          <ChevronDown size={11} />
          {data.childCount}
        </button>
      )}

      <Handle id="out" type="source" position={data.side === 'left' ? Position.Left : Position.Right} />
    </motion.div>
  );
}

function BranchEdge(props: EdgeProps) {
  const [path] = getBezierPath({ ...props, curvature: 0.42 });
  const stroke = String(props.style?.stroke ?? 'var(--map-edge)');
  return (
    <g className="branch-edge">
      <motion.path
        d={path}
        fill="none"
        stroke={stroke}
        strokeWidth={props.animated ? 2 : 1.6}
        strokeOpacity={props.animated ? 0.55 : 0.7}
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      />
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={16}
        className="react-flow__edge-interaction"
      />
      {props.animated && (
        <path d={path} className="edge-soft-flow" stroke={stroke} strokeWidth={2.2} fill="none" />
      )}
    </g>
  );
}

const nodeTypes = { activity: DayNode };
const edgeTypes = { branch: BranchEdge };

type Props = {
  day: Day;
  currentId?: string;
  mode: 'auto' | 'free';
  onMode: (m: 'auto' | 'free') => void;
  onEdit: (n: Node) => void;
  onToggle: (n: Node) => void;
  onPosition: (n: Node, x: number, y: number) => void;
  onConnect: (id: string, parent: string) => void;
  onAdd: () => void;
};

function arrange(items: Node[]) {
  const sorted = [...items].sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
  const ids = new Set(sorted.map((n) => n.id));
  const children = new Map<string, Node[]>();
  for (const n of sorted) {
    const p = n.parentId && ids.has(n.parentId) ? n.parentId : 'root';
    children.set(p, [...(children.get(p) ?? []), n]);
  }
  const roots = children.get('root') ?? [];
  const positions = new Map<string, { x: number; y: number; side: Side }>();
  const visited = new Set<string>();

  for (const side of ['right', 'left'] as Side[]) {
    const branches = roots.filter((_, i) => i % 2 === (side === 'right' ? 0 : 1));
    const rows: { node: Node; depth: number; row: number }[] = [];
    let row = 0;

    function walk(n: Node, depth: number) {
      if (visited.has(n.id)) return;
      visited.add(n.id);
      const kids = (children.get(n.id) ?? []).filter((k) => !visited.has(k.id));
      const start = row;
      if (!kids.length) row++;
      else kids.forEach((k) => walk(k, depth + 1));
      rows.push({ node: n, depth, row: (start + row - 1) / 2 });
    }

    branches.forEach((n, i) => {
      walk(n, 1);
      if (i < branches.length - 1) row += 0.32;
    });

    for (const r of rows) {
      const y = (r.row - (row - 1) / 2) * 124 - 46;
      const arc = Math.min(34, Math.abs(y + 46) * 0.09);
      const x = side === 'right' ? 164 + (r.depth - 1) * 292 + arc : -408 - (r.depth - 1) * 292 - arc;
      positions.set(r.node.id, { x, y, side });
    }
  }
  return { sorted, positions };
}

function MapControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  return (
    <div className="map-controls">
      <button aria-label="Zoom out" onClick={() => void zoomOut({ duration: 220 })}>
        <Minus size={15} />
      </button>
      <button aria-label="Zoom in" onClick={() => void zoomIn({ duration: 220 })}>
        <Plus size={15} />
      </button>
      <i />
      <button
        aria-label="Fit map to view"
        onClick={() => void fitView({ padding: 0.24, duration: 480, maxZoom: 1.08 })}
      >
        <Scan size={15} />
      </button>
    </div>
  );
}

const edgeColorMap: Record<string, string> = {
  blue: 'var(--pigment-blue)',
  amber: 'var(--pigment-amber)',
  green: 'var(--pigment-green)',
  pink: 'var(--pigment-pink)',
  violet: 'var(--pigment-violet)',
};

function Canvas(props: Props) {
  const { day, mode, onEdit, onToggle, onPosition, onConnect, onAdd } = props;
  const { fitView } = useReactFlow();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const toggleBranch = (id: string) =>
    setCollapsed((old) => {
      const next = new Set(old);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const visible = useMemo(
    () =>
      day.nodes.filter((n) => {
        let p = n.parentId;
        const seen = new Set<string>();
        while (p && !seen.has(p)) {
          if (collapsed.has(p)) return false;
          seen.add(p);
          p = day.nodes.find((x) => x.id === p)?.parentId ?? null;
        }
        return true;
      }),
    [day.nodes, collapsed],
  );

  useEffect(() => {
    if (mode !== 'auto') return;
    const id = window.setTimeout(
      () => void fitView({ padding: 0.24, duration: 450, maxZoom: 1.08 }),
      110,
    );
    return () => window.clearTimeout(id);
  }, [visible.length, mode, fitView]);

  const layout = useMemo(() => arrange(visible), [visible]);
  const doneCount = day.nodes.filter((n) => n.completed).length;

  const initial = useMemo(() => {
    const nodes: FlowNode<Data>[] = [
      {
        id: 'root',
        type: 'activity',
        position: { x: -88, y: -82 },
        data: {
          root: true,
          side: 'right',
          count: day.nodes.length,
          doneCount,
          dateText: dateLabel(day.date, { weekday: 'short', month: 'short', day: 'numeric' }),
          index: 0,
        },
        draggable: false,
        selectable: false,
      },
    ];

    layout.sorted.forEach((n, i) => {
      const p = layout.positions.get(n.id) ?? { x: 164, y: i * 124, side: 'right' as Side };
      const saved = mode === 'free' && ((n.x !== 0 && n.x !== 330) || n.y % 155 !== 0);
      const pos = saved ? { x: n.x, y: n.y } : { x: p.x, y: p.y };
      const side = saved ? (pos.x < 0 ? 'left' : 'right') : p.side;
      nodes.push({
        id: n.id,
        type: 'activity',
        position: pos,
        data: {
          item: n,
          side,
          onEdit,
          onToggle,
          index: i + 1,
          childCount: day.nodes.filter((x) => x.parentId === n.id).length,
          collapsed: collapsed.has(n.id),
          onBranch: toggleBranch,
        },
      });
    });

    return nodes;
  }, [day, doneCount, mode, layout, onEdit, onToggle, collapsed]);

  const edges = useMemo<Edge[]>(
    () =>
      layout.sorted
        .filter((n) => layout.positions.has(n.id))
        .map((n) => {
          const p = layout.positions.get(n.id)!;
          const saved = mode === 'free' && ((n.x !== 0 && n.x !== 330) || n.y % 155 !== 0);
          const side = saved ? (n.x < 0 ? 'left' : 'right') : p.side;
          return {
            id: 'e' + n.id,
            source: n.parentId ?? 'root',
            sourceHandle: n.parentId ? 'out' : side,
            target: n.id,
            targetHandle: 'in',
            type: 'branch',
            animated: !n.completed && n.priority === 'High',
            style: {
              stroke: n.completed
                ? 'var(--accent)'
                : edgeColorMap[n.color] ?? 'var(--map-edge)',
            },
          };
        }),
    [layout, mode],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initial);
  useEffect(() => setNodes(initial), [initial, setNodes]);

  return (
    <div className="map-canvas" data-mode={mode}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        fitView
        fitViewOptions={{ padding: 0.24, maxZoom: 1.08 }}
        minZoom={0.2}
        maxZoom={1.75}
        nodesDraggable={mode === 'free'}
        onNodeDragStop={(_, n) => {
          if (n.data.item) onPosition(n.data.item, n.position.x, n.position.y);
        }}
        onConnect={(c) => {
          if (c.source && c.target && c.target !== 'root') onConnect(c.target, c.source);
        }}
        panOnScroll
        zoomOnDoubleClick={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={26} size={1.25} color="var(--map-dot)" />
        <MapControls />
      </ReactFlow>

      {!day.nodes.length && (
        <div className="map-empty">
          <span>Your day canvas is open and calm</span>
          <button className="primary" onClick={onAdd}>
            <Plus size={15} /> Add first activity
          </button>
        </div>
      )}
    </div>
  );
}

const views = [
  { id: 'board', label: 'Board', icon: Columns3 },
  { id: 'map', label: 'Map', icon: GitBranch },
  { id: 'list', label: 'List', icon: LayoutList },
] as const;

export function Planner(props: Props) {
  const [view, setView] = useState<'board' | 'map' | 'list'>('board');
  const [full, setFull] = useState(false);

  useEffect(() => {
    if (!full) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFull(false);
    };
    const change = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    window.addEventListener('keydown', key);
    document.addEventListener('fullscreenchange', change);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', key);
      document.removeEventListener('fullscreenchange', change);
    };
  }, [full]);

  function enter() {
    setView('map');
    setFull(true);
    if (document.documentElement.requestFullscreen) {
      void document.documentElement.requestFullscreen().catch(() => {});
    }
  }

  function exit() {
    setFull(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }

  const content = (expanded: boolean) => (
    <section className={'planner-panel ' + (expanded ? 'planner-expanded' : '')}>
      <div className="panel-heading">
        <div className="planner-heading">
          <span className="section-icon">
            {view === 'board' ? (
              <Columns3 size={17} />
            ) : view === 'map' ? (
              <GitBranch size={17} />
            ) : (
              <LayoutList size={17} />
            )}
          </span>
          <div>
            <h2>{view === 'board' ? 'Day board' : view === 'map' ? 'Day map' : 'Activity list'}</h2>
            <small>
              {expanded
                ? dateLabel(props.day.date, { weekday: 'long', month: 'short', day: 'numeric' })
                : `${props.day.nodes.length} ${props.day.nodes.length === 1 ? 'activity' : 'activities'}`}
            </small>
          </div>
        </div>

        <div className="planner-actions">
          <div className="segmented" role="tablist" aria-label="View mode">
            {views.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                role="tab"
                aria-selected={view === id}
                className={view === id ? 'selected' : ''}
                onClick={() => setView(id)}
              >
                {view === id && (
                  <motion.span
                    className="seg-pill"
                    layoutId={expanded ? 'seg-pill-full' : 'seg-pill'}
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  />
                )}
                <Icon size={14} style={{ position: 'relative', zIndex: 1 }} />
                <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
              </button>
            ))}
          </div>

          <button
            className="square-button"
            aria-label={expanded ? 'Exit full screen' : 'Full screen map'}
            title={expanded ? 'Exit full screen' : 'Full screen map'}
            onClick={expanded ? exit : enter}
          >
            {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      </div>

      {view === 'map' && (
        <div className="map-options">
          <div className="layout-switch">
            {(['auto', 'free'] as const).map((m) => (
              <button
                key={m}
                className={props.mode === m ? 'selected' : ''}
                onClick={() => props.onMode(m)}
              >
                {props.mode === m && (
                  <motion.span
                    className="seg-pill"
                    layoutId={expanded ? 'mode-pill-full' : 'mode-pill'}
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  />
                )}
                {m === 'auto' ? (
                  <Sparkles size={13} style={{ position: 'relative', zIndex: 1 }} />
                ) : (
                  <Move size={13} style={{ position: 'relative', zIndex: 1 }} />
                )}
                <span style={{ position: 'relative', zIndex: 1 }}>
                  {m === 'auto' ? 'Auto arrange' : 'Free arrange'}
                </span>
              </button>
            ))}
          </div>

          <div className="map-legend" aria-hidden="true">
            <span>
              <i style={{ background: 'var(--pigment-amber)' }} /> Morning / Study
            </span>
            <span>
              <i style={{ background: 'var(--pigment-blue)' }} /> Focus
            </span>
            <span>
              <i style={{ background: 'var(--pigment-green)' }} /> Complete
            </span>
          </div>

          {expanded && (
            <button className="square-button" onClick={exit} autoFocus aria-label="Close full screen">
              <X size={17} />
            </button>
          )}
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={view}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          style={{ display: expanded ? 'flex' : 'block', flexDirection: 'column', flex: 1, minHeight: 0 }}
        >
          {view === 'board' ? (
            <DayBoard
              day={props.day}
              currentId={props.currentId}
              onEdit={props.onEdit}
              onToggle={props.onToggle}
              onAdd={props.onAdd}
            />
          ) : view === 'map' ? (
            <ReactFlowProvider>
              <Canvas key={props.mode + props.day.date + (expanded ? 'full' : '')} {...props} />
            </ReactFlowProvider>
          ) : (
            <div className="compact-list">
              {[...props.day.nodes]
                .sort((a, b) => a.start.localeCompare(b.start))
                .map((n) => {
                  const dur = formatDuration(n.start, n.end);
                  return (
                    <div className="list-row" key={n.id}>
                      <motion.button
                        whileTap={{ scale: 0.85 }}
                        className={'circle-check ' + (n.completed ? 'checked' : '')}
                        onClick={() => props.onToggle(n)}
                      >
                        {n.completed && <Check size={12} strokeWidth={2.8} />}
                      </motion.button>
                      <button className="text-button" onClick={() => props.onEdit(n)}>
                        <strong style={n.completed ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>
                          {n.title}
                        </strong>
                        <small>
                          {clockTime(n.start)} – {clockTime(n.end)}
                          {dur ? ' · ' + dur : ''} · {n.category}
                        </small>
                      </button>
                      <span className="badge">{n.priority}</span>
                      <button className="square-button" onClick={() => props.onEdit(n)} aria-label={'Edit ' + n.title}>
                        <MoreHorizontal size={15} />
                      </button>
                    </div>
                  );
                })}
              {!props.day.nodes.length && (
                <p className="empty">No activities scheduled for this day yet.</p>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="map-footer">
        <span>
          {view === 'map' ? (
            <>
              <Move size={13} />{' '}
              {props.mode === 'free'
                ? 'Drag cards to arrange · Connect handles to branch · Scroll to zoom'
                : 'Drag canvas to pan · Scroll to zoom'}
            </>
          ) : (
            'Click any activity to edit details or reschedule'
          )}
        </span>
        <button onClick={props.onAdd}>
          <Plus size={15} /> Add activity
        </button>
      </div>
    </section>
  );

  return (
    <>
      {!full && content(false)}
      {createPortal(
        <AnimatePresence>
          {full && (
            <motion.div
              className="full-map"
              role="dialog"
              aria-modal="true"
              aria-label="Full screen day map"
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {content(true)}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
