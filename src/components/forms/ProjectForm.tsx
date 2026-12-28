import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FolderPlus, Save } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { useToast } from '../../context/ToastContext';
import { Button, ColorPicker, Field } from '../ui';
import { ACCENT_COLORS } from '../../data/constants';
import { makeId, nowIso } from '../../lib/dates';
import type { Project } from '../../types';

const schema = z
  .object({
    title: z.string().trim().min(1, 'Name your project').max(140),
    description: z.string().max(2000).optional(),
    status: z.enum(['planning', 'active', 'on_hold', 'completed']),
    color: z.string().min(1),
    goalId: z.string().optional(),
    startDate: z.string().optional(),
    targetDate: z.string().optional(),
  })
  .refine((v) => !v.startDate || !v.targetDate || v.targetDate >= v.startDate, {
    message: 'Target date should be on or after the start date',
    path: ['targetDate'],
  });

type FormValues = z.infer<typeof schema>;

export function ProjectForm({
  project, onDone, onCancel,
}: {
  project?: Project | null;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const { state, addItem, updateItem, update } = usePlanner();
  const { toast } = useToast();
  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: project?.title ?? '',
      description: project?.description ?? '',
      status: project?.status ?? 'planning',
      color: project?.color ?? ACCENT_COLORS[1],
      goalId: project?.goalId ?? '',
      startDate: project?.startDate ?? '',
      targetDate: project?.targetDate ?? '',
    },
  });

  useEffect(() => {
    reset({
      title: project?.title ?? '',
      description: project?.description ?? '',
      status: project?.status ?? 'planning',
      color: project?.color ?? ACCENT_COLORS[1],
      goalId: project?.goalId ?? '',
      startDate: project?.startDate ?? '',
      targetDate: project?.targetDate ?? '',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id]);

  const onSubmit = (values: FormValues) => {
    const payload = {
      title: values.title.trim(),
      description: values.description?.trim() || undefined,
      status: values.status,
      color: values.color,
      goalId: values.goalId || undefined,
      startDate: values.startDate || undefined,
      targetDate: values.targetDate || undefined,
    };
    if (project) {
      updateItem('projects', project.id, payload);
      toast('Project updated');
    } else {
      addItem('projects', { id: makeId('proj'), createdAt: nowIso(), ...payload });
      toast('Project created');
    }
    onDone?.();
  };

  const deleteProject = () => {
    if (!project) return;
    update((prev) => ({
      projects: prev.projects.filter((p) => p.id !== project.id),
      projectUpdates: prev.projectUpdates.filter((u) => u.projectId !== project.id),
      tasks: prev.tasks.map((t) => (t.projectId === project.id ? { ...t, projectId: undefined } : t)),
    }));
    toast('Project removed — its tasks are still in your task list', 'info');
    onDone?.();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Project title" error={errors.title?.message} required>
        <input {...register('title')} className="input" placeholder="e.g. Model African Union Conference" autoFocus />
      </Field>

      <Field label="Description" error={errors.description?.message}>
        <textarea {...register('description')} rows={3} className="input resize-none" placeholder="What is this project about? What does done look like?" />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Status">
          <select {...register('status')} className="input">
            <option value="planning">Planning</option>
            <option value="active">In motion</option>
            <option value="on_hold">On hold</option>
            <option value="completed">Completed</option>
          </select>
        </Field>
        <Field label="Linked goal">
          <select {...register('goalId')} className="input">
            <option value="">No linked goal</option>
            {state.goals.filter((g) => g.status !== 'archived').map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date">
          <input type="date" {...register('startDate')} className="input" />
        </Field>
        <Field label="Target date" error={errors.targetDate?.message}>
          <input type="date" {...register('targetDate')} className="input" />
        </Field>
      </div>

      <Field label="Colour">
        <Controller
          control={control}
          name="color"
          render={({ field }) => <ColorPicker value={field.value} onChange={field.onChange} colors={ACCENT_COLORS} />}
        />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div>{project && <Button variant="danger" size="sm" onClick={deleteProject}>Delete project</Button>}</div>
        <div className="flex gap-2">
          {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
          <Button type="submit">
            {project ? <Save size={16} /> : <FolderPlus size={16} />}
            {project ? 'Save changes' : 'Create project'}
          </Button>
        </div>
      </div>
    </form>
  );
}
