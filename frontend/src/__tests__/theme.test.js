import { beforeEach, describe, expect, it } from 'vitest';
import {
  THEME_STORAGE_KEY,
  applyTheme,
  getInitialTheme,
  toggleThemeValue,
} from '../utils/theme';

describe('theme helpers', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('defaults to light when no preference is stored', () => {
    expect(getInitialTheme()).toBe('light');
  });

  it('reads persisted theme from localStorage', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(getInitialTheme()).toBe('dark');
  });

  it('applies dark class to documentElement and persists choice', () => {
    const result = applyTheme('dark');
    expect(result).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    applyTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('toggles cleanly between light and dark', () => {
    expect(toggleThemeValue('light')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    expect(toggleThemeValue('dark')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
