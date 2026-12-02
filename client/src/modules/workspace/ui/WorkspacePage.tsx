import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Snippet } from '@codesnippets/shared';
import { FileCode, FolderDot, FolderOpen, PanelLeftClose, PanelLeftOpen, Search, Sparkles } from 'lucide-react';
import { appendConsoleEntry } from '../../runner/domain/console-log';
import { ConsolePanel, type ConsoleEntry } from '../../runner/ui/ConsolePanel';
import { PreviewFrame } from '../../runner/ui/PreviewFrame';
import { loadWorkspacePreferences, saveWorkspacePreferences, type WorkspacePreferences } from '../../settings';
import { snippetTemplates } from '../domain/snippet-templates';
import { emptyEditorState, toEditorState, type EditorState, type SnippetTemplate } from '../domain/workspace-editor';
import { loadCustomTemplates, saveCustomTemplates } from '../infrastructure/browser-template-store';
import { useWorkspaceLibraryData } from '../presentation/use-workspace-library-data';
import { useWorkspaceSnippetMutations } from '../presentation/use-workspace-snippet-mutations';
import { CreateSnippetDialog } from './CreateSnippetDialog';
import { CreateTemplateDialog } from './CreateTemplateDialog';
import { FilterChips } from './FilterChips';
import { MetadataEditor } from './MetadataEditor';
import { SnippetRailItem } from './SnippetRailItem';

type EditorTab = 'html' | 'css' | 'javascript' | 'metadata';
type ViewFilter = 'all' | 'favorites' | 'archived';

const emptySnippets: Snippet[] = [];

const editorTabs: Array<{ key: EditorTab; label: string }> = [
  { key: 'html', label: 'index.html' },
  { key: 'css', label: 'styles.css' },
  { key: 'javascript', label: 'script.js' },
  { key: 'metadata', label: 'metadata.json' },
];

const WorkspaceCodeEditor = lazy(() => import('../presentation/workspace-code-editor'));

export const getTemplateMenuPosition = (
  rect: Pick<DOMRect, 'bottom' | 'left' | 'right'>,
  viewportWidth: number,
) => {
  const width = 280;
  const gutter = 12;
  return {
    left: Math.max(gutter, Math.min(rect.left, viewportWidth - width - gutter)),
    top: rect.bottom + 8,
  };
};

