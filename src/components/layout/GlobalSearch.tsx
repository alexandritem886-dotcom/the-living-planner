import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { buildSearchIndex, searchIndex } from '../../lib/search';
import { Modal } from '../ui';

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = usePlanner();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const index = useMemo(() => buildSearchIndex(state), [state]);
  const results = useMemo(() => searchIndex(index, query, 30), [index, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" hideClose>
      <div className="-mt-2">
        <div className="flex items-center gap-3 border-b border-plum-100 pb-4">
          <Search size={19} className="shrink-0 text-[var(--accent)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results[0]) go(results[0].path);
            }}
            placeholder="Search tasks, events, goals, journal, atlas…"
            className="w-full bg-transparent text-base text-ink outline-none placeholder:text-plum-400"
            aria-label="Search everything"
          />
          <button type="button" onClick={onClose} className="icon-btn h-8 w-8" aria-label="Close search">
            <X size={16} />
          </button>
        </div>

        <div className="mt-4 max-h-[55vh] overflow-y-auto pr-1">
          {!query.trim() && (
            <div className="rounded-3xl bg-plum-50/80 px-5 py-6 text-center">
              <p className="font-display text-xl font-semibold text-ink">Search your whole living world</p>
              <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-plum-500">
                Look across every task, event, routine, goal, project, subject, atlas topic, journal entry and proof record.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {['University', 'French', 'essay', 'project'].map((sample) => (
                  <button key={sample} type="button" onClick={() => setQuery(sample)} className="chip chip-soft hover:border-plum-200">
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          )}
          {query.trim() && results.length === 0 && (
            <div className="px-4 py-10 text-center">
              <p className="font-display text-xl font-semibold text-ink">Nothing found for “{query.trim()}”</p>
              <p className="mt-1 text-sm text-plum-500">Try a shorter phrase, or search by category or type.</p>
            </div>
          )}
          {results.length > 0 && (
            <ul className="space-y-1">
              {results.map((result) => (
                <li key={`${result.type}-${result.id}`}>
                  <button
                    type="button"
                    onClick={() => go(result.path)}
                    className="group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-[var(--accent-soft)]/70"
                  >
                    <span className="chip chip-accent w-[86px] shrink-0 justify-center">{result.type}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{result.title}</span>
                      <span className="block truncate text-xs text-plum-500">{result.subtitle}</span>
                    </span>
                    <ArrowUpRight size={15} className="shrink-0 text-plum-300 transition group-hover:text-[var(--accent)]" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-plum-100 pt-3 text-[11px] text-plum-400">
          <span>Press Enter to open the top result</span>
          <span><kbd className="rounded-md border border-plum-200 bg-white px-1.5 py-0.5 font-sans">Esc</kbd> to close</span>
        </div>
      </div>
    </Modal>
  );
}
