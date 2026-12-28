import type { SurpriseCategory, SurprisePrompt, SurpriseSettings } from '../types';

export const BUILTIN_SURPRISE_CATEGORIES: SurpriseCategory[] = [
  { id: 'curiosity', name: 'Curiosity', emoji: '🔍', builtin: true },
  { id: 'creative', name: 'Creative Spark', emoji: '🎨', builtin: true },
  { id: 'reflection', name: 'Reflection', emoji: '🪞', builtin: true },
  { id: 'learning', name: 'Learning', emoji: '📚', builtin: true },
  { id: 'challenge', name: 'Tiny Challenge', emoji: '✨', builtin: true },
];

export const BUILTIN_SURPRISE_PROMPTS: SurprisePrompt[] = [
  { id: 'cur-1', categoryId: 'curiosity', text: 'What is something you believed five years ago that you no longer believe?' },
  { id: 'cur-2', categoryId: 'curiosity', text: 'Pick an ordinary object near you. What is its hidden history?' },
  { id: 'cur-3', categoryId: 'curiosity', text: 'What question have you been avoiding asking yourself?' },
  { id: 'cur-4', categoryId: 'curiosity', text: 'How does the place you live shape the way you think?' },
  { id: 'cur-5', categoryId: 'curiosity', text: 'What would a historian find fascinating about this ordinary week?' },
  { id: 'cur-6', categoryId: 'curiosity', text: 'What is a field of knowledge you know almost nothing about but are secretly curious about?' },
  { id: 'cur-7', categoryId: 'curiosity', text: 'If you could interview anyone alive today for twenty minutes, who would it be and what would you ask?' },
  { id: 'cur-8', categoryId: 'curiosity', text: 'What everyday system around you do you take for granted? Trace how it works.' },
  { id: 'cur-9', categoryId: 'curiosity', text: 'What does your favourite word reveal about what you value?' },
  { id: 'cur-10', categoryId: 'curiosity', text: 'What is one assumption in your current plan that deserves a second look?' },

  { id: 'cre-1', categoryId: 'creative', text: 'Write a six-word memoir about your week.' },
  { id: 'cre-2', categoryId: 'creative', text: 'Sketch your day as a tiny map with landmarks and weather.' },
  { id: 'cre-3', categoryId: 'creative', text: 'Describe your current mood as a dessert. What are its ingredients?' },
  { id: 'cre-4', categoryId: 'creative', text: 'Choose a favourite quote and rewrite it as a note to your future self.' },
  { id: 'cre-5', categoryId: 'creative', text: 'Make a five-song soundtrack for the chapter of life you are in.' },
  { id: 'cre-6', categoryId: 'creative', text: 'Invent a holiday that the world needs. What would people do to celebrate?' },
  { id: 'cre-7', categoryId: 'creative', text: 'Take a photo of something beautiful you usually walk past.' },
  { id: 'cre-8', categoryId: 'creative', text: 'Write a short letter from your 80-year-old self to you today.' },
  { id: 'cre-9', categoryId: 'creative', text: 'Design a tiny emblem or symbol for the person you are becoming.' },
  { id: 'cre-10', categoryId: 'creative', text: 'Describe your ideal ordinary Tuesday in vivid detail. What can you borrow from it?' },

  { id: 'ref-1', categoryId: 'reflection', text: 'Where did you feel most like yourself this week?' },
  { id: 'ref-2', categoryId: 'reflection', text: 'What drained you lately, and what boundary would protect your energy?' },
  { id: 'ref-3', categoryId: 'reflection', text: 'What is a small win you have not given yourself credit for?' },
  { id: 'ref-4', categoryId: 'reflection', text: 'Who or what are you grateful for right now, and why?' },
  { id: 'ref-5', categoryId: 'reflection', text: 'If your current worry spoke kindly, what would it be trying to protect?' },
  { id: 'ref-6', categoryId: 'reflection', text: 'What are you pretending not to know?' },
  { id: 'ref-7', categoryId: 'reflection', text: 'What would "enough" look like for the season you are in?' },
  { id: 'ref-8', categoryId: 'reflection', text: 'Which people bring out your calmest, most hopeful self?' },
  { id: 'ref-9', categoryId: 'reflection', text: 'What is one thing you would like to forgive yourself for?' },
  { id: 'ref-10', categoryId: 'reflection', text: 'What deserves more of your attention, and what deserves less?' },

  { id: 'lea-1', categoryId: 'learning', text: 'Learn five words in a language you are studying and write one sentence with them.' },
  { id: 'lea-2', categoryId: 'learning', text: 'Pick a topic from your Omniversity Atlas and read one short overview of it.' },
  { id: 'lea-3', categoryId: 'learning', text: 'Teach a concept you know to an imaginary twelve-year-old in three sentences.' },
  { id: 'lea-4', categoryId: 'learning', text: 'What is the difference between knowing about something and being able to do it? Pick one skill to practise.' },
  { id: 'lea-5', categoryId: 'learning', text: 'Find a connection between two subjects you are studying that seem unrelated.' },
  { id: 'lea-6', categoryId: 'learning', text: 'Choose one bookmark or saved resource and spend ten minutes with it.' },
  { id: 'lea-7', categoryId: 'learning', text: 'Write down three questions about a topic you explored recently.' },
  { id: 'lea-8', categoryId: 'learning', text: 'What is one concept you could explain much better than you did a month ago?' },
  { id: 'lea-9', categoryId: 'learning', text: 'Spend one focused session on the topic you have been circling but not starting.' },
  { id: 'lea-10', categoryId: 'learning', text: 'Summarise something you learned today in one sentence in your Proof Log or Journal.' },

  { id: 'cha-1', categoryId: 'challenge', text: 'Do the smallest version of the thing you have been putting off — two minutes only.' },
  { id: 'cha-2', categoryId: 'challenge', text: 'Clear one tiny surface in your space and notice how it changes your mind.' },
  { id: 'cha-3', categoryId: 'challenge', text: 'Send one message you have been meaning to send.' },
  { id: 'cha-4', categoryId: 'challenge', text: 'Spend ten minutes today completely unplugged: no screen, no input.' },
  { id: 'cha-5', categoryId: 'challenge', text: 'Finish one task that has been sitting at 90% done.' },
  { id: 'cha-6', categoryId: 'challenge', text: 'Say no to one optional commitment this week, and say yes to rest instead.' },
  { id: 'cha-7', categoryId: 'challenge', text: 'Write down the next three tiny steps for a goal you keep postponing.' },
  { id: 'cha-8', categoryId: 'challenge', text: 'Spend fifteen focused minutes on your most important task before opening social media.' },
  { id: 'cha-9', categoryId: 'challenge', text: 'Ask a thoughtful question in class, at work, or in a conversation today.' },
  { id: 'cha-10', categoryId: 'challenge', text: 'Record one piece of evidence for your Proof Log before the day ends.' },
];

