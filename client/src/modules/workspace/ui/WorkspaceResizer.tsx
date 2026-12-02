const MIN = 30;
const MAX = 70;
const STEP = 2;

const clamp = (value: number): number => Math.round(Math.min(MAX, Math.max(MIN, value)));

export const WorkspaceResizer = ({ onChange, value }: { onChange: (value: number) => void; value: number }) => (
  <div
    aria-label="Resize editor and preview"
    aria-orientation="vertical"
    aria-valuemax={MAX}
    aria-valuemin={MIN}
    aria-valuenow={value}
    className="workspace-resizer"
    onKeyDown={(event) => {
      if (event.key === 'ArrowLeft') onChange(clamp(value - STEP));
      if (event.key === 'ArrowRight') onChange(clamp(value + STEP));
    }}
    // Capturing keeps the drag alive while the pointer is above the preview iframe.
    onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
    onPointerMove={(event) => {
      const workspace = event.currentTarget.parentElement;
      if (!workspace || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
      onChange(clamp(((event.clientX - workspace.getBoundingClientRect().left) / workspace.clientWidth) * 100));
    }}
    role="separator"
    tabIndex={0}
  />
);
