import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Save, Target } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { useToast } from '../../context/ToastContext';
import { Button, ColorPicker, Field } from '../ui';
import { ACCENT_COLORS, DEFAULT_GOAL_CATEGORIES } from '../../data/constants';
import { makeId, nowIso, todayInTimezone } from '../../lib/dates';
import type { Goal } from '../../types';

const schema = z
  .object({
    title: z.string().trim().min(1, 'Name your goal').max(140, 'Keep the title under 140 characters'),
    description: z.string().max(2000).optional(),
    category: z.string().min(1, 'Choose a life area'),
    horizon: z.enum(['short', 'yearly', 'multi-year']),
    status: z.enum(['active', 'completed', 'paused', 'archived']),
    startDate: z.string().min(1, 'Choose a start date'),
    targetDate: z.string().optional(),
    progress: z.coerce.number().min(0).max(100),
    color: z.string().min(1),
  })
  .refine((v) => !v.targetDate || v.targetDate >= v.startDate, {
    message: 'Target date should be on or after the start date',
    path: ['targetDate'],
  });

type FormValues = z.infer<typeof schema>;

export function GoalForm({
  goal, defaultHorizon, onDone, onCancel,
}: {
  goal?: Goal | null;
  defaultHorizon?: Goal['horizon'];
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const { state, addItem, updateItem, update } = usePlanner();
  const { toast } = useToast();
  const today = todayInTimezone(state.settings.timezone);

  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: goal?.title ?? '',
      description: goal?.description ?? '',
      category: goal?.category ?? 'Personal Life',
      horizon: goal?.horizon ?? defaultHorizon ?? 'yearly',
      status: goal?.status ?? 'active',
      startDate: goal?.startDate ?? today,
      targetDate: goal?.targetDate ?? '',
      progress: goal?.progress ?? 0,
      color: goal?.color ?? ACCENT_COLORS[0],
    },
  });

  useEffect(() => {
    reset({
      title: goal?.title ?? '',
      description: goal?.description ?? '',
      category: goal?.category ?? 'Personal Life',
      horizon: goal?.horizon ?? defaultHorizon ?? 'yearly',
      status: goal?.status ?? 'active',
      startDate: goal?.startDate ?? today,
      targetDate: goal?.targetDate ?? '',
      progress: goal?.progress ?? 0,
      color: goal?.color ?? ACCENT_COLORS[0],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal?.id]);

  const categories = Array.from(new Set([
    ...DEFAULT_GOAL_CATEGORIES,
    ...state.disciplines.map((d) => d.name),
    ...(goal?.category ? [goal.category] : []),
  ]));

  const onSubmit = (values: FormValues) => {
    const completed = values.status === 'completed';
    const payload = {
      title: values.title.trim(),
      description: values.description?.trim() || undefined,
      category: values.category,
      horizon: values.horizon,
      status: values.status,
      startDate: values.startDate,
      targetDate: values.targetDate || undefined,
      progress: completed ? 100 : Math.round(values.progress),
      color: values.color,
      ...(completed ? { completedAt: goal?.completedAt ?? nowIso() } : { completedAt: undefined }),
    };
    if (goal) {
      updateItem('goals', goal.id, payload);
      toast('Goal updated');
    } else {
      addItem('goals', { id: makeId('goal'), createdAt: nowIso(), ...payload });
      toast('Goal created — it will stay with you across years');
    }
    onDone?.();
  };

  const deleteGoal = () => {
    if (!goal) return;
    update((prev) => ({
      goals: prev.goals.filter((g) => g.id !== goal.id && g.parentGoalId !== goal.id),
      milestones: prev.milestones.filter((m) => m.goalId !== goal.id),
      tasks: prev.tasks.map((t) => (t.goalId === goal.id ? { ...t, goalId: undefined } : t)),
      projects: prev.projects.map((p) => (p.goalId === goal.id ? { ...p, goalId: undefined } : p)),
    }));
    toast('Goal removed', 'info');
    onDone?.();
  };

  const goalMilestones = state.milestones.filter((m) => m.goalId === goal?.id);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Goal" error={errors.title?.message} required>
        <input {...register('title')} className="input" placeholder="e.g. Speak confidently in Spanish, run a 10k" autoFocus />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Life area" error={errors.category?.message}>
          <select {...register('category')} className="input">
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Horizon">
          <select {...register('horizon')} className="input">
            <option value="short">Short-term (weeks to months)</option>
            <option value="yearly">Yearly goal</option>
            <option value="multi-year">Multi-year goal</option>
          </select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" error={errors.startDate?.message} required>
          <input type="date" {...register('startDate')} className="input" />
        </Field>
        <Field label="Target date (flexible)" error={errors.targetDate?.message}>
          <input type="date" {...register('targetDate')} className="input" />
        </Field>
      </div>

      <Field label="Description & why it matters" error={errors.description?.message}>
        <textarea {...register('description')} rows={3} className="input resize-none" placeholder="What does success look like? Why do you care about this?" />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Status">
          <select {...register('status')} className="input">
            <option value="active">Active — in motion</option>
            <option value="paused">Paused — resting for now</option>
            <option value="completed">Completed — celebrated</option>
            <option value="archived">Archived — kept in history</option>
          </select>
        </Field>
        <Field label="Colour" error={errors.color?.message}>
          <Controller
            control={control}
            name="color"
            render={({ field }) => <ColorPicker value={field.value} onChange={field.onChange} colors={ACCENT_COLORS} />}
          />
        </Field>
      </div>

      <Field label="Current progress">
        <Controller
          control={control}
          name="progress"
          render={({ field }) => (
            <div className="flex items-center gap-4">
              <input
                type="range" min={0} max={100} step={1}
                value={field.value}
                onChange={(e) => field.onChange(Number(e.target.value))}
                className="h-2 flex-1 cursor-pointer"
              />
              <span className="w-14 rounded-full bg-plum-100/80 py-1 text-center text-sm font-bold text-plum-700">{Math.round(field.value)}%</span>
            </div>
          )}
        />
        {goalMilestones.length > 0 && (
          <p className="mt-2 text-xs text-plum-400">
            {goalMilestones.filter((m) => m.done).length} of {goalMilestones.length} milestones complete. Use the milestone button on the goal card to sync this slider.
          </p>
        )}
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div>
          {goal && (
            <Button variant="danger" size="sm" onClick={deleteGoal}>Delete goal</Button>
          )}
        </div>
        <div className="flex gap-2">
          {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
          <Button type="submit">
            {goal ? <Save size={16} /> : <Target size={16} />}
            {goal ? 'Save changes' : 'Create goal'}
          </Button>
        </div>
      </div>
    </form>
  );
}
