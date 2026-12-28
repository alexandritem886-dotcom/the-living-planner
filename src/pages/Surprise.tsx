import { useMemo, useState } from 'react';
import {
  History, Plus, RotateCcw, Sparkles, Tag, Trash2, Wand2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import { SurpriseExperience } from '../components/SurpriseExperience';
import {
  BUILTIN_SURPRISE_PROMPTS, getSurpriseCategories, getSurprisePrompts,
} from '../data/surprise';
import { formatMediumDate, makeId, relativeDayLabel } from '../lib/dates';
import type { SurpriseSettings } from '../types';
import {
  Button, ConfirmDialog, EmptyState, PageHeader, SectionTitle,
} from '../components/ui';

const FREQUENCIES: Array<{ value: SurpriseSettings['frequency']; label: string; description: string }> = [
  { value: 'daily', label: 'Daily', description: 'A fresh prompt each calendar day.' },
  { value: 'weekly', label: 'Weekly', description: 'One prompt to carry through the week.' },
  { value: 'anytime', label: 'Anytime', description: 'Draw a new prompt whenever you feel like it.' },
  { value: 'off', label: 'Paused', description: 'No automatic prompts — kept ones stay safe.' },
];

export default function Surprise() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const surprise = state.settings.surprise;

  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryEmoji, setNewCategoryEmoji] = useState('✨');
  const [promptText, setPromptText] = useState('');
  const [promptCategory, setPromptCategory] = useState('curiosity');
  const [deleteCategoryId, setDeleteCategoryId] = useState<string | null>(null);
  const [clearHistoryOpen, setClearHistoryOpen] = useState(false);

  const categories = getSurpriseCategories(surprise);
  const categoryMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const visiblePrompts = useMemo(() => getSurprisePrompts(surprise), [surprise]);

  const patchSurprise = (patch: Partial<SurpriseSettings>) => {
    update((prev) => ({ settings: { ...prev.settings, surprise: { ...prev.settings.surprise, ...patch } } }));
  };

  const setFrequency = (frequency: SurpriseSettings['frequency']) => {
    update((prev) => ({
      settings: {
        ...prev.settings,
        surprise: {
          ...prev.settings.surprise,
          frequency,
          periodKey: frequency === 'daily' || frequency === 'weekly' ? undefined : prev.settings.surprise.periodKey,
        },
      },
    }));
    const label = FREQUENCIES.find((f) => f.value === frequency)?.label ?? frequency;
    toast(frequency === 'off' ? 'Surprises paused — draw manually anytime.' : `Surprise rhythm set to ${label.toLowerCase()}`, 'info');
  };

  const toggleCategory = (categoryId: string) => {
    const active = surprise.activeCategoryIds.includes(categoryId);
    const next = active
      ? surprise.activeCategoryIds.filter((id) => id !== categoryId)
      : [...surprise.activeCategoryIds, categoryId];
    patchSurprise({ activeCategoryIds: next });
  };

  const promptCount = (categoryId: string) => {
    const builtin = BUILTIN_SURPRISE_PROMPTS.filter((p) => p.categoryId === categoryId && !surprise.hiddenPromptIds.includes(p.id)).length;
    const custom = surprise.customPrompts.filter((p) => p.categoryId === categoryId).length;
    return builtin + custom;
  };

  const addCategory = () => {
    const name = newCategoryName.trim();
    if (!name) { toast('Give the new category a name.', 'error'); return; }
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      toast('A category with that name already exists.', 'error');
      return;
    }
    const emoji = Array.from(newCategoryEmoji.trim())[0] ?? '✨';
    const id = makeId('scat');
    update((prev) => ({
      settings: {
        ...prev.settings,
        surprise: {
          ...prev.settings.surprise,
          customCategories: [...prev.settings.surprise.customCategories, { id, name, emoji }],
          activeCategoryIds: [...prev.settings.surprise.activeCategoryIds, id],
        },
      },
    }));
    setNewCategoryName('');
    setNewCategoryEmoji('✨');
    toast(`“${name}” added and switched on`);
  };

  const removeCategory = () => {
    if (!deleteCategoryId) return;
    const target = categories.find((c) => c.id === deleteCategoryId);
    update((prev) => {
      const s = prev.settings.surprise;
      return {
        settings: {
          ...prev.settings,
          surprise: {
            ...s,
            customCategories: s.customCategories.filter((c) => c.id !== deleteCategoryId),
            customPrompts: s.customPrompts.filter((p) => p.categoryId !== deleteCategoryId),
            activeCategoryIds: s.activeCategoryIds.filter((id) => id !== deleteCategoryId),
          },
        },
      };
    });
    setDeleteCategoryId(null);
    toast(target ? `“${target.name}” removed` : 'Category removed', 'info');
  };

  const addPrompt = () => {
    const text = promptText.trim();
    if (!text) { toast('Write the prompt you want to draw.', 'error'); return; }
    if (!categoryMap[promptCategory]) { toast('Choose a category for this prompt.', 'error'); return; }
    const id = makeId('cprompt');
    update((prev) => ({
      settings: {
        ...prev.settings,
        surprise: {
          ...prev.settings.surprise,
          customPrompts: [...prev.settings.surprise.customPrompts, { id, categoryId: promptCategory, text }],
          hiddenPromptIds: prev.settings.surprise.hiddenPromptIds.filter((h) => h !== id),
          activeCategoryIds: prev.settings.surprise.activeCategoryIds.includes(promptCategory)
            ? prev.settings.surprise.activeCategoryIds
            : [...prev.settings.surprise.activeCategoryIds, promptCategory],
        },
      },
    }));
    setPromptText('');
    toast('Prompt added to the drawer');
  };

  const removePrompt = (id: string) => {
    update((prev) => ({
      settings: {
        ...prev.settings,
        surprise: {
          ...prev.settings.surprise,
          customPrompts: prev.settings.surprise.customPrompts.filter((p) => p.id !== id),
        },
      },
    }));
    toast('Custom prompt removed', 'info');
  };

  const deleteCategoryTarget = deleteCategoryId ? categoryMap[deleteCategoryId] : null;
  const customCategoryIds = new Set(surprise.customCategories.map((c) => c.id));
  const activeCount = surprise.activeCategoryIds.filter((id) => categoryMap[id]).length;
  const totalActivePrompts = visiblePrompts.filter((p) => surprise.activeCategoryIds.includes(p.categoryId)).length;

  return (
    <div>
      <PageHeader
        eyebrow="A little nudge for your curiosity"
        title="Surprise Drawer"
        description="Curiosity prompts, tiny creative sparks, reflections, learning ideas and gentle challenges. Draw one whenever you need a nudge — or let a fresh one appear daily or weekly."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <SurpriseExperience />

          <section className="card card-pad">
            <div className="mb-3 flex items-center gap-2">
              <History size={16} className="text-[var(--accent)]" />
              <h3 className="font-display text-xl font-semibold text-ink">Full draw history</h3>
              <span className="ml-auto chip chip-soft">{surprise.history.length} kept</span>
            </div>
            {surprise.history.length === 0 ? (
              <EmptyState
                compact
                icon={History}
                title="Nothing drawn yet"
                description="Every prompt you draw is remembered here (up to the 60 most recent) so you can revisit an idea that stayed with you."
              />
            ) : (
              <>
                <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                  {surprise.history.map((entry, index) => (
                    <div key={`${entry.id}-${entry.drawnAt}-${index}`} className="flex items-start gap-3 rounded-2xl border border-plum-100/70 bg-white/60 px-3.5 py-2.5">
                      <span className="mt-0.5 text-base" aria-hidden="true">{categoryMap[entry.categoryId]?.emoji ?? '✨'}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-snug text-plum-700">{entry.text}</p>
                        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-plum-400">
                          {relativeDayLabel(entry.drawnAt.slice(0, 10), today)} · {formatMediumDate(entry.drawnAt.slice(0, 10))} · {categoryMap[entry.categoryId]?.name ?? 'Surprise'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex justify-end">
                  <Button variant="ghost" size="sm" onClick={() => setClearHistoryOpen(true)}><RotateCcw size={14} /> Clear history</Button>
                </div>
              </>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-5">
          {/* Frequency */}
          <section className="card card-pad">
            <SectionTitle title="Rhythm" subtitle="How often should a prompt be waiting for you?" />
            <div className="grid grid-cols-2 gap-2">
              {FREQUENCIES.map((f) => {
                const active = surprise.frequency === f.value;
                return (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setFrequency(f.value)}
                    aria-pressed={active}
                    className={`rounded-2xl border px-3 py-2.5 text-left transition ${active ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm' : 'border-plum-100 bg-white/60 hover:border-plum-300'}`}
                  >
                    <span className={`block text-sm font-bold ${active ? 'text-[var(--accent)]' : 'text-plum-700'}`}>{f.label}</span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-plum-500">{f.description}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 rounded-2xl bg-plum-50/70 px-3 py-2 text-[11px] leading-relaxed text-plum-500">
              {surprise.frequency === 'daily' && 'A new prompt is drawn automatically the first time you open the planner each day.'}
              {surprise.frequency === 'weekly' && `A new prompt is drawn at the start of each week (your weeks begin on ${state.settings.weekStartsOn === 1 ? 'Monday' : 'Sunday'}).`}
              {surprise.frequency === 'anytime' && 'The drawer stays open-ended: draw as often as you like, with no schedule at all.'}
              {surprise.frequency === 'off' && 'Automatic drawing is paused. You can still press “Draw another” whenever you want one.'}
              {' '}You can always draw extra prompts by hand.
            </p>
          </section>

          {/* Categories */}
          <section className="card card-pad">
            <SectionTitle
              title="Categories"
              subtitle="Switch the kinds of prompts you want to draw from."
              action={<span className="chip chip-soft">{activeCount}/{categories.length} on</span>}
            />
            <div className="space-y-2">
              {categories.map((cat) => {
                const active = surprise.activeCategoryIds.includes(cat.id);
                const count = promptCount(cat.id);
                return (
                  <div key={cat.id} className={`flex items-center gap-2 rounded-2xl border px-3 py-2 transition ${active ? 'border-[var(--accent)]/40 bg-[var(--accent-2-soft)]' : 'border-plum-100 bg-white/50'}`}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      aria-label={`${active ? 'Turn off' : 'Turn on'} ${cat.name} prompts`}
                      onClick={() => toggleCategory(cat.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span className="text-base" aria-hidden="true">{cat.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-sm font-semibold ${active ? 'text-ink' : 'text-plum-400'}`}>{cat.name}</span>
                        <span className="block text-[11px] text-plum-400">{count} {count === 1 ? 'prompt' : 'prompts'}</span>
                      </span>
                      <span className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${active ? 'bg-[var(--accent)]' : 'bg-plum-200'}`}>
                        <span className={`inline-block rounded-full bg-white shadow-sm transition-transform ${active ? 'translate-x-[18px]' : 'translate-x-1'}`} style={{ width: 14, height: 14 }} />
                      </span>
                    </button>
                    {customCategoryIds.has(cat.id) && (
                      <button
                        type="button"
                        onClick={() => setDeleteCategoryId(cat.id)}
                        className="icon-btn h-7 w-7 shrink-0 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete category ${cat.name}`}
                        title="Delete this custom category"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {activeCount === 0 && (
              <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                All categories are switched off, so nothing can be drawn. Turn at least one on.
              </p>
            )}
            <div className="mt-4 border-t border-plum-100/70 pt-4">
              <p className="label">Add your own category</p>
              <div className="flex gap-2">
                <input
                  value={newCategoryEmoji}
                  onChange={(e) => setNewCategoryEmoji(e.target.value)}
                  className="input input-sm w-14 shrink-0 text-center"
                  aria-label="Category emoji"
                  maxLength={4}
                />
                <input
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') addCategory(); }}
                  className="input input-sm min-w-0 flex-1"
                  placeholder="e.g. Poetry, Courage, Rest"
                  maxLength={32}
                  aria-label="New category name"
                />
                <Button size="sm" onClick={addCategory}><Plus size={14} /> Add</Button>
              </div>
              <p className="mt-1.5 text-[11px] text-plum-400">Emoji + a name. New categories start switched on.</p>
            </div>
          </section>

          {/* Custom prompts */}
          <section className="card card-pad">
            <SectionTitle
              title="Your own prompts"
              subtitle="Write a question or nudge you want to be surprised by later."
              action={<span className="chip chip-soft">{surprise.customPrompts.length}</span>}
            />
            <div className="space-y-2.5">
              <select
                value={promptCategory}
                onChange={(e) => setPromptCategory(e.target.value)}
                className="input input-sm"
                aria-label="Category for new prompt"
              >
                {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
              </select>
              <textarea
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                rows={3}
                className="input resize-none text-sm"
                placeholder="e.g. What would you try if you knew nobody would comment on it?"
                maxLength={240}
                aria-label="New prompt text"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-plum-400">{promptText.length}/240</span>
                <Button size="sm" onClick={addPrompt}><Wand2 size={14} /> Add prompt</Button>
              </div>
            </div>

            {surprise.customPrompts.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-plum-100/70 pt-4">
                {surprise.customPrompts.map((prompt) => (
                  <div key={prompt.id} className="flex items-start gap-2.5 rounded-2xl border border-plum-100/80 bg-white/60 px-3 py-2.5">
                    <Tag size={13} className="mt-1 shrink-0 text-[var(--accent)]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs leading-relaxed text-plum-700">{prompt.text}</p>
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-plum-400">
                        {categoryMap[prompt.categoryId]?.emoji} {categoryMap[prompt.categoryId]?.name ?? 'Uncategorised'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removePrompt(prompt.id)}
                      className="icon-btn h-7 w-7 shrink-0 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete custom prompt"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="rounded-3xl border border-plum-100 bg-white/60 px-4 py-3.5 text-xs leading-relaxed text-plum-500">
            <p className="flex items-center gap-1.5 font-semibold text-plum-700"><Sparkles size={13} className="text-[var(--accent)]" /> {totalActivePrompts} prompts in the pool</p>
            <p className="mt-1">That includes {visiblePrompts.length - surprise.customPrompts.length} built-in prompts and {surprise.customPrompts.length} of your own. Kept prompts live in the drawer above and stay available even when surprises are paused.</p>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(deleteCategoryId)}
        onClose={() => setDeleteCategoryId(null)}
        onConfirm={removeCategory}
        title="Delete this category?"
        description={deleteCategoryTarget ? `“${deleteCategoryTarget.name}” and any custom prompts inside it will be removed. Built-in prompts are never deleted.` : ''}
        confirmLabel="Delete category"
        danger
      />
      <ConfirmDialog
        open={clearHistoryOpen}
        onClose={() => setClearHistoryOpen(false)}
        onConfirm={() => {
          patchSurprise({ history: surprise.current ? [{ ...surprise.current }] : [] });
          toast('Draw history cleared', 'info');
        }}
        title="Clear draw history?"
        description="This only clears the list of prompts you have already drawn. Kept favourites, your own prompts and the current prompt stay."
        confirmLabel="Clear history"
      />
    </div>
  );
}
