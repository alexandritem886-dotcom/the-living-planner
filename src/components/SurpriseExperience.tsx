import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Heart, History, NotebookPen, RefreshCw, Settings2, Sparkles, X } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useUI } from '../context/UIContext';
import { useZonedNow } from '../lib/hooks';
import { getSurpriseCategories, pickSurprise } from '../data/surprise';
import { ensureSurprisePrompt } from '../lib/surprise';
import { relativeDayLabel, formatTime12, nowIso } from '../lib/dates';
import { BotanicalDecoration, Button, EmptyState, StarField } from './ui';

export function SurpriseExperience({
  onClose, showCustomizeLink = false,
}: {
  onClose?: () => void;
  showCustomizeLink?: boolean;
}) {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const { openQuickAdd } = useUI();
  const { dateKey: today, time } = useZonedNow();
  const navigate = useNavigate();
  const [categoryId, setCategoryId] = useState('');
  const initRef = useRef<string | null>(null);

  const surprise = state.settings.surprise;
  const frequency = surprise.frequency;
  const current = surprise.current;
  const categories = getSurpriseCategories(surprise);
  const categoryMap = Object.fromEntries(categories.map((c) => [c.id, c]));
  const activeCategories = categories.filter((c) => surprise.activeCategoryIds.includes(c.id));

  useEffect(() => {
    const key = `${today}|${frequency}`;
    if (initRef.current === key) return;
    initRef.current = key;
    if (frequency === 'off') return;
    update((prev) => {
      const { settings, drawn } = ensureSurprisePrompt(prev, today, { force: prev.settings.surprise.frequency === 'anytime' });
      return drawn ? { settings: { ...prev.settings, surprise: settings } } : {};
    });
  }, [today, frequency, update]);

  const drawPrompt = (pickedCategory?: string) => {
    const hasAny = pickSurprise(state.settings.surprise, { categoryId: pickedCategory });
    if (!hasAny) {
      toast('No prompts are available in that selection. Enable another category or add your own prompt.', 'info');
      return;
    }
    update((prev) => {
      const { settings } = ensureSurprisePrompt(prev, today, { force: true, categoryId: pickedCategory });
      return { settings: { ...prev.settings, surprise: settings } };
    });
  };

  const toggleFavorite = () => {
    if (!current) return;
    const exists = surprise.favorites.some((f) => f.id === current.id && f.text === current.text);
    update((prev) => {
      const s = prev.settings.surprise;
      const favs = exists
        ? s.favorites.filter((f) => !(f.id === current.id && f.text === current.text))
        : [{ id: current.id, text: current.text, categoryId: current.categoryId, addedAt: nowIso() }, ...s.favorites];
      return { settings: { ...prev.settings, surprise: { ...s, favorites: favs } } };
    });
    toast(exists ? 'Removed from favourites' : 'Kept in favourites', exists ? 'info' : 'success');
  };

  const reflectInJournal = () => {
    if (!current) return;
    onClose?.();
    openQuickAdd('note', { prompt: current.text });
  };

  const isFavorite = Boolean(current && surprise.favorites.some((f) => f.id === current.id && f.text === current.text));
  const category = current ? categoryMap[current.categoryId] : null;

  return (
    <div className="space-y-5">
      <section className="hero-panel relative overflow-hidden rounded-[32px] border border-white/80 p-6 shadow-lift sm:p-8">
        <BotanicalDecoration className="absolute -right-4 -top-2 h-52 w-52 text-[var(--accent)] opacity-80 sm:h-64 sm:w-64" />
        <StarField />
        <span className="washi -top-1 left-8 rotate-[-4deg]" />
        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="chip border-white/70 bg-white/70 text-[var(--theme-ink)] backdrop-blur">
              <Sparkles size={12} />
              {frequency === 'daily' ? 'Today’s little surprise' : frequency === 'weekly' ? 'This week’s little surprise' : frequency === 'off' ? 'Surprise Drawer' : 'A fresh little surprise'}
            </span>
            {category && (
              <span className="chip border-white/60 bg-white/55 text-[var(--theme-ink)]">
                <span aria-hidden="true">{category.emoji}</span> {category.name}
              </span>
            )}
          </div>

          {current ? (
            <div className="mt-7 max-w-2xl animate-fade-up" key={current.drawnAt + current.id}>
              <span className="font-display text-6xl leading-none text-[var(--accent)]/50" aria-hidden="true">“</span>
              <p className="-mt-5 font-display text-[26px] font-medium leading-[1.25] text-[var(--theme-ink)] sm:text-[32px]">
                {current.text}
              </p>
              <div className="mt-7 flex flex-wrap gap-2">
                <Button onClick={() => drawPrompt(categoryId || undefined)}>
                  <RefreshCw size={15} /> Draw another
                </Button>
                <Button variant="soft" onClick={reflectInJournal} className="border-white/70 bg-white/75">
                  <NotebookPen size={15} /> Reflect in Journal
                </Button>
                <Button variant="soft" onClick={toggleFavorite} className="border-white/70 bg-white/75" aria-pressed={isFavorite}>
                  <Heart size={15} className={isFavorite ? 'fill-rose-400 text-rose-400' : ''} /> {isFavorite ? 'Saved' : 'Keep'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-6 max-w-xl">
              <h3 className="font-display text-3xl font-semibold text-[var(--theme-ink)]">A small spark is waiting.</h3>
              <p className="mt-2 text-sm leading-relaxed text-plum-600">
                {activeCategories.length === 0
                  ? 'Enable at least one category below to draw a prompt.'
                  : 'Draw a curiosity prompt, a tiny creative nudge or a gentle challenge.'}
              </p>
              <Button className="mt-5" onClick={() => drawPrompt(categoryId || undefined)} disabled={activeCategories.length === 0}>
                <Sparkles size={15} /> Draw a prompt
              </Button>
            </div>
          )}
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-sm text-plum-500">
          <span className="font-semibold text-plum-700">Draw from</span>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="input input-sm w-auto max-w-[220px] py-1.5"
            aria-label="Filter prompts by category"
          >
            <option value="">All active categories</option>
            {activeCategories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
          </select>
        </div>
        {showCustomizeLink && (
          <Button variant="ghost" size="sm" onClick={() => { onClose?.(); navigate('/surprise'); }}>
            <Settings2 size={14} /> Customise the drawer <ArrowRight size={14} />
          </Button>
        )}
      </div>

      {surprise.favorites.length > 0 && (
        <section className="card card-pad">
          <div className="mb-3 flex items-center gap-2">
            <Heart size={16} className="text-rose-400" />
            <h3 className="font-display text-xl font-semibold text-ink">Kept prompts</h3>
          </div>
          <div className="space-y-2">
            {surprise.favorites.map((fav) => (
              <div key={fav.id + fav.addedAt} className="group flex items-start gap-3 rounded-2xl border border-plum-100/80 bg-white/65 px-4 py-3">
                <span className="mt-0.5 text-base" aria-hidden="true">{categoryMap[fav.categoryId]?.emoji ?? '✨'}</span>
                <p className="flex-1 text-sm leading-relaxed text-plum-700">{fav.text}</p>
                <button
                  type="button"
                  onClick={() => {
                    update((prev) => ({
                      settings: {
                        ...prev.settings,
                        surprise: {
                          ...prev.settings.surprise,
                          favorites: prev.settings.surprise.favorites.filter((f) => !(f.id === fav.id && f.addedAt === fav.addedAt)),
                        },
                      },
                    }));
                  }}
                  className="icon-btn h-7 w-7 opacity-60 hover:opacity-100"
                  aria-label="Remove from favourites"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card card-pad">
        <div className="mb-3 flex items-center gap-2">
          <History size={16} className="text-[var(--accent)]" />
          <h3 className="font-display text-xl font-semibold text-ink">Recently drawn</h3>
        </div>
        {surprise.history.length === 0 ? (
          <EmptyState
            compact
            icon={Sparkles}
            title="No draws yet"
            description="Your recent prompts will gather here so you can revisit an idea that stayed with you."
          />
        ) : (
          <div className="space-y-2.5">
            {surprise.history.slice(0, 6).map((entry, index) => (
              <div key={`${entry.id}-${entry.drawnAt}-${index}`} className="flex items-start gap-3 border-b border-plum-100/60 pb-2.5 last:border-0 last:pb-0">
                <span className="mt-0.5 text-base" aria-hidden="true">{categoryMap[entry.categoryId]?.emoji ?? '✨'}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug text-plum-700">{entry.text}</p>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-plum-400">
                    {relativeDayLabel(entry.drawnAt.slice(0, 10), today)} · {categoryMap[entry.categoryId]?.name ?? 'Surprise'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
