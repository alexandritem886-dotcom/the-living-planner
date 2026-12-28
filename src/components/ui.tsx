import {
  createElement,
  isValidElement,
  useEffect,
  type ButtonHTMLAttributes,
  type ComponentType,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen, Cherry, Cloud, Compass, Crown, Feather, Flame, Flower2, Gem, Heart,
  Leaf, Moon, Orbit, Snowflake, Sparkles, Star, Sun, TreePine, Wand2, Waves, Wind, X,
  type LucideIcon,
} from 'lucide-react';

/* ---------------------------------- Modal --------------------------------- */

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  hideClose?: boolean;
}

const modalSizes: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-xl',
  lg: 'sm:max-w-3xl',
  xl: 'sm:max-w-5xl',
};

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', hideClose }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-plum-900/30 p-0 backdrop-blur-[3px] animate-fade-in sm:items-center sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Dialog'}
        tabIndex={-1}
        className={`flex max-h-[93vh] w-full flex-col overflow-hidden rounded-t-[30px] border border-white/80 bg-[#fdfafc] shadow-lift outline-none animate-fade-up sm:rounded-[30px] ${modalSizes[size]}`}
      >
        {(title || !hideClose) && (
          <div className="flex items-start justify-between gap-4 border-b border-plum-100/70 px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
            <div className="min-w-0">
              {title && <h2 className="font-display text-2xl font-semibold leading-tight text-ink">{title}</h2>}
              {subtitle && <p className="mt-1 text-sm text-plum-500">{subtitle}</p>}
            </div>
            {!hideClose && (
              <button type="button" onClick={onClose} className="icon-btn -mr-1 -mt-1" aria-label="Close dialog">
                <X size={18} />
              </button>
            )}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-plum-100/70 bg-white/50 px-5 py-4 sm:px-7">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/* ---------------------------------- Drawer -------------------------------- */

export function Drawer({
  open, onClose, title, subtitle, children, footer, wide,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[85] flex justify-end bg-plum-900/30 backdrop-blur-[3px] animate-fade-in" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Panel'}
        className={`flex h-full w-full flex-col overflow-hidden border-l border-white/80 bg-[#fdfafc] shadow-lift animate-fade-up ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-plum-100/70 px-5 py-5 sm:px-7">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-semibold leading-tight text-ink">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-plum-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="icon-btn -mr-1" aria-label="Close panel">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">{children}</div>
        {footer && <div className="border-t border-plum-100/70 bg-white/50 px-5 py-4 sm:px-7">{footer}</div>}
      </aside>
    </div>,
    document.body,
  );
}

/* --------------------------------- Buttons -------------------------------- */

export function Button({
  variant = 'primary', size = 'md', className = '', ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'soft' | 'ghost' | 'danger';
  size?: 'md' | 'sm';
}) {
  const variantClass = variant === 'primary' ? 'btn-primary' : variant === 'soft' ? 'btn-soft' : variant === 'danger' ? 'btn-danger' : 'btn-ghost';
  return <button type={props.type ?? 'button'} className={`btn ${variantClass} ${size === 'sm' ? 'btn-sm' : ''} ${className}`} {...props} />;
}

/* -------------------------------- PageHeader ------------------------------ */

export function PageHeader({
  eyebrow, title, description, actions, icon: Icon,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <div className="mb-2 flex items-center gap-2">
            {Icon && <Icon size={14} className="text-[var(--accent)]" />}
            <p className="eyebrow">{eyebrow}</p>
          </div>
        )}
        <h1 className="page-title">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-plum-500 sm:text-[15px]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/* ------------------------------- SectionTitle ----------------------------- */

export function SectionTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-plum-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------- EmptyState ------------------------------- */

export function EmptyState({
  icon: Icon, title, description, action, compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center justify-center rounded-3xl border border-dashed border-plum-200/80 bg-white/45 px-6 text-center ${compact ? 'py-8' : 'py-12'}`}>
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent-soft)] to-[var(--accent-2-soft)] text-[var(--accent)] shadow-inner">
        <Icon size={26} strokeWidth={1.7} />
      </div>
      <h3 className="font-display text-xl font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-plum-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ------------------------------- ProgressBar ------------------------------ */

export function ProgressBar({
  value, color, className = '', trackClassName = 'bg-plum-100/80',
}: {
  value: number;
  color?: string;
  className?: string;
  trackClassName?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full ${trackClassName} ${className}`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${pct}%`, background: color || 'linear-gradient(90deg, var(--accent), var(--accent-2))' }}
      />
    </div>
  );
}

