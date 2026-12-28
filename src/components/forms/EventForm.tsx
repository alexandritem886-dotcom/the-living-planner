import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CalendarPlus, Save } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { useToast } from '../../context/ToastContext';
import { Button, Field } from '../ui';
import { ACCENT_COLORS, EVENT_CATEGORIES } from '../../data/constants';
import { makeId, nowIso } from '../../lib/dates';
import type { PlannerEvent } from '../../types';

const schema = z
  .object({
    title: z.string().trim().min(1, 'Name this event or time block').max(120, 'Keep the title under 120 characters'),
    date: z.string().min(1, 'Choose a date'),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    kind: z.enum(['event', 'block']),
    category: z.string().min(1, 'Choose a category'),
    location: z.string().max(160).optional(),
    notes: z.string().max(2000).optional(),
    color: z.string().optional(),
  })
  .refine((v) => !v.endTime || Boolean(v.startTime), { message: 'Add a start time first', path: ['startTime'] })
  .refine((v) => !v.startTime || !v.endTime || v.endTime > v.startTime, {
    message: 'End time should be after the start time',
    path: ['endTime'],
  });

type FormValues = z.infer<typeof schema>;

export function EventForm({
  event, defaults, defaultDate, onDone, onCancel,
}: {
  event?: PlannerEvent | null;
  defaults?: Partial<PlannerEvent>;
  defaultDate?: string;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const { state, addItem, updateItem } = usePlanner();
  const { toast } = useToast();
  const seed = event ?? defaults;
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: seed?.title ?? '',
      date: seed?.date ?? defaultDate ?? '',
      startTime: seed?.startTime ?? '',
      endTime: seed?.endTime ?? '',
      kind: seed?.kind ?? 'event',
      category: seed?.category ?? 'Personal',
      location: seed?.location ?? '',
      notes: seed?.notes ?? '',
      color: seed?.color ?? '',
    },
  });

  useEffect(() => {
    reset({
      title: seed?.title ?? '',
      date: seed?.date ?? defaultDate ?? '',
      startTime: seed?.startTime ?? '',
      endTime: seed?.endTime ?? '',
      kind: seed?.kind ?? 'event',
      category: seed?.category ?? 'Personal',
      location: seed?.location ?? '',
      notes: seed?.notes ?? '',
      color: seed?.color ?? '',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id]);

  const kind = watch('kind');
  const color = watch('color');

  const onSubmit = (values: FormValues) => {
    const payload = {
      title: values.title.trim(),
      date: values.date,
      startTime: values.startTime || undefined,
      endTime: values.startTime && values.endTime ? values.endTime : undefined,
      kind: values.kind,
      category: values.category.trim(),
      location: values.location?.trim() || undefined,
      notes: values.notes?.trim() || undefined,
      color: values.color || undefined,
    };
    if (event) {
      updateItem('events', event.id, payload);
      toast(values.kind === 'block' ? 'Time block updated' : 'Event updated');
    } else {
      addItem('events', { id: makeId('evt'), createdAt: nowIso(), ...payload });
      toast(values.kind === 'block' ? 'Time block added to your day' : 'Event added to your calendar');
    }
    onDone?.();
  };

  const categories = Array.from(new Set([...EVENT_CATEGORIES, ...(seed?.category ? [seed.category] : [])]));

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-plum-100/60 p-1">
        {(['event', 'block'] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => {
              setValue('kind', option, { shouldValidate: true });
              if (option === 'block') setValue('category', 'Time block');
              else if (watch('category') === 'Time block') setValue('category', 'Personal');
            }}
            className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${kind === option ? 'bg-white text-plum-800 shadow-sm' : 'text-plum-500 hover:text-plum-700'}`}
          >
            {option === 'event' ? 'Event or class' : 'Focus time block'}
          </button>
        ))}
      </div>

      <Field label={kind === 'block' ? 'Time block title' : 'Event title'} error={errors.title?.message} required>
        <input {...register('title')} className="input" placeholder={kind === 'block' ? 'e.g. Deep study: French grammar' : 'e.g. Diplomacy lecture'} autoFocus />
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Date" error={errors.date?.message} required>
          <input type="date" {...register('date')} className="input" />
        </Field>
        <Field label="Starts" error={errors.startTime?.message}>
          <input type="time" {...register('startTime')} className="input" />
        </Field>
        <Field label="Ends" error={errors.endTime?.message}>
          <input type="time" {...register('endTime')} className="input" />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" error={errors.category?.message}>
          <select {...register('category')} className="input">
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Location (optional)">
          <input {...register('location')} className="input" placeholder="Room, hall or link" />
        </Field>
      </div>

      <Field label="Colour (optional)">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setValue('color', '')}
            className={`chip ${!color ? 'chip-accent' : 'chip-soft'}`}
          >
            Theme default
          </button>
          {ACCENT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Use colour ${c}`}
              onClick={() => setValue('color', c)}
              className={`h-7 w-7 rounded-full transition hover:scale-110 ${color === c ? 'ring-2 ring-plum-400 ring-offset-2' : ''}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </Field>

      <Field label="Notes" error={errors.notes?.message}>
        <textarea {...register('notes')} rows={2} className="input resize-none" placeholder="Anything to remember?" />
      </Field>

      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit">
          {event ? <Save size={16} /> : <CalendarPlus size={16} />}
          {event ? 'Save changes' : kind === 'block' ? 'Add time block' : 'Add event'}
        </Button>
      </div>
    </form>
  );
}
