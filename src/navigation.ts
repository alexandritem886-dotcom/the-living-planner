import {
  BarChart3, BellRing, BadgeCheck, CalendarDays, CalendarRange, Compass, FolderKanban,
  GraduationCap, LayoutDashboard, NotebookPen, Repeat2, SlidersHorizontal, Sparkles,
  SunMedium, Target, Telescope, Trophy, type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Plan & live',
    items: [
      { to: '/', label: 'Home Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
      { to: '/daily', label: 'Daily Planner', shortLabel: 'Today', icon: SunMedium },
      { to: '/calendar', label: 'Calendar', icon: CalendarDays },
      { to: '/weekly', label: 'Weekly Focus', shortLabel: 'Weekly', icon: Target },
      { to: '/monthly', label: 'Monthly Planning', shortLabel: 'Monthly', icon: CalendarRange },
      { to: '/yearly', label: 'Yearly Planning', shortLabel: 'Yearly', icon: Telescope },
    ],
  },
  {
    label: 'Grow',
    items: [
      { to: '/routines', label: 'Routines & Habits', shortLabel: 'Routines', icon: Repeat2 },
      { to: '/goals', label: 'Goals & Milestones', shortLabel: 'Goals', icon: Trophy },
      { to: '/projects', label: 'Projects & Tasks', shortLabel: 'Projects', icon: FolderKanban },
      { to: '/learning', label: 'Learning Hub', shortLabel: 'Learning', icon: GraduationCap },
      { to: '/atlas', label: 'Omniversity Atlas', shortLabel: 'Atlas', icon: Compass },
    ],
  },
  {
    label: 'Reflect',
    items: [
      { to: '/journal', label: 'Journal', icon: NotebookPen },
      { to: '/proof', label: 'Proof Log', icon: BadgeCheck },
      { to: '/analytics', label: 'Progress & Analytics', shortLabel: 'Progress', icon: BarChart3 },
      { to: '/reminders', label: 'Reminders', icon: BellRing },
      { to: '/surprise', label: 'Surprise Drawer', shortLabel: 'Surprise', icon: Sparkles },
    ],
  },
  {
    label: 'Personalise',
    items: [
      { to: '/settings', label: 'Settings & Themes', shortLabel: 'Settings', icon: SlidersHorizontal },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
