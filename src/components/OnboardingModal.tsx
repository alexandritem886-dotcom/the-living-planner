import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { DEFAULT_FIELD_PACK_ID, getFieldPack } from '../data/fieldPacks';
import { applyFieldPack, hasPlannerData } from '../lib/fieldPacks';
import { Button, Field, Modal } from './ui';
import { FieldPackChooser } from './FieldPackGrid';

/**
 * First-run welcome shown once. It is deliberately easy to skip and never blocks planning:
 * picking a field pack on an empty planner sets its starter disciplines, and everything stays editable.
 */
export function OnboardingModal() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const open = !state.settings.onboarded;
  const [selectedId, setSelectedId] = useState(state.settings.fieldPackId || DEFAULT_FIELD_PACK_ID);
  const [name, setName] = useState(state.settings.name);

  useEffect(() => {
    if (open) {
      setSelectedId(state.settings.fieldPackId || DEFAULT_FIELD_PACK_ID);
      setName(state.settings.name);
    }
  }, [open, state.settings.fieldPackId, state.settings.name]);

  const finish = (applyPack: boolean) => {
    const pack = getFieldPack(selectedId);
    const trimmed = name.trim();
    update((prev) => (applyPack
      ? applyFieldPack(prev, pack.id, { name: trimmed, replace: !hasPlannerData(prev) })
      : { settings: { ...prev.settings, name: trimmed, onboarded: true } }));
    toast(
      applyPack ? `${pack.name} is now your starting point — edit anything you like.` : 'Welcome — your planner is ready when you are.',
      'success',
    );
  };

  return (
    <Modal
      open={open}
      onClose={() => finish(false)}
      size="lg"
      title="Welcome to The Living Planner"
      subtitle="A calm planner that adapts to your field — not the other way around."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" onClick={() => finish(false)}>Maybe later</Button>
          <Button onClick={() => finish(true)}>
            <Sparkles size={15} /> Start with {getFieldPack(selectedId).name}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-plum-600">
          Pick the field closest to your life right now and we’ll shape your Atlas starter areas around it.
          Everything is editable, nothing is locked in, and you can switch or combine packs later in Settings.
        </p>
        <Field label="What should we call you? (optional)" hint="Only used for the greeting on your dashboard.">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input"
            placeholder="e.g. Ada"
            maxLength={40}
          />
        </Field>
        <div>
          <p className="label">Choose your field</p>
          <FieldPackChooser selectedId={selectedId} onSelect={setSelectedId} />
          <p className="mt-2.5 text-xs leading-relaxed text-plum-400">
            “University &amp; Study” keeps the original nine starter areas (University, Diplomacy, French, Mandarin, IT,
            Public Speaking, Income / Financial, Omniversity, Personal Life). The other packs start you with areas for
            that field instead — you can add, rename or delete any of them.
          </p>
        </div>
      </div>
    </Modal>
  );
}
