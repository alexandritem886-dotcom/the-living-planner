import { useMemo, useState } from 'react';
import {
  ArrowDownRight, ArrowUpRight, CheckCircle2, CalendarClock, LineChart as LineChartIcon,
  Pencil, Plus, Sparkles, Target, Trash2, TrendingUp,
} from 'lucide-react';
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import { formatMediumDate, lastNDays, makeId, nowIso } from '../lib/dates';
import type { ProgressEntry, ProgressMetric } from '../types';
import { parseAmount } from '../lib/money';
import {
  Button, ColorPicker, ConfirmDialog, EmptyState, Field, Modal, PageHeader, ProgressBar,
  SectionTitle, StatCard,
} from '../components/ui';

const TOOLTIP_STYLE = {
  borderRadius: 16,
  border: '1px solid #eadff0',
  background: '#fffafd',
  fontSize: 12,
  color: '#4a2c5e',
  boxShadow: '0 12px 30px -12px rgba(90, 52, 110, 0.25)',
};
const TOOLTIP_LABEL_STYLE = { color: '#4a2c5e', fontWeight: 600 };
const AXIS_TICK = { fontSize: 11, fill: '#9b7fae' };
const GRID_STROKE = '#efe4f3';

const METRIC_COLORS = ['#b98ac9', '#e08aa8', '#8a6cc4', '#7fa98f', '#d9a441', '#6f9bc4', '#d68a6a', '#9a7fc4'];

const METRIC_TEMPLATES: Array<{ name: string; unit: string; direction: 'increase' | 'decrease'; target?: number; color: string }> = [
  { name: 'Pages read', unit: 'pages', direction: 'increase', target: 20, color: '#b98ac9' },
  { name: 'Words written', unit: 'words', direction: 'increase', target: 500, color: '#e08aa8' },
  { name: 'Exercise', unit: 'minutes', direction: 'increase', target: 30, color: '#7fa98f' },
  { name: 'Sleep', unit: 'hours', direction: 'increase', target: 8, color: '#6f9bc4' },
  { name: 'Screen time', unit: 'hours', direction: 'decrease', target: 3, color: '#d68a6a' },
  { name: 'Savings added', unit: '', direction: 'increase', target: undefined, color: '#d9a441' },
];

function fmtValue(value: number, unit: string): string {
  const num = Number.isFinite(value) ? value : 0;
  const text = num.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return unit ? `${text} ${unit}` : text;
}

function signedDelta(delta: number): string {
  const abs = Math.abs(delta).toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (delta === 0) return 'no change';
  return `${delta > 0 ? '+' : '−'}${abs}`;
}

/** Progress toward a target as a 0-100 percentage, respecting whether lower or higher is better. */
function targetProgress(metric: ProgressMetric, entries: ProgressEntry[]): number | null {
  if (metric.target == null || metric.target <= 0 || entries.length === 0) return null;
  const first = entries[0].value;
  const latest = entries[entries.length - 1].value;
  if (metric.direction === 'increase') {
    return Math.max(0, Math.min(100, Math.round((latest / metric.target) * 100)));
  }
  if (first <= metric.target) return 100;
  if (latest <= metric.target) return 100;
  const span = first - metric.target;
  if (span <= 0) return latest <= metric.target ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round(((first - latest) / span) * 100)));
}

function reachedTarget(metric: ProgressMetric, entries: ProgressEntry[]): boolean {
  if (metric.target == null || entries.length === 0) return false;
  const latest = entries[entries.length - 1].value;
  return metric.direction === 'increase' ? latest >= metric.target : latest <= metric.target;
}

/* ------------------------------- Metric form ------------------------------ */

