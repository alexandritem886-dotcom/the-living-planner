import { useMemo, useState } from 'react';
import {
  ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Info, Pencil, PiggyBank, Plus,
  Receipt, Trash2, TrendingDown, TrendingUp, Wallet,
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { useZonedNow } from '../lib/hooks';
import { addMonthsToKey, formatMediumDate, formatMonthYear, makeId, nowIso, MONTHS_SHORT } from '../lib/dates';
import { FINANCE_EXPENSE_CATEGORIES, FINANCE_INCOME_CATEGORIES } from '../data/constants';
import { CURRENCIES, formatMoney, getCurrency, normalizeCurrency, parseAmount } from '../lib/money';
import type { FinanceBudget, FinanceTransaction } from '../types';
import {
  Button, ConfirmDialog, EmptyState, Field, Modal, PageHeader, ProgressBar, SectionTitle,
  StatCard,
} from '../components/ui';

const TOOLTIP_STYLE = {
  borderRadius: 16,
  border: '1px solid #eadff0',
  background: '#fffafd',
  fontSize: 12,
  color: '#4a2c5e',
  boxShadow: '0 12px 30px -12px rgba(90, 52, 110, 0.25)',
};
const TOOLTIP_LABEL_STYLE = { color: '#4a2c5e', fontWeight: 600 };
const AXIS_TICK = { fontSize: 11, fill: '#9b7fae' };
const GRID_STROKE = '#efe4f3';
const PIE_COLORS = ['#b98ac9', '#e08aa8', '#8a6cc4', '#7fa98f', '#d9a441', '#6f9bc4', '#d68a6a', '#9a7fc4', '#c9a0dc', '#e6a4b8'];
const INCOME_COLOR = '#7fa98f';
const EXPENSE_COLOR = '#e08aa8';

function parseMonth(month: string): string {
  return /^\d{4}-\d{2}$/.test(month) ? month : month.slice(0, 7) || '2026-01';
}

function shiftMonth(month: string, delta: number): string {
  return addMonthsToKey(`${parseMonth(month)}-01`, delta).slice(0, 7);
}

/* ----------------------------- Transaction form --------------------------- */

function TransactionForm({
  tx, defaultDate, currency, onDone, onCancel,
}: {
  tx?: FinanceTransaction | null;
  defaultDate: string;
  currency: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { addItem, updateItem } = usePlanner();
  const { toast } = useToast();
  const [type, setType] = useState<'expense' | 'income'>(tx?.type ?? 'expense');
  const [amount, setAmount] = useState(tx ? String(tx.amount) : '');
  const [category, setCategory] = useState(tx?.category ?? FINANCE_EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(tx?.date ?? defaultDate);
  const [note, setNote] = useState(tx?.note ?? '');
  const categories = type === 'income' ? FINANCE_INCOME_CATEGORIES : FINANCE_EXPENSE_CATEGORIES;
  const listId = `finance-categories-${type}`;

  const switchType = (next: 'expense' | 'income') => {
    setType(next);
    const nextList = next === 'income' ? FINANCE_INCOME_CATEGORIES : FINANCE_EXPENSE_CATEGORIES;
    if (!nextList.includes(category)) setCategory(nextList[0]);
  };

  const submit = () => {
    const parsed = parseAmount(amount);
    if (parsed === null || parsed <= 0) { toast('Enter an amount greater than 0.', 'error'); return; }
    if (!date) { toast('Choose a date.', 'error'); return; }
    const payload = {
      type,
      amount: parsed,
      category: category.trim() || 'Other',
      date,
      note: note.trim() || undefined,
    };
    if (tx) {
      updateItem('financeTransactions', tx.id, payload);
      toast('Transaction updated');
    } else {
      addItem('financeTransactions', { id: makeId('tx'), createdAt: nowIso(), ...payload });
      toast(type === 'income' ? 'Income recorded.' : 'Expense recorded.');
    }
    onDone();
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => switchType('expense')}
          aria-pressed={type === 'expense'}
          className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-sm font-bold transition ${type === 'expense' ? 'border-rose-300 bg-rose-50 text-rose-600' : 'border-plum-100 bg-white/60 text-plum-500 hover:border-plum-300'}`}
        >
          <ArrowUpRight size={16} /> Expense
        </button>
        <button
          type="button"
          onClick={() => switchType('income')}
          aria-pressed={type === 'income'}
          className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-sm font-bold transition ${type === 'income' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-plum-100 bg-white/60 text-plum-500 hover:border-plum-300'}`}
        >
          <ArrowDownLeft size={16} /> Income
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Amount (${getCurrency(currency).code})`} required>
          <input type="number" min={0} step="any" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="input" placeholder="0.00" autoFocus />
        </Field>
        <Field label="Date" required>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </Field>
      </div>
      <Field label="Category" hint="Pick one or type your own — whatever fits your life." required>
        <input list={listId} value={category} onChange={(e) => setCategory(e.target.value)} className="input" placeholder="e.g. Food & Groceries" maxLength={40} />
        <datalist id={listId}>
          {categories.map((c) => <option key={c} value={c} />)}
        </datalist>
      </Field>
      <Field label="Note (optional)">
        <input value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="e.g. Weekly shop, bus pass, freelance invoice" maxLength={120} />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button onClick={submit}>{tx ? 'Save changes' : 'Add transaction'}</Button>
      </div>
    </div>
  );
}

/* ------------------------------- Budget form ------------------------------ */

function BudgetForm({
  budget, existingCategories, currency, onDone, onCancel,
}: {
  budget?: FinanceBudget | null;
  existingCategories: string[];
  currency: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { addItem, updateItem } = usePlanner();
  const { toast } = useToast();
  const [category, setCategory] = useState(budget?.category ?? '');
  const [limit, setLimit] = useState(budget ? String(budget.limit) : '');

  const submit = () => {
    const name = category.trim();
    if (!name) { toast('Choose or type a category to budget for.', 'error'); return; }
    const parsed = parseAmount(limit);
    if (parsed === null || parsed <= 0) { toast('Enter a monthly limit greater than 0.', 'error'); return; }
    const duplicate = existingCategories.some((c) => c.toLowerCase() === name.toLowerCase() && c.toLowerCase() !== budget?.category.toLowerCase());
    if (duplicate) { toast('You already have a budget for that category — edit it instead.', 'error'); return; }
    if (budget) {
      updateItem('financeBudgets', budget.id, { category: name, limit: parsed });
      toast('Budget updated');
    } else {
      addItem('financeBudgets', { id: makeId('budget'), category: name, limit: parsed, createdAt: nowIso() });
      toast(`Monthly budget set for ${name}.`);
    }
    onDone();
  };

  return (
    <div className="space-y-4">
      <Field label="Expense category" hint="Pick from the list or type your own — it should match the categories you use for expenses." required>
        <input list="finance-budget-categories" value={category} onChange={(e) => setCategory(e.target.value)} className="input" placeholder="e.g. Food & Groceries" autoFocus maxLength={40} />
        <datalist id="finance-budget-categories">
          {FINANCE_EXPENSE_CATEGORIES.map((c) => <option key={c} value={c} />)}
        </datalist>
      </Field>
      <Field label={`Monthly limit (${getCurrency(currency).code})`} required hint="A gentle ceiling, not a hard rule — going over is just information.">
        <input type="number" min={0} step="any" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} className="input" placeholder="0.00" />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button onClick={submit}>{budget ? 'Save changes' : 'Set budget'}</Button>
      </div>
    </div>
  );
}

/* ---------------------------------- Page ---------------------------------- */

export default function Finance() {
  const { state, update } = usePlanner();
  const { toast } = useToast();
  const { dateKey: today } = useZonedNow();
  const currency = normalizeCurrency(state.settings.currency);
  const currencyInfo = getCurrency(currency);

  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [txForm, setTxForm] = useState<{ open: boolean; tx?: FinanceTransaction | null }>({ open: false });
  const [budgetForm, setBudgetForm] = useState<{ open: boolean; budget?: FinanceBudget | null }>({ open: false });
  const [txDelete, setTxDelete] = useState<FinanceTransaction | null>(null);
  const [budgetDelete, setBudgetDelete] = useState<FinanceBudget | null>(null);

  const transactions = state.financeTransactions;
  const budgets = state.financeBudgets;
  const currentMonth = parseMonth(month);
  const thisMonth = today.slice(0, 7);

  const monthTx = useMemo(
    () => transactions
      .filter((tx) => tx.date.slice(0, 7) === currentMonth)
      .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date))),
    [transactions, currentMonth],
  );

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of monthTx) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    const net = income - expense;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : null;
    return { income, expense, net, savingsRate };
  }, [monthTx]);

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of monthTx) {
      if (tx.type !== 'expense') continue;
      map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
    }
    const total = Array.from(map.values()).reduce((sum, v) => sum + v, 0);
    return Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount, share: total > 0 ? Math.round((amount / total) * 100) : 0 }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthTx]);

  const trend = useMemo(() => {
    const months: Array<{ key: string; label: string; income: number; expense: number }> = [];
    for (let i = 5; i >= 0; i -= 1) {
      const key = shiftMonth(currentMonth, -i);
      months.push({ key, label: MONTHS_SHORT[Number(key.slice(5, 7)) - 1] ?? key, income: 0, expense: 0 });
    }
    const index = new Map(months.map((m) => [m.key, m]));
    for (const tx of transactions) {
      const bucket = index.get(tx.date.slice(0, 7));
      if (!bucket) continue;
      if (tx.type === 'income') bucket.income += tx.amount;
      else bucket.expense += tx.amount;
    }
    return months;
  }, [transactions, currentMonth]);

  const trendHasData = trend.some((m) => m.income > 0 || m.expense > 0);

  const budgetRows = useMemo(() => budgets
    .map((budget) => {
      const spent = monthTx
        .filter((tx) => tx.type === 'expense' && tx.category.toLowerCase() === budget.category.toLowerCase())
        .reduce((sum, tx) => sum + tx.amount, 0);
      const pct = budget.limit > 0 ? Math.round((spent / budget.limit) * 100) : 0;
      return { budget, spent, pct, over: spent > budget.limit, remaining: budget.limit - spent };
    })
    .sort((a, b) => b.pct - a.pct), [budgets, monthTx]);

  const filteredTx = typeFilter === 'all' ? monthTx : monthTx.filter((tx) => tx.type === typeFilter);
  const shownTx = filteredTx.slice(0, 60);

  const setCurrency = (next: string) => {
    update((prev) => ({ settings: { ...prev.settings, currency: next } }));
    toast(`Currency set to ${getCurrency(next).code}. Existing amounts keep their numbers — nothing is converted.`, 'info');
  };

  const confirmDeleteTx = () => {
    if (!txDelete) return;
    const id = txDelete.id;
    update((prev) => ({ financeTransactions: prev.financeTransactions.filter((tx) => tx.id !== id) }));
    toast('Transaction removed.', 'info');
  };

  const confirmDeleteBudget = () => {
    if (!budgetDelete) return;
    const id = budgetDelete.id;
    update((prev) => ({ financeBudgets: prev.financeBudgets.filter((b) => b.id !== id) }));
    toast('Budget removed — your transactions are untouched.', 'info');
  };

  const prevMonthLabel = formatMonthYear(shiftMonth(currentMonth, -1));
  const nextMonthLabel = formatMonthYear(shiftMonth(currentMonth, 1));

  return (
    <div>
      <PageHeader
        eyebrow="Clear, calm money overview"
        title="Finance Tracker"
        description="Log income and expenses in seconds, set gentle monthly budgets and see where your money goes. Everything stays in this browser — it’s a personal record, not a bank connection and not financial advice."
        actions={
          <>
            <label className="flex items-center gap-2">
              <span className="sr-only">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="input w-auto py-2 text-xs font-semibold"
                aria-label="Currency"
              >
                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} · {c.label}</option>)}
              </select>
            </label>
            <Button onClick={() => setTxForm({ open: true, tx: null })}><Plus size={16} /> Add transaction</Button>
          </>
        }
      />

      <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setMonth(shiftMonth(currentMonth, -1))} className="icon-btn h-9 w-9" aria-label={`Previous month (${prevMonthLabel})`} title={prevMonthLabel}>
            <ChevronLeft size={17} />
          </button>
          <div className="min-w-[128px] text-center">
            <p className="font-display text-xl font-semibold leading-none text-ink">{formatMonthYear(currentMonth)}</p>
            <p className="mt-1 text-[11px] text-plum-400">{monthTx.length} {monthTx.length === 1 ? 'transaction' : 'transactions'}</p>
          </div>
          <button type="button" onClick={() => setMonth(shiftMonth(currentMonth, 1))} className="icon-btn h-9 w-9" aria-label={`Next month (${nextMonthLabel})`} title={nextMonthLabel}>
            <ChevronRight size={17} />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={currentMonth}
            onChange={(e) => { if (e.target.value) setMonth(parseMonth(e.target.value)); }}
            className="input w-auto py-2 text-xs font-semibold"
            aria-label="Jump to month"
          />
          {currentMonth !== thisMonth && (
            <Button variant="soft" size="sm" onClick={() => setMonth(thisMonth)}>Back to this month</Button>
          )}
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Income this month" value={formatMoney(totals.income, currency)} hint={formatMonthYear(currentMonth)} icon={<ArrowDownLeft size={17} />} tone="sage" />
        <StatCard label="Expenses this month" value={formatMoney(totals.expense, currency)} hint={`${monthTx.filter((tx) => tx.type === 'expense').length} expense ${monthTx.filter((tx) => tx.type === 'expense').length === 1 ? 'entry' : 'entries'}`} icon={<ArrowUpRight size={17} />} tone="rose" />
        <StatCard
          label="Net this month"
          value={formatMoney(totals.net, currency)}
          hint={totals.net >= 0 ? 'Income minus expenses' : 'Expenses were higher than income'}
          icon={totals.net >= 0 ? <TrendingUp size={17} /> : <TrendingDown size={17} />}
          tone={totals.net >= 0 ? 'accent' : 'amber'}
        />
        <StatCard
          label="Savings rate"
          value={totals.savingsRate != null ? `${totals.savingsRate}%` : '—'}
          hint={totals.savingsRate != null ? 'Share of income kept this month' : 'Add income to see this'}
          icon={<PiggyBank size={17} />}
          tone="lilac"
        />
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        {/* Spending by category */}
        <section className="card card-pad min-w-0">
          <SectionTitle
            title="Where the money went"
            subtitle={`Expenses by category · ${formatMonthYear(currentMonth)}`}
            action={<span className="chip chip-soft">{expenseByCategory.length} {expenseByCategory.length === 1 ? 'category' : 'categories'}</span>}
          />
          {expenseByCategory.length === 0 ? (
            <EmptyState
              compact
              icon={Receipt}
              title="No expenses this month yet"
              description="Add an expense and this donut will show how your spending is shared across categories."
              action={<Button variant="soft" size="sm" onClick={() => setTxForm({ open: true, tx: null })}><Plus size={14} /> Add an expense</Button>}
            />
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="h-[210px] w-full max-w-[240px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseByCategory}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={58}
                      outerRadius={92}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {expenseByCategory.map((entry, index) => (
                        <Cell key={entry.category} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(value) => formatMoney(Number(value), currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="min-w-0 flex-1 space-y-2">
                {expenseByCategory.slice(0, 8).map((entry, index) => (
                  <li key={entry.category} className="flex items-center gap-2 text-xs">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PIE_COLORS[index % PIE_COLORS.length] }} />
                    <span className="min-w-0 flex-1 truncate font-semibold text-plum-700">{entry.category}</span>
                    <span className="shrink-0 text-plum-400">{entry.share}%</span>
                    <span className="w-[74px] shrink-0 text-right font-bold text-ink">{formatMoney(entry.amount, currency)}</span>
                  </li>
                ))}
                {expenseByCategory.length > 8 && (
                  <li className="text-[11px] text-plum-400">+{expenseByCategory.length - 8} smaller {expenseByCategory.length - 8 === 1 ? 'category' : 'categories'}</li>
                )}
              </ul>
            </div>
          )}
        </section>

        {/* 6-month trend */}
        <section className="card card-pad min-w-0">
          <SectionTitle
            title="Income vs expenses"
            subtitle={`Six months up to ${formatMonthYear(currentMonth)}`}
            action={
              <span className="flex items-center gap-2 text-[11px] font-semibold text-plum-500">
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: INCOME_COLOR }} /> Income</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: EXPENSE_COLOR }} /> Expenses</span>
              </span>
            }
          />
          {!trendHasData ? (
            <EmptyState
              compact
              icon={Wallet}
              title="Your monthly trend will appear here"
              description="Once you log income or expenses, this chart compares the last six months at a glance."
            />
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={4}>
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke={GRID_STROKE} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} />
                  <YAxis tickLine={false} axisLine={false} tick={AXIS_TICK} width={52} tickFormatter={(v) => `${currencyInfo.symbol}${v >= 1000 ? `${Math.round(v / 100) / 10}k` : v}`} />
                  <Tooltip
                    cursor={{ fill: 'rgba(224, 138, 168, 0.08)' }}
                    contentStyle={TOOLTIP_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                    formatter={(value) => formatMoney(Number(value), currency)}
                  />
                  <Bar dataKey="income" name="Income" fill={INCOME_COLOR} radius={[6, 6, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="expense" name="Expenses" fill={EXPENSE_COLOR} radius={[6, 6, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <div className="mb-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* Budgets */}
        <section className="card card-pad min-w-0">
          <SectionTitle
            title="Monthly budgets"
            subtitle={`Gentle spending ceilings for ${formatMonthYear(currentMonth)} — going over is information, not failure.`}
            action={<Button variant="soft" size="sm" onClick={() => setBudgetForm({ open: true, budget: null })}><Plus size={14} /> New budget</Button>}
          />
          {budgetRows.length === 0 ? (
            <EmptyState
              compact
              icon={PiggyBank}
              title="No budgets set yet"
              description="Pick a category like Food & Groceries or Transport and set a soft monthly limit. You’ll see a calm progress bar instead of a warning siren."
              action={<Button variant="soft" size="sm" onClick={() => setBudgetForm({ open: true, budget: null })}><Plus size={14} /> Set your first budget</Button>}
            />
          ) : (
            <ul className="space-y-3.5">
              {budgetRows.map(({ budget, spent, pct, over, remaining }) => (
                <li key={budget.id} className="rounded-2xl border border-plum-100 bg-white/60 px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{budget.category}</p>
                      <p className="mt-0.5 text-xs text-plum-400">
                        {formatMoney(spent, currency)} of {formatMoney(budget.limit, currency)} · {over ? `${formatMoney(Math.abs(remaining), currency)} over — adjust next month or let it be` : `${formatMoney(remaining, currency)} left`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <span className={`mr-1 text-xs font-bold ${over ? 'text-rose-500' : pct >= 80 ? 'text-amber-600' : 'text-plum-500'}`}>{pct}%</span>
                      <button type="button" onClick={() => setBudgetForm({ open: true, budget })} className="icon-btn h-8 w-8" aria-label={`Edit budget for ${budget.category}`} title="Edit budget">
                        <Pencil size={14} />
                      </button>
                      <button type="button" onClick={() => setBudgetDelete(budget)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete budget for ${budget.category}`} title="Delete budget">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <ProgressBar value={Math.min(100, pct)} color={over ? '#e08aa8' : pct >= 80 ? '#d9a441' : '#7fa98f'} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Transactions */}
        <section className="card min-w-0 overflow-hidden">
          <div className="border-b border-plum-100/70 px-4 pb-3.5 pt-5 sm:px-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="section-title">{formatMonthYear(currentMonth)} transactions</h2>
                <p className="mt-0.5 text-sm text-plum-500">Newest first. Edit or remove anything you mis-typed.</p>
              </div>
              <div className="flex items-center gap-1 rounded-full border border-plum-100 bg-white/70 p-1">
                {(['all', 'income', 'expense'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTypeFilter(value)}
                    aria-pressed={typeFilter === value}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize transition ${typeFilter === value ? 'bg-[var(--accent)] text-white' : 'text-plum-500 hover:text-plum-700'}`}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {filteredTx.length === 0 ? (
            <EmptyState
              compact
              icon={Receipt}
              title={monthTx.length === 0 ? 'Nothing recorded this month' : `No ${typeFilter} entries this month`}
              description={monthTx.length === 0 ? 'Add an income or expense to start building a clear picture of this month.' : 'Try a different filter, or add an entry for this month.'}
              action={<Button variant="soft" size="sm" onClick={() => setTxForm({ open: true, tx: null })}><Plus size={14} /> Add transaction</Button>}
            />
          ) : (
            <>
              <ul className="divide-y divide-plum-100/60">
                {shownTx.map((tx) => (
                  <li key={tx.id} className="flex items-start gap-3 px-4 py-3 transition hover:bg-plum-50/40 sm:px-5">
                    <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tx.type === 'income' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-500'}`}>
                      {tx.type === 'income' ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <p className="text-sm font-semibold text-ink">{tx.category}</p>
                        <span className="text-[11px] text-plum-400">{formatMediumDate(tx.date)}</span>
                      </div>
                      {tx.note && <p className="mt-0.5 break-words text-xs text-plum-500">{tx.note}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <span className={`mr-1 text-sm font-bold tabular-nums ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-500'}`}>
                        {tx.type === 'income' ? '+' : '−'}{formatMoney(tx.amount, currency)}
                      </span>
                      <button type="button" onClick={() => setTxForm({ open: true, tx })} className="icon-btn h-8 w-8" aria-label={`Edit ${tx.category} transaction`} title="Edit">
                        <Pencil size={14} />
                      </button>
                      <button type="button" onClick={() => setTxDelete(tx)} className="icon-btn h-8 w-8 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${tx.category} transaction`} title="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              {filteredTx.length > shownTx.length && (
                <p className="border-t border-plum-100/70 px-4 py-2.5 text-center text-[11px] text-plum-400 sm:px-5">
                  Showing the latest {shownTx.length} of {filteredTx.length} transactions this month.
                </p>
              )}
            </>
          )}
        </section>
      </div>

      <div className="card flex items-start gap-2.5 rounded-3xl px-4 py-3.5 text-xs leading-relaxed text-plum-500 sm:px-5">
        <Info size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" />
        <p>
          <span className="font-semibold text-plum-700">Private by design.</span> Your transactions and budgets are stored only in this
          browser (and in your own JSON backups or optional Supabase sync) — the planner never connects to your bank. Amounts are entered
          manually; changing the currency symbol does not convert past amounts. This page is a personal record and general information,
          not financial or tax advice.
        </p>
      </div>

      <Modal
        open={txForm.open}
        onClose={() => setTxForm({ open: false, tx: null })}
        title={txForm.tx ? 'Edit transaction' : 'Add transaction'}
        subtitle={txForm.tx ? undefined : 'A quick note of money in or money out.'}
        size="md"
      >
        {txForm.open && (
          <TransactionForm
            tx={txForm.tx}
            defaultDate={today}
            currency={currency}
            onDone={() => setTxForm({ open: false, tx: null })}
            onCancel={() => setTxForm({ open: false, tx: null })}
          />
        )}
      </Modal>

      <Modal
        open={budgetForm.open}
        onClose={() => setBudgetForm({ open: false, budget: null })}
        title={budgetForm.budget ? 'Edit budget' : 'New monthly budget'}
        subtitle={budgetForm.budget ? undefined : 'A soft ceiling for one spending category.'}
        size="md"
      >
        {budgetForm.open && (
          <BudgetForm
            budget={budgetForm.budget}
            existingCategories={budgets.map((b) => b.category)}
            currency={currency}
            onDone={() => setBudgetForm({ open: false, budget: null })}
            onCancel={() => setBudgetForm({ open: false, budget: null })}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(txDelete)}
        onClose={() => setTxDelete(null)}
        onConfirm={confirmDeleteTx}
        title="Delete this transaction?"
        description={txDelete ? `${txDelete.type === 'income' ? 'Income' : 'Expense'} of ${formatMoney(txDelete.amount, currency)} (${txDelete.category}, ${formatMediumDate(txDelete.date)}) will be removed permanently.` : ''}
        confirmLabel="Delete transaction"
        danger
      />

      <ConfirmDialog
        open={Boolean(budgetDelete)}
        onClose={() => setBudgetDelete(null)}
        onConfirm={confirmDeleteBudget}
        title="Delete this budget?"
        description={budgetDelete ? `The monthly budget for “${budgetDelete.category}” will be removed. Your transactions are not affected.` : ''}
        confirmLabel="Delete budget"
        danger
      />
    </div>
  );
}
