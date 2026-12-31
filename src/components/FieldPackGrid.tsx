import { Check, Plus } from 'lucide-react';
import { FIELD_PACKS, type FieldPack } from '../data/fieldPacks';
import { Button } from './ui';

export function PackChips({ pack, limit = 5 }: { pack: FieldPack; limit?: number }) {
  const shown = pack.disciplines.slice(0, limit);
  const extra = pack.disciplines.length - shown.length;
  return (
    <span className="mt-2 flex flex-wrap gap-1.5">
      {shown.map((discipline) => (
        <span key={discipline.name} className="rounded-full border border-plum-100 bg-white/70 px-2 py-0.5 text-[10.5px] font-semibold text-plum-600">
          {discipline.name}
        </span>
      ))}
      {extra > 0 && (
        <span className="rounded-full bg-plum-50 px-2 py-0.5 text-[10.5px] font-semibold text-plum-400">+{extra} more</span>
      )}
    </span>
  );
}

export function FieldPackChooser({ selectedId, onSelect }: { selectedId: string; onSelect: (id: string) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Field starter pack">
      {FIELD_PACKS.map((pack) => {
        const selected = pack.id === selectedId;
        return (
          <button
            key={pack.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(pack.id)}
            className={`relative rounded-[22px] border p-4 text-left transition ${
              selected
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]/70 shadow-soft'
                : 'border-plum-100 bg-white/70 hover:border-plum-200 hover:bg-white'
            }`}
          >
            <span className="flex items-start gap-2.5">
              <span className="text-2xl leading-none" aria-hidden="true">{pack.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
                  {pack.name}
                  {selected && <Check size={14} className="shrink-0 text-[var(--accent)]" />}
                </span>
                <span className="mt-0.5 block text-[10.5px] font-semibold uppercase tracking-wider text-plum-400">{pack.tagline}</span>
              </span>
            </span>
            <span className="mt-2 block text-xs leading-relaxed text-plum-500">{pack.description}</span>
            <PackChips pack={pack} limit={4} />
          </button>
        );
      })}
    </div>
  );
}

export function FieldPackGallery({
  currentPackId,
  onApply,
}: {
  currentPackId: string;
  onApply: (pack: FieldPack) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {FIELD_PACKS.map((pack) => {
        const current = pack.id === currentPackId;
        return (
          <div
            key={pack.id}
            className={`flex flex-col rounded-[22px] border p-4 ${
              current ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50' : 'border-plum-100 bg-white/70'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <span className="text-2xl leading-none" aria-hidden="true">{pack.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink">
                  {pack.name}
                  {current && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                      <Check size={11} /> Current
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-plum-400">{pack.tagline}</p>
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-plum-500">{pack.description}</p>
            <div className="flex-1">
              <PackChips pack={pack} limit={4} />
            </div>
            <div className="mt-3">
              <Button size="sm" variant={current ? 'ghost' : 'soft'} onClick={() => onApply(pack)}>
                <Plus size={14} /> {current ? 'Re-add any missing areas' : 'Add to my Atlas'}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
