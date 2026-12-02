import type { WorkspaceTheme } from '../domain/workspace-preferences';

export const applyTheme = (theme: WorkspaceTheme): void => {
  document.documentElement.dataset.theme = theme;
};