/* ------------------------------- ProgressRing ----------------------------- */

export function ProgressRing({
  value, size = 84, stroke = 8, label, sublabel, color,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
  color?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (pct / 100) * circumference;
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-plum-100" />
        <circle
          cx={size / 2} cy={size / 2} r={radius} fill="none"
          stroke={color || 'var(--accent)'} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-xl font-semibold leading-none text-ink">{label ?? `${pct}%`}</span>
        {sublabel && <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-plum-400">{sublabel}</span>}
      </div>
    </div>
  );
}

/* --------------------------------- Toggle --------------------------------- */

export function Toggle({
  checked, onChange, label, description, disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label || 'Toggle'}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center justify-between gap-4 text-left disabled:opacity-50 ${label ? '' : 'w-auto'}`}
    >
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="block text-sm font-semibold text-ink">{label}</span>}
          {description && <span className="mt-0.5 block text-xs leading-relaxed text-plum-500">{description}</span>}
        </span>
      )}
      <span className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${checked ? 'bg-[var(--accent)]' : 'bg-plum-200'}`}>
        <span className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${checked ? 'translate-x-[22px]' : 'translate-x-1'}`} style={{ width: 18, height: 18 }} />
      </span>
    </button>
  );
}

/* ------------------------------ ConfirmDialog ----------------------------- */

export function ConfirmDialog({
  open, onClose, onConfirm, title, description, confirmLabel = 'Confirm', danger = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-plum-600">{description}</p>
    </Modal>
  );
}

/* -------------------------------- StatCard -------------------------------- */

export function StatCard({
  label, value, hint, icon: Icon, tone = 'default',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon | ReactNode;
  tone?: 'default' | 'accent' | 'rose' | 'sage' | 'gold' | 'blue' | 'lilac' | 'green' | 'amber';
}) {
  const tones: Record<string, string> = {
    default: 'from-plum-100 to-plum-50 text-plum-600',
    accent: 'from-[var(--accent-soft)] to-[var(--accent-2-soft)] text-[var(--accent)]',
    lilac: 'from-[var(--accent-soft)] to-[var(--accent-2-soft)] text-[var(--accent)]',
    rose: 'from-rose-100 to-rose-50 text-rose-500',
    sage: 'from-emerald-100 to-emerald-50 text-emerald-600',
    green: 'from-emerald-100 to-emerald-50 text-emerald-600',
    gold: 'from-amber-100 to-amber-50 text-amber-600',
    amber: 'from-amber-100 to-amber-50 text-amber-600',
    blue: 'from-sky-100 to-sky-50 text-sky-600',
  };
  const iconNode = Icon
    ? isValidElement(Icon)
      ? Icon
      : createElement(Icon as ComponentType<{ size?: number; strokeWidth?: number }>, { size: 19, strokeWidth: 1.8 })
    : null;
  return (
    <div className="card-tight flex items-start gap-3">
      {iconNode && (
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${tones[tone]}`}>
          {iconNode}
        </div>
      )}
      <div className="min-w-0 break-words">
        <p className="stat-label">{label}</p>
        <div className="mt-1.5 truncate font-display text-2xl font-semibold leading-none text-ink">{value}</div>
        {hint && <p className="mt-1.5 text-xs leading-snug text-plum-400">{hint}</p>}
      </div>
    </div>
  );
}

