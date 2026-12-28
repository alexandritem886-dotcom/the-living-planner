import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Repeat2, Save } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { useToast } from '../../context/ToastContext';
import { Button, ColorPicker, Field } from '../ui';
import { ACCENT_COLORS, ROUTINE_CATEGORIES, WEEKDAY_OPTIONS } from '../../data/constants';
import { makeId, nowIso, todayInTimezone } from '../../lib/dates';
import type { Routine } from '../../types';

const schema = z
  .object({
    title: z.string().trim().min(1, 'Name this routine').max(120),
    description: z.string().max(1000).optional(),
    category: z.string().min(1),
    cadenceType: z.enum(['daily', 'weekdays', 'weekly', 'interval']),
    days: z.array(z.number()),
    interval: z.coerce.number().int().min(1, 'At least every day').max(60, 'Up to every 60 days'),
    timeOfDay: z.string().optional(),
    startDate: z.string().min(1, 'Choose a start date'),
    color: z.string().min(1),
  })
  .refine((v) => v.cadenceType !== 'weekly' || v.days.length > 0, {
    message: 'Pick at least one day of the week',
    path: ['days'],
  });

type FormValues = z.infer<typeof schema>;

export function RoutineForm({
  routine, onDone, onCancel,
}: {
  routine?: Routine | null;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const { state, addItem, updateItem } = usePlanner();
  const { toast } = useToast();
  const today = todayInTimezone(state.settings.timezone);

  const { register, handleSubmit, reset, control, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: routine?.title ?? '',
      description: routine?.description ?? '',
      category: routine?.category ?? 'Morning',
      cadenceType: routine?.cadence.type ?? 'daily',
      days: routine?.cadence.days?.length ? routine.cadence.days : [1, 2, 3, 4, 5],
      interval: routine?.cadence.interval ?? 2,
      timeOfDay: routine?.timeOfDay ?? '',
      startDate: routine?.startDate ?? today,
      color: routine?.color ?? ACCENT_COLORS[0],
    },
  });

  useEffect(() => {
    reset({
      title: routine?.title ?? '',
      description: routine?.description ?? '',
      category: routine?.category ?? 'Morning',
      cadenceType: routine?.cadence.type ?? 'daily',
      days: routine?.cadence.days?.length ? routine.cadence.days : [1, 2, 3, 4, 5],
      interval: routine?.cadence.interval ?? 2,
      timeOfDay: routine?.timeOfDay ?? '',
      startDate: routine?.startDate ?? today,
      color: routine?.color ?? ACCENT_COLORS[0],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routine?.id]);

  const cadenceType = watch('cadenceType');
  const days = watch('days');

  const toggleDay = (day: number) => {
    const next = days.includes(day) ? days.filter((d) => d !== day) : [...days, day];
    setValue('days', next, { shouldValidate: true });
  };

  const onSubmit = (values: FormValues) => {
    const payload = {
      title: values.title.trim(),
      description: values.description?.trim() || undefined,
      category: values.category,
      cadence: {
        type: values.cadenceType,
        days: values.cadenceType === 'weekly' ? values.days : values.cadenceType === 'weekdays' ? [1, 2, 3, 4, 5] : [],
        interval: values.interval,
      },
      timeOfDay: values.timeOfDay || undefined,
      startDate: values.startDate,
      color: values.color,
    };
    if (routine) {
      updateItem('routines', routine.id, payload);
      toast('Routine updated');
    } else {
      addItem('routines', { id: makeId('rout'), archived: false, createdAt: nowIso(), ...payload });
      toast('Routine created — may it meet you where you are');
    }
    onDone?.();
  };

  const categories = Array.from(new Set([...ROUTINE_CATEGORIES, ...(routine?.category ? [routine.category] : [])]));

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Routine" error={errors.title?.message} required>
        <input {...register('title')} className="input" placeholder="e.g. Morning pages & stretch" autoFocus />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category">
          <select {...register('category')} className="input">
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Usual time (optional)">
          <input type="time" {...register('timeOfDay')} className="input" />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="How often?">
          <select {...register('cadenceType')} className="input">
            <option value="daily">Every day</option>
            <option value="weekdays">Weekdays (Mon–Fri)</option>
            <option value="weekly">Chosen days each week</option>
            <option value="interval">Every few days</option>
          </select>
        </Field>
        {cadenceType === 'interval' ? (
          <Field label="Repeat every…" error={errors.interval?.message}>
            <div className="flex items-center gap-2">
              <input type="number" min={1} max={60} {...register('interval')} className="input w-24" />
              <span className="text-sm text-plum-500">days</span>
            </div>
          </Field>
        ) : (
          <Field label="Begins on" error={errors.startDate?.message}>
            <input type="date" {...register('startDate')} className="input" />
          </Field>
        )}
      </div>

      {cadenceType === 'weekly' && (
        <Field label="Days" error={errors.days?.message as string | undefined}>
          <div className="flex flex-wrap gap-2">
            {WEEKDAY_OPTIONS.map((d) => {
              const active = days.includes(d.value);
              return (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => toggleDay(d.value)}
                  aria-pressed={active}
                  className={`h-10 w-11 rounded-2xl text-sm font-semibold transition ${active ? 'text-white shadow-sm' : 'border border-plum-100 bg-white/80 text-plum-500 hover:border-plum-200'}`}
                  style={active ? { background: 'linear-gradient(120deg, var(--accent), var(--accent-2))' } : undefined}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </Field>
      )}

      {cadenceType === 'interval' && (
        <Field label="Begins on" error={errors.startDate?.message}>
          <input type="date" {...register('startDate')} className="input" />
        </Field>
      )}

      <Field label="A gentle note (optional)" error={errors.description?.message}>
        <textarea {...register('description')} rows={2} className="input resize-none" placeholder="Why does this routine matter to you?" />
      </Field>

      <Field label="Colour">
        <Controller
          control={control}
          name="color"
          render={({ field }) => <ColorPicker value={field.value} onChange={field.onChange} colors={ACCENT_COLORS} />}
        />
      </Field>

      <div className="rounded-2xl bg-[var(--accent-soft)]/60 px-4 py-3 text-xs leading-relaxed text-plum-600">
        This planner never punishes missed days. Skipping and rescheduling are part of a flexible rhythm — every return counts.
      </div>

      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit">
          {routine ? <Save size={16} /> : <Repeat2 size={16} />}
          {routine ? 'Save changes' : 'Create routine'}
        </Button>
      </div>
    </form>
  );
}