function MetricForm({
  metric, onDone, onCancel,
}: {
  metric?: ProgressMetric | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { addItem, updateItem } = usePlanner();
  const { toast } = useToast();
  const [name, setName] = useState(metric?.name ?? '');
  const [unit, setUnit] = useState(metric?.unit ?? '');
  const [target, setTarget] = useState(metric?.target != null ? String(metric.target) : '');
  const [direction, setDirection] = useState<'increase' | 'decrease'>(metric?.direction ?? 'increase');
  const [color, setColor] = useState(metric?.color ?? METRIC_COLORS[0]);

  const submit = () => {
    if (!name.trim()) { toast('Give the metric a name.', 'error'); return; }
    let parsedTarget: number | undefined;
    if (target.trim()) {
      const parsed = parseAmount(target);
      if (parsed === null || parsed <= 0) { toast('Target should be a positive number, or leave it blank.', 'error'); return; }
      parsedTarget = parsed;
    }
    const payload = { name: name.trim(), unit: unit.trim(), target: parsedTarget, direction, color };
    if (metric) {
      updateItem('progressMetrics', metric.id, payload);
      toast('Metric updated');
    } else {
      addItem('progressMetrics', { id: makeId('metric'), createdAt: nowIso(), ...payload });
      toast('Metric created — log your first entry whenever you’re ready.');
    }
    onDone();
  };

  return (
    <div className="space-y-4">
      <Field label="What do you want to track?" required>
        <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="e.g. Pages read, Exercise, Practice sessions" autoFocus maxLength={60} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Unit (optional)" hint="Shown after each number, e.g. pages, minutes, km, sessions.">
          <input value={unit} onChange={(e) => setUnit(e.target.value)} className="input" placeholder="pages" maxLength={20} />
        </Field>
        <Field label="Target per entry (optional)" hint="Leave blank to simply watch the trend.">
          <input type="number" min={0} step="any" value={target} onChange={(e) => setTarget(e.target.value)} className="input" placeholder="e.g. 20" />
        </Field>
      </div>
      <Field label="Which direction feels like progress?">
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setDirection('increase')}
            aria-pressed={direction === 'increase'}
            className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-sm font-semibold transition ${direction === 'increase' ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-plum-100 bg-white/60 text-plum-500 hover:border-plum-300'}`}
          >
            <ArrowUpRight size={16} /> Higher is better
          </button>
          <button
            type="button"
            onClick={() => setDirection('decrease')}
            aria-pressed={direction === 'decrease'}
            className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-sm font-semibold transition ${direction === 'decrease' ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-plum-100 bg-white/60 text-plum-500 hover:border-plum-300'}`}
          >
            <ArrowDownRight size={16} /> Lower is better
          </button>
        </div>
      </Field>
      <div>
        <p className="label">Colour</p>
        <ColorPicker value={color} onChange={setColor} colors={METRIC_COLORS} />
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button onClick={submit}>{metric ? 'Save changes' : 'Create metric'}</Button>
      </div>
    </div>
  );
}

/* ------------------------------- Entry form ------------------------------- */

function EntryForm({
  entry, defaultMetricId, defaultDate, metrics, onDone, onCancel,
}: {
  entry?: ProgressEntry | null;
  defaultMetricId?: string;
  defaultDate: string;
  metrics: ProgressMetric[];
  onDone: () => void;
  onCancel: () => void;
}) {
  const { addItem, updateItem } = usePlanner();
  const { toast } = useToast();
  const [metricId, setMetricId] = useState(entry?.metricId ?? defaultMetricId ?? metrics[0]?.id ?? '');
  const [date, setDate] = useState(entry?.date ?? defaultDate);
  const [value, setValue] = useState(entry ? String(entry.value) : '');
  const [note, setNote] = useState(entry?.note ?? '');
  const metric = metrics.find((m) => m.id === metricId);

  const submit = () => {
    if (!metricId) { toast('Choose a metric first.', 'error'); return; }
    const parsed = parseAmount(value);
    if (parsed === null) { toast('Enter a number of 0 or more.', 'error'); return; }
    if (!date) { toast('Choose a date.', 'error'); return; }
    const payload = { metricId, date, value: parsed, note: note.trim() || undefined };
    if (entry) {
      updateItem('progressEntries', entry.id, payload);
      toast('Entry updated');
    } else {
      addItem('progressEntries', { id: makeId('entry'), createdAt: nowIso(), ...payload });
      toast('Progress logged — lovely.');
    }
    onDone();
  };

  return (
    <div className="space-y-4">
      <Field label="Metric" required>
        <select value={metricId} onChange={(e) => setMetricId(e.target.value)} className="input">
          {metrics.map((m) => <option key={m.id} value={m.id}>{m.name}{m.unit ? ` (${m.unit})` : ''}</option>)}
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={metric?.unit ? `Value (${metric.unit})` : 'Value'} required>
          <input type="number" min={0} step="any" value={value} onChange={(e) => setValue(e.target.value)} className="input" placeholder="0" autoFocus />
        </Field>
        <Field label="Date" required>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </Field>
      </div>
      <Field label="Note (optional)">
        <input value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="Anything worth remembering about this entry" maxLength={160} />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button onClick={submit}>{entry ? 'Save changes' : 'Log entry'}</Button>
      </div>
    </div>
  );
}

/* ---------------------------------- Page ---------------------------------- */

export default function Progress() {
  const { state, update, addItem } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today, now } = useZonedNow();

  const metrics = state.progressMetrics;
  const entries = state.progressEntries;

  const [metricForm, setMetricForm] = useState<{ open: boolean; metric?: ProgressMetric | null }>({ open: false });
  const [entryForm, setEntryForm] = useState<{ open: boolean; entry?: ProgressEntry | null; metricId?: string }>({ open: false });
  const [metricDelete, setMetricDelete] = useState<ProgressMetric | null>(null);
  const [entryDelete, setEntryDelete] = useState<ProgressEntry | null>(null);

  const entriesByMetric = useMemo(() => {
    const map = new Map<string, ProgressEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.metricId) ?? [];
      list.push(entry);
      map.set(entry.metricId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)));
    }
    return map;
  }, [entries]);

  const weekDates = useMemo(() => new Set(lastNDays(today, 7)), [today]);
  const loggedThisWeek = entries.filter((entry) => weekDates.has(entry.date)).length;
  const reachedCount = metrics.filter((m) => reachedTarget(m, entriesByMetric.get(m.id) ?? [])).length;

  const quickStart = (template: typeof METRIC_TEMPLATES[number]) => {
    const existing = metrics.find((m) => m.name.toLowerCase() === template.name.toLowerCase());
    if (existing) { toast(`You already track “${existing.name}”.`, 'info'); return; }
    addItem('progressMetrics', {
      id: makeId('metric'), createdAt: nowIso(),
      name: template.name, unit: template.unit, target: template.target, direction: template.direction, color: template.color,
    });
    toast(`“${template.name}” added — log your first entry whenever you like.`, 'success');
  };

  const confirmDeleteMetric = () => {
    if (!metricDelete) return;
    const id = metricDelete.id;
    update((prev) => ({
      progressMetrics: prev.progressMetrics.filter((m) => m.id !== id),
      progressEntries: prev.progressEntries.filter((e) => e.metricId !== id),
    }));
    toast('Metric and its entries removed.', 'info');
  };

  const confirmDeleteEntry = () => {
    if (!entryDelete) return;
    const id = entryDelete.id;
    update((prev) => ({ progressEntries: prev.progressEntries.filter((e) => e.id !== id) }));
    toast('Entry removed.', 'info');
  };

  const openLogEntry = (metricId?: string) => {
    if (metrics.length === 0) { toast('Create a metric first, then log progress against it.', 'info'); setMetricForm({ open: true, metric: null }); return; }
    setEntryForm({ open: true, entry: null, metricId });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Small steps, made visible"
        title="Progress Tracker"
        description="Create your own metrics and log them over time — pages read, practice minutes, savings, sleep, anything. Gentle charts show the trend; nothing is graded and no streak is ever broken."
        actions={
          <>
            <Button variant="soft" onClick={() => setMetricForm({ open: true, metric: null })}><Plus size={16} /> New metric</Button>
            <Button onClick={() => openLogEntry()}><LineChartIcon size={16} /> Log progress</Button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Metrics tracked" value={metrics.length} hint={metrics.length === 0 ? 'Add one to begin' : 'Your own measures'} icon={<TrendingUp size={17} />} tone="accent" />
        <StatCard label="Entries logged" value={entries.length} hint="All-time, across every metric" icon={<LineChartIcon size={17} />} tone="lilac" />
        <StatCard label="Logged this week" value={loggedThisWeek} hint="Last 7 days" icon={<CalendarClock size={17} />} tone="rose" />
        <StatCard label="Targets reached" value={reachedCount} hint={metrics.length === 0 ? 'Set a target on a metric' : `Of ${metrics.length} metric${metrics.length === 1 ? '' : 's'}`} icon={<Target size={17} />} tone="sage" />
      </div>

      {metrics.length === 0 ? (
        <div className="card card-pad">
          <EmptyState
            icon={TrendingUp}
            title="Start with one thing you care about"
            description="Pick a ready-made metric below or create your own. Log a value whenever you think of it — daily, weekly, or only when something changes."
            action={<Button onClick={() => setMetricForm({ open: true, metric: null })}><Plus size={15} /> Create your first metric</Button>}
          />
          <div className="mx-auto mt-6 max-w-3xl">
            <p className="mb-2.5 text-center text-xs font-semibold uppercase tracking-wider text-plum-400">Or quick-start with a common metric</p>
            <div className="flex flex-wrap justify-center gap-2">
              {METRIC_TEMPLATES.map((template) => (
                <button
                  key={template.name}
                  type="button"
                  onClick={() => quickStart(template)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-plum-200 bg-white/70 px-3 py-1.5 text-xs font-semibold text-plum-600 transition hover:-translate-y-0.5 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: template.color }} />
                  {template.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {metrics.map((metric) => {
            const list = entriesByMetric.get(metric.id) ?? [];
            const latest = list[list.length - 1];
            const previous = list[list.length - 2];
            const delta = latest && previous ? latest.value - previous.value : null;
            const positiveDelta = delta != null && (metric.direction === 'increase' ? delta >= 0 : delta <= 0);
            const pct = targetProgress(metric, list);
            const reached = reachedTarget(metric, list);
            const chartData = list.slice(-14).map((entry) => ({
              date: entry.date,
              label: formatMediumDate(entry.date).replace(/,.*/, ''),
              value: entry.value,
            }));
            const recent = [...list].reverse().slice(0, 5);
            const gradientId = `progress-${metric.id}`;

            return (
              <section key={metric.id} className="card card-pad min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: metric.color }} />
                    <div className="min-w-0">
                      <h2 className="break-words font-display text-2xl font-semibold leading-tight text-ink">{metric.name}</h2>
                      <p className="mt-0.5 text-xs text-plum-400">
                        {metric.unit ? `Measured in ${metric.unit} · ` : ''}
                        {metric.direction === 'increase' ? 'Higher is better' : 'Lower is better'}
                        {metric.target != null ? ` · Target ${fmtValue(metric.target, metric.unit)}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button type="button" onClick={() => setMetricForm({ open: true, metric })} className="icon-btn h-8 w-8" aria-label={`Edit metric ${metric.name}`} title="Edit metric">
                      <Pencil size={14} />
                    </button>
                    <button type="button" onClick={() => setMetricDelete(metric)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete metric ${metric.name}`} title="Delete metric">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="stat-label">Latest</p>
                    <p className="mt-1 font-display text-3xl font-semibold leading-none text-ink">
                      {latest ? fmtValue(latest.value, metric.unit) : '—'}
                    </p>
                    <p className="mt-1.5 text-xs text-plum-400">
                      {latest ? `Logged ${formatMediumDate(latest.date)}` : 'No entries yet'}
                      {delta != null && (
                        <span className={`ml-1.5 inline-flex items-center gap-0.5 font-semibold ${delta === 0 ? 'text-plum-400' : positiveDelta ? 'text-emerald-600' : 'text-plum-500'}`}>
                          {delta > 0 ? <ArrowUpRight size={12} /> : delta < 0 ? <ArrowDownRight size={12} /> : null}
                          {signedDelta(delta)} vs previous
                        </span>
                      )}
                    </p>
                  </div>
                  <Button size="sm" variant="soft" onClick={() => openLogEntry(metric.id)}><Plus size={14} /> Log entry</Button>
                </div>

                {pct != null && (
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-plum-600">Progress toward target</span>
                      <span className={`inline-flex items-center gap-1 font-bold ${reached ? 'text-emerald-600' : 'text-plum-500'}`}>
                        {reached && <CheckCircle2 size={13} />} {reached ? 'Target reached' : `${pct}%`}
                      </span>
                    </div>
                    <ProgressBar value={pct} color={metric.color} />
                  </div>
                )}

                <div className="mt-4 h-[170px] w-full">
                  {chartData.length >= 2 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                        <defs>
                          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={metric.color} stopOpacity={0.35} />
                            <stop offset="100%" stopColor={metric.color} stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 6" vertical={false} stroke={GRID_STROKE} />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} interval="preserveStartEnd" minTickGap={16} />
                        <YAxis allowDecimals tickLine={false} axisLine={false} tick={AXIS_TICK} width={42} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(value) => [fmtValue(Number(value), metric.unit), metric.name]} />
                        <Area type="monotone" dataKey="value" stroke={metric.color} strokeWidth={2.2} fill={`url(#${gradientId})`} dot={{ r: 3, fill: metric.color, strokeWidth: 0 }} activeDot={{ r: 5 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-plum-200/80 bg-white/40 px-4 text-center">
                      <Sparkles size={18} className="text-[var(--accent)]" />
                      <p className="mt-2 text-xs leading-relaxed text-plum-500">
                        {chartData.length === 0 ? 'Log a value and your trend line will start here.' : 'Log one more entry and a gentle trend line appears here.'}
                      </p>
                    </div>
                  )}
                </div>

                {recent.length > 0 && (
                  <div className="mt-4 border-t border-plum-100/70 pt-3">
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-plum-400">Recent entries</p>
                    <ul className="space-y-1">
                      {recent.map((entry) => (
                        <li key={entry.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-xs hover:bg-plum-50/50">
                          <span className="w-[86px] shrink-0 font-medium text-plum-400">{formatMediumDate(entry.date).replace(/, \d{4}$/, '')}</span>
                          <span className="shrink-0 font-bold text-ink">{fmtValue(entry.value, metric.unit)}</span>
                          {entry.note && <span className="min-w-0 flex-1 truncate text-plum-400">{entry.note}</span>}
                          <span className="ml-auto flex shrink-0 items-center gap-0.5">
                            <button type="button" onClick={() => setEntryForm({ open: true, entry })} className="icon-btn h-7 w-7" aria-label={`Edit entry from ${entry.date}`} title="Edit entry">
                              <Pencil size={12} />
                            </button>
                            <button type="button" onClick={() => setEntryDelete(entry)} className="icon-btn h-7 w-7 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete entry from ${entry.date}`} title="Delete entry">
                              <Trash2 size={12} />
                            </button>
                          </span>
                        </li>
                      ))}
                    </ul>
                    {list.length > recent.length && (
                      <p className="mt-1 px-2 text-[11px] text-plum-400">+{list.length - recent.length} earlier {list.length - recent.length === 1 ? 'entry' : 'entries'} in the chart</p>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {metrics.length > 0 && (
        <section className="card card-pad mt-5 min-w-0">
          <SectionTitle title="A gentle note on tracking" subtitle="Numbers here are for noticing patterns, not for judging days." />
          <p className="text-sm leading-relaxed text-plum-500">
            Log when you remember. Gaps are fine — the chart simply connects the points you chose to record. If a metric stops
            being useful, edit it or delete it; your other entries stay exactly as they are. Everything is stored locally and
            included in your backups and optional cloud sync.
          </p>
        </section>
      )}

      <Modal
        open={metricForm.open}
        onClose={() => setMetricForm({ open: false, metric: null })}
        title={metricForm.metric ? 'Edit metric' : 'New metric'}
        subtitle={metricForm.metric ? undefined : 'What would you like to notice over time?'}
        size="md"
      >
        <MetricForm
          metric={metricForm.metric}
          onDone={() => setMetricForm({ open: false, metric: null })}
          onCancel={() => setMetricForm({ open: false, metric: null })}
        />
      </Modal>

      <Modal
        open={entryForm.open}
        onClose={() => setEntryForm({ open: false, entry: null })}
        title={entryForm.entry ? 'Edit entry' : 'Log progress'}
        subtitle={entryForm.entry ? undefined : 'One number is enough — no explanation needed.'}
        size="md"
      >
        {entryForm.open && (
          <EntryForm
            entry={entryForm.entry}
            defaultMetricId={entryForm.metricId}
            defaultDate={today}
            metrics={metrics}
            onDone={() => setEntryForm({ open: false, entry: null })}
            onCancel={() => setEntryForm({ open: false, entry: null })}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(metricDelete)}
        onClose={() => setMetricDelete(null)}
        onConfirm={confirmDeleteMetric}
        title="Delete this metric?"
        description={metricDelete
          ? `“${metricDelete.name}” and its ${entries.filter((e) => e.metricId === metricDelete.id).length} logged ${entries.filter((e) => e.metricId === metricDelete.id).length === 1 ? 'entry' : 'entries'} will be removed permanently.`
          : ''}
        confirmLabel="Delete metric"
        danger
      />

      <ConfirmDialog
        open={Boolean(entryDelete)}
        onClose={() => setEntryDelete(null)}
        onConfirm={confirmDeleteEntry}
        title="Delete this entry?"
        description={entryDelete ? `The entry from ${formatMediumDate(entryDelete.date)} (${entryDelete.value}) will be removed permanently.` : ''}
        confirmLabel="Delete entry"
        danger
      />
    </div>
  );
}
