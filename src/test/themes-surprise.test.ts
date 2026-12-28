import { describe, expect, it } from 'vitest';
import {
  THEMES,
  THEME_MAP,
  autoThemeForDate,
  autoThemeIndex,
  resolveTheme,
  themeToCssVars,
} from '../data/themes';
import {
  BUILTIN_SURPRISE_CATEGORIES,
  BUILTIN_SURPRISE_PROMPTS,
  defaultSurpriseSettings,
  getSurpriseCategories,
  getSurprisePrompts,
  pickSurprise,
} from '../data/surprise';
import { addDays } from '../lib/dates';

describe('21 daily themes', () => {
  it('defines exactly 21 distinct, complete themes', () => {
    expect(THEMES).toHaveLength(21);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(21);
    expect(new Set(THEMES.map((t) => t.name)).size).toBe(21);
    for (const theme of THEMES) {
      expect(THEME_MAP[theme.id]).toBe(theme);
      expect(theme.message.length).toBeGreaterThan(10);
      expect(theme.prompt.length).toBeGreaterThan(10);
      expect(theme.palette.accent).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('rotates deterministically through all themes across 21 consecutive days', () => {
    const dates = Array.from({ length: 21 }, (_, i) => addDays('2027-01-01', i));
    const ids = dates.map((d) => autoThemeForDate(d).id);
    expect(new Set(ids).size).toBe(21);
    expect(autoThemeForDate('2027-01-01').id).toBe(autoThemeForDate('2027-01-01').id);
    // one day later advances by exactly one theme, wrapping around
    for (let i = 0; i < 20; i += 1) {
      expect(autoThemeIndex(dates[i + 1])).toBe((autoThemeIndex(dates[i]) + 1) % 21);
    }
    expect(autoThemeIndex(addDays(dates[20], 1))).toBe(autoThemeIndex(dates[0]));
  });

  it('keeps rotating across year and leap-day boundaries in any year', () => {
    expect(autoThemeIndex('2027-01-01')).toBe((autoThemeIndex('2026-12-31') + 1) % 21);
    expect(autoThemeIndex('2028-01-01')).toBe((autoThemeIndex('2027-12-31') + 1) % 21);
    expect(autoThemeIndex('2028-02-29')).toBe((autoThemeIndex('2028-02-28') + 1) % 21);
    expect(autoThemeIndex('2028-03-01')).toBe((autoThemeIndex('2028-02-29') + 1) % 21);
    expect(autoThemeIndex('2033-07-04')).toBe((autoThemeIndex('2033-07-03') + 1) % 21);
    // Independent of the year label: driven only by absolute day count
    const epochDays = Math.floor(Date.UTC(2033, 6, 4) / 86_400_000);
    expect(autoThemeIndex('2033-07-04')).toBe(((epochDays % 21) + 21) % 21);
  });

  it('resolves automatic and manual theme modes', () => {
    const auto = resolveTheme({ themeMode: 'auto', manualThemeId: 'violet-ink' }, '2029-05-05');
    expect(auto.id).toBe(autoThemeForDate('2029-05-05').id);

    const manual = resolveTheme({ themeMode: 'manual', manualThemeId: 'violet-ink' }, '2029-05-05');
    expect(manual.id).toBe('violet-ink');

    const fallback = resolveTheme({ themeMode: 'manual', manualThemeId: 'missing-theme' }, '2029-05-05');
    expect(fallback.id).toBe(autoThemeForDate('2029-05-05').id);
  });

  it('maps a theme to all CSS variables', () => {
    const vars = themeToCssVars(THEMES[0]);
    expect(Object.keys(vars).sort()).toEqual([
      '--accent', '--accent-2', '--accent-2-soft', '--accent-soft',
      '--glow-1', '--glow-2', '--hero-from', '--hero-to', '--theme-ink',
    ]);
    expect(vars['--accent']).toBe(THEMES[0].palette.accent);
    expect(vars['--hero-to']).toBe(THEMES[0].palette.heroTo);
  });
});

describe('surprise drawer logic', () => {
  it('ships five built-in categories with ten prompts each', () => {
    expect(BUILTIN_SURPRISE_CATEGORIES).toHaveLength(5);
    expect(BUILTIN_SURPRISE_PROMPTS).toHaveLength(50);
    for (const category of BUILTIN_SURPRISE_CATEGORIES) {
      expect(BUILTIN_SURPRISE_PROMPTS.filter((p) => p.categoryId === category.id)).toHaveLength(10);
    }
  });

  it('defaults to a daily draw across all categories', () => {
    const settings = defaultSurpriseSettings();
    expect(settings.frequency).toBe('daily');
    expect(settings.activeCategoryIds).toEqual(BUILTIN_SURPRISE_CATEGORIES.map((c) => c.id));
    expect(settings.favorites).toEqual([]);
    expect(settings.history).toEqual([]);
    expect(settings.current).toBeUndefined();
  });

  it('hides prompts and excludes inactive categories', () => {
    const settings = defaultSurpriseSettings();
    settings.hiddenPromptIds = ['cur-1', 'cur-2'];
    settings.activeCategoryIds = ['learning'];
    const pool = getSurprisePrompts(settings);
    expect(pool.some((p) => p.id === 'cur-1')).toBe(false);
    expect(pool).toHaveLength(48);

    const picked = pickSurprise(settings, { random: () => 0 });
    expect(picked?.categoryId).toBe('learning');
    expect(picked?.id).toBe('lea-1');
  });

  it('supports deterministic picks, exclusions, custom categories and prompts', () => {
    const settings = defaultSurpriseSettings();
    settings.activeCategoryIds = ['curiosity'];
    expect(pickSurprise(settings, { random: () => 0 })?.id).toBe('cur-1');
    expect(pickSurprise(settings, { random: () => 0.55 })?.id).toBe('cur-6');

    // exclude the current prompt so the next draw moves on
    const next = pickSurprise(settings, { excludeId: 'cur-1', random: () => 0 });
    expect(next?.id).toBe('cur-2');

    // if only one prompt is available, exclusion falls back to it instead of returning null
    settings.hiddenPromptIds = BUILTIN_SURPRISE_PROMPTS.filter((p) => p.categoryId === 'curiosity' && p.id !== 'cur-1').map((p) => p.id);
    expect(pickSurprise(settings, { excludeId: 'cur-1', random: () => 0 })?.id).toBe('cur-1');

    // user-added categories and prompts join the pool
    const extended = defaultSurpriseSettings();
    extended.customCategories = [{ id: 'scat_1', name: 'Music', emoji: '🎵' }];
    extended.customPrompts = [{ id: 'cprompt_1', categoryId: 'scat_1', text: 'Learn one new chord' }];
    extended.activeCategoryIds = ['scat_1'];
    expect(getSurpriseCategories(extended).map((c) => c.id)).toContain('scat_1');
    expect(pickSurprise(extended, { random: () => 0 })).toEqual({
      id: 'cprompt_1', categoryId: 'scat_1', text: 'Learn one new chord',
    });
  });

  it('returns null when no category is active', () => {
    const settings = defaultSurpriseSettings();
    settings.activeCategoryIds = [];
    expect(pickSurprise(settings)).toBeNull();
  });
});
