import type { Settings } from '../types';
import { dateKeyToUtcDate } from '../lib/dates';

export interface ThemePalette {
  accent: string;
  accent2: string;
  accentSoft: string;
  accent2Soft: string;
  ink: string;
  glow1: string;
  glow2: string;
  heroFrom: string;
  heroTo: string;
}

export interface DailyTheme {
  id: string;
  name: string;
  essence: string;
  message: string;
  prompt: string;
  icon: string;
  palette: ThemePalette;
}

export const THEMES: DailyTheme[] = [
  {
    id: 'rose-quartz', name: 'Rose Quartz', essence: 'Softness & self-compassion', icon: 'flower',
    message: 'You do not have to earn rest. Begin gently, and let softness be a strength.',
    prompt: 'What would today feel like if you treated yourself like someone you love?',
    palette: { accent: '#c56b93', accent2: '#e59ab6', accentSoft: '#fbe8f0', accent2Soft: '#fdf1f5', ink: '#4a2b3e', glow1: 'rgba(247, 200, 220, 0.55)', glow2: 'rgba(232, 206, 245, 0.5)', heroFrom: '#fde7ef', heroTo: '#f3e2fb' },
  },
  {
    id: 'lavender-haze', name: 'Lavender Haze', essence: 'Calm clarity', icon: 'sparkles',
    message: 'Clarity arrives in quiet moments. You are allowed to move at the pace of your breath.',
    prompt: 'What can you simplify so that what matters has more room?',
    palette: { accent: '#8a6cc4', accent2: '#b9a1e8', accentSoft: '#efe9fb', accent2Soft: '#f5f1fd', ink: '#3c2c5a', glow1: 'rgba(214, 198, 247, 0.58)', glow2: 'rgba(247, 205, 232, 0.45)', heroFrom: '#eee8fc', heroTo: '#fae9f5' },
  },
  {
    id: 'lilac-mist', name: 'Lilac Mist', essence: 'Dreamy focus', icon: 'cloud',
    message: 'Big things are built in small, misty mornings. Trust the quiet work.',
    prompt: 'Which small step today would make tomorrow-you feel proud?',
    palette: { accent: '#9670c9', accent2: '#d3b6ef', accentSoft: '#f2eafb', accent2Soft: '#f9f4fd', ink: '#44315a', glow1: 'rgba(226, 210, 250, 0.55)', glow2: 'rgba(204, 224, 250, 0.45)', heroFrom: '#f1e9fc', heroTo: '#eaf1fc' },
  },
  {
    id: 'peach-petal', name: 'Peach Petal', essence: 'Warmth & connection', icon: 'sun',
    message: 'Warmth multiplies when it is shared. Let someone feel seen by you today.',
    prompt: 'Who would brighten at a message from you? Send it without overthinking.',
    palette: { accent: '#cc7d5e', accent2: '#f1b195', accentSoft: '#fdeee6', accent2Soft: '#fef6f1', ink: '#53332a', glow1: 'rgba(251, 213, 192, 0.58)', glow2: 'rgba(248, 208, 227, 0.45)', heroFrom: '#fdebe1', heroTo: '#fbe7f0' },
  },
  {
    id: 'moonlit-plum', name: 'Moonlit Plum', essence: 'Quiet courage', icon: 'moon',
    message: 'Even the moon is not full every night, and still it is whole. Neither are you required to be.',
    prompt: 'Where are you quietly being braver than you give yourself credit for?',
    palette: { accent: '#7d5a9e', accent2: '#b394d1', accentSoft: '#efe7f7', accent2Soft: '#f7f1fb', ink: '#362746', glow1: 'rgba(195, 172, 226, 0.55)', glow2: 'rgba(170, 185, 235, 0.45)', heroFrom: '#e9def5', heroTo: '#e6e9fa' },
  },
  {
    id: 'sage-whisper', name: 'Sage Whisper', essence: 'Grounded growth', icon: 'leaf',
    message: 'Roots grow first. Slow, steady tending is still unmistakable progress.',
    prompt: 'What tiny habit is quietly rooting itself into your life?',
    palette: { accent: '#5f8a74', accent2: '#a7c8b4', accentSoft: '#e9f4ee', accent2Soft: '#f3f9f6', ink: '#2f463a', glow1: 'rgba(198, 229, 211, 0.58)', glow2: 'rgba(244, 222, 205, 0.45)', heroFrom: '#e7f3ec', heroTo: '#f8f0e8' },
  },
  {
    id: 'honey-marigold', name: 'Honey Marigold', essence: 'Golden energy', icon: 'sun',
    message: 'You are allowed to take up space and shine without shrinking your light.',
    prompt: 'What are you proud of that you have been too quick to wave away?',
    palette: { accent: '#a87324', accent2: '#e8bf72', accentSoft: '#fbf2dd', accent2Soft: '#fdf8ec', ink: '#4c3818', glow1: 'rgba(250, 228, 174, 0.6)', glow2: 'rgba(247, 202, 214, 0.42)', heroFrom: '#fbf0d8', heroTo: '#fbe7e6' },
  },
  {
    id: 'celestial-blue', name: 'Celestial Blue', essence: 'Wide perspective', icon: 'star',
    message: 'Look up. The sky keeps moving, and so do you — even on the days it does not feel like it.',
    prompt: 'What would you attempt if you zoomed out and looked at the bigger picture?',
    palette: { accent: '#5574b8', accent2: '#9ab6e8', accentSoft: '#e8effb', accent2Soft: '#f2f6fd', ink: '#2b3b5e', glow1: 'rgba(188, 211, 248, 0.6)', glow2: 'rgba(224, 203, 248, 0.48)', heroFrom: '#e6eefc', heroTo: '#f0e8fb' },
  },
  {
    id: 'blush-cloud', name: 'Blush Cloud', essence: 'Daydreaming & play', icon: 'feather',
    message: 'A little whimsy is not a distraction from the work. It is part of the work.',
    prompt: 'If today had a colour and a soundtrack, what would they be?',
    palette: { accent: '#d0729a', accent2: '#f2b4cb', accentSoft: '#fceaf1', accent2Soft: '#fef4f8', ink: '#512d42', glow1: 'rgba(252, 205, 225, 0.6)', glow2: 'rgba(210, 215, 250, 0.48)', heroFrom: '#fce6ef', heroTo: '#ebeafc' },
  },
  {
    id: 'vintage-rose', name: 'Vintage Rose', essence: 'Timeless tenderness', icon: 'book',
    message: 'Old pages hold old wisdom. Your story is worth reading slowly.',
    prompt: 'What is a lesson from your past self that still deserves a thank-you?',
    palette: { accent: '#a95d72', accent2: '#dba7b3', accentSoft: '#f8eaee', accent2Soft: '#fcf4f6', ink: '#472c35', glow1: 'rgba(241, 207, 216, 0.58)', glow2: 'rgba(233, 219, 196, 0.45)', heroFrom: '#f6e7eb', heroTo: '#f8f1e6' },
  },
  {
    id: 'wisteria', name: 'Wisteria', essence: 'Flowing creativity', icon: 'flower',
    message: 'Let the idea hang in the air a little longer before you ask it to be perfect.',
    prompt: 'What creative idea have you been postponing until you have more time? Give it five minutes.',
    palette: { accent: '#8b67c0', accent2: '#c2a4ea', accentSoft: '#efe7fb', accent2Soft: '#f7f2fd', ink: '#3d2b59', glow1: 'rgba(216, 196, 248, 0.6)', glow2: 'rgba(250, 208, 231, 0.42)', heroFrom: '#ece2fb', heroTo: '#fae7f3' },
  },
  {
    id: 'coral-dawn', name: 'Coral Dawn', essence: 'Fresh beginnings', icon: 'sun',
    message: 'Every morning is a page that has never been written on. Start with one honest line.',
    prompt: 'What is one thing you are ready to begin again, with more kindness this time?',
    palette: { accent: '#c86a6a', accent2: '#f3aaa0', accentSoft: '#fceae7', accent2Soft: '#fdf4f1', ink: '#532e2e', glow1: 'rgba(250, 205, 196, 0.6)', glow2: 'rgba(249, 218, 188, 0.5)', heroFrom: '#fbe6e1', heroTo: '#fcf1df' },
  },
  {
    id: 'violet-ink', name: 'Violet Ink', essence: 'Deep thought & study', icon: 'feather',
    message: 'Understanding is built one question at a time. Stay curious a little longer.',
    prompt: 'What did you learn recently that changed how you see something?',
    palette: { accent: '#7054a8', accent2: '#ac93db', accentSoft: '#ece6f8', accent2Soft: '#f5f2fb', ink: '#31264c', glow1: 'rgba(202, 189, 240, 0.58)', glow2: 'rgba(247, 210, 233, 0.42)', heroFrom: '#e9e2f8', heroTo: '#f5e8f4' },
  },
  {
    id: 'mint-muse', name: 'Mint Muse', essence: 'Clear & refreshed', icon: 'wind',
    message: 'Take a full breath. Space inside your mind is a form of wealth.',
    prompt: 'What would feel lighter if you wrote it down instead of carrying it around?',
    palette: { accent: '#3f8b7c', accent2: '#9ad4c6', accentSoft: '#e5f5f1', accent2Soft: '#f1faf8', ink: '#29453f', glow1: 'rgba(193, 236, 225, 0.6)', glow2: 'rgba(214, 225, 250, 0.45)', heroFrom: '#e4f5f0', heroTo: '#eaeefb' },
  },
  {
    id: 'champagne-cream', name: 'Champagne Cream', essence: 'Quiet luxury & gratitude', icon: 'crown',
    message: 'There is abundance in noticing what is already here. Savor one ordinary pleasure today.',
    prompt: 'Name three small things that made your life sweeter this week.',
    palette: { accent: '#9c7547', accent2: '#e0c59e', accentSoft: '#f8f0e3', accent2Soft: '#fcf8f1', ink: '#473627', glow1: 'rgba(243, 228, 205, 0.62)', glow2: 'rgba(247, 210, 223, 0.42)', heroFrom: '#f7eddd', heroTo: '#f9eaf0' },
  },
  {
    id: 'berry-macaron', name: 'Berry Macaron', essence: 'Sweet boldness', icon: 'cherry',
    message: 'Be unapologetically yourself today — peculiar, particular, and perfectly you.',
    prompt: 'What is something you like about yourself that you rarely say out loud?',
    palette: { accent: '#b44f86', accent2: '#e796bd', accentSoft: '#fbe8f2', accent2Soft: '#fdf1f7', ink: '#4a2440', glow1: 'rgba(246, 194, 220, 0.6)', glow2: 'rgba(220, 203, 249, 0.48)', heroFrom: '#fbe3ef', heroTo: '#efe5fb' },
  },
  {
    id: 'starlight-slate', name: 'Starlight Slate', essence: 'Focused ambition', icon: 'orbit',
    message: 'Stars do not compete. They simply shine where they are placed.',
    prompt: 'What is the one thing that, if finished today, would make the day a win?',
    palette: { accent: '#596a99', accent2: '#a3b3d9', accentSoft: '#e9edf7', accent2Soft: '#f3f5fb', ink: '#2b334d', glow1: 'rgba(196, 207, 238, 0.6)', glow2: 'rgba(228, 204, 244, 0.45)', heroFrom: '#e6eaf6', heroTo: '#f0e8f8' },
  },
  {
    id: 'apricot-glow', name: 'Apricot Glow', essence: 'Optimism & momentum', icon: 'flame',
    message: 'Momentum is a series of gentle yeses. Say yes to the next small step.',
    prompt: 'What are you looking forward to? Let yourself anticipate it fully.',
    palette: { accent: '#c47a43', accent2: '#f0b98a', accentSoft: '#fcf0e3', accent2Soft: '#fef7f1', ink: '#513624', glow1: 'rgba(250, 221, 192, 0.62)', glow2: 'rgba(248, 206, 210, 0.45)', heroFrom: '#fbedde', heroTo: '#fbe8e5' },
  },
  {
    id: 'orchid-dream', name: 'Orchid Dream', essence: 'Elegant becoming', icon: 'gem',
    message: 'Growth is rarely linear, but it is always happening. Bloom in your own time.',
    prompt: 'What part of you is unfolding right now, even if it is not visible to everyone yet?',
    palette: { accent: '#a255a1', accent2: '#dd9edb', accentSoft: '#f8e9f8', accent2Soft: '#fcf3fb', ink: '#432747', glow1: 'rgba(240, 201, 240, 0.58)', glow2: 'rgba(215, 205, 248, 0.48)', heroFrom: '#f7e5f7', heroTo: '#ece7fb' },
  },
  {
    id: 'pearl-fog', name: 'Pearl Fog', essence: 'Stillness & perspective', icon: 'waves',
    message: 'Not every thought needs an immediate answer. Let stillness hold it for a while.',
    prompt: 'What are you trying to control that you could instead hold loosely?',
    palette: { accent: '#657692', accent2: '#b7c4d8', accentSoft: '#ebeff5', accent2Soft: '#f4f6fa', ink: '#2e3849', glow1: 'rgba(210, 221, 236, 0.62)', glow2: 'rgba(236, 215, 234, 0.45)', heroFrom: '#e9edf4', heroTo: '#f3e9f3' },
  },
  {
    id: 'midnight-garden', name: 'Midnight Garden', essence: 'Mystery & imagination', icon: 'moon',
    message: 'Some of the best ideas grow in the quiet dark. Be patient with what is not yet visible.',
    prompt: 'What would you create if nobody needed to see it until it was ready?',
    palette: { accent: '#6f5a9e', accent2: '#a78fc9', accentSoft: '#ebe4f6', accent2Soft: '#f4f0fa', ink: '#2f2648', glow1: 'rgba(197, 181, 231, 0.58)', glow2: 'rgba(173, 199, 234, 0.45)', heroFrom: '#e6def4', heroTo: '#e3ebf7' },
  },
];

