import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronUp, Clock3, Cloud, CloudOff, Database, Download, Eye, LayoutGrid,
  Lock, LogOut, Mail, Moon, Palette, RefreshCw, RotateCcw, ShieldCheck, Smartphone, Sparkles, Sun, TriangleAlert,
  Upload, User, Wifi, WifiOff,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useSync, type SyncStatus } from '../context/SyncContext';
import { usePwa } from '../context/PwaContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import {
  TIMEZONES, formatMediumDate, formatTime12, isValidTimezone, parseTime,
} from '../lib/dates';
import { THEMES, THEME_MAP, autoThemeForDate, resolveTheme, type DailyTheme } from '../data/themes';
import {
  DEFAULT_WIDGET_ORDER, WIDGET_META, WEEKDAY_OPTIONS,
} from '../data/constants';
import { normalizeDashboardPrefs } from '../lib/state';
import { applyFieldPack, hasPlannerData } from '../lib/fieldPacks';
import type { FieldPack } from '../data/fieldPacks';
import {
  backupSummary, downloadBackup, parseBackup, type BackupFile,
} from '../lib/backup';
import {
  Button, ConfirmDialog, Field, PageHeader, SectionTitle, ThemeIcon,
} from '../components/ui';
import { FieldPackGallery } from '../components/FieldPackGrid';
import type { DashboardPrefs, WidgetId } from '../types';

type TabId = 'profile' | 'schedule' | 'themes' | 'dashboard' | 'data' | 'app' | 'cloud';

const TABS: Array<{ id: TabId; label: string; icon: typeof User }> = [
  { id: 'profile', label: 'Profile & Time', icon: User },
  { id: 'schedule', label: 'Daily Rhythm', icon: Clock3 },
  { id: 'themes', label: 'Daily Themes', icon: Palette },
  { id: 'dashboard', label: 'Dashboard Widgets', icon: LayoutGrid },
  { id: 'data', label: 'Backup & Data', icon: Database },
  { id: 'app', label: 'App & Offline', icon: Smartphone },
  { id: 'cloud', label: 'Cloud Sync', icon: Cloud },
];

function formatWhen(iso?: string | null): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/* ------------------------------- Profile tab ------------------------------ */

function ProfileTab() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const { now } = useZonedNow();
  const settings = state.settings;
  const [name, setName] = useState(settings.name);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [weekStartsOn, setWeekStartsOn] = useState<0 | 1>(settings.weekStartsOn);

  const deviceTz = useMemo(() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
  }, []);
  const tzOptions = useMemo(
    () => Array.from(new Set([...TIMEZONES, settings.timezone, timezone, deviceTz].filter((tz) => tz && isValidTimezone(tz)))),
    [settings.timezone, timezone, deviceTz],
  );

  const localPreview = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-US', {
        timeZone: timezone, weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
      }).format(now);
    } catch {
      return '';
    }
  }, [timezone, now]);

  const dirty = name.trim() !== settings.name || timezone !== settings.timezone || weekStartsOn !== settings.weekStartsOn;

  const applyPack = (pack: FieldPack) => {
    const prev = state;
    const next = applyFieldPack(prev, pack.id, { replace: !hasPlannerData(prev) });
    update(() => ({ disciplines: next.disciplines, settings: next.settings }));
    const added = next.disciplines.length - prev.disciplines.length;
    if (!hasPlannerData(prev)) {
      toast(`${pack.name} applied — its starter areas are now in your Atlas, fully editable.`, 'success');
    } else if (added > 0) {
      toast(`Added ${added} missing area${added === 1 ? '' : 's'} from ${pack.name} — nothing was removed.`, 'success');
    } else {
      toast(`${pack.name} is now your field — every area from it is already in your Atlas.`, 'info');
    }
  };

  const save = () => {
    if (!isValidTimezone(timezone)) { toast('Please choose a valid timezone.', 'error'); return; }
    update((prev) => ({
      settings: { ...prev.settings, name: name.trim(), timezone, weekStartsOn },
    }));
    toast('Profile saved');
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card card-pad space-y-4">
          <SectionTitle title="Who is planning?" subtitle="A name for the greeting — whatever feels friendly to you." />
        <Field label="Preferred name" hint="Leave blank if you’d rather not be addressed by name.">
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="e.g. Ada" maxLength={40} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Timezone" hint="Used for “today”, greetings, reminders and the daily theme.">
            <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="input">
              {tzOptions.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </select>
          </Field>
          <Field label="Week begins on" hint="Sets weekly focus, weekly reviews and calendar grids.">
            <select value={weekStartsOn} onChange={(e) => setWeekStartsOn((Number(e.target.value) === 0 ? 0 : 1) as 0 | 1)} className="input">
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
            </select>
          </Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-plum-100/70 pt-4">
          <p className="text-xs text-plum-400">Changes apply across the dashboard, calendar, reminders and weekly reviews.</p>
          <div className="flex flex-wrap gap-2">
            {timezone !== deviceTz && isValidTimezone(deviceTz) && (
              <Button variant="ghost" size="sm" onClick={() => setTimezone(deviceTz)}><Clock3 size={14} /> Use device timezone ({deviceTz})</Button>
            )}
            <Button onClick={save} disabled={!dirty}><Check size={15} /> {dirty ? 'Save changes' : 'Saved'}</Button>
          </div>
        </div>
      </section>

      <aside className="space-y-5">
        <section className="hero-panel relative overflow-hidden rounded-[30px] border border-white/80 p-5 shadow-soft">
          <p className="eyebrow">Local time right now</p>
          <p className="mt-2 font-display text-2xl font-semibold leading-tight text-[var(--theme-ink)]">{localPreview || '—'}</p>
          <p className="mt-2 text-sm text-plum-600">{timezone}</p>
          {timezone !== settings.timezone && (
            <p className="mt-2 inline-flex items-center rounded-full bg-white/70 px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)]">Previewing — press Save to apply</p>
          )}
        </section>
        <section className="card card-pad text-sm leading-relaxed text-plum-600">
          <p className="flex items-center gap-2 font-semibold text-ink"><ShieldCheck size={16} className="text-[var(--accent)]" /> Private by default</p>
          <p className="mt-2">Your planner is stored in this browser’s local storage first. Nothing is sent anywhere unless you choose to connect your own Supabase project in Cloud Sync.</p>
          <p className="mt-2">Your initial timezone is <span className="font-semibold text-plum-700">Africa/Lagos</span>; change it above whenever you travel or relocate.</p>
        </section>
        </aside>
      </div>

      <section className="card card-pad">
        <SectionTitle
          title="Field & starter packs"
          subtitle="Shape your Atlas starter areas around your field — or mix and match several."
        />
        <FieldPackGallery currentPackId={settings.fieldPackId} onApply={applyPack} />
        <p className="mt-3 text-xs leading-relaxed text-plum-400">
          Adding a pack never deletes or renames existing areas — it only adds any areas from that pack that are missing from your
          Atlas. On a brand-new planner with no data yet, picking a pack sets its starter areas instead. Everything stays editable,
          and the original nine areas (University, Diplomacy, French, Mandarin, IT, Public Speaking, Income / Financial, Omniversity,
          Personal Life) remain available in the University &amp; Study pack.
        </p>
      </section>
    </div>
  );
}

/* ------------------------------- Schedule tab ----------------------------- */

const SCHEDULE_DEFAULTS = {
  wakeTime: '05:30',
  sleepTime: '21:30',
  bufferStart: '07:30',
  bufferEnd: '18:30',
  bufferDays: [1, 2, 3, 4, 5],
};

