export type WorkspaceTheme = 'dark' | 'light';

export type WorkspacePreferences = {
  theme: WorkspaceTheme;
  autoRun: boolean;
  editorFontSize: number;
  autoSaveInterval: number;
  wordWrap: boolean;
};

export const autoSaveIntervals = [0, 1, 2, 5, 10] as const;

export const clampEditorFontSize = (size: number): number => Math.min(24, Math.max(11, size || 14));

export const defaultWorkspacePreferences: WorkspacePreferences = {
  theme: 'dark',
  autoRun: true,
  editorFontSize: 14,
  autoSaveInterval: 0,
  wordWrap: true,
};
