import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import type { Snippet } from '@codesnippets/shared';
import { FileCode, FolderDot, FolderOpen, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { appendConsoleEntry } from '../../runner/domain/console-log';
import { ConsolePanel, type ConsoleEntry } from '../../runner/ui/ConsolePanel';
import { PreviewFrame } from '../../runner/ui/PreviewFrame';
import {
  autoSaveIntervals,
  clampEditorFontSize,
  loadWorkspacePreferences,
  saveWorkspacePreferences,
  type WorkspacePreferences,
} from '../../settings';
import {
  applySaved,
  emptySession,
  isSessionDirty,
  openSession,
  resolveSession,
  type EditorSession,
} from '../domain/editor-session';
import type { ViewFilter } from '../domain/library-list';
import { snippetTemplates } from '../domain/snippet-templates';
import { emptyEditorState, type EditorState, type SnippetTemplate } from '../domain/workspace-editor';
import { loadDraft, removeDraft, saveDraft } from '../infrastructure/browser-draft-store';
import { addCustomTemplate, loadCustomTemplates, removeCustomTemplate, watchCustomTemplates } from '../infrastructure/browser-template-store';
import { useWorkspaceLibraryData } from '../presentation/use-workspace-library-data';
import { useWorkspaceSnippetMutations } from '../presentation/use-workspace-snippet-mutations';
import { CreateSnippetDialog } from './CreateSnippetDialog';
import { CreateTemplateDialog } from './CreateTemplateDialog';
import { FilterChips } from './FilterChips';
import { MetadataEditor } from './MetadataEditor';
import { SnippetRailItem } from './SnippetRailItem';
import { TemplateMenu } from './TemplateMenu';
import { WorkspaceResizer } from './WorkspaceResizer';

type CodeTab = 'html' | 'css' | 'javascript';
type EditorTab = CodeTab | 'metadata';
type Run = Pick<EditorState, CodeTab> & { version: number; snippetId: string };

const emptySnippets: Snippet[] = [];

const editorTabs: Array<{ key: EditorTab; label: string }> = [
  { key: 'html', label: 'index.html' },
  { key: 'css', label: 'styles.css' },
  { key: 'javascript', label: 'script.js' },
  { key: 'metadata', label: 'metadata.json' },
];

const viewFilters: Array<{ key: ViewFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'favorites', label: 'Starred' },
  { key: 'archived', label: 'Archived' },
];

const WorkspaceCodeEditor = lazy(() => import('../presentation/workspace-code-editor'));

const pickCode = ({ html, css, javascript }: Pick<EditorState, CodeTab>) => ({ html, css, javascript });

