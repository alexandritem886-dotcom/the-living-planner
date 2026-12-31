import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, Bot, Check, Eraser, ListChecks, Loader2, Send, Sparkles, Split, Wand2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import { makeId, nowIso } from '../lib/dates';
import type { Task } from '../types';
import {
  FREE_AI_COOLDOWN_SECONDS, askFreeAi, buildAssistantMessages, describeAiStatus, requestBreakdown,
} from '../lib/ai';
import {
  analyzeTaskFixes, applyTaskFixes, buildPlannerSnapshot, localAssistantReply, localBreakdown,
  openTasksForContext, type TaskFix,
} from '../lib/taskFixes';
import { Button, EmptyState, Field, PageHeader, SectionTitle } from '../components/ui';

export const CHAT_KEY = 'the-living-planner-ai-chat-v1';
const MAX_CHAT_MESSAGES = 40;

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  note?: string;
  ts: string;
}

const QUICK_PROMPTS = [
  'Help me plan today',
  'Fix my overdue tasks',
  'How do I organise tax paperwork?',
  'I feel stuck — what’s one small step?',
];

function loadChat(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((m): m is ChatMessage => Boolean(
        m && typeof m === 'object'
        && (m as ChatMessage).role && typeof (m as ChatMessage).content === 'string'
        && ((m as ChatMessage).role === 'user' || (m as ChatMessage).role === 'assistant'),
      ))
      .slice(-MAX_CHAT_MESSAGES);
  } catch {
    return [];
  }
}

function saveChat(messages: ChatMessage[]) {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-MAX_CHAT_MESSAGES)));
  } catch {
    // Chat history is a convenience; failing to store it should never break planning.
  }
}

/* ------------------------------ Fix my tasks ------------------------------ */

