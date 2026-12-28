import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Award, BarChart3, BookOpen, CheckCircle2, Clock3, FolderKanban, HeartPulse, Repeat2, Target, TrendingUp,
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { usePlanner } from '../context/PlannerContext';
import { useZonedNow } from '../lib/hooks';
import { formatMinutes } from '../lib/dates';
import {
  goalCategoryData, proofByMonth, routineConsistencyData, studySeries, subjectStudyData,
  taskCompletionSeries, weeklyOverview,
} from '../lib/analytics';
import { Button, EmptyState, PageHeader, ProgressBar, SectionTitle, StatCard } from '../components/ui';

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
const PIE_COLORS = ['#b98ac9', '#e08aa8', '#8a6cc4', '#7fa98f', '#d9a441', '#6f9bc4', '#d68a6a', '#9a7fc4'];

export default function Analytics() {
  const { state } = usePlanner();
  const { dateKey: today } = useZonedNow();
  const { timezone, weekStartsOn } = state.settings;

  const overview = useMemo(() => weeklyOverview(state, today, timezone, weekStartsOn), [state, today, timezone, weekStartsOn]);
  const taskSeries = useMemo(() => taskCompletionSeries(state, today, timezone, 14), [state, today, timezone]);
  const studyData = useMemo(() => studySeries(state, today, 14), [state, today]);
  const routineSeries = useMemo(() => routineConsistencyData(state, today, 30), [state, today]);
  const subjectData = useMemo(() => subjectStudyData(state), [state]);
  const goalData = useMemo(
    () => goalCategoryData(state).map((d) => ({ ...d, short: d.category.length > 18 ? `${d.category.slice(0, 17)}…` : d.category })),
    [state],
  );
  const proofSeries = useMemo(() => proofByMonth(state, today, 6), [state, today]);

  const tasksDoneTotal = state.tasks.filter((t) => t.done).length;
  const taskSeriesTotal = taskSeries.reduce((sum, d) => sum + d.completed, 0);
  const studySeriesTotal = studyData.reduce((sum, d) => sum + d.minutes, 0);
  const studySeriesSessions = studyData.reduce((sum, d) => sum + d.sessions, 0);
  const studyAllTime = state.studySessions.reduce((sum, s) => sum + s.minutes, 0);
  const subjectTotal = subjectData.reduce((sum, d) => sum + d.value, 0);
  const proofTotal = proofSeries.reduce((sum, d) => sum + d.count, 0);
  const activeGoals = state.goals.filter((g) => g.status === 'active').length;

  return (
    <div>
      <PageHeader
        eyebrow="Gently noticing your patterns"
        title="Progress & Analytics"
        description="Real numbers drawn live from your own planner — no sample data, no guilt. Use them to notice rhythms, not to grade yourself."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Tasks completed this week"
          value={overview.tasksDone}
          hint={`${tasksDoneTotal} completed all-time`}
          icon={<CheckCircle2 size={17} />}
          tone="accent"
        />
        <StatCard
          label="Routine consistency"
          value={overview.routineDue > 0 ? `${overview.routinePercent}%` : '—'}
          hint={overview.routineDue > 0 ? `${overview.routineDone} of ${overview.routineDue} due this week · skips not counted` : 'No routines scheduled this week'}
          icon={<Repeat2 size={17} />}
          tone="sage"
        />
        <StatCard
          label="Study time this week"
          value={formatMinutes(overview.studyMinutes)}
          hint={`${formatMinutes(studyAllTime)} logged all-time`}
          icon={<BookOpen size={17} />}
          tone="gold"
        />
        <StatCard
          label="Average goal progress"
          value={activeGoals > 0 ? `${overview.avgGoal}%` : '—'}
          hint={activeGoals > 0 ? `Across ${activeGoals} active ${activeGoals === 1 ? 'goal' : 'goals'}` : 'No active goals right now'}
          icon={<Target size={17} />}
        />
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Link to="/weekly"><Button variant="soft" size="sm"><TrendingUp size={14} /> Weekly review</Button></Link>
        <Link to="/monthly"><Button variant="soft" size="sm"><BarChart3 size={14} /> Monthly view</Button></Link>
        <Link to="/proof"><Button variant="soft" size="sm"><Award size={14} /> Proof Log</Button></Link>
        <Link to="/daily"><Button variant="ghost" size="sm"><Clock3 size={14} /> Today’s plan</Button></Link>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Tasks completed */}
        <section className="card card-pad">
          <SectionTitle
            title="Tasks completed"
            subtitle="Last 14 days, by the day you ticked them off"
            action={<span className="chip chip-soft">{taskSeriesTotal} in 14 days</span>}
          />
          {taskSeriesTotal === 0 ? (
            <EmptyState
              compact
              icon={CheckCircle2}
              title="Nothing ticked off in the last 14 days"
              description="That’s okay — this chart starts filling the moment you complete your first task. Small steps count."
              action={<Link to="/projects?tab=tasks"><Button variant="soft" size="sm"><FolderKanban size={14} /> Open tasks</Button></Link>}
            />
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={taskSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke={GRID_STROKE} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} interval="preserveStartEnd" minTickGap={14} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS_TICK} width={36} />
                  <Tooltip cursor={{ fill: 'rgba(185, 138, 201, 0.08)' }} contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} />
                  <Bar dataKey="completed" name="Tasks completed" fill="#b98ac9" radius={[6, 6, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Study rhythm */}
        <section className="card card-pad">
          <SectionTitle
            title="Study rhythm"
            subtitle="Minutes logged in the Learning Hub over the last 14 days"
            action={<span className="chip chip-soft">{studySeriesTotal > 0 ? `${formatMinutes(studySeriesTotal)} · ${studySeriesSessions} ${studySeriesSessions === 1 ? 'session' : 'sessions'}` : 'No sessions yet'}</span>}
          />
          {studySeriesTotal === 0 ? (
            <EmptyState
              compact
              icon={BookOpen}
              title="No study sessions in the last 14 days"
              description="Log a session — even ten minutes of French — and your rhythm appears here."
              action={<Link to="/learning?tab=sessions"><Button variant="soft" size="sm"><BookOpen size={14} /> Log a study session</Button></Link>}
            />
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={studyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke={GRID_STROKE} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} interval="preserveStartEnd" minTickGap={14} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS_TICK} width={36} />
                  <Tooltip cursor={{ fill: 'rgba(224, 138, 168, 0.08)' }} contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} />
                  <Bar dataKey="minutes" name="Minutes studied" fill="#e08aa8" radius={[6, 6, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Routine consistency */}
        <section className="card card-pad">
          <SectionTitle
            title="Routine consistency"
            subtitle="Last 30 days · done ÷ (done + missed). Skipped days are never held against you."
            action={<span className="chip chip-soft">{routineSeries.length} active</span>}
          />
          {routineSeries.length === 0 ? (
            <EmptyState
              compact
              icon={Repeat2}
              title="No active routines to measure"
              description="Add a gentle routine and consistency will show up here as a flexible percentage — never a streak you can break."
              action={<Link to="/routines"><Button variant="soft" size="sm"><Repeat2 size={14} /> Go to routines</Button></Link>}
            />
          ) : (
            <>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={routineSeries} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 6" horizontal={false} stroke={GRID_STROKE} />
                    <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={AXIS_TICK} tickFormatter={(v) => `${v}%`} />
                    <YAxis type="category" dataKey="name" width={118} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6d4c82' }} />
                    <Tooltip cursor={{ fill: 'rgba(185, 138, 201, 0.08)' }} contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} />
                    <Bar dataKey="consistency" name="Consistency" unit="%" radius={[0, 6, 6, 0]} maxBarSize={16}>
                      {routineSeries.map((r) => <Cell key={r.id} fill={r.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-2 border-t border-plum-100/70 pt-3">
                {routineSeries.map((r) => (
                  <div key={r.id} className="flex items-center gap-2.5 text-xs">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
                    <span className="min-w-0 flex-1 truncate font-semibold text-plum-700">{r.fullName}</span>
                    <span className="shrink-0 text-plum-400">{r.done} done · {r.skipped} skipped · {r.missed} missed</span>
                    <span className="w-10 shrink-0 text-right font-bold text-ink">{r.consistency}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Study time by subject */}
        <section className="card card-pad">
          <SectionTitle
            title="Where your study time goes"
            subtitle="Total logged minutes by subject, all-time"
            action={<span className="chip chip-soft">{subjectData.length} {subjectData.length === 1 ? 'subject' : 'subjects'}</span>}
          />
          {subjectData.length === 0 ? (
            <EmptyState
              compact
              icon={BookOpen}
              title="No subject-tagged study time yet"
              description="When you log a study session and pick a subject, this donut shows how your learning time is shared."
              action={<Link to="/learning?tab=subjects"><Button variant="soft" size="sm"><BookOpen size={14} /> Browse subjects</Button></Link>}
            />
          ) : (
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <div className="h-[220px] w-full sm:w-1/2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={subjectData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={2} stroke="none">
                      {subjectData.map((entry, index) => <Cell key={entry.id} fill={entry.color || PIE_COLORS[index % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(value) => formatMinutes(Number(value))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full flex-1 space-y-2.5">
                {subjectData.map((s, index) => {
                  const percent = subjectTotal > 0 ? Math.round((s.value / subjectTotal) * 100) : 0;
                  return (
                    <div key={s.id}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-2 font-semibold text-plum-700">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color || PIE_COLORS[index % PIE_COLORS.length] }} />
                          <span className="truncate">{s.name}</span>
                        </span>
                        <span className="shrink-0 text-plum-400">{formatMinutes(s.value)} · {percent}%</span>
                      </div>
                      <ProgressBar value={percent} color={s.color} className="mt-1.5" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Goal progress by category */}
        <section className="card card-pad">
          <SectionTitle
            title="Goal progress by category"
            subtitle="Average progress across active and resting goals"
            action={<span className="chip chip-soft">{goalData.length} {goalData.length === 1 ? 'category' : 'categories'}</span>}
          />
          {goalData.length === 0 ? (
            <EmptyState
              compact
              icon={Target}
              title="No active goals to chart yet"
              description="Create a goal — this year, next year or far beyond — and watch its category average grow as you nudge it forward."
              action={<Link to="/goals?new=1"><Button variant="soft" size="sm"><Target size={14} /> Create a goal</Button></Link>}
            />
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={goalData} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" horizontal={false} stroke={GRID_STROKE} />
                  <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={AXIS_TICK} tickFormatter={(v) => `${v}%`} />
                  <YAxis type="category" dataKey="short" width={124} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6d4c82' }} />
                  <Tooltip cursor={{ fill: 'rgba(138, 108, 196, 0.08)' }} contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} />
                  <Bar dataKey="progress" name="Average progress" unit="%" fill="#8a6cc4" radius={[0, 6, 6, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
              <p className="mt-2 text-[11px] text-plum-400">
                {goalData.map((g) => `${g.category}: ${g.goals} ${g.goals === 1 ? 'goal' : 'goals'}`).join(' · ')}
              </p>
            </div>
          )}
        </section>

        {/* Proof by month */}
        <section className="card card-pad">
          <SectionTitle
            title="Proof collected"
            subtitle="Accomplishments logged over the last 6 months"
            action={<span className="chip chip-soft">{proofTotal} in 6 months</span>}
          />
          {proofTotal === 0 ? (
            <EmptyState
              compact
              icon={Award}
              title="No accomplishments logged recently"
              description="Your Proof Log is a lovely place to keep wins. Add one and this chart will remember it."
              action={<Link to="/proof"><Button variant="soft" size="sm"><Award size={14} /> Open Proof Log</Button></Link>}
            />
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={proofSeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke={GRID_STROKE} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS_TICK} width={36} />
                  <Tooltip cursor={{ fill: 'rgba(217, 164, 65, 0.1)' }} contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} />
                  <Bar dataKey="count" name="Accomplishments" fill="#d9a441" radius={[8, 8, 0, 0]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-plum-100 bg-white/60 px-4 py-3 text-xs leading-relaxed text-plum-500">
        <HeartPulse size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" />
        <p>
          Every chart above is calculated from the entries saved in your planner. Days without data are shown honestly as zero. A quieter week is still part of a life well lived — keep what helps and ignore the rest.
        </p>
      </div>
    </div>
  );
}
