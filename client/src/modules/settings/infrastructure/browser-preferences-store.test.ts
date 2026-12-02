import { beforeEach, describe, expect, it } from 'vitest';
import { clampEditorFontSize, defaultWorkspacePreferences } from '../domain/workspace-preferences';
import { applyTheme } from './apply-theme';
import { loadWorkspacePreferences, saveWorkspacePreferences } from './browser-preferences-store';

const key = 'codesnippets:workspace-settings';
const store = (value: unknown) => window.localStorage.setItem(key, JSON.stringify(value));

describe('browser preferences store', () => {
  beforeEach(() => window.localStorage.clear());

  it('has safe defaults', () => {
    expect(loadWorkspacePreferences()).toEqual({ theme: 'dark', autoRun: true, editorFontSize: 14, autoSaveInterval: 0, wordWrap: true });
  });

  it('migrates legacy workspace settings without dropping the new theme value', () => {
    store({ autoRun: false, autoSaveInterval: 2, editorFontSize: 16, wordWrap: false });

    expect(loadWorkspacePreferences()).toEqual({ theme: 'dark', autoRun: false, autoSaveInterval: 2, editorFontSize: 16, wordWrap: false });
  });

  it.each(['dark', 'light'] as const)('restores the theme %s', (theme) => {
    saveWorkspacePreferences({ ...defaultWorkspacePreferences, theme });
    expect(loadWorkspacePreferences().theme).toBe(theme);
  });

  it.each([null, 'text', 1, []])('uses defaults instead of %j', (value) => {
    store(value);
    expect(loadWorkspacePreferences()).toEqual(defaultWorkspacePreferences);
  });

  it('uses defaults for unreadable data', () => {
    window.localStorage.setItem(key, '{ invalid json');
    expect(loadWorkspacePreferences()).toEqual(defaultWorkspacePreferences);
  });

  it('replaces each value of a wrong type', () => {
    store({ theme: 'pink', autoRun: 'no', editorFontSize: '18', autoSaveInterval: null, wordWrap: 0 });
    expect(loadWorkspacePreferences()).toEqual(defaultWorkspacePreferences);
  });

  it('replaces numbers that are not finite', () => {
    window.localStorage.setItem(key, '{"editorFontSize":1e999,"autoSaveInterval":1e999}');
    expect(loadWorkspacePreferences()).toEqual(defaultWorkspacePreferences);
  });

  it('writes one shared settings shape', () => {
    const preferences = { ...defaultWorkspacePreferences, theme: 'light' as const, editorFontSize: 18 };
    saveWorkspacePreferences(preferences);
    expect(JSON.parse(window.localStorage.getItem(key) ?? '')).toEqual(preferences);
  });
});

describe('editor font size', () => {
  it.each([[10, 11], [11, 11], [18, 18], [24, 24], [25, 24], [0, 14], [Number.NaN, 14]])('limits %d to %d', (size, result) => {
    expect(clampEditorFontSize(size)).toBe(result);
  });
});

describe('theme', () => {
  it('is announced to the stylesheet', () => {
    applyTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