function FixTasksPanel({ fixes }: { fixes: TaskFix[] }) {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const [deselected, setDeselected] = useState<Set<string>>(() => new Set());

  const selected = fixes.filter((fix) => !deselected.has(fix.id));

  const toggle = (id: string) => {
    setDeselected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const apply = () => {
    if (selected.length === 0) return;
    const { tasks, applied } = applyTaskFixes(state.tasks, selected);
    update({ tasks });
    setDeselected(new Set());
    toast(`${applied} gentle fix${applied === 1 ? '' : 'es'} applied — nothing else was touched.`, 'success');
  };

  return (
    <section className="card card-pad">
      <SectionTitle
        title="Fix my tasks"
        subtitle="Built-in tidy-up rules that work offline. Nothing changes until you press Apply."
        action={<span className="chip chip-soft">{fixes.length} found</span>}
      />
      {fixes.length === 0 ? (
        <EmptyState
          compact
          icon={ListChecks}
          title="Nothing needs tidying"
          description="No overdue tasks and no messy titles right now. When something slips past its date, a gentle reschedule suggestion will appear here."
        />
      ) : (
        <>
          <ul className="space-y-2">
            {fixes.map((fix) => {
              const on = !deselected.has(fix.id);
              return (
                <li key={fix.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(fix.id)}
                    className={`flex w-full items-start gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition ${
                      on ? 'border-[var(--accent)]/50 bg-[var(--accent-2-soft)]/60' : 'border-plum-100 bg-white/60 opacity-70'
                    }`}
                  >
                    <span className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border ${on ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-plum-300 bg-white'}`} style={{ width: 18, height: 18 }}>
                      {on && <Check size={12} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="chip chip-soft px-2 py-0.5 text-[10px]">{fix.kind === 'reschedule' ? 'Reschedule' : 'Tidy title'}</span>
                        <span className="break-words text-sm font-semibold text-ink">{fix.title}</span>
                      </span>
                      <span className="mt-1 block break-words text-xs leading-snug text-plum-600">
                        {fix.kind === 'reschedule' ? `${fix.from} → ${fix.to}` : `“${fix.from}” → “${fix.to}”`}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-plum-400">{fix.reason}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-plum-100/70 pt-4">
            <p className="text-xs text-plum-400">{selected.length} of {fixes.length} selected</p>
            <Button onClick={apply} disabled={selected.length === 0}>
              <Wand2 size={15} /> Apply selected ({selected.length})
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

/* --------------------------- Break down a task ---------------------------- */

interface BreakdownSuggestion {
  title: string;
  steps: string[];
  source: 'free' | 'helper';
  note?: string;
  base?: Task;
}

function BreakdownPanel({ blockedReason }: { blockedReason: string | null }) {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const openTasks = useMemo(() => openTasksForContext(state, today, 60), [state, today]);

  const [taskId, setTaskId] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestion, setSuggestion] = useState<BreakdownSuggestion | null>(null);
  const [unchecked, setUnchecked] = useState<Set<number>>(() => new Set());

  const picked = taskId ? openTasks.find((task) => task.id === taskId) : undefined;
  const title = picked ? picked.title : customTitle.trim();
  const notes = picked ? picked.notes : customNotes.trim() || undefined;

  const suggest = async () => {
    if (!title) { toast('Pick a task or type what you want to break down.', 'error'); return; }
    setLoading(true);
    setSuggestion(null);
    setUnchecked(new Set());
    try {
      if (blockedReason) {
        setSuggestion({ title, steps: localBreakdown(title), source: 'helper', note: blockedReason, base: picked });
        return;
      }
      const result = await requestBreakdown(title, notes);
      if (result.ok) {
        setSuggestion({ title, steps: result.subtasks, source: 'free', base: picked });
      } else {
        setSuggestion({ title, steps: localBreakdown(title), source: 'helper', note: describeAiStatus(result.reason), base: picked });
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleStep = (index: number) => {
    setUnchecked((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index); else next.add(index);
      return next;
    });
  };

  const addSteps = () => {
    if (!suggestion) return;
    const chosen = suggestion.steps.filter((_, index) => !unchecked.has(index));
    if (chosen.length === 0) { toast('Select at least one step to add.', 'error'); return; }
    const base = suggestion.base;
    const created: Task[] = chosen.map((step) => ({
      id: makeId('task'),
      title: step,
      notes: `Step for: ${suggestion.title}`,
      done: false,
      priority: base?.priority ?? 'medium',
      category: base?.category,
      dueDate: base?.dueDate,
      projectId: base?.projectId,
      goalId: base?.goalId,
      createdAt: nowIso(),
    }));
    update((prev) => ({ tasks: [...prev.tasks, ...created] }));
    setSuggestion(null);
    setTaskId('');
    setCustomTitle('');
    setCustomNotes('');
    toast(`${created.length} step${created.length === 1 ? '' : 's'} added as tasks — adjust or remove any of them.`, 'success');
  };

  return (
    <section className="card card-pad">
      <SectionTitle
        title="Break it down"
        subtitle="Turn one task into a few small, doable steps. You choose which ones become tasks."
      />
      <div className="space-y-3">
        <Field label="Choose an open task">
          <select value={taskId} onChange={(e) => { setTaskId(e.target.value); setSuggestion(null); }} className="input">
            <option value="">Something else (type below)…</option>
            {openTasks.map((task) => (
              <option key={task.id} value={task.id}>{task.title}</option>
            ))}
          </select>
        </Field>
        {!picked && (
          <>
            <Field label="Or type a task" hint="For example: “Organise tax paperwork”.">
              <input value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} className="input" placeholder="What needs doing?" maxLength={140} />
            </Field>
            <Field label="Extra notes (optional)">
              <input value={customNotes} onChange={(e) => setCustomNotes(e.target.value)} className="input" placeholder="Any detail that helps split it up" maxLength={200} />
            </Field>
          </>
        )}
        <div className="flex justify-end">
          <Button onClick={() => { void suggest(); }} disabled={loading || !title}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : <Split size={15} />}
            {loading ? 'Thinking…' : blockedReason ? 'Suggest steps (built-in helper)' : 'Suggest steps'}
          </Button>
        </div>
      </div>

      {suggestion && (
        <div className="mt-4 rounded-2xl border border-plum-100 bg-white/70 p-3.5">
          <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-plum-500">
            <Sparkles size={13} className="text-[var(--accent)]" />
            {suggestion.source === 'free' ? 'Suggested by the free AI' : 'Suggested by the built-in helper (offline rules)'}
            {suggestion.note && <span className="chip chip-soft px-2 py-0.5 text-[10px]">{suggestion.note}</span>}
          </p>
          <p className="mt-1 break-words text-sm font-semibold text-ink">{suggestion.title}</p>
          <ul className="mt-2.5 space-y-1.5">
            {suggestion.steps.map((step, index) => {
              const on = !unchecked.has(index);
              return (
                <li key={`${index}-${step}`}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggleStep(index)}
                    className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition ${on ? 'border-[var(--accent)]/40 bg-[var(--accent-2-soft)]/50' : 'border-plum-100 bg-white/50 opacity-70'}`}
                  >
                    <span className={`mt-0.5 flex shrink-0 items-center justify-center rounded-md border ${on ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-plum-300 bg-white'}`} style={{ width: 18, height: 18 }}>
                      {on && <Check size={12} />}
                    </span>
                    <span className="min-w-0 flex-1 break-words text-sm leading-snug text-plum-700">{step}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-plum-400">Steps inherit the task’s priority, category and date.</p>
            <Button size="sm" onClick={addSteps} disabled={unchecked.size >= suggestion.steps.length}>
              <Check size={14} /> Add {suggestion.steps.length - unchecked.size} as tasks
            </Button>
          </div>
        </div>
      )}
      {blockedReason && (
        <p className="mt-3 text-[11px] leading-relaxed text-plum-400">{blockedReason} — the built-in helper gives general steps and needs no internet.</p>
      )}
    </section>
  );
}

/* ---------------------------------- Page ---------------------------------- */

export default function Assistant() {
  const { state } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();

  const [messages, setMessages] = useState<ChatMessage[]>(() => (typeof window === 'undefined' ? [] : loadChat()));
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [tick, setTick] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveChat(messages);
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      setTick((value) => value + 1);
      if (cooldownUntil <= Date.now()) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  const cooldownSeconds = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
  const coolingDown = cooldownSeconds > 0;
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const blockedReason = offline
    ? 'You appear to be offline'
    : coolingDown
      ? `Free AI cooling down for about ${cooldownSeconds}s`
      : null;
  void tick;

  const fixes = useMemo(() => analyzeTaskFixes(state.tasks, today), [state.tasks, today]);
  const openCount = state.tasks.filter((task) => !task.done).length;

  const clearChat = () => {
    setMessages([]);
    toast('Conversation cleared — your planner data is untouched.', 'info');
  };

  const send = async (raw: string) => {
    const prompt = raw.trim();
    if (!prompt || thinking) return;
    const userMsg: ChatMessage = { role: 'user', content: prompt, ts: nowIso() };
    const history = [...messages, userMsg].slice(-MAX_CHAT_MESSAGES);
    setMessages(history);
    setInput('');
    setThinking(true);
    const ask = async () => {
      try {
        if (blockedReason) {
          return {
            ok: false as const,
            reply: localAssistantReply(prompt, state, today),
            note: offline ? 'offline — built-in helper answered' : `free AI cooling down — built-in helper answered`,
          };
        }
        const snapshot = buildPlannerSnapshot(state, today);
        const result = await askFreeAi(buildAssistantMessages(
          history.map((m) => ({ role: m.role, content: m.content })),
          snapshot,
        ));
        if (result.ok) return { ok: true as const, reply: result.text, note: undefined };
        if (result.reason === 'rate_limited') {
          const wait = result.retryAfterSeconds ?? FREE_AI_COOLDOWN_SECONDS;
          setCooldownUntil(Date.now() + wait * 1000);
        }
        return { ok: false as const, reply: localAssistantReply(prompt, state, today), note: describeAiStatus(result.reason) };
      } catch {
        return { ok: false as const, reply: localAssistantReply(prompt, state, today), note: 'free AI unavailable — built-in helper answered' };
      } finally {
        setThinking(false);
      }
    };
    const outcome = await ask();
    const assistantMsg: ChatMessage = { role: 'assistant', content: outcome.reply, note: outcome.note, ts: nowIso() };
    setMessages((prev) => [...prev, assistantMsg].slice(-MAX_CHAT_MESSAGES));
  };

  const statusChip = offline
    ? 'Offline — built-in helper ready'
    : coolingDown
      ? `Free AI cooling down · ${cooldownSeconds}s`
      : 'Free AI ready · about 1 reply per 45s';

  return (
    <div>
      <PageHeader
        eyebrow="A calm helper, never a boss"
        title="AI Assistant"
        description="Tidy messy tasks, break big ones into small steps and think things through — with a free, keyless AI when you’re online and a built-in rule-based helper when you’re not. It never edits your planner unless you press Apply."
        icon={Bot}
      />

      <div className="mb-5 flex items-start gap-3 rounded-3xl border border-amber-200/80 bg-amber-50/70 px-4 py-3.5 text-sm leading-relaxed text-amber-900 sm:px-5">
        <AlertTriangle size={17} className="mt-0.5 shrink-0 text-amber-600" />
        <p>
          <span className="font-semibold">General information only — not professional tax, legal, financial or medical advice.</span>{' '}
          For tax or money questions it can help you organise documents and make a checklist, but rules differ by country:
          always confirm with a qualified professional or your local tax authority. Free AI is provided by Pollinations with
          no account or API key, and anonymous use is limited to roughly one reply every {FREE_AI_COOLDOWN_SECONDS} seconds.
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <section className="card flex min-h-[520px] flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-plum-100/70 px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent-soft)] to-[var(--accent-2-soft)] text-[var(--accent)]">
                <Bot size={17} />
              </span>
              <div>
                <h2 className="font-display text-xl font-semibold leading-none text-ink">Ask anything</h2>
                <p className="mt-1 text-xs text-plum-400">{statusChip}</p>
              </div>
            </div>
            {messages.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearChat}><Eraser size={14} /> Clear</Button>
            )}
          </div>

          <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5" aria-live="polite">
            {messages.length === 0 ? (
              <EmptyState
                compact
                icon={Sparkles}
                title="What’s on your mind?"
                description={`You have ${openCount} open task${openCount === 1 ? '' : 's'}. Ask for a gentle plan for today, help untangling tax paperwork, or pick a starter below.`}
              />
            ) : (
              messages.map((message, index) => (
                <div key={`${message.ts}-${index}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[92%] rounded-[22px] px-4 py-3 text-sm leading-relaxed sm:max-w-[85%] ${
                      message.role === 'user'
                        ? 'rounded-br-md bg-[var(--accent)] text-white shadow-sm'
                        : 'rounded-bl-md border border-plum-100 bg-white/80 text-plum-700'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                    {message.note && (
                      <p className="mt-2 inline-flex items-center rounded-full bg-plum-50 px-2 py-0.5 text-[10px] font-semibold text-plum-500">
                        {message.note}
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
            {thinking && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-[22px] rounded-bl-md border border-plum-100 bg-white/80 px-4 py-3 text-sm text-plum-500">
                  <Loader2 size={15} className="animate-spin" /> Thinking gently…
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-plum-100/70 bg-white/50 px-4 py-3.5 sm:px-5">
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => { void send(prompt); }}
                  disabled={thinking}
                  className="rounded-full border border-plum-200 bg-white/70 px-2.5 py-1 text-[11px] font-semibold text-plum-600 transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => { e.preventDefault(); void send(input); }}
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="input min-w-0 flex-1"
                placeholder="Ask for a gentle plan, a tidy-up or a breakdown…"
                aria-label="Message the assistant"
                maxLength={600}
                disabled={thinking}
              />
              <Button type="submit" disabled={thinking || !input.trim()} aria-label="Send message">
                <Send size={15} />
              </Button>
            </form>
            <p className="mt-2 text-[11px] leading-relaxed text-plum-400">
              Your messages are sent to the free public AI endpoint only when you press Send; the last {MAX_CHAT_MESSAGES} messages are
              kept in this browser. A short summary of your planner is shared with the free AI to personalise answers — never your journal or proof files.
            </p>
          </div>
        </section>

        <div className="space-y-5">
          <FixTasksPanel fixes={fixes} />
          <BreakdownPanel blockedReason={blockedReason} />
        </div>
      </div>
    </div>
  );
}
