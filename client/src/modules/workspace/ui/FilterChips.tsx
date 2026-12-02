import type { ReactNode } from 'react';
import { ListInput } from '../../../shared/ui/ListInput';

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
    <ListInput
      aria-label={label}
      className="workspace-filter__select"
      list={`filter-options-${label.replace(/\s+/g, '-').toLowerCase()}`}
      onChange={onSelect}
      placeholder="Type to filter..."
      prefix={prefix}
      value={selected}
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
