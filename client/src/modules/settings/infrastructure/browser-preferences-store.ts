import { defaultWorkspacePreferences, type WorkspacePreferences } from '../domain/workspace-preferences';
import { loadFromStorage, saveToStorage } from '../../../shared/infrastructure/browser-storage';

export const workspacePreferencesStorageKey = 'codesnippets:workspace-settings';

const isTheme = (value: unknown): value is WorkspacePreferences['theme'] => value === 'dark' || value === 'light';

const parseWorkspacePreferences = (value: unknown): WorkspacePreferences => {
  const stored = Object(value) as Record<string, unknown>;

  return {
    theme: isTheme(stored.theme) ? stored.theme : defaultWorkspacePreferences.theme,
    autoRun: typeof stored.autoRun === 'boolean' ? stored.autoRun : defaultWorkspacePreferences.autoRun,
    editorFontSize: Number.isFinite(stored.editorFontSize)
      ? stored.editorFontSize as number
      : defaultWorkspacePreferences.editorFontSize,
    autoSaveInterval: Number.isFinite(stored.autoSaveInterval)
      ? stored.autoSaveInterval as number
      : defaultWorkspacePreferences.autoSaveInterval,
    wordWrap: typeof stored.wordWrap === 'boolean' ? stored.wordWrap : defaultWorkspacePreferences.wordWrap,
  };
};

export const loadWorkspacePreferences = (): WorkspacePreferences => {
  return loadFromStorage(workspacePreferencesStorageKey, parseWorkspacePreferences, defaultWorkspacePreferences);
};

export const saveWorkspacePreferences = (preferences: WorkspacePreferences): void => {
  saveToStorage(workspacePreferencesStorageKey, preferences);
};