function ScheduleTab() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const settings = state.settings;
  const [wakeTime, setWakeTime] = useState(settings.wakeTime);
  const [sleepTime, setSleepTime] = useState(settings.sleepTime);
  const [bufferStart, setBufferStart] = useState(settings.bufferStart);
  const [bufferEnd, setBufferEnd] = useState(settings.bufferEnd);
  const [bufferDays, setBufferDays] = useState<number[]>(settings.bufferDays);

  const dirty = wakeTime !== settings.wakeTime
    || sleepTime !== settings.sleepTime
    || bufferStart !== settings.bufferStart
    || bufferEnd !== settings.bufferEnd
    || [...bufferDays].sort().join(',') !== [...settings.bufferDays].sort().join(',');

  const toggleDay = (day: number) => {
    setBufferDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)));
  };

  const save = () => {
    if (wakeTime === sleepTime) { toast('Wake time and sleep time should be different.', 'error'); return; }
    if (parseTime(bufferEnd)! <= parseTime(bufferStart)!) {
      toast('The buffer window should end after it starts.', 'error'); return;
    }
    update((prev) => ({
      settings: {
        ...prev.settings,
        wakeTime, sleepTime, bufferStart, bufferEnd,
        bufferDays: [...bufferDays].sort((a, b) => a - b),
      },
    }));
    toast('Daily rhythm saved');
  };

  const resetSuggested = () => {
    setWakeTime(SCHEDULE_DEFAULTS.wakeTime);
    setSleepTime(SCHEDULE_DEFAULTS.sleepTime);
    setBufferStart(SCHEDULE_DEFAULTS.bufferStart);
    setBufferEnd(SCHEDULE_DEFAULTS.bufferEnd);
    setBufferDays(SCHEDULE_DEFAULTS.bufferDays);
    toast('Suggested defaults loaded — press Save changes to apply them.', 'info');
  };

  const wakeM = parseTime(wakeTime);
  const sleepM = parseTime(sleepTime);
  const bsM = parseTime(bufferStart);
  const beM = parseTime(bufferEnd);
  const bufferValid = bsM !== null && beM !== null && beM > bsM;
  const activeDays = WEEKDAY_OPTIONS.filter((d) => bufferDays.includes(d.value)).map((d) => d.label);

  return (
    <div className="space-y-5">
      <section className="card card-pad">
        <SectionTitle
          title="Your default day shape"
          subtitle="Gentle defaults for your Daily Planner — completely optional and never forced."
          action={<Button variant="soft" size="sm" onClick={resetSuggested}><RotateCcw size={14} /> Suggested defaults</Button>}
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Wake time">
            <input type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} className="input" />
          </Field>
          <Field label="Sleep time">
            <input type="time" value={sleepTime} onChange={(e) => setSleepTime(e.target.value)} className="input" />
          </Field>
          <Field label="Day buffer starts">
            <input type="time" value={bufferStart} onChange={(e) => setBufferStart(e.target.value)} className="input" />
          </Field>
          <Field label="Day buffer ends">
            <input type="time" value={bufferEnd} onChange={(e) => setBufferEnd(e.target.value)} className="input" />
          </Field>
        </div>
        <div className="mt-4">
          <p className="label">Buffer days</p>
          <div className="flex flex-wrap gap-2">
            {WEEKDAY_OPTIONS.map((day) => {
              const on = bufferDays.includes(day.value);
              return (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => toggleDay(day.value)}
                  aria-pressed={on}
                  className={`min-w-[52px] rounded-full border px-3 py-1.5 text-xs font-bold transition ${on ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-plum-200 bg-white/60 text-plum-400 hover:border-plum-300'}`}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-plum-400">Tick the days you usually have classes, work or daytime commitments. Untick all for a fully open week.</p>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-plum-100/70 pt-4">
          <p className="text-xs text-plum-400">The buffer is shown as a soft guide only — you can still schedule anything you like inside or outside it.</p>
          <Button onClick={save} disabled={!dirty}><Check size={15} /> {dirty ? 'Save changes' : 'Saved'}</Button>
        </div>
      </section>

      <section className="card card-pad">
        <SectionTitle title="A day at a glance" subtitle="How your default rhythm sits across a 24-hour day." />
        <div className="relative h-14 overflow-hidden rounded-2xl border border-plum-100 bg-gradient-to-r from-plum-50 via-white to-lilac-50">
          {bufferValid && bsM !== null && beM !== null && (
            <div
              className="absolute inset-y-0 bg-[var(--accent-soft)]"
              style={{ left: `${(bsM / 1440) * 100}%`, width: `${((beM - bsM) / 1440) * 100}%` }}
            />
          )}
          {wakeM !== null && (
            <div className="absolute inset-y-0 w-[3px] bg-amber-400" style={{ left: `${(wakeM / 1440) * 100}%` }} title={`Wake ${formatTime12(wakeTime)}`} />
          )}
          {sleepM !== null && (
            <div className="absolute inset-y-0 w-[3px] bg-indigo-400" style={{ left: `${(sleepM / 1440) * 100}%` }} title={`Sleep ${formatTime12(sleepTime)}`} />
          )}
        </div>
        <div className="mt-1.5 flex justify-between px-0.5 text-[10px] font-semibold text-plum-400">
          <span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="chip chip-soft"><span className="h-2 w-2 rounded-full bg-amber-400" /> Wake · {formatTime12(wakeTime)}</span>
          <span className="chip chip-soft"><span className="h-2 w-2 rounded-full bg-indigo-400" /> Sleep · {formatTime12(sleepTime)}</span>
          <span className="chip chip-accent">Buffer · {formatTime12(bufferStart)} – {formatTime12(bufferEnd)}{activeDays.length > 0 ? ` · ${activeDays.join(', ')}` : ' · no days selected'}</span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-plum-500">
          {sleepM !== null && wakeM !== null && sleepM > wakeM
            ? `Your default waking window is about ${Math.round((sleepM - wakeM) / 60 * 10) / 10} hours, from ${formatTime12(wakeTime)} to ${formatTime12(sleepTime)}.`
            : `Your day runs from ${formatTime12(wakeTime)} until ${formatTime12(sleepTime)} — adjust either time above to match your real life.`}
          {' '}Weekends and evenings stay open unless you add something yourself.
        </p>
      </section>
    </div>
  );
}

/* -------------------------------- Themes tab ------------------------------ */

function ThemesTab() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const settings = state.settings;
  const autoTheme = autoThemeForDate(today);
  const activeTheme = resolveTheme(settings, today);
  const [previewId, setPreviewId] = useState(activeTheme.id);
  const preview: DailyTheme = THEME_MAP[previewId] ?? activeTheme;

  const setMode = (mode: 'auto' | 'manual') => {
    if (mode === 'auto') {
      update((prev) => ({ settings: { ...prev.settings, themeMode: 'auto' } }));
      setPreviewId(autoTheme.id);
      toast(`Automatic mode on — today’s theme is ${autoTheme.name}`, 'info');
    } else {
      update((prev) => ({ settings: { ...prev.settings, themeMode: 'manual' } }));
      setPreviewId(settings.manualThemeId);
      toast('Manual mode on — your chosen theme stays put.', 'info');
    }
  };

  const useTheme = (theme: DailyTheme) => {
    update((prev) => ({ settings: { ...prev.settings, themeMode: 'manual', manualThemeId: theme.id } }));
    setPreviewId(theme.id);
    toast(`“${theme.name}” is now your steady theme`);
  };

  const previewInUse = settings.themeMode === 'manual' ? settings.manualThemeId === preview.id : autoTheme.id === preview.id;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section
          className="relative overflow-hidden rounded-[30px] border border-white/80 p-6 shadow-lift sm:p-7"
          style={{ background: `linear-gradient(135deg, ${preview.palette.heroFrom}, ${preview.palette.heroTo})`, color: preview.palette.ink }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/65 px-3 py-1 text-[11px] font-bold uppercase tracking-wider backdrop-blur">
              <Eye size={12} /> {previewInUse ? 'Theme in use' : 'Preview'}
            </span>
            <span className="rounded-full border border-white/60 bg-white/50 px-3 py-1 text-[11px] font-semibold backdrop-blur">{formatMediumDate(today)}</span>
          </div>
          <div className="mt-6 flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/65" style={{ color: preview.palette.accent }}>
              <ThemeIcon name={preview.icon} size={24} />
            </span>
            <div>
              <h2 className="font-display text-3xl font-semibold leading-none">{preview.name}</h2>
              <p className="mt-1 text-sm font-medium opacity-80">{preview.essence}</p>
            </div>
          </div>
          <p className="mt-5 font-display text-[22px] font-medium leading-snug sm:text-[25px]">“{preview.message}”</p>
          <p className="mt-4 text-sm leading-relaxed opacity-80"><span className="font-bold">Reflection prompt:</span> {preview.prompt}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => useTheme(preview)}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-105"
              style={{ background: preview.palette.accent }}
            >
              <Check size={15} /> {settings.themeMode === 'manual' && settings.manualThemeId === preview.id ? 'Your current theme' : `Use ${preview.name} all the time`}
            </button>
            {preview.id !== autoTheme.id && (
              <button
                type="button"
                onClick={() => setPreviewId(autoTheme.id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-4 py-2 text-sm font-semibold backdrop-blur transition hover:bg-white/80"
              >
                <Sparkles size={15} /> Preview today’s automatic theme
              </button>
            )}
          </div>
        </section>

        <section className="card card-pad space-y-4">
          <SectionTitle title="How themes change" subtitle="A palette of 21 designs for your planner." />
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('auto')}
              aria-pressed={settings.themeMode === 'auto'}
              className={`rounded-2xl border p-3.5 text-left transition ${settings.themeMode === 'auto' ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-plum-100 bg-white/60 hover:border-plum-300'}`}
            >
              <span className="flex items-center gap-2 text-sm font-bold text-ink"><Sun size={15} className="text-[var(--accent)]" /> Automatic</span>
              <span className="mt-1.5 block text-xs leading-relaxed text-plum-500">Each local calendar date reveals that day’s theme. The rotation repeats gently through every year — nothing is tied to 2027.</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              aria-pressed={settings.themeMode === 'manual'}
              className={`rounded-2xl border p-3.5 text-left transition ${settings.themeMode === 'manual' ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-plum-100 bg-white/60 hover:border-plum-300'}`}
            >
              <span className="flex items-center gap-2 text-sm font-bold text-ink"><Moon size={15} className="text-[var(--accent)]" /> Manual</span>
              <span className="mt-1.5 block text-xs leading-relaxed text-plum-500">Pick one theme you love and keep it every day until you feel like changing it.</span>
            </button>
          </div>
          <dl className="space-y-2.5 rounded-2xl bg-plum-50/70 px-4 py-3.5 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-plum-500">Mode</dt>
              <dd className="font-semibold text-ink">{settings.themeMode === 'auto' ? 'Automatic by date' : 'Manual choice'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-plum-500">Today’s automatic theme</dt>
              <dd className="flex items-center gap-1.5 font-semibold text-ink"><ThemeIcon name={autoTheme.icon} size={14} className="text-[var(--accent)]" /> {autoTheme.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-plum-500">Theme currently shown</dt>
              <dd className="flex items-center gap-1.5 font-semibold text-ink"><ThemeIcon name={activeTheme.icon} size={14} className="text-[var(--accent)]" /> {activeTheme.name}</dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-plum-400">
            Selecting a card below previews it above. Press a “Use …” button to apply it, or switch back to Automatic at any time — your manual favourite is remembered for later.
          </p>
        </section>
      </div>

      <section>
        <SectionTitle
          title="Theme gallery"
          subtitle="21 hand-mixed palettes — pastel, botanical, celestial and journal-inspired."
          action={<span className="chip chip-soft">{THEMES.length} themes</span>}
        />
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {THEMES.map((theme) => {
            const isPreview = previewId === theme.id;
            const isActive = activeTheme.id === theme.id;
            const isAutoToday = autoTheme.id === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => setPreviewId(theme.id)}
                aria-pressed={isPreview}
                className={`group relative overflow-hidden rounded-[26px] border p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-lift ${isPreview ? 'border-[var(--accent)] shadow-lift ring-2 ring-[var(--accent)]/25' : 'border-white/80 shadow-soft'}`}
                style={{ background: `linear-gradient(150deg, ${theme.palette.heroFrom}, ${theme.palette.heroTo})`, color: theme.palette.ink }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/65" style={{ color: theme.palette.accent }}>
                    <ThemeIcon name={theme.icon} size={20} />
                  </span>
                  <div className="flex flex-wrap justify-end gap-1">
                    {isActive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold" style={{ color: theme.palette.accent }}>
                        <Check size={11} /> {settings.themeMode === 'auto' ? 'Today' : 'In use'}
                      </span>
                    )}
                    {!isActive && isAutoToday && (
                      <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold" style={{ color: theme.palette.ink }}>Today’s auto</span>
                    )}
                    {isPreview && (
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold" style={{ color: theme.palette.accent }}>Previewing</span>
                    )}
                  </div>
                </div>
                <h3 className="mt-3 font-display text-2xl font-semibold leading-none">{theme.name}</h3>
                <p className="mt-1.5 text-xs font-medium opacity-75">{theme.essence}</p>
                <div className="mt-4 flex items-center gap-1.5">
                  <span className="h-4 w-4 rounded-full border border-white/70" style={{ background: theme.palette.accent }} />
                  <span className="h-4 w-4 rounded-full border border-white/70" style={{ background: theme.palette.accent2 }} />
                  <span className="h-4 w-4 rounded-full border border-white/70" style={{ background: '#fff', opacity: 0.85 }} />
                  <span className="ml-auto text-[10px] font-bold uppercase tracking-wider opacity-60">{theme.icon}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ------------------------------ Dashboard tab ----------------------------- */

const WIDGET_META_MAP = Object.fromEntries(WIDGET_META.map((w) => [w.id, w]));

function DashboardTab() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const prefs = state.settings.dashboard;
  const order = prefs.order.length ? prefs.order : DEFAULT_WIDGET_ORDER;
  const visibleCount = order.filter((id) => !prefs.hidden.includes(id)).length;

  const setDashboard = (next: DashboardPrefs) => {
    update((prev) => ({ settings: { ...prev.settings, dashboard: normalizeDashboardPrefs(next) } }));
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setDashboard({ ...prefs, order: next });
  };

  const toggleWidget = (id: WidgetId) => {
    const hidden = prefs.hidden.includes(id)
      ? prefs.hidden.filter((h) => h !== id)
      : [...prefs.hidden, id];
    setDashboard({ ...prefs, hidden });
  };

  const reset = () => {
    setDashboard({ order: [...DEFAULT_WIDGET_ORDER], hidden: [] });
    toast('Dashboard widgets reset to their original order.');
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="card card-pad">
        <SectionTitle
          title="Home dashboard widgets"
          subtitle="Reorder with the arrows and switch off anything you don’t need."
          action={<span className="chip chip-soft">{visibleCount} of {order.length} shown</span>}
        />
        <ul className="space-y-2">
          {order.map((id, index) => {
            const meta = WIDGET_META_MAP[id];
            if (!meta) return null;
            const visible = !prefs.hidden.includes(id);
            return (
              <li key={id} className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition sm:px-4 ${visible ? 'border-plum-100 bg-white/70' : 'border-dashed border-plum-200 bg-plum-50/40'}`}>
                <div className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    className="rounded-md p-1 text-plum-400 transition hover:bg-plum-100 hover:text-plum-700 disabled:opacity-25"
                    aria-label={`Move ${meta.label} up`}
                  >
                    <ChevronUp size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === order.length - 1}
                    className="rounded-md p-1 text-plum-400 transition hover:bg-plum-100 hover:text-plum-700 disabled:opacity-25"
                    aria-label={`Move ${meta.label} down`}
                  >
                    <ChevronDown size={15} />
                  </button>
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-plum-50 text-[11px] font-bold text-plum-500">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-semibold ${visible ? 'text-ink' : 'text-plum-400'}`}>{meta.label}</p>
                  <p className="mt-0.5 text-xs leading-snug text-plum-400">{meta.description}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={visible}
                  aria-label={`${visible ? 'Hide' : 'Show'} ${meta.label} widget`}
                  onClick={() => toggleWidget(id)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${visible ? 'bg-[var(--accent)]' : 'bg-plum-200'}`}
                >
                  <span className={`inline-block rounded-full bg-white shadow-sm transition-transform ${visible ? 'translate-x-[22px]' : 'translate-x-1'}`} style={{ width: 18, height: 18 }} />
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-plum-100/70 pt-4">
          <Button variant="soft" onClick={reset}><RotateCcw size={14} /> Reset to default layout</Button>
          <Link to="/"><Button><LayoutGrid size={15} /> Open dashboard</Button></Link>
        </div>
      </section>

      <aside className="space-y-5">
        <section className="card card-pad text-sm leading-relaxed text-plum-600">
          <p className="flex items-center gap-2 font-semibold text-ink"><LayoutGrid size={16} className="text-[var(--accent)]" /> How the dashboard works</p>
          <p className="mt-2">Widgets are arranged in the order above. Hidden widgets still keep all their data — switch them back on whenever you like.</p>
          <p className="mt-2">The Quick Add button and Surprise Drawer sit in the top bar on every page, so they stay within reach no matter how you arrange your home page.</p>
        </section>
        <Link to="/surprise" className="card card-pad flex items-center gap-3 transition hover:border-[var(--accent)]/50">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent-soft)] to-[var(--accent-2-soft)] text-[var(--accent)]"><Sparkles size={18} /></span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">Surprise Drawer settings</p>
            <p className="text-xs text-plum-400">Frequency, categories, custom prompts &amp; kept prompts</p>
          </div>
        </Link>
        <Link to="/reminders" className="card card-pad flex items-center gap-3 transition hover:border-[var(--accent)]/50">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent-soft)] to-[var(--accent-2-soft)] text-[var(--accent)]"><Clock3 size={18} /></span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">Reminders &amp; notifications</p>
            <p className="text-xs text-plum-400">Manage nudges and browser notification permission</p>
          </div>
        </Link>
      </aside>
    </div>
  );
}

/* -------------------------------- Data tab -------------------------------- */

const SUMMARY_LABELS: Array<{ key: string; label: string }> = [
  { key: 'tasks', label: 'Tasks' },
  { key: 'events', label: 'Events & time blocks' },
  { key: 'routines', label: 'Routines' },
  { key: 'goals', label: 'Goals' },
  { key: 'projects', label: 'Projects' },
  { key: 'journal', label: 'Journal entries' },
  { key: 'proof', label: 'Proof log entries' },
  { key: 'learning', label: 'Subjects & Atlas topics' },
  { key: 'finance', label: 'Finance transactions' },
  { key: 'progress', label: 'Progress entries' },
];

function DataTab() {
  const { state, replaceState, resetState } = usePlanner();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<{ backup: BackupFile; fileName: string } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const currentSummary = backupSummary(state);

  const handleExport = () => {
    try {
      downloadBackup(state, state.settings.timezone);
      toast('Backup file downloaded — keep it somewhere safe.');
    } catch {
      toast('Could not create the backup file in this browser.', 'error');
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    setPendingImport(null);
    try {
      if (file.size > 20 * 1024 * 1024) {
        throw new Error('That backup file is larger than 20 MB. Please check you selected the right file.');
      }
      const text = await file.text();
      const backup = parseBackup(text);
      setPendingImport({ backup, fileName: file.name });
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Could not read that backup file.');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    replaceState(pendingImport.backup.state);
    setPendingImport(null);
    setImportError(null);
    toast('Backup restored — everything is back where you left it.');
  };

  const importSummary = pendingImport ? backupSummary(pendingImport.backup.state) : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card card-pad">
          <SectionTitle title="Export a backup" subtitle="A complete JSON copy of everything in your planner." />
          <div className="grid grid-cols-2 gap-2">
            {SUMMARY_LABELS.map((item) => (
              <div key={item.key} className="rounded-2xl border border-plum-100/80 bg-white/60 px-3 py-2">
                <p className="font-display text-xl font-semibold leading-none text-ink">{currentSummary[item.key] ?? 0}</p>
                <p className="mt-1 text-[11px] font-medium text-plum-400">{item.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-plum-500">
            Includes settings, plans, private journal entries, proof files and learning notes stored in this browser. Keep the file private.
          </p>
          <div className="mt-4 flex justify-end">
            <Button onClick={handleExport}><Download size={15} /> Export backup (.json)</Button>
          </div>
        </section>

        <section className="card card-pad">
          <SectionTitle title="Restore from a backup" subtitle="Import a Living Planner .json file. You’ll preview it before anything changes." />
          <input
            ref={fileInputRef}
            id="backup-import-input"
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => { void handleFile(e.target.files?.[0]); }}
          />
          <label
            htmlFor="backup-import-input"
            className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-plum-300 bg-plum-50/50 px-4 py-5 text-center transition hover:border-[var(--accent)] hover:bg-[var(--accent-2-soft)]"
          >
            <Upload size={18} className="text-[var(--accent)]" />
            <span className="text-sm font-semibold text-plum-600">Choose a backup file</span>
            <span className="text-[11px] text-plum-400">Only files exported by The Living Planner are accepted.</span>
          </label>
          {importError && (
            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-rose-700">
              <TriangleAlert size={15} className="mt-0.5 shrink-0" />
              <p>{importError}</p>
            </div>
          )}
          {pendingImport && importSummary && (
            <div className="mt-4 rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent-2-soft)] px-4 py-3.5">
              <p className="text-sm font-semibold text-ink">Ready to restore: {pendingImport.fileName}</p>
              <p className="mt-0.5 text-[11px] text-plum-500">Exported {formatWhen(pendingImport.backup.exportedAt)} · format v{pendingImport.backup.version}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SUMMARY_LABELS.map((item) => (
                  <span key={item.key} className="chip chip-soft bg-white/70">{importSummary[item.key] ?? 0} {item.label.toLowerCase()}</span>
                ))}
              </div>
              <div className="mt-3.5 flex flex-wrap gap-2">
                <Button size="sm" onClick={confirmImport}><Check size={14} /> Replace my planner with this backup</Button>
                <Button variant="ghost" size="sm" onClick={() => setPendingImport(null)}>Cancel</Button>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-plum-500">Restoring replaces everything currently stored in this browser. Export your current data first if you’re unsure.</p>
            </div>
          )}
        </section>
      </div>

      <section className="card card-pad">
        <SectionTitle title="About your data" subtitle="Local-first, private by default, portable whenever you want." />
        <div className="grid gap-3 text-sm leading-relaxed text-plum-600 sm:grid-cols-3">
          <div className="rounded-2xl border border-plum-100/80 bg-white/60 p-3.5">
            <p className="flex items-center gap-2 font-semibold text-ink"><ShieldCheck size={15} className="text-[var(--accent)]" /> Saved automatically</p>
            <p className="mt-1.5 text-xs">Every change is saved to this browser’s local storage within a moment, so the app keeps working across updates and offline.</p>
          </div>
          <div className="rounded-2xl border border-plum-100/80 bg-white/60 p-3.5">
            <p className="flex items-center gap-2 font-semibold text-ink"><Download size={15} className="text-[var(--accent)]" /> Backups are yours</p>
            <p className="mt-1.5 text-xs">Export a JSON backup before clearing browser data or moving to a new device. Import it here to pick up exactly where you left off.</p>
          </div>
          <div className="rounded-2xl border border-plum-100/80 bg-white/60 p-3.5">
            <p className="flex items-center gap-2 font-semibold text-ink"><CloudOff size={15} className="text-[var(--accent)]" /> Works without an account</p>
            <p className="mt-1.5 text-xs">No account is required. Cloud sync is optional and activates only if you connect your own Supabase project in Cloud Sync.</p>
          </div>
        </div>
      </section>

      <section className="card border-rose-100 card-pad">
        <SectionTitle title="Start fresh" subtitle="Clear this planner and return to default settings." />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-xs leading-relaxed text-plum-500">
            This removes all tasks, events, routines, goals, projects, plans, journal entries, proof entries, learning notes, Atlas topics, reminders, finance transactions, budgets, progress metrics and custom settings stored in this browser. Starter disciplines return. This cannot be undone.
          </p>
          <Button variant="danger" onClick={() => setResetOpen(true)}><RotateCcw size={15} /> Reset everything…</Button>
        </div>
      </section>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetState();
          setPendingImport(null);
          setImportError(null);
          toast('Planner reset — a clean page for a new chapter.', 'info');
        }}
        title="Reset the whole planner?"
        description="Every task, event, routine, goal, project, journal entry, proof log entry, learning note and setting stored in this browser will be permanently removed. Export a backup first if you might want them again."
        confirmLabel="Reset everything"
        danger
      />
    </div>
  );
}

/* ------------------------------- Cloud tab -------------------------------- */

const CLOUD_STATUS_META: Record<SyncStatus, { label: string; className: string; hint: string }> = {
  local: { label: 'Local only', className: 'bg-plum-100 text-plum-600', hint: 'Cloud sync isn’t configured. Everything stays safe in this browser.' },
  signed_out: { label: 'Not signed in', className: 'bg-amber-50 text-amber-700', hint: 'Cloud credentials are present. Sign in with a magic link to start syncing.' },
  syncing: { label: 'Syncing…', className: 'bg-sky-50 text-sky-700', hint: 'Talking to your Supabase project.' },
  synced: { label: 'Up to date', className: 'bg-emerald-50 text-emerald-700', hint: 'This device and your cloud snapshot match.' },
  pending: { label: 'Changes waiting', className: 'bg-[var(--accent-soft)] text-[var(--accent)]', hint: 'Local changes are queued and will sync automatically in a moment.' },
  offline: { label: 'Offline', className: 'bg-plum-100 text-plum-600', hint: 'No connection right now. Changes stay local and sync when you’re back online.' },
  conflict: { label: 'Needs your choice', className: 'bg-amber-50 text-amber-700', hint: 'Both this device and the cloud changed — choose which version to keep below.' },
  error: { label: 'Sync issue', className: 'bg-rose-50 text-rose-700', hint: 'Something went wrong while syncing. Your local data is untouched.' },
};

function CloudTab() {
  const { state } = usePlanner();
  const { toast } = useToast();
  const {
    configured, configSource, session, userEmail, status, error, lastSyncedAt, unsynced, conflict,
    signIn, signOut, syncNow, resolveConflict, configure, disconnect,
  } = useSync();

  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [configError, setConfigError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [signInMessage, setSignInMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [disconnectOpen, setDisconnectOpen] = useState(false);

  const statusMeta = CLOUD_STATUS_META[status];

  const submitConfig = () => {
    setConfigError(null);
    try {
      configure(url, key);
      setUrl('');
      setKey('');
      toast('Supabase connection saved in this browser.');
    } catch (err) {
      setConfigError(err instanceof Error ? err.message : 'Could not save that Supabase connection.');
    }
  };

  const handleSignIn = async () => {
    setSending(true);
    setSignInMessage(null);
    const result = await signIn(email);
    setSending(false);
    setSignInMessage({ text: result.message, ok: result.ok });
    toast(result.message, result.ok ? 'success' : 'error');
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    await syncNow();
    setSyncing(false);
  };

  const handleResolve = async (choice: 'local' | 'remote') => {
    setResolving(true);
    await resolveConflict(choice);
    setResolving(false);
    toast(choice === 'local' ? 'Cloud updated with this device’s version.' : 'This device now matches the cloud version.');
  };

  const handleSignOut = async () => {
    await signOut();
    setSignInMessage(null);
    toast('Signed out — your planner stays on this device.', 'info');
  };

  const removeConnection = () => {
    disconnect();
    setSignInMessage(null);
    setConfigError(null);
    toast('Cloud connection removed from this browser.', 'info');
  };

  const setupForm = (
    <div className="space-y-3">
      <Field label="Supabase project URL">
        <input value={url} onChange={(e) => setUrl(e.target.value)} className="input" placeholder="https://your-project.supabase.co" spellCheck={false} autoComplete="off" />
      </Field>
      <Field label="Anon / public key" hint="Use only the anon public key. Secret and service-role keys are rejected and must never be placed in a browser app.">
        <input value={key} onChange={(e) => setKey(e.target.value)} className="input font-mono text-xs" placeholder="eyJhbGciOi…" spellCheck={false} autoComplete="off" />
      </Field>
      {configError && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-rose-700">
          <TriangleAlert size={15} className="mt-0.5 shrink-0" />
          <p>{configError}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] leading-relaxed text-plum-400">Saved only in this browser’s localStorage. You can remove it at any time.</p>
        <Button onClick={submitConfig} disabled={!url.trim() || !key.trim()}><Cloud size={15} /> Connect cloud sync</Button>
      </div>
    </div>
  );

  const steps = (
    <ol className="space-y-2.5 text-sm leading-relaxed text-plum-600">
      <li className="flex gap-2.5"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">1</span><span>Create your own Supabase project, then run <code className="rounded bg-plum-50 px-1.5 py-0.5 text-[11px] font-semibold text-plum-700">supabase/schema.sql</code> from this project in the SQL Editor. It creates the snapshot table, private proof bucket and strict row-level security.</span></li>
      <li className="flex gap-2.5"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">2</span><span>In Supabase → Authentication → Providers, make sure Email is enabled so magic links can be sent. Add your local URL (for example <code className="rounded bg-plum-50 px-1.5 py-0.5 text-[11px] font-semibold text-plum-700">http://localhost:5173</code>) to the allowed redirect URLs.</span></li>
      <li className="flex gap-2.5"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">3</span><span>Paste your project URL and anon public key below — or set <code className="rounded bg-plum-50 px-1.5 py-0.5 text-[11px] font-semibold text-plum-700">VITE_SUPABASE_URL</code> and <code className="rounded bg-plum-50 px-1.5 py-0.5 text-[11px] font-semibold text-plum-700">VITE_SUPABASE_ANON_KEY</code> in <code className="rounded bg-plum-50 px-1.5 py-0.5 text-[11px] font-semibold text-plum-700">.env.local</code> before building.</span></li>
      <li className="flex gap-2.5"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">4</span><span>Sign in below with a magic link. Your first sign-in uploads this device’s snapshot; later changes sync automatically.</span></li>
    </ol>
  );

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        {!configured && (
          <>
            <section className="hero-panel relative overflow-hidden rounded-[30px] border border-white/80 p-5 shadow-soft sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/70 text-[var(--accent)]"><CloudOff size={20} /></span>
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[var(--theme-ink)]">Cloud sync is not active</h2>
                  <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-plum-600">
                    No Supabase credentials have been provided, so nothing is uploaded anywhere. The Living Planner is fully usable without an account — every feature works locally and saves automatically in this browser.
                  </p>
                </div>
              </div>
            </section>

            <section className="card card-pad">
              <SectionTitle title="Optional: connect your own Supabase project" subtitle="Four small steps, then magic-link sign-in." />
              {steps}
            </section>

            <section className="card card-pad">
              <SectionTitle title="Connection details" subtitle="Or set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local instead." />
              {setupForm}
            </section>
          </>
        )}

        {configured && !session && (
          <>
            <section className="card card-pad">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-ink">Sign in to sync</h2>
                  <p className="mt-1 max-w-xl text-sm leading-relaxed text-plum-500">
                    A Supabase connection is configured{configSource === 'env' ? ' through environment variables at build time' : ' in this browser'}. Enter your email and we’ll send you a magic link — no password needed.
                  </p>
                </div>
                <span className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold ${statusMeta.className}`}>{statusMeta.label}</span>
              </div>
              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <Mail size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !sending) void handleSignIn(); }}
                    className="input pl-9"
                    placeholder="you@example.com"
                    aria-label="Email for magic link"
                    autoComplete="email"
                  />
                </div>
                <Button onClick={() => { void handleSignIn(); }} disabled={sending || !email.trim()}>
                  <Mail size={15} /> {sending ? 'Sending…' : 'Send magic link'}
                </Button>
              </div>
              {signInMessage && (
                <div className={`mt-3 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed ${signInMessage.ok ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800' : 'border-rose-200 bg-rose-50/80 text-rose-700'}`}>
                  <Mail size={15} className="mt-0.5 shrink-0" />
                  <p>{signInMessage.text}</p>
                </div>
              )}
              <p className="mt-3 text-xs leading-relaxed text-plum-400">
                Open the link on this device to finish signing in — you’ll be brought back to this page. Magic links are sent by your own Supabase project, not by this app.
              </p>
            </section>

            <section className="card card-pad flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-plum-600">
                <p className="font-semibold text-ink">Connection source: {configSource === 'env' ? 'environment variables' : 'saved in this browser'}</p>
                <p className="mt-0.5 text-xs text-plum-400">{configSource === 'env' ? 'It stays configured as long as those environment variables are present at build time.' : 'Removing it signs you out and deletes the saved URL and anon key from this browser. Your planner data stays put.'}</p>
              </div>
              <Button variant="soft" onClick={() => setDisconnectOpen(true)}><CloudOff size={15} /> Remove connection</Button>
            </section>
          </>
        )}

        {configured && session && (
          <>
            <section className="card card-pad">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent-soft)] to-[var(--accent-2-soft)] font-display text-2xl font-semibold text-[var(--accent)]">
                    {(userEmail ?? '?').slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-plum-400">Signed in as</p>
                    <p className="truncate text-sm font-semibold text-ink">{userEmail ?? 'Unknown email'}</p>
                    <p className="mt-0.5 text-[11px] text-plum-400">
                      {configSource === 'env' ? 'Connection from environment variables' : 'Connection saved in this browser'}
                    </p>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${statusMeta.className}`}>
                  {status === 'syncing' && <RefreshCw size={12} className="animate-spin" />}
                  {statusMeta.label}
                </span>
              </div>

              <div className="mt-4 rounded-2xl bg-plum-50/70 px-4 py-3 text-sm text-plum-600">
                <p>{statusMeta.hint}</p>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-plum-400">
                  <span>Last synced: <span className="font-semibold text-plum-600">{formatWhen(lastSyncedAt)}</span></span>
                  <span>This device last changed: <span className="font-semibold text-plum-600">{formatWhen(state.updatedAt)}</span></span>
                  {unsynced && status !== 'conflict' && status !== 'syncing' && <span className="font-semibold text-[var(--accent)]">Unsynced local changes</span>}
                </div>
              </div>

              {error && (
                <div className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-rose-700">
                  <TriangleAlert size={15} className="mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => { void handleSyncNow(); }} disabled={syncing || status === 'syncing' || status === 'conflict'}>
                  <RefreshCw size={15} className={syncing || status === 'syncing' ? 'animate-spin' : ''} /> Sync now
                </Button>
                <Button variant="soft" onClick={() => { void handleSignOut(); }}><LogOut size={15} /> Sign out</Button>
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-plum-400">While signed in, changes sync automatically about 2.5 seconds after you make them. Syncing only works while you have an internet connection.</p>
            </section>

            {conflict && (
              <section className="card border-amber-200 bg-amber-50/40 card-pad">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700"><TriangleAlert size={19} /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-2xl font-semibold text-ink">Both versions changed since the last sync</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-plum-600">
                      Nothing has been overwritten. Compare the timestamps below and choose which version should become the shared copy.
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-2xl border border-plum-100 bg-white/75 px-3.5 py-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-plum-400">This device</p>
                        <p className="mt-1 text-sm font-semibold text-ink">{formatWhen(state.updatedAt)}</p>
                        <p className="mt-1 text-xs text-plum-500">Keep this version and upload it to the cloud. Your private journal entries stay on this device either way.</p>
                        <Button className="mt-3" size="sm" onClick={() => { void handleResolve('local'); }} disabled={resolving}>
                          {resolving ? 'Working…' : 'Keep this device’s version'}
                        </Button>
                      </div>
                      <div className="rounded-2xl border border-plum-100 bg-white/75 px-3.5 py-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-plum-400">Cloud snapshot</p>
                        <p className="mt-1 text-sm font-semibold text-ink">{formatWhen(conflict.remoteUpdatedAt)}</p>
                        <p className="mt-1 text-xs text-plum-500">Replace this device’s data with the cloud version. Private journal entries stored here are preserved.</p>
                        <Button className="mt-3" variant="soft" size="sm" onClick={() => { void handleResolve('remote'); }} disabled={resolving}>
                          {resolving ? 'Working…' : 'Use cloud version'}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            <section className="card card-pad flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-plum-600">
                <p className="font-semibold text-ink">Disconnect this browser</p>
                <p className="mt-0.5 text-xs text-plum-400">
                  {configSource === 'env'
                    ? 'The connection comes from build-time environment variables, so removing signs you out and keeps the configuration available for next time.'
                    : 'Signs you out and removes the saved Supabase URL and anon key from this browser. Your planner data stays on this device.'}
                </p>
              </div>
              <Button variant="soft" onClick={() => setDisconnectOpen(true)}><CloudOff size={15} /> Disconnect</Button>
            </section>
          </>
        )}
      </div>

      <aside className="space-y-5">
        <section className="card card-pad text-sm leading-relaxed text-plum-600">
          <p className="flex items-center gap-2 font-semibold text-ink"><Lock size={16} className="text-[var(--accent)]" /> What syncs — and what never does</p>
          <ul className="mt-3 space-y-2 text-xs">
            <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-emerald-500" /><span>Tasks, events, plans, routines, goals, projects, learning notes, Atlas topics, proof entries and custom reminders.</span></li>
            <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-emerald-500" /><span>Journal entries you have <span className="font-semibold">not</span> marked Private.</span></li>
            <li className="flex gap-2"><span className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center"><Lock size={12} className="text-plum-400" /></span><span>Journal entries marked <span className="font-semibold">Private</span> are stripped from every cloud snapshot and never leave this device.</span></li>
            <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-emerald-500" /><span>Proof attachments upload to your private <code className="rounded bg-plum-50 px-1 py-0.5 text-[10px] font-semibold text-plum-700">proof-files</code> Storage bucket, inside a folder named with your user ID.</span></li>
          </ul>
        </section>
        <section className="card card-pad text-sm leading-relaxed text-plum-600">
          <p className="flex items-center gap-2 font-semibold text-ink"><ShieldCheck size={16} className="text-[var(--accent)]" /> Security</p>
          <p className="mt-2 text-xs">Row-level security limits every snapshot and file to the signed-in user. This app never asks for a service-role key and never weakens database policies — make sure <code className="rounded bg-plum-50 px-1 py-0.5 text-[10px] font-semibold text-plum-700">supabase/schema.sql</code> is applied to your project.</p>
        </section>
        <section className="card card-pad text-sm leading-relaxed text-plum-600">
          <p className="flex items-center gap-2 font-semibold text-ink"><CloudOff size={16} className="text-[var(--accent)]" /> Always useful offline</p>
          <p className="mt-2 text-xs">If you’re offline or signed out, keep planning normally. Changes stay in this browser and sync when you reconnect. If the same data was edited in two places, the app asks before replacing anything.</p>
        </section>
      </aside>

      <ConfirmDialog
        open={disconnectOpen}
        onClose={() => setDisconnectOpen(false)}
        onConfirm={removeConnection}
        title={configSource === 'env' ? 'Sign out?' : 'Remove this cloud connection?'}
        description={configSource === 'env'
          ? 'You will be signed out of Supabase. Your planner data stays on this device, and the connection from environment variables remains configured for a future sign-in.'
          : 'You will be signed out and the saved Supabase URL and anon key will be deleted from this browser. Your planner data stays on this device, and anything already in the cloud is left untouched.'}
        confirmLabel={configSource === 'env' ? 'Sign out' : 'Remove connection'}
      />

    </div>
  );
}

/* ------------------------------- App & Offline tab ------------------------ */

interface StorageInfo {
  supported: boolean;
  persisted: boolean;
  usage: number | null;
  quota: number | null;
}

function formatStorageSize(bytes: number | null): string {
  if (bytes == null || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const APP_SHORTCUTS = [
  { to: '/daily', label: 'Daily Planner', icon: Sun },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/journal', label: 'Journal', icon: BookOpen },
  { to: '/surprise', label: 'Surprise Drawer', icon: Sparkles },
];

function AppTab() {
  const { toast } = useToast();
  const {
    isOnline, isInstalled, canInstall, isIos, needRefresh, offlineReady, swState, swControlled,
    registerError, applyingUpdate, install, applyUpdate, checkForUpdate,
  } = usePwa();
  const [checking, setChecking] = useState(false);
  const [persisting, setPersisting] = useState(false);
  const [storageInfo, setStorageInfo] = useState<StorageInfo>({ supported: true, persisted: false, usage: null, quota: null });

  const refreshStorage = async () => {
    const manager = typeof navigator !== 'undefined'
      ? (navigator as Navigator & { storage?: StorageManager }).storage
      : undefined;
    if (!manager) {
      setStorageInfo({ supported: false, persisted: false, usage: null, quota: null });
      return;
    }
    try {
      const persisted = manager.persisted ? await manager.persisted() : false;
      const estimate = manager.estimate ? await manager.estimate() : {};
      setStorageInfo({ supported: true, persisted, usage: estimate.usage ?? null, quota: estimate.quota ?? null });
    } catch {
      setStorageInfo({ supported: true, persisted: false, usage: null, quota: null });
    }
  };

  useEffect(() => {
    void refreshStorage();
  }, []);

  const handleInstall = async () => {
    const outcome = await install();
    if (outcome === 'accepted') toast('Installing The Living Planner…', 'success');
    else if (outcome === 'dismissed') toast('Installation dismissed — you can install any time from your browser menu.', 'info');
    else toast('The install prompt isn’t available in this browser session. Try your browser menu → Install app, or the production build.', 'info');
  };

  const handleCheck = async () => {
    setChecking(true);
    const result = await checkForUpdate();
    setChecking(false);
    if (result === 'checked') toast('Update check complete. If a new version is ready, a refresh banner will appear.');
    else if (result === 'unsupported') toast('Update checks run while the production app is loaded. You’re already on the latest version in this session.', 'info');
    else toast('Could not check for updates right now. Try again when you’re online.', 'error');
  };

  const handlePersist = async () => {
    const manager = (navigator as Navigator & { storage?: StorageManager }).storage;
    if (!manager?.persist) {
      toast('Persistent storage isn’t available in this browser.', 'info');
      return;
    }
    setPersisting(true);
    try {
      const granted = await manager.persist();
      toast(
        granted
          ? 'Persistent storage granted — your planner is safer from automatic cleanup.'
          : 'The browser didn’t grant persistent storage yet. Installing the app or exporting backups keeps your data safe.',
        granted ? 'success' : 'info',
      );
      await refreshStorage();
    } catch {
      toast('Could not request persistent storage right now.', 'error');
    } finally {
      setPersisting(false);
    }
  };

  const cacheLabel = swState === 'active'
    ? 'Offline cache ready'
    : swState === 'checking'
      ? 'Preparing offline cache…'
      : swState === 'unsupported'
        ? 'Not supported by this browser'
        : 'Not registered in this session';

  const cacheDetail = swState === 'active'
    ? (swControlled ? 'This page is served by the service worker.' : 'Ready — reload once to hand this tab to the service worker.')
    : swState === 'checking'
      ? 'The service worker is installing its offline cache.'
      : 'Active in the production build and on HTTPS. The development server skips the service worker.';

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        <section className="card card-pad space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f7c7dd] via-[#e1c4f2] to-[#c6b6f0] text-white shadow-[0_10px_22px_-10px_var(--accent)]">
                <Smartphone size={22} strokeWidth={1.8} />
              </span>
              <div>
                <h2 className="font-display text-2xl font-semibold text-ink">The Living Planner as an app</h2>
                <p className="text-xs text-plum-400">Installable, offline-ready and always yours.</p>
              </div>
            </div>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${isInstalled ? 'bg-emerald-100 text-emerald-700' : canInstall ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'bg-plum-100 text-plum-500'}`}>
              {isInstalled ? 'Installed' : canInstall ? 'Ready to install' : 'Open in browser'}
            </span>
          </div>

          {isInstalled ? (
            <div className="flex items-start gap-2.5 rounded-2xl bg-emerald-50/80 p-4 text-sm leading-relaxed text-emerald-800">
              <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" />
              <p><span className="font-semibold">You’re running the installed app.</span> It opens in its own window and stays available offline.</p>
            </div>
          ) : canInstall ? (
            <div className="flex flex-col gap-3 rounded-2xl bg-gradient-to-r from-[var(--accent-soft)] to-[var(--accent-2-soft)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm leading-relaxed text-[var(--theme-ink)]">
                <span className="font-semibold">Install for a standalone window.</span> Adds a home-screen or desktop icon and opens without browser tabs.
              </p>
              <Button onClick={() => { void handleInstall(); }}><Download size={15} /> Install app</Button>
            </div>
          ) : (
            <div className="rounded-2xl border border-plum-100 bg-plum-50/50 p-4 text-sm leading-relaxed text-plum-600">
              <p className="font-semibold text-ink">Install from your browser</p>
              {isIos ? (
                <p className="mt-1">On iPhone or iPad: tap <span className="font-semibold text-plum-700">Share</span> → <span className="font-semibold text-plum-700">Add to Home Screen</span>.</p>
              ) : (
                <p className="mt-1">
                  Use the install icon in your browser’s address bar or the browser menu → <span className="font-semibold text-plum-700">Install app</span>.
                  The install prompt is offered by the production build or an HTTPS deployment
                  (<code className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-plum-700">npm run build && npm run preview</code>).
                </p>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-plum-100 bg-white/70 p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-plum-400">
                {isOnline ? <Wifi size={13} className="text-emerald-500" /> : <WifiOff size={13} className="text-[var(--accent)]" />} Connection
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">{isOnline ? 'Online' : 'Offline'}</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-plum-500">
                {isOnline ? 'Changes save locally first; cloud sync is optional.' : 'Keep working — changes save on this device.'}
              </p>
            </div>

            <div className="rounded-2xl border border-plum-100 bg-white/70 p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-plum-400"><Download size={13} className="text-[var(--accent)]" /> Offline cache</p>
              <p className="mt-1 text-sm font-semibold text-ink">{cacheLabel}</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-plum-500">{cacheDetail}</p>
              {registerError && <p className="mt-1 break-words text-[11px] text-rose-500">{registerError}</p>}
            </div>

            <div className="rounded-2xl border border-plum-100 bg-white/70 p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-plum-400"><RefreshCw size={13} className="text-[var(--accent)]" /> Updates</p>
              <p className="mt-1 text-sm font-semibold text-ink">{needRefresh ? 'New version ready' : offlineReady ? 'Cached & current' : 'Up to date'}</p>
              <p className="mb-2 mt-0.5 text-[11.5px] leading-snug text-plum-500">
                Updates wait for you to press Refresh — never a silent reload mid-entry.
              </p>
              {needRefresh ? (
                <Button size="sm" onClick={() => { void applyUpdate(); }} disabled={applyingUpdate}>
                  <RefreshCw size={13} className={applyingUpdate ? 'animate-spin' : ''} /> {applyingUpdate ? 'Refreshing…' : 'Refresh now'}
                </Button>
              ) : (
                <Button size="sm" variant="soft" onClick={() => { void handleCheck(); }} disabled={checking}>
                  <RefreshCw size={13} className={checking ? 'animate-spin' : ''} /> {checking ? 'Checking…' : 'Check for updates'}
                </Button>
              )}
            </div>
          </div>
        </section>

        <section className="card card-pad space-y-4">
          <SectionTitle title="Keep it on this device" subtitle="Persistent storage and app shortcuts." />
          <div className="rounded-2xl border border-plum-100 bg-white/70 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="flex items-center gap-2 text-sm font-semibold text-ink"><ShieldCheck size={15} className="text-[var(--accent)]" /> Persistent browser storage</p>
                <p className="mt-1 text-xs leading-relaxed text-plum-500">
                  {!storageInfo.supported
                    ? 'This browser doesn’t expose persistent storage controls. Keep exporting JSON backups from Backup & Data.'
                    : storageInfo.persisted
                      ? 'Protected — the browser has been asked to keep your planner and won’t clear it automatically.'
                      : 'Best-effort — browsers may clear site data if the device runs low on space. Ask the browser to keep it, install the app, and export backups.'}
                </p>
                {storageInfo.supported && (
                  <p className="mt-1.5 text-[11px] font-semibold text-plum-400">
                    {storageInfo.usage != null
                      ? `Using about ${formatStorageSize(storageInfo.usage)}${storageInfo.quota ? ` of ~${formatStorageSize(storageInfo.quota)} available` : ''}`
                      : 'Storage usage isn’t available yet.'}
                  </p>
                )}
              </div>
              {storageInfo.supported && !storageInfo.persisted && (
                <Button size="sm" variant="soft" onClick={() => { void handlePersist(); }} disabled={persisting}>
                  <ShieldCheck size={14} /> {persisting ? 'Requesting…' : 'Keep data on this device'}
                </Button>
              )}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-ink">App shortcuts</p>
            <p className="mb-2.5 mt-0.5 text-xs text-plum-400">Long-press the installed app icon to jump straight in.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {APP_SHORTCUTS.map(({ to, label, icon: Icon }) => (
                <Link key={to} to={to} className="flex items-center gap-2.5 rounded-2xl border border-plum-100 bg-white/70 px-3 py-2.5 text-sm font-semibold text-plum-700 transition hover:border-plum-200 hover:bg-white">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><Icon size={14} /></span>
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>

      <aside className="space-y-5">
        <section className="card card-pad text-sm leading-relaxed text-plum-600">
          <p className="flex items-center gap-2 font-semibold text-ink"><ShieldCheck size={16} className="text-[var(--accent)]" /> What works offline</p>
          <ul className="mt-3 space-y-2 text-xs">
            <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-emerald-500" /><span>Every page, theme, chart and form once the production build has loaded and cached itself.</span></li>
            <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-emerald-500" /><span>Your planner data stays in this browser and saves offline exactly as it does online.</span></li>
            <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-emerald-500" /><span>Updates download in the background and wait for you to press Refresh — never a silent reload mid-entry.</span></li>
            <li className="flex gap-2"><span className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center"><CloudOff size={12} className="text-plum-400" /></span><span>Cloud sync (only if you configured your own Supabase project) pauses offline and resumes when you reconnect.</span></li>
          </ul>
        </section>
        <section className="card card-pad text-sm leading-relaxed text-plum-600">
          <p className="flex items-center gap-2 font-semibold text-ink"><Smartphone size={16} className="text-[var(--accent)]" /> Testing offline locally</p>
          <p className="mt-2 text-xs">
            Service workers are only active in the production build. Run
            <code className="mx-1 rounded bg-plum-50 px-1 py-0.5 text-[10px] font-semibold text-plum-700">npm run build</code>, then
            <code className="mx-1 rounded bg-plum-50 px-1 py-0.5 text-[10px] font-semibold text-plum-700">npm run preview</code>, open the preview URL, let it load once, then switch your browser offline and reload — the planner still opens with your data.
          </p>
        </section>
      </aside>
    </div>
  );
}

/* ------------------------------- Settings page ---------------------------- */

export default function Settings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: TabId = TABS.some((t) => t.id === tabParam) ? (tabParam as TabId) : 'profile';

  const setTab = (next: TabId) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'profile') params.delete('tab'); else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Make it feel like yours"
        title="Settings & Personalization"
        description="Your profile, daily rhythm, the 21 rotating themes, dashboard widgets, backups and optional cloud sync — all in one calm place."
      />

      <div className="no-scrollbar mb-6 flex gap-1.5 overflow-x-auto rounded-2xl border border-plum-100/80 bg-white/60 p-1.5">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${active ? 'bg-[var(--accent)] text-white shadow-sm' : 'text-plum-500 hover:bg-plum-100/60 hover:text-plum-700'}`}
            >
              <Icon size={15} /> {label}
              {id === 'cloud' && (
                <span className={`ml-0.5 h-1.5 w-1.5 rounded-full ${active ? 'bg-white/80' : 'bg-plum-300'}`} aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {tab === 'profile' && <ProfileTab />}
      {tab === 'schedule' && <ScheduleTab />}
      {tab === 'themes' && <ThemesTab />}
      {tab === 'dashboard' && <DashboardTab />}
      {tab === 'data' && <DataTab />}
      {tab === 'app' && <AppTab />}
      {tab === 'cloud' && <CloudTab />}
    </div>
  );
}