export const THEME_MAP: Record<string, DailyTheme> = Object.fromEntries(THEMES.map((t) => [t.id, t]));

/** Deterministic, year-agnostic rotation based on the absolute calendar day. */
export function autoThemeIndex(dateKey: string): number {
  const days = Math.floor(dateKeyToUtcDate(dateKey).getTime() / 86_400_000);
  return ((days % THEMES.length) + THEMES.length) % THEMES.length;
}

export function autoThemeForDate(dateKey: string): DailyTheme {
  return THEMES[autoThemeIndex(dateKey)];
}

export function resolveTheme(settings: Pick<Settings, 'themeMode' | 'manualThemeId'>, dateKey: string): DailyTheme {
  if (settings.themeMode === 'manual') {
    return THEME_MAP[settings.manualThemeId] ?? autoThemeForDate(dateKey);
  }
  return autoThemeForDate(dateKey);
}

export function themeToCssVars(theme: DailyTheme): Record<string, string> {
  return {
    '--accent': theme.palette.accent,
    '--accent-2': theme.palette.accent2,
    '--accent-soft': theme.palette.accentSoft,
    '--accent-2-soft': theme.palette.accent2Soft,
    '--theme-ink': theme.palette.ink,
    '--glow-1': theme.palette.glow1,
    '--glow-2': theme.palette.glow2,
    '--hero-from': theme.palette.heroFrom,
    '--hero-to': theme.palette.heroTo,
  };
}
