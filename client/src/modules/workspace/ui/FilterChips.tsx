import type { ReactNode } from 'react';

export const FilterChips = ({
  icon,
  items,
  label,
  onSelect,
  prefix = '',
  selected,
}: {
  icon?: ReactNode;
  items: string[];
  label: string;
  onSelect: (value: string[]) => void;
  prefix?: string;
  selected: string[];
}) => (
  <div className="workspace-filter">
    <div className="workspace-filter__label">
      {icon}
      <span>{label}</span>
    </div>
    <input
      aria-label={label}
      className="workspace-filter__select"
      list={`filter-options-${label.replace(/\s+/g, '-').toLowerCase()}`}
      onChange={(event) => {
        const values = event.target.value
          .split(',')
          .map((value) => value.trim().replace(/^#/, ''))
          .filter(Boolean);
        onSelect(values);
      }}
      placeholder={`${prefix}Type to filter...`}
      value={selected.map((value) => `${prefix}${value}`).join(', ')}
    />
    <datalist id={`filter-options-${label.replace(/\s+/g, '-').toLowerCase()}`}>
      {items.map((item) => <option key={item} value={`${prefix}${item}`} />)}
    </datalist>
    {selected.length > 0 ? (
      <button className="workspace-filter__reset" onClick={() => onSelect([])} type="button">
        Clear selection
      </button>
    ) : null}
  </div>
);
