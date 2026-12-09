import { settingsRepository } from './settingsRepository';

const NAME = 'profile.name';
export const NAME_MAX = 40;

/** The name or nickname given at first launch; null until then. */
export const profileRepository = () => ({
  name: () => settingsRepository().get<string | null>(NAME, null),
  setName: (name: string) => settingsRepository().set(NAME, name.trim().slice(0, NAME_MAX)),
});