export const SURPRISE_CATEGORY_MAP: Record<string, SurpriseCategory> = Object.fromEntries(
  BUILTIN_SURPRISE_CATEGORIES.map((c) => [c.id, c]),
);

export function defaultSurpriseSettings(): SurpriseSettings {
  return {
    frequency: 'daily',
    activeCategoryIds: BUILTIN_SURPRISE_CATEGORIES.map((c) => c.id),
    customCategories: [],
    customPrompts: [],
    hiddenPromptIds: [],
    favorites: [],
    history: [],
  };
}

export function getSurpriseCategories(settings: SurpriseSettings): SurpriseCategory[] {
  return [...BUILTIN_SURPRISE_CATEGORIES, ...settings.customCategories];
}

export function getSurprisePrompts(settings: SurpriseSettings): SurprisePrompt[] {
  return [...BUILTIN_SURPRISE_PROMPTS, ...settings.customPrompts].filter(
    (p) => !settings.hiddenPromptIds.includes(p.id),
  );
}

export function pickSurprise(
  settings: SurpriseSettings,
  options?: { categoryId?: string; excludeId?: string; random?: () => number },
): SurprisePrompt | null {
  const active = new Set(settings.activeCategoryIds);
  const rand = options?.random ?? Math.random;
  let pool = getSurprisePrompts(settings).filter((p) => active.has(p.categoryId));
  if (options?.categoryId) pool = pool.filter((p) => p.categoryId === options.categoryId);
  if (pool.length === 0) return null;
  const filtered = options?.excludeId ? pool.filter((p) => p.id !== options.excludeId) : pool;
  const finalPool = filtered.length ? filtered : pool;
  return finalPool[Math.floor(rand() * finalPool.length)];
}
