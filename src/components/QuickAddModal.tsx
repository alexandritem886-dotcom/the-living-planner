import { CalendarPlus, CheckSquare, PenLine, Repeat2 } from 'lucide-react';
import { useUI, type QuickAddTab } from '../context/UIContext';
import { usePlanner } from '../context/PlannerContext';
import { useZonedNow } from '../lib/hooks';
import { Modal } from './ui';
import { TaskForm } from './forms/TaskForm';
import { EventForm } from './forms/EventForm';
import { JournalForm } from './forms/JournalForm';
import { RoutineForm } from './forms/RoutineForm';

const TABS: Array<{ id: QuickAddTab; label: string; icon: typeof CheckSquare }> = [
  { id: 'task', label: 'Task', icon: CheckSquare },
  { id: 'event', label: 'Event', icon: CalendarPlus },
  { id: 'note', label: 'Note', icon: PenLine },
  { id: 'routine', label: 'Routine', icon: Repeat2 },
];

export function QuickAddModal() {
  const { quickAdd, openQuickAdd, closeQuickAdd } = useUI();
  const { dateKey: today } = useZonedNow();
  const open = Boolean(quickAdd?.open);
  const tab = quickAdd?.tab ?? 'task';
  const options = quickAdd?.options ?? {};
  const activeDate = options.date || today;
  const prompt = options.prompt;

  return (
    <Modal
      open={open}
      onClose={closeQuickAdd}
      title="Quick add"
      subtitle="Capture it now, tend to it later."
      size="md"
    >
      <div className="mb-5 flex gap-1 overflow-x-auto rounded-full bg-plum-100/60 p-1 no-scrollbar" role="tablist" aria-label="Quick add type">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => openQuickAdd(id, options)}
            className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-sm font-semibold transition ${
              tab === id ? 'bg-white text-plum-800 shadow-sm' : 'text-plum-500 hover:text-plum-700'
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {tab === 'task' && (
        <TaskForm
          defaultDate={activeDate}
          onDone={closeQuickAdd}
          onCancel={closeQuickAdd}
        />
      )}
      {tab === 'event' && (
        <EventForm defaultDate={activeDate} onDone={closeQuickAdd} onCancel={closeQuickAdd} />
      )}
      {tab === 'note' && (
        <JournalForm
          defaultDate={activeDate}
          defaultType="note"
          defaultTitle={prompt ? 'A surprise reflection' : ''}
          defaultContent={prompt ? `Prompt: ${prompt}\n\n` : ''}
          onDone={closeQuickAdd}
          onCancel={closeQuickAdd}
        />
      )}
      {tab === 'routine' && <RoutineForm onDone={closeQuickAdd} onCancel={closeQuickAdd} />}
    </Modal>
  );
}
