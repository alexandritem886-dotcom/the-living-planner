import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, NotebookPen, Save } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { useToast } from '../../context/ToastContext';
import { Button, Field } from '../ui';
import { JOURNAL_TYPES, MOODS } from '../../data/constants';
import { makeId, nowIso, todayInTimezone } from '../../lib/dates';
import type { JournalEntry, JournalType } from '../../types';

const schema = z.object({
  date: z.string().min(1, 'Choose a date'),
  title: z.string().trim().max(140, 'Keep the title under 140 characters').optional(),
  type: z.enum(['reflection', 'idea', 'note', 'gratitude', 'dream']),
  mood: z.string().optional(),
  tags: z.string().optional(),
  content: z.string().trim().min(1, 'Write a little something first').max(20000, 'This entry is very long — keep it under 20,000 characters'),
  isPrivate: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

export function JournalForm({
  entry, defaultDate, defaultType, defaultTitle, defaultContent, onDone, onCancel,
}: {
  entry?: JournalEntry | null;
  defaultDate?: string;
  defaultType?: JournalType;
  defaultTitle?: string;
  defaultContent?: string;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const { state, addItem, updateItem } = usePlanner();
  const { toast } = useToast();
  const today = todayInTimezone(state.settings.timezone);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: entry?.date ?? defaultDate ?? today,
      title: entry?.title ?? defaultTitle ?? '',
      type: entry?.type ?? defaultType ?? 'reflection',
      mood: entry?.mood ?? '',
      tags: entry?.tags.join(', ') ?? '',
      content: entry?.content ?? defaultContent ?? '',
      isPrivate: entry?.isPrivate ?? true,
    },
  });

  useEffect(() => {
    reset({
      date: entry?.date ?? defaultDate ?? today,
      title: entry?.title ?? '',
      type: entry?.type ?? defaultType ?? 'reflection',
      mood: entry?.mood ?? '',
      tags: entry?.tags.join(', ') ?? '',
      content: entry?.content ?? '',
      isPrivate: entry?.isPrivate ?? true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry?.id]);

  const onSubmit = (values: FormValues) => {
    const tags = Array.from(
      new Set(values.tags?.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean) ?? []),
    ).slice(0, 12);
    const payload = {
      date: values.date,
      title: values.title?.trim() || '',
      type: values.type,
      mood: values.mood || undefined,
      tags,
      content: values.content.trim(),
      isPrivate: values.isPrivate,
      updatedAt: nowIso(),
    };
    if (entry) {
      updateItem('journal', entry.id, payload);
      toast('Journal entry updated');
    } else {
      addItem('journal', { id: makeId('jr'), createdAt: nowIso(), ...payload });
      toast('Saved to your journal');
    }
    onDone?.();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Date" error={errors.date?.message} required>
          <input type="date" {...register('date')} className="input" />
        </Field>
        <Field label="Kind of entry">
          <select {...register('type')} className="input">
            {JOURNAL_TYPES.map((t) => <option key={t.value} value={t.value}>{t.emoji} {t.label}</option>)}
          </select>
        </Field>
        <Field label="Mood">
          <select {...register('mood')} className="input">
            <option value="">Not naming it</option>
            {MOODS.map((m) => <option key={m.value} value={m.value}>{m.emoji} {m.label}</option>)}
          </select>
        </Field>
      </div>

      <Field label="Title (optional)" error={errors.title?.message}>
        <input {...register('title')} className="input" placeholder="A few words to remember this by" autoFocus />
      </Field>

      <Field label="Entry" error={errors.content?.message} required>
        <textarea
          {...register('content')}
          rows={9}
          className="input resize-y font-sans text-[15px] leading-7"
          placeholder="Write freely. This page is yours."
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tags" hint="Separate with commas, e.g. gratitude, university">
          <input {...register('tags')} className="input" placeholder="reflection, ideas" />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-plum-100 bg-white/70 p-3.5">
          <input type="checkbox" {...register('isPrivate')} className="mt-0.5 h-4 w-4" />
          <span>
            <span className="flex items-center gap-1.5 text-sm font-semibold text-ink"><Lock size={13} /> Keep only on this device</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-plum-500">Private entries are never included in cloud sync. Backups still include them.</span>
          </span>
        </label>
      </div>

      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit">
          {entry ? <Save size={16} /> : <NotebookPen size={16} />}
          {entry ? 'Save entry' : 'Save to journal'}
        </Button>
      </div>
    </form>
  );
}