/* -------------------------------- ThemeIcon ------------------------------- */

const THEME_ICONS: Record<string, LucideIcon> = {
  flower: Flower2, sparkles: Sparkles, cloud: Cloud, sun: Sun, moon: Moon, leaf: Leaf,
  star: Star, feather: Feather, book: BookOpen, crown: Crown, cherry: Cherry, orbit: Orbit,
  flame: Flame, gem: Gem, waves: Waves, wind: Wind, compass: Compass, heart: Heart,
  snowflake: Snowflake, wand: Wand2, tree: TreePine,
};

export function ThemeIcon({ name, size = 22, className = '' }: { name: string; size?: number; className?: string }) {
  const Icon = THEME_ICONS[name] ?? Sparkles;
  return <Icon size={size} className={className} strokeWidth={1.6} />;
}

/* --------------------------- BotanicalDecoration -------------------------- */

export function BotanicalDecoration({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 220" fill="none" className={`pointer-events-none select-none ${className}`} aria-hidden="true">
      <path d="M246 12C212 40 191 78 176 124C168 150 157 176 140 206" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.45" />
      <path d="M208 50c-20-8-35-5-46 6 15 8 32 6 46-6Z" fill="currentColor" opacity="0.22" />
      <path d="M221 42c9-20 7-36-3-48-9 15-8 32 3 48Z" fill="currentColor" opacity="0.18" />
      <path d="M190 88c-21-10-37-8-49 2 14 10 32 10 49-2Z" fill="currentColor" opacity="0.28" />
      <path d="M184 82c5-22 0-38-12-49-6 17-2 34 12 49Z" fill="currentColor" opacity="0.2" />
      <path d="M174 128c-20-8-36-5-47 6 15 9 32 7 47-6Z" fill="currentColor" opacity="0.3" />
      <path d="M169 122c6-21 2-37-9-49-8 16-5 33 9 49Z" fill="currentColor" opacity="0.18" />
      <path d="M158 166c-18-6-32-3-42 7 14 7 28 5 42-7Z" fill="currentColor" opacity="0.25" />
      <circle cx="229" cy="114" r="3" fill="currentColor" opacity="0.35" />
      <circle cx="202" cy="157" r="2.2" fill="currentColor" opacity="0.3" />
      <circle cx="228" cy="168" r="1.8" fill="currentColor" opacity="0.35" />
      <path d="M62 26l3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8Z" fill="currentColor" opacity="0.4" />
      <path d="M108 16l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" fill="currentColor" opacity="0.3" />
    </svg>
  );
}

/* ------------------------------ StarField --------------------------------- */

export function StarField({ className = '' }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      <Sparkles className="absolute right-[22%] top-6 animate-twinkle text-white/70" size={16} />
      <Star className="absolute right-[8%] top-16 animate-twinkle text-white/60" size={12} style={{ animationDelay: '1.2s' }} />
      <Star className="absolute left-[46%] top-4 animate-twinkle text-white/50" size={9} style={{ animationDelay: '2s' }} />
      <span className="absolute right-[35%] top-24 h-1.5 w-1.5 rounded-full bg-white/70" />
      <span className="absolute right-[16%] top-32 h-1 w-1 rounded-full bg-white/60" />
    </div>
  );
}

/* --------------------------------- Field ---------------------------------- */

export function Field({
  label, error, hint, children, className = '', required,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
  required?: boolean;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="label">
        {label}
        {required && <span className="ml-0.5 text-rose-400">*</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1.5 block text-xs text-plum-400">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

/* ------------------------------ ColorPicker ------------------------------- */

export function ColorPicker({
  value, onChange, colors,
}: {
  value: string;
  onChange: (color: string) => void;
  colors: string[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onChange(color)}
          aria-label={`Choose colour ${color}`}
          aria-pressed={value === color}
          className={`h-8 w-8 rounded-full transition-transform hover:scale-110 ${value === color ? 'ring-2 ring-offset-2 ring-plum-400' : ''}`}
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}
