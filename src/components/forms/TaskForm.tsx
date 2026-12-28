import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Save } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { useToast } from '../../context/ToastContext';
import { Button, Field } from '../ui';
import { TASK_CATEGORIES } from '../../data/constants';
import { makeId, nowIso } from '../../lib/dates';
import type { Task } from '../../types';

const schema = z
  .object({
    title: z.string().trim().min(1, 'Give your task a short name').max(120, 'Keep the title under 120 characters'),
    notes: z.string().max(2000, 'Notes are limited to 2000 characters').optional(),
    dueDate: z.string().optional(),
    dueTime: z.string().optional(),
    priority: z.enum(['low', 'medium', 'high']),
    category: z.string().optional(),
    projectId: z.string().optional(),
    goalId: z.string().optional(),
  })
  .refine((v) => !v.dueTime || Boolean(v.dueDate), { message: 'Choose a date to go with that time', path: ['dueDate'] });

type FormValues = z.infer<typeof schema>;

export function TaskForm({
  task, defaults, defaultDate, onDone, onCancel,
}: {
  task?: Task | null;
  defaults?: Partial<Task>;
  defaultDate?: string;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const { state, addItem, updateItem } = usePlanner();
  const { toast } = useToast();
  const seed = task ?? defaults;
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: seed?.title ?? '',
      notes: seed?.notes ?? '',
      dueDate: seed?.dueDate ?? defaultDate ?? '',
      dueTime: seed?.dueTime ?? '',
      priority: seed?.priority ?? 'medium',
      category: seed?.category ?? '',
      projectId: seed?.projectId ?? '',
      goalId: seed?.goalId ?? '',
    },
  });

  useEffect(() => {
    reset({
      title: seed?.title ?? '',
      notes: seed?.notes ?? '',
      dueDate: seed?.dueDate ?? defaultDate ?? '',
      dueTime: seed?.dueTime ?? '',
      priority: seed?.priority ?? 'medium',
      category: seed?.category ?? '',
      projectId: seed?.projectId ?? '',
      goalId: seed?.goalId ?? '',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id]);

  const onSubmit = (values: FormValues) => {
    const payload = {
      title: values.title.trim(),
      notes: values.notes?.trim() || undefined,
      dueDate: values.dueDate || undefined,
      dueTime: values.dueDate && values.dueTime ? values.dueTime : undefined,
      priority: values.priority,
      category: values.category || undefined,
      projectId: values.projectId || undefined,
      goalId: values.goalId || undefined,
    };
    if (task) {
      updateItem('tasks', task.id, payload);
      toast('Task updated');
    } else {
      addItem('tasks', { id: makeId('task'), done: false, createdAt: nowIso(), ...payload });
      toast('Task added');
    }
    onDone?.();
  };

  const categories = Array.from(new Set([...TASK_CATEGORIES, ...(seed?.category ? [seed.category] : [])]));
  const activeGoals = state.goals.filter((g) => g.status === 'active' || g.status === 'paused' || g.id === seed?.goalId);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Task" error={errors.title?.message} required>
        <input {...register('title')} className="input" placeholder="e.g. Draft diplomacy essay outline" autoFocus />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Due date" error={errors.dueDate?.message}>
          <input type="date" {...register('dueDate')} className="input" />
        </Field>
        <Field label="Time (optional)" error={errors.dueTime?.message}>
          <input type="time" {...register('dueTime')} className="input" />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Priority">
          <select {...register('priority')} className="input">
            <option value="low">Low — when there is room</option>
            <option value="medium">Medium — steady progress</option>
            <option value="high">High — gently important</option>
          </select>
        </Field>
        <Field label="Category">
          <select {...register('category')} className="input">
            <option value="">No category</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project">
          <select {...register('projectId')} className="input">
            <option value="">No project</option>
            {state.projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </Field>
        <Field label="Goal">
          <select {...register('goalId')} className="input">
            <option value="">No goal</option>
            {activeGoals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </Field>
      </div>

      <Field label="Notes" error={errors.notes?.message}>
        <textarea {...register('notes')} rows={3} className="input resize-none" placeholder="Any context, next step or gentle reminder…" />
      </Field>

      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit">
          {task ? <Save size={16} /> : <Check size={16} />}
          {task ? 'Save changes' : 'Add task'}
        </Button>
      </div>
    </form>
  );
}