export const WorkspacePage = () => {
  const [isLibraryCollapsed, setIsLibraryCollapsed] = useState(false);
  const [editorWidth, setEditorWidth] = useState(50);
  const isResizingRef = useRef(false);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      if (!isResizingRef.current) return;
      const workspace = document.querySelector<HTMLElement>('.workspace-main');
      if (!workspace) return;
      const ratio = ((event.clientX - workspace.getBoundingClientRect().left) / workspace.clientWidth) * 100;
      setEditorWidth(Math.min(70, Math.max(30, ratio)));
    };
    const stopResizing = () => { isResizingRef.current = false; };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResizing);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResizing);
    };
  }, []);
  const [selectedId, setSelectedId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewFilter, setViewFilter] = useState<ViewFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<EditorTab>('html');
  const [editorState, setEditorState] = useState<EditorState>(emptyEditorState);
  const [savedSnapshot, setSavedSnapshot] = useState(JSON.stringify(emptyEditorState));
  const [runVersion, setRunVersion] = useState(0);
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isTemplateCreatorOpen, setIsTemplateCreatorOpen] = useState(false);
  const [isTemplateMenuOpen, setIsTemplateMenuOpen] = useState(false);
  const [initialTemplateId, setInitialTemplateId] = useState<string | undefined>();
  const [templateMenuPosition, setTemplateMenuPosition] = useState({ left: 0, top: 0 });
  const [syncedSnippetId, setSyncedSnippetId] = useState('');
  const templateButtonRef = useRef<HTMLButtonElement>(null);
  const [customTemplates, setCustomTemplates] = useState<SnippetTemplate[]>(loadCustomTemplates);
  const [settings, setSettings] = useState<WorkspacePreferences>(loadWorkspacePreferences);

  useEffect(() => {
    saveWorkspacePreferences(settings);
  }, [settings]);

  useEffect(() => {
    saveCustomTemplates(customTemplates);
  }, [customTemplates]);

  const { snippetsQuery, categoriesQuery, tagsQuery, snippetQuery } = useWorkspaceLibraryData({
    selectedCategory,
    selectedId,
    selectedTag,
    viewFilter,
  });

  const snippets = snippetsQuery.data?.data ?? emptySnippets;

  useEffect(() => {
    if (!selectedId && snippets.length > 0) {
      setSelectedId(snippets[0].id);
    }
  }, [selectedId, snippets]);

  useEffect(() => {
    if (snippetQuery.data) {
      const nextState = toEditorState(snippetQuery.data);
      setEditorState(nextState);
      setSavedSnapshot(JSON.stringify(nextState));
      setSyncedSnippetId(snippetQuery.data.id);
      setRunVersion((value) => value + 1);
      setConsoleEntries([]);
    }
  }, [snippetQuery.data]);

  const isDirty = useMemo(() => JSON.stringify(editorState) !== savedSnapshot, [editorState, savedSnapshot]);

  const addConsoleEntry = useCallback((level: ConsoleEntry['level'], text: string) => {
    setConsoleEntries((current) => appendConsoleEntry(current, {
      id: crypto.randomUUID(),
      level,
      text,
      timestamp: new Date().toISOString(),
    }));
  }, []);

  const { saveMutation, createMutation, favoriteMutation, archiveMutation, duplicateMutation, deleteMutation } = useWorkspaceSnippetMutations({
    selectedId, editorState, onSelectedIdChange: setSelectedId, onEditorStateChange: setEditorState,
    onSavedSnapshotChange: setSavedSnapshot, onConsoleEntry: addConsoleEntry, onCreateSuccess: () => setIsCreateOpen(false),
  });

  const filteredSnippets = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return snippets.filter((snippet) => {
      const matchesCategory = selectedCategory.length === 0 || selectedCategory.includes(snippet.category);
      const matchesTag = selectedTag.length === 0 || selectedTag.some((tag) => snippet.tags.includes(tag));
      const matchesSearch = !query || [
        snippet.title, snippet.description, snippet.sourceUrl, snippet.html, snippet.css, snippet.javascript, snippet.tags.join(' '),
      ].join(' ').toLowerCase().includes(query);
      return matchesCategory && matchesTag && matchesSearch;
    });
  }, [searchTerm, selectedCategory, selectedTag, snippets]);

  const categories = categoriesQuery.data?.data ?? [];
  const tags = tagsQuery.data?.data ?? [];
  const templates = useMemo(() => [...snippetTemplates, ...customTemplates], [customTemplates]);

  const handleRun = useCallback(() => {
    setConsoleEntries([]);
    addConsoleEntry('info', 'Executing sandbox compile cycle...');
    setRunVersion((value) => value + 1);
  }, [addConsoleEntry]);

  const handleResetPreview = useCallback(() => {
    setConsoleEntries([]);
    addConsoleEntry('info', 'Resetting sandbox frame...');
    setRunVersion((value) => value + 1);
  }, [addConsoleEntry]);

  const toggleTemplateMenu = useCallback(() => {
    const rect = templateButtonRef.current?.getBoundingClientRect();
    if (rect) {
      setTemplateMenuPosition(getTemplateMenuPosition(rect, window.innerWidth));
    }
    setIsTemplateMenuOpen((value) => !value);
  }, []);

  useEffect(() => {
    if (!settings.autoRun || !isDirty) {
      return;
    }
    const timeout = window.setTimeout(() => setRunVersion((value) => value + 1), 600);
    return () => window.clearTimeout(timeout);
  }, [editorState, isDirty, settings.autoRun]);

  useEffect(() => {
    if (!isDirty || settings.autoSaveInterval <= 0) {
      return;
    }
    const timeout = window.setTimeout(() => saveMutation.mutate(), settings.autoSaveInterval * 1000);
    return () => window.clearTimeout(timeout);
  }, [editorState, isDirty, saveMutation, settings.autoSaveInterval]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveMutation.mutate();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [saveMutation]);

  return (
    <div className="workspace-page">
      <aside className={isLibraryCollapsed ? 'workspace-library workspace-library--collapsed' : 'workspace-library'}>
        <div className="workspace-library__header">
          <div className="workspace-section-title">
            <FolderOpen size={16} />
            <span>Library Explorer</span>
            <button
              aria-label={isLibraryCollapsed ? 'Expand Library Explorer' : 'Collapse Library Explorer'}
              className="workspace-library__toggle"
              onClick={() => setIsLibraryCollapsed((value) => !value)}
              type="button"
            >
              {isLibraryCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
            </button>
          </div>
          <div className="workspace-library__header-actions workspace-library__header-actions--pill">
            <div className="template-menu">
              <button
                aria-expanded={isTemplateMenuOpen}
                aria-haspopup="menu"
                className="reference-button reference-button--quiet"
                onClick={toggleTemplateMenu}
                ref={templateButtonRef}
                type="button"
              >
                <Sparkles size={13} />
                <span>Templates</span>
              </button>
              {isTemplateMenuOpen
                ? createPortal(
                    <div
                      aria-label="Snippet templates"
                      className="template-menu__popover workspace-overlay-menu"
                      role="menu"
                      style={{ left: templateMenuPosition.left, top: templateMenuPosition.top }}
                    >
                      <button
                        aria-label="Save Current as Template"
                        onClick={() => {
                          setIsTemplateMenuOpen(false);
                          setIsTemplateCreatorOpen(true);
                        }}
                        role="menuitem"
                        type="button"
                      >
                        <span>Save Current as Template</span>
                        <small>Store the active editor state as a reusable scaffold.</small>
                      </button>
                      {templates.map((template) => (
                        <button
                          aria-label={template.name}
                          key={template.id}
                          onClick={() => {
                            setInitialTemplateId(template.id);
                            setIsTemplateMenuOpen(false);
                            setIsCreateOpen(true);
                          }}
                          role="menuitem"
                          type="button"
                        >
                          <span>{template.name}</span>
                          <small>{template.description}</small>
                        </button>
                      ))}
                    </div>,
                    document.body,
                  )
                : null}
            </div>
            <button
              className="reference-button reference-button--ghost"
              onClick={() => {
                setInitialTemplateId(undefined);
                setIsCreateOpen(true);
              }}
              type="button"
            >
              New Snippet
            </button>
          </div>
        </div>

        <label className="reference-search">
          <Search size={13} />
          <input
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search titles, logs, code..."
            value={searchTerm}
          />
        </label>

        <div className="workspace-library__scroll">
          <div className="segmented-control" role="group">
            {(['all', 'favorites', 'archived'] as const).map((filter) => (
              <button
                className={viewFilter === filter ? 'segmented-control__item segmented-control__item--active' : 'segmented-control__item'}
                key={filter}
                onClick={() => setViewFilter(filter)}
                type="button"
              >
                {filter === 'all' ? 'All' : filter === 'favorites' ? 'Starred' : 'Archived'}
              </button>
            ))}
          </div>

          {categories.length > 0 ? (
            <FilterChips
              icon={<FolderDot size={10} />}
              items={categories.map((category) => category.name)}
              label="Categories"
              onSelect={setSelectedCategory}
              selected={selectedCategory}
            />
          ) : null}

          {tags.length > 0 ? (
            <FilterChips
              items={tags.map((tag) => tag.name)}
              label="Filter by Tag"
              onSelect={setSelectedTag}
              prefix="#"
              selected={selectedTag}
            />
          ) : null}

          <div className="snippet-rail__summary">
            <span>Snippets ({filteredSnippets.length})</span>
            <span>{snippetsQuery.data?.total ?? snippets.length} Items</span>
          </div>

          <div className="snippet-rail">
            {snippetsQuery.isLoading ? <p className="reference-muted">Loading snippets...</p> : null}
            {snippetsQuery.error ? <p className="status status--error">{(snippetsQuery.error as Error).message}</p> : null}
            {filteredSnippets.length === 0 && !snippetsQuery.isLoading ? (
              <div className="reference-empty">
                <FileCode size={20} />
                <span>No snippets match this workspace.</span>
              </div>
            ) : null}
            {filteredSnippets.map((snippet) => (
              <SnippetRailItem
                isSelected={snippet.id === selectedId}
                key={snippet.id}
                onArchive={() => archiveMutation.mutate(snippet.id)}
                onDelete={() => {
                  if (window.confirm(`Delete "${snippet.title}"?`)) {
                    deleteMutation.mutate(snippet.id);
                  }
                }}
                onDuplicate={() => duplicateMutation.mutate(snippet.id)}
                onFavorite={() => favoriteMutation.mutate(snippet.id)}
                onSelect={() => {
                  if (snippet.id !== selectedId) {
                    setSyncedSnippetId('');
                    setSelectedId(snippet.id);
                  }
                }}
                snippet={snippet}
              />
            ))}
          </div>
        </div>
      </aside>

      <section className="workspace-main" style={{ gridTemplateColumns: `minmax(0, ${editorWidth}fr) 8px minmax(340px, ${100 - editorWidth}fr)` }}>
        <div className="workspace-editor">
          <div className="workspace-editor__tabs">
            <div className="workspace-editor__tab-list">
              {editorTabs.map((tab) => (
                <button
                  className={activeTab === tab.key ? 'workspace-editor__tab workspace-editor__tab--active' : 'workspace-editor__tab'}
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  type="button"
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="workspace-editor__actions">
              {isDirty ? <span className="dirty-pill">UNSAVED</span> : <span className="saved-pill">SAVED</span>}
              <button
                className="reference-button reference-button--ghost"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
                type="button"
              >
                {saveMutation.isPending ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
          <div
            className={
              activeTab === 'metadata'
                ? 'workspace-editor__body workspace-editor__body--metadata'
                : 'workspace-editor__body workspace-editor__body--code'
            }
          >
            {activeTab === 'html' ? (
              <Suspense fallback={<div className="workspace-editor__loading">Loading editor...</div>}>
                <WorkspaceCodeEditor
                  fontSize={settings.editorFontSize}
                  language="html"
                  onChange={(value) => setEditorState((current) => ({ ...current, html: value }))}
                  value={editorState.html}
                />
              </Suspense>
            ) : null}
            {activeTab === 'css' ? (
              <Suspense fallback={<div className="workspace-editor__loading">Loading editor...</div>}>
                <WorkspaceCodeEditor
                  fontSize={settings.editorFontSize}
                  language="css"
                  onChange={(value) => setEditorState((current) => ({ ...current, css: value }))}
                  value={editorState.css}
                />
              </Suspense>
            ) : null}
            {activeTab === 'javascript' ? (
              <Suspense fallback={<div className="workspace-editor__loading">Loading editor...</div>}>
                <WorkspaceCodeEditor
                  fontSize={settings.editorFontSize}
                  language="javascript"
                  onChange={(value) => setEditorState((current) => ({ ...current, javascript: value }))}
                  value={editorState.javascript}
                />
              </Suspense>
            ) : null}
            {activeTab === 'metadata' ? (
              <MetadataEditor editorState={editorState} setEditorState={setEditorState} />
            ) : null}
          </div>
        </div>

        <div
          aria-label="Resize editor and preview"
          className="workspace-resizer"
          onPointerDown={() => { isResizingRef.current = true; }}
          role="separator"
          tabIndex={0}
        />

        <div className="workspace-preview-stack">
          {selectedId && syncedSnippetId !== selectedId ? (
            <div className="preview-frame preview-frame--loading">
              <div className="preview-frame__header">
                <div className="preview-frame__title">
                  <span className="preview-frame__signal" />
                  <h3>Sandboxed Viewport</h3>
                </div>
                <span className="status">Loading selected snippet...</span>
              </div>
            </div>
          ) : (
            <PreviewFrame
              css={editorState.css}
              html={editorState.html}
              javascript={editorState.javascript}
              onConsoleMessage={(entry) => setConsoleEntries((current) => appendConsoleEntry(current, { ...entry, timestamp: new Date().toISOString() }))}
              onReset={handleResetPreview}
              onRun={handleRun}
              runVersion={runVersion}
            />
          )}
          <ConsolePanel entries={consoleEntries} onClear={() => setConsoleEntries([])} />
        </div>
      </section>

      <div className="workspace-settings-strip">
        <label>
          <span>Auto-run</span>
          <input
            checked={settings.autoRun}
            onChange={(event) => setSettings((current) => ({ ...current, autoRun: event.target.checked }))}
            type="checkbox"
          />
        </label>
        <label>
          <span>Font</span>
          <input
            max={24}
            min={11}
            onChange={(event) => setSettings((current) => ({ ...current, editorFontSize: Number(event.target.value) }))}
            type="number"
            value={settings.editorFontSize}
          />
        </label>
        <label>
          <span>Autosave</span>
          <select
            onChange={(event) => setSettings((current) => ({ ...current, autoSaveInterval: Number(event.target.value) }))}
            value={settings.autoSaveInterval}
          >
            <option value={0}>Manual</option>
            <option value={1}>1s</option>
            <option value={2}>2s</option>
            <option value={5}>5s</option>
          </select>
        </label>
      </div>

        {isCreateOpen ? (
          <CreateSnippetDialog
            initialTemplateId={initialTemplateId}
            isPending={createMutation.isPending}
          onClose={() => {
            setIsCreateOpen(false);
            setInitialTemplateId(undefined);
          }}
            onCreate={(payload) => createMutation.mutate(payload)}
            templates={templates}
          />
        ) : null}

        {isTemplateCreatorOpen ? (
          <CreateTemplateDialog
            editorState={editorState}
            onClose={() => setIsTemplateCreatorOpen(false)}
            onSave={(template) => {
              setCustomTemplates((current) => [...current, template]);
              setIsTemplateCreatorOpen(false);
            }}
          />
        ) : null}
      </div>
    );
};
