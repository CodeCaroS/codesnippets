import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles } from 'lucide-react';
import type { SnippetTemplate } from '../domain/workspace-editor';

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

export const TemplateMenu = ({
  customTemplateIds,
  onDelete,
  onSaveCurrent,
  onSelect,
  templates,
}: {
  customTemplateIds: ReadonlySet<string>;
  onDelete: (template: SnippetTemplate) => void;
  onSaveCurrent: () => void;
  onSelect: (templateId: string) => void;
  templates: SnippetTemplate[];
}) => {
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const isOpen = position !== null;

  useEffect(() => {
    if (!isOpen) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) setPosition(null);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [isOpen]);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      setPosition(null);
      buttonRef.current?.focus();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const index = items.indexOf(document.activeElement as HTMLElement);
    items[(index + step + items.length) % items.length]?.focus();
  };

  const choose = (action: () => void) => {
    setPosition(null);
    action();
  };

  return (
    <div className="template-menu">
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="reference-button reference-button--quiet"
        onClick={() => {
          const rect = buttonRef.current?.getBoundingClientRect();
          setPosition(isOpen || !rect ? null : getTemplateMenuPosition(rect, window.innerWidth));
        }}
        ref={buttonRef}
        type="button"
      >
        <Sparkles size={13} />
        <span>Templates</span>
      </button>
      {position
        ? createPortal(
            <div
              aria-label="Snippet templates"
              className="template-menu__popover workspace-overlay-menu"
              onKeyDown={handleKeyDown}
              ref={menuRef}
              role="menu"
              style={position}
            >
              <button aria-label="Save Current as Template" onClick={() => choose(onSaveCurrent)} role="menuitem" type="button">
                <span>Save Current as Template</span>
                <small>Store the active editor state as a reusable scaffold.</small>
              </button>
              {templates.map((template) => (
                <div className="template-menu__entry" key={template.id} role="none">
                  <button aria-label={template.name} onClick={() => choose(() => onSelect(template.id))} role="menuitem" type="button">
                    <span>{template.name}</span>
                    <small>{template.description}</small>
                  </button>
                  {customTemplateIds.has(template.id) ? (
                    <button aria-label={`Delete template ${template.name}`} onClick={() => choose(() => onDelete(template))} role="menuitem" type="button">
                      <small>Delete</small>
                    </button>
                  ) : null}
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
};