export const WorkspacePage = () => {
  const { snippetId: selectedId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [isLibraryCollapsed, setIsLibraryCollapsed] = useState(false);
  const [editorWidth, setEditorWidth] = useState(50);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewFilter, setViewFilter] = useState<ViewFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<EditorTab>('html');
  const [storedSession, setSession] = useState<EditorSession>(emptySession);
  // The editor is rebuilt for another snippet, but not when the snippet being typed gets its id.
  const [editor, setEditor] = useState({ sessionId: '', version: 0 });
  const [run, setRun] = useState<Run>({ version: 0, snippetId: '', ...pickCode(emptyEditorState) });
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);
  const [notice, setNotice] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(Boolean((location.state as { create?: boolean } | null)?.create));
  const [isTemplateCreatorOpen, setIsTemplateCreatorOpen] = useState(false);
  const [initialTemplateId, setInitialTemplateId] = useState<string | undefined>();
  const [customTemplates, setCustomTemplates] = useState<SnippetTemplate[]>(() => loadCustomTemplates());
  const [settings, setSettings] = useState<WorkspacePreferences>(loadWorkspacePreferences);

  useEffect(() => saveWorkspacePreferences(settings), [settings]);
  useEffect(() => watchCustomTemplates(setCustomTemplates), []);

  const { snippetsQuery, categoriesQuery, tagsQuery, snippetQuery } = useWorkspaceLibraryData({ selectedId, viewFilter });
  const snippets = snippetsQuery.data?.data ?? emptySnippets;

  // Server data enters the editor here, during render, so no effect can overwrite newer edits.
  const session = resolveSession(storedSession, selectedId, snippetQuery.data, loadDraft);
  if (session !== storedSession) setSession(session);

  const sessionId = session.base?.id ?? '';
  const isLoading = Boolean(selectedId) && selectedId !== sessionId;
  if (editor.sessionId !== sessionId) setEditor({ sessionId, version: session.isCreated ? editor.version : editor.version + 1 });
  if (run.snippetId !== sessionId) {
    setRun({ version: sessionId ? run.version + 1 : 0, snippetId: sessionId, ...pickCode(session.draft) });
    setConsoleEntries([]);
  }

  const { base, draft, conflict } = session;
  const isDirty = useMemo(() => isSessionDirty(session), [session]);

  const openSnippet = useCallback((id: string) => {
    void navigate(`/snippets/${encodeURIComponent(id)}`);
  }, [navigate]);

  const firstId = snippets[0]?.id;
  useEffect(() => {
    if (!selectedId && !sessionId && firstId && !isDirty) void navigate(`/snippets/${encodeURIComponent(firstId)}`, { replace: true });
  }, [firstId, isDirty, navigate, selectedId, sessionId]);

  useEffect(() => {
    if (!base) return;
    if (isDirty) saveDraft(base.id, { base, draft });
    else removeDraft(base.id);
  }, [base, draft, isDirty]);

  const updateDraft = useCallback((update: (current: EditorState) => EditorState) => {
    setSession((current) => ({ ...current, draft: update(current.draft) }));
  }, []);

  const addConsoleEntry = useCallback((level: ConsoleEntry['level'], text: string) => {
    setConsoleEntries((current) => appendConsoleEntry(current, {
      id: crypto.randomUUID(),
      level,
      text,
      timestamp: new Date().toISOString(),
    }));
  }, []);

  const closeCreate = () => {
    setIsCreateOpen(false);
    setInitialTemplateId(undefined);
  };

  const { saveMutation, createMutation, favoriteMutation, archiveMutation, duplicateMutation, deleteMutation } = useWorkspaceSnippetMutations({
    onSaved: (snippet, submitted) => {
      setNotice('');
      const stored = loadDraft(snippet.id);
      if (stored && JSON.stringify(stored.draft) === JSON.stringify(submitted)) removeDraft(snippet.id);
      setSession((current) => applySaved(current, snippet, submitted));
    },
    onConflict: (latest) => setSession((current) => (current.base?.id === latest.id ? { ...current, conflict: latest } : current)),
    onOpen: openSnippet,
    onDeleted: (id) => {
      removeDraft(id);
      if (id === selectedId) void navigate('/', { replace: true });
    },
    onCreated: closeCreate,
    onInfo: (text) => addConsoleEntry('info', text),
    onError: setNotice,
  });

  const { mutate: submitSave, isPending: isSaving, isError: hasSaveFailed, variables: lastSave } = saveMutation;

  const save = useCallback(() => {
    if (isLoading || isSaving || conflict || (base && !isDirty)) return;
    if (!draft.title.trim()) {
      setNotice('Not saved: a title is required.');
      return;
    }
    submitSave({ base, draft });
  }, [base, conflict, draft, isDirty, isLoading, isSaving, submitSave]);

  const runDraft = useCallback(() => {
    setRun((current) => ({ ...current, version: current.version + 1, ...pickCode(draft) }));
  }, [draft]);

  const handleRun = useCallback((message: string) => {
    setConsoleEntries([]);
    addConsoleEntry('info', message);
    runDraft();
  }, [addConsoleEntry, runDraft]);

  const isRunCurrent = run.html === draft.html && run.css === draft.css && run.javascript === draft.javascript;
  useEffect(() => {
    if (!settings.autoRun || isRunCurrent) return;
    const timeout = window.setTimeout(runDraft, 600);
    return () => window.clearTimeout(timeout);
  }, [isRunCurrent, runDraft, settings.autoRun]);

  // A failed save is retried only after the next edit, not in a loop.
  const canAutoSave = settings.autoSaveInterval > 0 && isDirty && !(hasSaveFailed && lastSave?.draft === draft);
  useEffect(() => {
    if (!canAutoSave) return;
    const timeout = window.setTimeout(save, settings.autoSaveInterval * 1000);
    return () => window.clearTimeout(timeout);
  }, [canAutoSave, save, settings.autoSaveInterval]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      if (event.key.toLowerCase() === 's') {
        event.preventDefault();
        save();
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        handleRun('Executing sandbox compile cycle...');
      }
    };
    // Capture, so the editor does not consume the shortcut first.
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [handleRun, save]);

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
  const customTemplateIds = useMemo(() => new Set(customTemplates.map((template) => template.id)), [customTemplates]);

  return (
    <div className="workspace-page">
      <aside className={isLibraryCollapsed ? 'workspace-library workspace-library--collapsed' : 'workspace-library'}>
        <div className="workspace-library__header">
          <div className="workspace-section-title">
            <FolderOpen size={16} />
            <span>Library Explorer</span>
            <button
              aria-expanded={!isLibraryCollapsed}
              aria-label={isLibraryCollapsed ? 'Expand Library Explorer' : 'Collapse Library Explorer'}
              className="workspace-library__toggle"
              onClick={() => setIsLibraryCollapsed((value) => !value)}
              type="button"
            >
              {isLibraryCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
            </button>
          </div>
          <div className="workspace-library__header-actions workspace-library__header-actions--pill">
            <TemplateMenu
              customTemplateIds={customTemplateIds}
              onDelete={(template) => {
                if (window.confirm(`Delete template "${template.name}"?`)) {
                  setCustomTemplates(removeCustomTemplate(customTemplates, template.id));
                }
              }}
              onSaveCurrent={() => setIsTemplateCreatorOpen(true)}
              onSelect={(templateId) => {
                setInitialTemplateId(templateId);
                setIsCreateOpen(true);
              }}
              templates={templates}
            />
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
          <Search aria-hidden="true" size={13} />
          <input
            aria-label="Search snippets"
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search titles, code, tags..."
            type="search"
            value={searchTerm}
          />
        </label>

        <div className="workspace-library__scroll">
          <div aria-label="Library view" className="segmented-control" role="group">
            {viewFilters.map(({ key, label }) => (
              <button
                aria-pressed={viewFilter === key}
                className={viewFilter === key ? 'segmented-control__item segmented-control__item--active' : 'segmented-control__item'}
                key={key}
                onClick={() => setViewFilter(key)}
                type="button"
              >
                {label}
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
            {snippetsQuery.error ? (
              <p className="status status--error" role="alert">
                {snippetsQuery.error.message}{' '}
                <button className="reference-button" onClick={() => void snippetsQuery.refetch()} type="button">Retry</button>
              </p>
            ) : null}
            {filteredSnippets.length === 0 && snippetsQuery.isSuccess ? (
              <div className="reference-empty">
                <FileCode size={20} />
                <span>{snippets.length === 0 ? 'No snippets here yet.' : 'No snippets match your filters.'}</span>
              </div>
            ) : null}
            {filteredSnippets.map((snippet) => (
              <SnippetRailItem
                isSelected={snippet.id === selectedId}
                key={snippet.id}
                onArchive={() => archiveMutation.mutate(snippet.id)}
                onDelete={() => {
                  if (window.confirm(`Delete "${snippet.title}"?`)) deleteMutation.mutate(snippet.id);
                }}
                onDuplicate={() => duplicateMutation.mutate(snippet.id)}
                onFavorite={() => favoriteMutation.mutate(snippet.id)}
                onSelect={() => openSnippet(snippet.id)}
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
                  aria-pressed={activeTab === tab.key}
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
              {base && isDirty ? (
                <button
                  className="reference-button reference-button--quiet"
                  onClick={() => {
                    if (window.confirm('Discard your unsaved changes?')) setSession(openSession(conflict ?? base));
                  }}
                  type="button"
                >
                  Discard
                </button>
              ) : null}
              <button
                className="reference-button reference-button--ghost"
                disabled={isSaving || isLoading || conflict !== null}
                onClick={save}
                title="Ctrl+S"
                type="button"
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>

          {notice ? (
            <div className="workspace-notice" role="alert">
              <span>{notice}</span>
              <button className="reference-button reference-button--quiet" onClick={() => setNotice('')} type="button">Dismiss</button>
            </div>
          ) : null}
          {conflict ? (
            <div className="workspace-notice" role="alert">
              <span>This snippet changed elsewhere since you opened it. Your edits are not saved.</span>
              <button className="reference-button reference-button--quiet" onClick={() => setSession(openSession(conflict))} type="button">
                Load latest
              </button>
              <button className="reference-button" disabled={isSaving} onClick={() => submitSave({ base: conflict, draft })} type="button">
                Overwrite with mine
              </button>
            </div>
          ) : null}

          <div
            className={
              activeTab === 'metadata'
                ? 'workspace-editor__body workspace-editor__body--metadata'
                : 'workspace-editor__body workspace-editor__body--code'
            }
          >
            {isLoading ? (
              <div className="workspace-editor__loading">
                {snippetQuery.error ? (
                  <p className="status status--error" role="alert">
                    {snippetQuery.error.message}{' '}
                    <button className="reference-button" onClick={() => void navigate('/')} type="button">Back to library</button>
                  </p>
                ) : 'Loading snippet...'}
              </div>
            ) : activeTab === 'metadata' ? (
              <MetadataEditor editorState={draft} setEditorState={updateDraft} />
            ) : (
              <Suspense fallback={<div className="workspace-editor__loading">Loading editor...</div>}>
                <WorkspaceCodeEditor
                  fontSize={clampEditorFontSize(settings.editorFontSize)}
                  key={`${editor.version}:${activeTab}`}
                  language={activeTab}
                  onChange={(value) => updateDraft((current) => ({ ...current, [activeTab]: value }))}
                  theme={settings.theme}
                  value={draft[activeTab]}
                  wordWrap={settings.wordWrap}
                />
              </Suspense>
            )}
          </div>
        </div>

        <WorkspaceResizer onChange={setEditorWidth} value={editorWidth} />

        <div className="workspace-preview-stack">
          {isLoading ? (
            <div className="preview-frame preview-frame--loading">
              <div className="preview-frame__header">
                <div className="preview-frame__title">
                  <span className="preview-frame__signal" />
                  <h3>Sandboxed Viewport</h3>
                </div>
                <span className="status">{snippetQuery.error ? 'Snippet unavailable' : 'Loading selected snippet...'}</span>
              </div>
            </div>
          ) : (
            <PreviewFrame
              css={run.css}
              html={run.html}
              javascript={run.javascript}
              onConsoleMessage={(entry) => setConsoleEntries((current) => appendConsoleEntry(current, { ...entry, timestamp: new Date().toISOString() }))}
              onReset={() => handleRun('Resetting sandbox frame...')}
              onRun={() => handleRun('Executing sandbox compile cycle...')}
              runVersion={run.version}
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
            {autoSaveIntervals.map((seconds) => (
              <option key={seconds} value={seconds}>{seconds === 0 ? 'Manual' : `${seconds}s`}</option>
            ))}
          </select>
        </label>
      </div>

      {isCreateOpen ? (
        <CreateSnippetDialog
          initialTemplateId={initialTemplateId}
          isPending={createMutation.isPending}
          onClose={closeCreate}
          onCreate={(payload) => createMutation.mutate(payload)}
          templates={templates}
        />
      ) : null}

      {isTemplateCreatorOpen ? (
        <CreateTemplateDialog
          editorState={draft}
          onClose={() => setIsTemplateCreatorOpen(false)}
          onSave={(template) => {
            setCustomTemplates(addCustomTemplate(customTemplates, template));
            setIsTemplateCreatorOpen(false);
          }}
        />
      ) : null}
    </div>
  );
};
