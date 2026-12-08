import { create } from 'zustand';
import type { ThemePreference } from '@/shared/types/models';
import { settingsRepository } from './settingsRepository';

const media = window.matchMedia('(prefers-color-scheme: dark)');

function apply(theme: ThemePreference): void {
  const dark = theme === 'dark' || (theme === 'system' && media.matches);
  document.documentElement.classList.toggle('ion-palette-dark', dark);
}

media.addEventListener('change', () => apply(useThemeStore.getState().theme));

interface ThemeState {
  theme: ThemePreference;
  load(): Promise<void>;
  setTheme(theme: ThemePreference): Promise<void>;
}

export const useThemeStore = create<ThemeState>((set) => ({
  theme: 'system',
  async load() {
    const theme = await settingsRepository().get<ThemePreference>('theme', 'system');
    apply(theme);
    set({ theme });
  },
  async setTheme(theme) {
    apply(theme);
    set({ theme });
    await settingsRepository().set('theme', theme);
  },
}));
